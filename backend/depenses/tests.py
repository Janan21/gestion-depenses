from datetime import date
from io import StringIO
from unittest import mock

from django.contrib.auth.models import User
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import OperationalError
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Budget, Categorie, Depense
from .stats import decaler_mois


class AuthTests(APITestCase):
    """Tests des endpoints d'authentification (/api/auth/...)."""

    donnees = {'username': 'sara', 'email': 'sara@exemple.com', 'password': 'MotDePasse!2026'}

    def inscrire(self, **modifs):
        return self.client.post('/api/auth/register/', {**self.donnees, **modifs}, format='json')

    def test_inscription_cree_utilisateur_et_categories(self):
        reponse = self.inscrire()
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.assertNotIn('password', reponse.data)  # le mot de passe n'est jamais renvoyé
        utilisateur = User.objects.get(username='sara')
        noms = set(Categorie.objects.filter(utilisateur=utilisateur).values_list('nom', flat=True))
        self.assertEqual(
            noms,
            {'Alimentation', 'Transport', 'Logement', 'Santé', 'Loisirs', 'Éducation', 'Autres'},
        )

    def test_inscription_refuse_mot_de_passe_faible(self):
        reponse = self.inscrire(password='123')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', reponse.data)  # erreur rattachée au champ mot de passe
        self.assertFalse(User.objects.exists())

    def test_inscription_refuse_email_deja_utilise(self):
        self.inscrire()
        reponse = self.inscrire(username='autre', email='SARA@exemple.com')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', reponse.data)

    def test_inscription_refuse_champs_manquants(self):
        reponse = self.client.post('/api/auth/register/', {}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(set(reponse.data), {'username', 'email', 'password'})

    def test_login_refresh_et_me(self):
        self.inscrire()
        # Connexion : on reçoit access + refresh
        reponse = self.client.post(
            '/api/auth/login/',
            {'username': 'sara', 'password': self.donnees['password']},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        access, refresh = reponse.data['access'], reponse.data['refresh']

        # /me/ sans jeton : refusé
        self.assertEqual(self.client.get('/api/auth/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # /me/ avec jeton : renvoie l'utilisateur connecté
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        reponse = self.client.get('/api/auth/me/')
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        self.assertEqual(reponse.data['username'], 'sara')

        # Rafraîchissement : nouveau jeton d'accès
        self.client.credentials()
        reponse = self.client.post('/api/auth/refresh/', {'refresh': refresh}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        self.assertIn('access', reponse.data)

    def test_login_mauvais_mot_de_passe(self):
        self.inscrire()
        reponse = self.client.post(
            '/api/auth/login/', {'username': 'sara', 'password': 'faux'}, format='json'
        )
        self.assertEqual(reponse.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_inscription_refuse_username_deja_pris(self):
        self.inscrire()
        reponse = self.inscrire(email='autre@exemple.com')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', reponse.data)

    def test_jeton_invalide_refuse(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer jeton-bidon')
        self.assertEqual(self.client.get('/api/auth/me/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_parcours_complet_inscription_login_depense(self):
        """Inscription -> connexion -> création d'une dépense avec le vrai jeton JWT."""
        self.inscrire()
        access = self.client.post(
            '/api/auth/login/',
            {'username': 'sara', 'password': self.donnees['password']},
            format='json',
        ).data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        # Les catégories par défaut sont visibles avec le jeton
        categories = self.client.get('/api/categories/').data
        self.assertEqual(len(categories), 7)

        reponse = self.client.post(
            '/api/depenses/',
            {'categorie': categories[0]['id'], 'montant': '42.50', 'date': '2026-12-09'},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.assertEqual(self.client.get('/api/depenses/').data['count'], 1)


class DonneesTests(APITestCase):
    """Tests des catégories, dépenses et budgets (/api/categories/, /api/depenses/, /api/budgets/)."""

    def setUp(self):
        # Deux utilisateurs, chacun avec une catégorie
        self.sara = User.objects.create_user('sara', password='x')
        self.ali = User.objects.create_user('ali', password='x')
        self.cat_sara = Categorie.objects.create(utilisateur=self.sara, nom='Alimentation')
        self.cat_ali = Categorie.objects.create(utilisateur=self.ali, nom='Transport')
        self.client.force_authenticate(self.sara)  # on agit en tant que sara

    def creer_depense(self, **modifs):
        donnees = {'categorie': self.cat_sara.id, 'montant': '50.00', 'date': '2026-12-05'}
        return self.client.post('/api/depenses/', {**donnees, **modifs}, format='json')

    def test_authentification_obligatoire(self):
        self.client.force_authenticate(None)
        for url in ('/api/categories/', '/api/depenses/', '/api/budgets/'):
            self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_creation_assigne_utilisateur(self):
        reponse = self.creer_depense(description='Courses')
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reponse.data['categorie_nom'], 'Alimentation')
        self.assertEqual(Depense.objects.get().utilisateur, self.sara)

    def test_montant_doit_etre_positif(self):
        for montant in ('0', '-5'):
            reponse = self.creer_depense(montant=montant)
            self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('montant', reponse.data)

    def test_categorie_d_un_autre_utilisateur_refusee(self):
        reponse = self.creer_depense(categorie=self.cat_ali.id)
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('categorie', reponse.data)
        reponse = self.client.post(
            '/api/budgets/',
            {'categorie': self.cat_ali.id, 'montant': '100', 'mois': '2026-12-01'},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)

    def test_filtres_et_recherche(self):
        autre_cat = Categorie.objects.create(utilisateur=self.sara, nom='Loisirs')
        self.creer_depense(date='2026-11-20', description='Courses marché')
        self.creer_depense(date='2026-12-10', description='Courses supermarché')
        self.creer_depense(date='2026-12-15', categorie=autre_cat.id, description='Cinéma')

        def compter(params):
            return self.client.get('/api/depenses/', params).data['count']

        self.assertEqual(compter({'categorie': autre_cat.id}), 1)
        self.assertEqual(compter({'date_debut': '2026-12-01'}), 2)
        self.assertEqual(compter({'date_fin': '2026-11-30'}), 1)
        self.assertEqual(compter({'date_debut': '2026-12-01', 'date_fin': '2026-12-12'}), 1)
        self.assertEqual(compter({'search': 'courses'}), 2)
        reponse = self.client.get('/api/depenses/', {'date_debut': '01/12/2026'})
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pagination_par_10(self):
        for _ in range(12):
            self.creer_depense()
        page1 = self.client.get('/api/depenses/').data
        self.assertEqual((page1['count'], len(page1['results'])), (12, 10))
        page2 = self.client.get('/api/depenses/', {'page': 2}).data
        self.assertEqual(len(page2['results']), 2)

    def test_categorie_nom_en_double_refuse(self):
        reponse = self.client.post('/api/categories/', {'nom': 'alimentation'}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        # Le même nom chez un autre utilisateur ne pose pas de problème
        reponse = self.client.post('/api/categories/', {'nom': 'Transport'}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)

    def test_suppression_categorie_avec_depenses_refusee(self):
        self.creer_depense()
        reponse = self.client.delete(f'/api/categories/{self.cat_sara.id}/')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)

    def test_supprimer_un_utilisateur_supprime_toutes_ses_donnees(self):
        self.creer_depense()
        Budget.objects.create(utilisateur=self.sara, categorie=self.cat_sara, montant=100, mois=date(2026, 12, 1))
        self.sara.delete()  # ex : depuis l'admin Django
        self.assertFalse(Depense.objects.filter(utilisateur_id=self.sara.id).exists())
        self.assertFalse(Categorie.objects.filter(utilisateur_id=self.sara.id).exists())
        self.assertFalse(Budget.objects.filter(utilisateur_id=self.sara.id).exists())
        self.assertTrue(Categorie.objects.filter(pk=self.cat_ali.pk).exists())  # ali n'est pas touché

    def test_nb_depenses_par_categorie(self):
        self.creer_depense()
        self.creer_depense()
        Depense.objects.create(utilisateur=self.ali, categorie=self.cat_ali, montant=5)
        self.assertEqual(self.client.get('/api/categories/').data[0]['nb_depenses'], 2)
        # À la création, la nouvelle catégorie a 0 dépense
        reponse = self.client.post('/api/categories/', {'nom': 'Loisirs'}, format='json')
        self.assertEqual(reponse.data['nb_depenses'], 0)
        # Suppression d'une catégorie vide : autorisée
        reponse = self.client.delete(f"/api/categories/{reponse.data['id']}/")
        self.assertEqual(reponse.status_code, status.HTTP_204_NO_CONTENT)

    def test_budget_global_et_doublon(self):
        # Budget global (sans catégorie) ; le jour est ramené au 1er du mois
        reponse = self.client.post(
            '/api/budgets/', {'montant': '3000', 'mois': '2026-12-17'}, format='json'
        )
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reponse.data['mois'], '2026-12-01')
        # Deuxième budget global pour le même mois : refusé
        reponse = self.client.post(
            '/api/budgets/', {'montant': '2000', 'mois': '2026-12-05'}, format='json'
        )
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)


class DepenseCrudTests(APITestCase):
    """CRUD complet d'une dépense : créer, lire, modifier, supprimer."""

    def setUp(self):
        self.sara = User.objects.create_user('sara', password='x')
        self.alim = Categorie.objects.create(utilisateur=self.sara, nom='Alimentation', couleur='#22c55e')
        self.transport = Categorie.objects.create(utilisateur=self.sara, nom='Transport')
        self.client.force_authenticate(self.sara)
        reponse = self.client.post(
            '/api/depenses/',
            {'categorie': self.alim.id, 'montant': '120.00', 'date': '2026-12-05', 'description': 'Courses'},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.url = f"/api/depenses/{reponse.data['id']}/"

    def test_lire(self):
        reponse = self.client.get(self.url)
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        self.assertEqual(reponse.data['montant'], '120.00')
        self.assertEqual(reponse.data['description'], 'Courses')
        self.assertEqual(reponse.data['categorie_nom'], 'Alimentation')
        self.assertEqual(reponse.data['categorie_couleur'], '#22c55e')
        self.assertNotIn('utilisateur', reponse.data)  # jamais exposé

    def test_modifier_completement_put(self):
        reponse = self.client.put(
            self.url,
            {'categorie': self.transport.id, 'montant': '35.00', 'date': '2026-12-06', 'description': 'Taxi'},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        depense = Depense.objects.get()
        self.assertEqual(
            (depense.categorie, str(depense.montant), str(depense.date), depense.description),
            (self.transport, '35.00', '2026-12-06', 'Taxi'),
        )

    def test_modifier_partiellement_patch(self):
        reponse = self.client.patch(self.url, {'montant': '99.90'}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        depense = Depense.objects.get()
        self.assertEqual(str(depense.montant), '99.90')
        self.assertEqual(depense.description, 'Courses')  # le reste n'a pas changé

    def test_modifier_avec_montant_invalide(self):
        reponse = self.client.patch(self.url, {'montant': '-10'}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(str(Depense.objects.get().montant), '120.00')

    def test_supprimer(self):
        self.assertEqual(self.client.delete(self.url).status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Depense.objects.exists())
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_404_NOT_FOUND)

    def test_liste_triee_plus_recente_d_abord(self):
        for jour in ('2026-12-01', '2026-12-20', '2026-11-30'):
            self.client.post(
                '/api/depenses/', {'categorie': self.alim.id, 'montant': '1', 'date': jour}, format='json'
            )
        dates = [d['date'] for d in self.client.get('/api/depenses/').data['results']]
        self.assertEqual(dates, ['2026-12-20', '2026-12-05', '2026-12-01', '2026-11-30'])

    def test_date_par_defaut_aujourd_hui(self):
        reponse = self.client.post(
            '/api/depenses/', {'categorie': self.alim.id, 'montant': '5'}, format='json'
        )
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reponse.data['date'], date.today().isoformat())


class IsolationTests(APITestCase):
    """Un utilisateur ne peut ni voir ni modifier les données d'un autre."""

    def setUp(self):
        self.sara = User.objects.create_user('sara', password='x')
        self.ali = User.objects.create_user('ali', password='x')
        self.cat_sara = Categorie.objects.create(utilisateur=self.sara, nom='Alimentation')
        self.cat_ali = Categorie.objects.create(utilisateur=self.ali, nom='Transport')
        self.dep_sara = Depense.objects.create(utilisateur=self.sara, categorie=self.cat_sara, montant=10)
        self.dep_ali = Depense.objects.create(utilisateur=self.ali, categorie=self.cat_ali, montant=20)
        self.budget_ali = Budget.objects.create(
            utilisateur=self.ali, categorie=self.cat_ali, montant=500, mois=date(2026, 12, 1)
        )
        self.client.force_authenticate(self.sara)  # on agit en tant que sara

    def test_listes_ne_contiennent_que_ses_donnees(self):
        depenses = self.client.get('/api/depenses/').data['results']
        self.assertEqual([d['id'] for d in depenses], [self.dep_sara.id])
        categories = self.client.get('/api/categories/').data
        self.assertEqual([c['id'] for c in categories], [self.cat_sara.id])
        self.assertEqual(self.client.get('/api/budgets/').data, [])

    def test_donnees_d_un_autre_introuvables(self):
        urls = (
            f'/api/depenses/{self.dep_ali.id}/',
            f'/api/categories/{self.cat_ali.id}/',
            f'/api/budgets/{self.budget_ali.id}/',
        )
        for url in urls:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)
                self.assertEqual(
                    self.client.patch(url, {'montant': '1', 'nom': 'Pirate'}, format='json').status_code,
                    status.HTTP_404_NOT_FOUND,
                )
                self.assertEqual(self.client.delete(url).status_code, status.HTTP_404_NOT_FOUND)

        # Rien n'a été modifié ni supprimé chez ali
        self.dep_ali.refresh_from_db()
        self.cat_ali.refresh_from_db()
        self.budget_ali.refresh_from_db()
        self.assertEqual(self.dep_ali.montant, 20)
        self.assertEqual(self.cat_ali.nom, 'Transport')
        self.assertEqual(self.budget_ali.montant, 500)

    def test_put_sur_la_depense_d_un_autre(self):
        reponse = self.client.put(
            f'/api/depenses/{self.dep_ali.id}/',
            {'categorie': self.cat_sara.id, 'montant': '1', 'date': '2026-12-01'},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_404_NOT_FOUND)
        self.dep_ali.refresh_from_db()
        self.assertEqual(self.dep_ali.utilisateur, self.ali)

    def test_impossible_de_creer_au_nom_d_un_autre(self):
        # Le champ "utilisateur" envoyé par le client est ignoré
        reponse = self.client.post(
            '/api/depenses/',
            {'categorie': self.cat_sara.id, 'montant': '5', 'utilisateur': self.ali.id},
            format='json',
        )
        self.assertEqual(reponse.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Depense.objects.get(pk=reponse.data['id']).utilisateur, self.sara)

    def test_impossible_de_deplacer_sa_depense_vers_une_categorie_d_un_autre(self):
        reponse = self.client.patch(
            f'/api/depenses/{self.dep_sara.id}/', {'categorie': self.cat_ali.id}, format='json'
        )
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.dep_sara.refresh_from_db()
        self.assertEqual(self.dep_sara.categorie, self.cat_sara)

    def test_filtre_sur_la_categorie_d_un_autre_ne_renvoie_rien(self):
        reponse = self.client.get('/api/depenses/', {'categorie': self.cat_ali.id})
        self.assertEqual(reponse.data['count'], 0)

    def test_stats_ignorent_les_donnees_d_un_autre(self):
        self.dep_sara.date = self.dep_ali.date = date(2026, 12, 5)
        self.dep_sara.save()
        self.dep_ali.save()
        resume = self.client.get('/api/stats/resume/', {'mois': '2026-12'}).data
        self.assertEqual((resume['total_mois'], resume['nombre_depenses']), (10, 1))
        par_cat = self.client.get('/api/stats/par-categorie/', {'mois': '2026-12'}).data
        self.assertEqual([c['nom'] for c in par_cat], ['Alimentation'])
        # Le budget d'ali n'apparaît pas dans le suivi des budgets de sara
        self.assertEqual(self.client.get('/api/stats/budgets/', {'mois': '2026-12'}).data, [])


class StatsTests(APITestCase):
    """Tests des statistiques (/api/stats/...)."""

    def setUp(self):
        self.sara = User.objects.create_user('sara', password='x')
        self.ali = User.objects.create_user('ali', password='x')
        self.alim = Categorie.objects.create(utilisateur=self.sara, nom='Alimentation', couleur='#22c55e')
        self.transport = Categorie.objects.create(utilisateur=self.sara, nom='Transport', couleur='#3b82f6')
        self.loisirs = Categorie.objects.create(utilisateur=self.sara, nom='Loisirs')
        cat_ali = Categorie.objects.create(utilisateur=self.ali, nom='Alimentation')

        def depense(cat, montant, jour, user=self.sara):
            Depense.objects.create(utilisateur=user, categorie=cat, montant=montant, date=jour)

        # Novembre 2026 : 400 DH
        depense(self.alim, 400, date(2026, 11, 15))
        # Décembre 2026 : 300 + 200 + 100 = 600 DH (dont le 1er et le 31 pour tester les bornes)
        depense(self.alim, 300, date(2026, 12, 1))
        depense(self.transport, 200, date(2026, 12, 20))
        depense(self.alim, 100, date(2026, 12, 31))
        # Janvier 2027 et dépense d'ali : ne doivent jamais compter pour décembre
        depense(self.alim, 999, date(2027, 1, 1))
        depense(cat_ali, 5000, date(2026, 12, 10), user=self.ali)

        self.client.force_authenticate(self.sara)

    def test_authentification_obligatoire(self):
        self.client.force_authenticate(None)
        for nom in ('resume', 'par-categorie', 'evolution', 'budgets'):
            reponse = self.client.get(f'/api/stats/{nom}/')
            self.assertEqual(reponse.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_mois_invalide(self):
        for valeur in ('2026-13', 'decembre', '12-2026'):
            reponse = self.client.get('/api/stats/resume/', {'mois': valeur})
            self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST, valeur)

    def test_resume(self):
        data = self.client.get('/api/stats/resume/', {'mois': '2026-12'}).data
        self.assertEqual(data['total_mois'], 600)
        self.assertEqual(data['total_mois_precedent'], 400)
        self.assertEqual(data['evolution_pourcentage'], 50.0)  # (600 - 400) / 400
        self.assertEqual(data['nombre_depenses'], 3)

    def test_resume_sans_mois_precedent(self):
        # Octobre : aucune dépense en septembre -> évolution non calculable (None)
        Depense.objects.create(utilisateur=self.sara, categorie=self.alim, montant=10, date=date(2026, 10, 3))
        data = self.client.get('/api/stats/resume/', {'mois': '2026-10'}).data
        self.assertEqual(data['total_mois_precedent'], 0)
        self.assertIsNone(data['evolution_pourcentage'])

    def test_par_categorie(self):
        data = self.client.get('/api/stats/par-categorie/', {'mois': '2026-12'}).data
        self.assertEqual(
            [(l['nom'], l['couleur'], l['montant'], l['pourcentage']) for l in data],
            [('Alimentation', '#22c55e', 400, 66.7), ('Transport', '#3b82f6', 200, 33.3)],
        )

    def test_evolution_6_mois(self):
        Depense.objects.all().delete()  # on repart de zéro, dates relatives à aujourd'hui
        mois_courant = date.today().replace(day=1)
        il_y_a_2_mois = decaler_mois(mois_courant, -2)
        Depense.objects.create(utilisateur=self.sara, categorie=self.alim, montant=75, date=il_y_a_2_mois)
        Depense.objects.create(utilisateur=self.sara, categorie=self.alim, montant=25, date=mois_courant)
        # Trop ancienne : hors des 6 derniers mois
        Depense.objects.create(
            utilisateur=self.sara, categorie=self.alim, montant=1, date=decaler_mois(mois_courant, -6)
        )

        data = self.client.get('/api/stats/evolution/').data
        self.assertEqual(len(data), 6)
        self.assertEqual(data[0]['mois'], f'{decaler_mois(mois_courant, -5):%Y-%m}')
        self.assertEqual(data[-1]['mois'], f'{mois_courant:%Y-%m}')
        totaux = [m['total'] for m in data]
        self.assertEqual(totaux, [0, 0, 0, 75, 0, 25])

    def test_evolution_avec_mois_choisi(self):
        # Fin en décembre 2026 : de juillet à décembre (400 en nov., 600 en déc.)
        data = self.client.get('/api/stats/evolution/', {'mois': '2026-12'}).data
        self.assertEqual([m['mois'] for m in data][0], '2026-07')
        self.assertEqual([m['total'] for m in data], [0, 0, 0, 0, 400, 600])
        self.assertEqual(data[-1]['libelle'], 'déc. 2026')

    def test_budgets_statuts(self):
        mois = date(2026, 12, 1)
        Budget.objects.create(utilisateur=self.sara, categorie=None, montant=1000, mois=mois)            # 600/1000
        Budget.objects.create(utilisateur=self.sara, categorie=self.alim, montant=350, mois=mois)       # 400/350
        Budget.objects.create(utilisateur=self.sara, categorie=self.transport, montant=250, mois=mois)  # 200/250
        Budget.objects.create(utilisateur=self.sara, categorie=self.loisirs, montant=100, mois=mois)    # 0/100
        Budget.objects.create(utilisateur=self.sara, categorie=self.alim, montant=50, mois=date(2026, 11, 1))

        data = self.client.get('/api/stats/budgets/', {'mois': '2026-12'}).data
        self.assertEqual(
            [(b['categorie_nom'], b['prevu'], b['depense'], b['restant'], b['pourcentage'], b['statut'])
             for b in data],
            [
                ('Global', 1000, 600, 400, 60.0, 'ok'),
                ('Alimentation', 350, 400, -50, 114.3, 'depasse'),
                ('Loisirs', 100, 0, 100, 0.0, 'ok'),
                ('Transport', 250, 200, 50, 80.0, 'attention'),
            ],
        )

    def test_budget_exactement_100_pourcent(self):
        Budget.objects.create(utilisateur=self.sara, categorie=self.transport, montant=200, mois=date(2026, 12, 1))
        data = self.client.get('/api/stats/budgets/', {'mois': '2026-12'}).data
        self.assertEqual((data[0]['pourcentage'], data[0]['statut']), (100.0, 'attention'))


BOM = chr(0xFEFF)  # marque d'encodage UTF-8 au début du CSV


class ExportCsvTests(APITestCase):
    """Export CSV des dépenses (/api/depenses/export/)."""

    def setUp(self):
        self.sara = User.objects.create_user('sara', password='x')
        ali = User.objects.create_user('ali', password='x')
        self.alim = Categorie.objects.create(utilisateur=self.sara, nom='Alimentation')
        self.sante = Categorie.objects.create(utilisateur=self.sara, nom='Santé')
        cat_ali = Categorie.objects.create(utilisateur=ali, nom='Secret')
        Depense.objects.create(utilisateur=self.sara, categorie=self.alim, montant='120.50',
                               date=date(2026, 12, 5), description='Courses; marché "bio"')
        Depense.objects.create(utilisateur=self.sara, categorie=self.sante, montant='80',
                               date=date(2026, 11, 20), description='Pharmacie')
        Depense.objects.create(utilisateur=ali, categorie=cat_ali, montant='999', date=date(2026, 12, 5))
        self.client.force_authenticate(self.sara)

    def lire(self, params=None):
        reponse = self.client.get('/api/depenses/export/', params or {})
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        return reponse, reponse.content.decode('utf-8')

    def test_format_du_fichier(self):
        reponse, texte = self.lire()
        self.assertIn('text/csv', reponse['Content-Type'])
        self.assertIn('attachment; filename="depenses_', reponse['Content-Disposition'])
        self.assertTrue(texte.startswith(BOM))  # pour Excel
        lignes = texte.lstrip(BOM).splitlines()
        self.assertEqual(lignes[0], 'Date;Catégorie;Description;Montant (DH)')
        # Le ";" et les guillemets de la description sont correctement échappés
        self.assertEqual(lignes[1], '05/12/2026;Alimentation;"Courses; marché ""bio""";120,50')
        self.assertEqual(lignes[2], '20/11/2026;Santé;Pharmacie;80,00')
        self.assertEqual(lignes[-1], ';;Total;200,50')
        self.assertNotIn('Secret', texte)  # jamais les données d'un autre utilisateur

    def test_export_respecte_les_filtres(self):
        _, texte = self.lire({'date_debut': '2026-12-01'})
        self.assertIn('Courses', texte)
        self.assertNotIn('Pharmacie', texte)
        _, texte = self.lire({'categorie': self.sante.id})
        self.assertIn('Pharmacie', texte)
        self.assertNotIn('Courses', texte)
        _, texte = self.lire({'search': 'pharma'})
        self.assertIn(';;Total;80,00', texte)

    def test_export_sans_connexion_refuse(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/depenses/export/').status_code, status.HTTP_401_UNAUTHORIZED)


class ProfilTests(APITestCase):
    """Modification de l'email et du mot de passe."""

    mot_de_passe = 'AncienMdp!2026'

    def setUp(self):
        self.sara = User.objects.create_user('sara', email='sara@exemple.com', password=self.mot_de_passe)
        User.objects.create_user('ali', email='ali@exemple.com', password='x')
        self.client.force_authenticate(self.sara)

    def test_modifier_email(self):
        reponse = self.client.patch('/api/auth/me/', {'email': 'Sara.Nouveau@Exemple.com'}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        self.sara.refresh_from_db()
        self.assertEqual(self.sara.email, 'sara.nouveau@exemple.com')

    def test_garder_son_propre_email(self):
        reponse = self.client.patch('/api/auth/me/', {'email': 'SARA@exemple.com'}, format='json')
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)

    def test_email_invalide_ou_deja_pris(self):
        for email in ('pas-un-email', 'ALI@exemple.com', ''):
            reponse = self.client.patch('/api/auth/me/', {'email': email}, format='json')
            self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST, email)
            self.assertIn('email', reponse.data)

    def test_username_non_modifiable(self):
        self.client.patch('/api/auth/me/', {'username': 'pirate'}, format='json')
        self.sara.refresh_from_db()
        self.assertEqual(self.sara.username, 'sara')

    def changer(self, ancien, nouveau):
        return self.client.post(
            '/api/auth/change-password/',
            {'ancien_mot_de_passe': ancien, 'nouveau_mot_de_passe': nouveau},
            format='json',
        )

    def connexion(self, mot_de_passe):
        return self.client.post(
            '/api/auth/login/', {'username': 'sara', 'password': mot_de_passe}, format='json'
        ).status_code

    def test_changer_mot_de_passe(self):
        reponse = self.changer(self.mot_de_passe, 'NouveauMdp!2027')
        self.assertEqual(reponse.status_code, status.HTTP_200_OK)
        # Le nouveau mot de passe fonctionne, l'ancien non
        self.client.force_authenticate(None)
        self.assertEqual(self.connexion('NouveauMdp!2027'), status.HTTP_200_OK)
        self.assertEqual(self.connexion(self.mot_de_passe), status.HTTP_401_UNAUTHORIZED)

    def test_ancien_mot_de_passe_incorrect(self):
        reponse = self.changer('faux', 'NouveauMdp!2027')
        self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('ancien_mot_de_passe', reponse.data)

    def test_nouveau_mot_de_passe_faible_ou_identique(self):
        for nouveau in ('123', self.mot_de_passe):
            reponse = self.changer(self.mot_de_passe, nouveau)
            self.assertEqual(reponse.status_code, status.HTTP_400_BAD_REQUEST, nouveau)
            self.assertIn('nouveau_mot_de_passe', reponse.data)
        self.sara.refresh_from_db()
        self.assertTrue(self.sara.check_password(self.mot_de_passe))  # inchangé


class SeedDemoTests(APITestCase):
    """Commande python manage.py seed_demo."""

    def lancer(self, *args):
        sortie = StringIO()
        call_command('seed_demo', *args, stdout=sortie)
        return sortie.getvalue()

    def test_cree_compte_et_donnees(self):
        sortie = self.lancer('--password', 'DemoMdp!2026')
        demo = User.objects.get(username='demo')
        self.assertTrue(demo.check_password('DemoMdp!2026'))
        self.assertEqual(Categorie.objects.filter(utilisateur=demo).count(), 7)
        depenses = Depense.objects.filter(utilisateur=demo)
        self.assertGreater(depenses.count(), 60)
        # 3 mois couverts, rien dans le futur, montants > 0
        self.assertEqual(len({d.date.replace(day=1) for d in depenses}), 3)
        self.assertTrue(all(d.date <= date.today() and d.montant > 0 for d in depenses))
        self.assertTrue(Budget.objects.filter(utilisateur=demo).exists())
        self.assertNotIn('DemoMdp', sortie)  # un mot de passe fourni n'est pas réaffiché

    def test_budgets_du_mois_avec_statuts_varies(self):
        self.lancer('--password', 'DemoMdp!2026')
        self.client.force_authenticate(User.objects.get(username='demo'))
        budgets = {b['categorie_nom']: b for b in self.client.get('/api/stats/budgets/').data}
        if date.today().day >= 5:  # en tout début de mois, trop peu de dépenses pour viser un statut
            self.assertEqual(budgets['Transport']['statut'], 'attention')
            self.assertEqual(budgets['Loisirs']['statut'], 'depasse')

    def test_relancer_remplace_les_donnees(self):
        self.lancer('--password', 'DemoMdp!2026')
        nb = Depense.objects.count()
        self.lancer('--password', 'DemoMdp!2026')
        self.assertEqual(User.objects.filter(username='demo').count(), 1)
        self.assertEqual(Depense.objects.count(), nb)  # mêmes données (graine fixe), pas de doublons

    def test_mot_de_passe_genere_et_affiche(self):
        sortie = self.lancer()
        mdp = sortie.split('Mot de passe (généré) : ')[1].split()[0]
        self.assertTrue(User.objects.get(username='demo').check_password(mdp))

    def test_refuse_de_toucher_un_admin(self):
        User.objects.create_superuser('demo', password='x')
        with self.assertRaises(CommandError):
            self.lancer('--password', 'DemoMdp!2026')
        self.assertTrue(User.objects.get(username='demo').is_superuser)


class InfrastructureTests(APITestCase):
    """Endpoints techniques utilisés par Kubernetes et Prometheus."""

    def test_health_ok_quand_la_base_repond(self):
        reponse = self.client.get('/health/')
        self.assertEqual(reponse.status_code, 200)
        self.assertEqual(reponse.json(), {'status': 'ok', 'database': 'ok'})

    def test_health_503_quand_la_base_est_injoignable(self):
        # On simule une panne MySQL : la création du curseur lève une erreur
        with mock.patch('config.sante.connection') as connexion:
            connexion.cursor.side_effect = OperationalError('MySQL injoignable')
            with self.assertLogs('config.sante', level='ERROR'):
                reponse = self.client.get('/health/')
        self.assertEqual(reponse.status_code, 503)
        self.assertEqual(reponse.json()['database'], 'injoignable')

    def test_health_live_ne_depend_pas_de_la_base(self):
        with mock.patch('config.sante.connection') as connexion:
            connexion.cursor.side_effect = OperationalError('MySQL injoignable')
            reponse = self.client.get('/health/live/')
        self.assertEqual(reponse.status_code, 200)

    def test_health_sans_jeton_et_get_uniquement(self):
        # Pas d'authentification (les sondes n'envoient pas de jeton)…
        self.assertEqual(self.client.get('/health/').status_code, 200)
        # … mais seules les lectures sont acceptées
        self.assertEqual(self.client.post('/health/').status_code, 405)

    def test_metrics_expose_les_compteurs_prometheus(self):
        self.client.get('/health/')
        reponse = self.client.get('/metrics')
        self.assertEqual(reponse.status_code, 200)
        contenu = reponse.content.decode()
        self.assertIn('django_http_requests_total_by_method_total', contenu)
        self.assertIn('django_db_execute_total', contenu)  # moteur MySQL instrumenté

    def test_lecture_des_variables_d_environnement(self):
        from config.settings import env_bool, env_liste

        with mock.patch.dict('os.environ', {'X_BOOL': 'True', 'X_LISTE': ' a.com, ,b.com '}):
            self.assertTrue(env_bool('X_BOOL'))
            self.assertEqual(env_liste('X_LISTE'), ['a.com', 'b.com'])
        self.assertFalse(env_bool('X_ABSENTE'))  # absent => valeur par défaut
        self.assertEqual(env_liste('X_ABSENTE', 'x,y'), ['x', 'y'])
