"""
Crée un utilisateur de démonstration avec 3 mois de dépenses réalistes en DH.

    python manage.py seed_demo                      # mot de passe généré et affiché
    python manage.py seed_demo --password MonMdp!   # mot de passe choisi
    (ou variable d'environnement DEMO_PASSWORD)

Relancer la commande supprime puis recrée les données du compte de démo.
"""
import os
import random
import secrets
from datetime import date, timedelta
from decimal import ROUND_CEILING, ROUND_FLOOR, Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from depenses.models import Budget, Categorie, Depense
from depenses.serializers import CATEGORIES_PAR_DEFAUT
from depenses.stats import decaler_mois

# ---------------------------------------------------------------------------
# Dépenses types : (catégorie, description, montant min, montant max)
# ---------------------------------------------------------------------------
QUOTIDIEN = [  # plusieurs fois par semaine
    ('Alimentation', 'Courses au supermarché', 180, 650),
    ('Alimentation', 'Marché : fruits et légumes', 60, 180),
    ('Alimentation', 'Boulangerie', 8, 35),
    ('Alimentation', 'Épicerie du quartier', 20, 90),
    ('Transport', 'Petit taxi', 10, 35),
    ('Transport', 'Tramway', 6, 14),
    ('Loisirs', 'Café en terrasse', 12, 35),
]
OCCASIONNEL = [  # quelques fois par mois
    ('Transport', 'Plein de carburant', 300, 550),
    ('Transport', 'Grand taxi', 25, 60),
    ('Loisirs', 'Restaurant', 120, 380),
    ('Loisirs', 'Cinéma', 50, 90),
    ('Loisirs', 'Sortie entre amis', 80, 250),
    ('Santé', 'Pharmacie', 45, 260),
    ('Autres', 'Vêtements', 150, 600),
    ('Autres', 'Cadeau', 100, 400),
    ('Éducation', 'Livres et fournitures', 60, 250),
]
MENSUEL = [  # une fois par mois : (catégorie, description, jour, min, max)
    ('Logement', 'Loyer', 1, 3500, 3500),
    ('Logement', 'Facture électricité', 8, 220, 420),
    ('Logement', 'Facture eau', 10, 70, 140),
    ('Logement', 'Internet fibre', 5, 249, 249),
    ('Autres', 'Forfait téléphone', 5, 99, 99),
    ('Éducation', 'Cours d’anglais', 3, 600, 600),
    ('Loisirs', 'Abonnement salle de sport', 2, 250, 250),
]
PONCTUEL = [  # rares
    ('Santé', 'Consultation médecin', 250, 400),
    ('Santé', 'Dentiste', 300, 800),
]


def montant(mini, maxi, rng):
    """Montant aléatoire arrondi (au dirham, ou à 0,50 pour les petits montants)."""
    valeur = rng.uniform(mini, maxi)
    pas = Decimal('0.5') if maxi < 50 else Decimal('1')
    return (Decimal(str(valeur)) / pas).quantize(Decimal('1')) * pas


class Command(BaseCommand):
    help = 'Crée un utilisateur de démo avec 3 mois de dépenses réalistes en DH.'

    def add_arguments(self, parser):
        parser.add_argument('--username', default='demo', help='Nom du compte de démo (défaut : demo)')
        parser.add_argument('--password', help='Mot de passe (sinon DEMO_PASSWORD, sinon généré)')
        parser.add_argument('--graine', type=int, default=2026, help='Graine aléatoire (mêmes données à chaque fois)')

    @transaction.atomic  # tout ou rien : en cas d'erreur, la base n'est pas modifiée
    def handle(self, *args, **options):
        username = options['username']
        mot_de_passe = options['password'] or os.environ.get('DEMO_PASSWORD')
        genere = mot_de_passe is None
        if genere:
            mot_de_passe = secrets.token_urlsafe(9)  # ex : "q3V9xK_2LmPa"

        # Sécurité : on ne supprime jamais un vrai compte administrateur
        existant = User.objects.filter(username=username).first()
        if existant and (existant.is_staff or existant.is_superuser):
            raise CommandError(f'« {username} » est un compte administrateur : choisissez un autre --username.')
        if existant:
            existant.delete()  # supprime aussi ses catégories, dépenses et budgets (CASCADE)
            self.stdout.write(f'Ancien compte « {username} » supprimé.')

        utilisateur = User.objects.create_user(
            username=username, email=f'{username}@demo.local', password=mot_de_passe
        )
        categories = {
            nom: Categorie.objects.create(utilisateur=utilisateur, nom=nom, couleur=couleur)
            for nom, couleur in CATEGORIES_PAR_DEFAUT
        }

        rng = random.Random(options['graine'])
        aujourdhui = date.today()
        mois_courant = aujourdhui.replace(day=1)
        depenses = []

        def ajouter(nom_categorie, description, valeur, jour):
            depenses.append(Depense(
                utilisateur=utilisateur, categorie=categories[nom_categorie],
                montant=valeur, date=jour, description=description,
            ))

        # 3 mois : les 2 mois précédents + le mois en cours (jusqu'à aujourd'hui)
        for decalage in (-2, -1, 0):
            debut = decaler_mois(mois_courant, decalage)
            fin = min(decaler_mois(debut, 1) - timedelta(days=1), aujourdhui)

            for cat, desc, jour, mini, maxi in MENSUEL:
                if debut.replace(day=jour) <= fin:
                    ajouter(cat, desc, montant(mini, maxi, rng), debut.replace(day=jour))

            jour = debut
            while jour <= fin:
                # 0 à 2 petites dépenses par jour, un peu plus le week-end
                nb = rng.choices([0, 1, 2], weights=[3, 4, 2] if jour.weekday() < 5 else [1, 3, 3])[0]
                for cat, desc, mini, maxi in rng.sample(QUOTIDIEN, nb):
                    ajouter(cat, desc, montant(mini, maxi, rng), jour)
                if rng.random() < 0.18:  # environ 5 dépenses occasionnelles par mois
                    cat, desc, mini, maxi = rng.choice(OCCASIONNEL)
                    ajouter(cat, desc, montant(mini, maxi, rng), jour)
                if rng.random() < 0.03:
                    cat, desc, mini, maxi = rng.choice(PONCTUEL)
                    ajouter(cat, desc, montant(mini, maxi, rng), jour)
                jour += timedelta(days=1)

        Depense.objects.bulk_create(depenses)
        self.creer_budgets(utilisateur, categories, mois_courant)

        # Résumé
        self.stdout.write(self.style.SUCCESS(
            f'Compte « {username} » créé : {len(depenses)} dépenses sur 3 mois, '
            f'{Budget.objects.filter(utilisateur=utilisateur).count()} budgets.'
        ))
        self.stdout.write(f'  Nom d’utilisateur : {username}')
        if genere:
            self.stdout.write(f'  Mot de passe (généré) : {mot_de_passe}')
        else:
            self.stdout.write('  Mot de passe : celui fourni')

    def creer_budgets(self, utilisateur, categories, mois_courant):
        """Budgets des 3 mois. Pour le mois en cours, on vise des statuts variés (ok / attention / dépassé)."""

        def depense_du_mois(categorie, mois):
            qs = Depense.objects.filter(
                utilisateur=utilisateur, date__gte=mois, date__lt=decaler_mois(mois, 1)
            )
            if categorie:
                qs = qs.filter(categorie=categorie)
            return sum((d.montant for d in qs), Decimal('0'))

        def arrondi_10(valeur, sens):
            """Arrondi à 10 DH, vers le haut ou vers le bas (pour garder le statut visé)."""
            mode = ROUND_CEILING if sens == 'haut' else ROUND_FLOOR
            return max(Decimal('10'), (Decimal(valeur) / 10).to_integral_value(rounding=mode) * 10)

        for decalage in (-2, -1, 0):
            mois = decaler_mois(mois_courant, decalage)
            Budget.objects.create(utilisateur=utilisateur, categorie=None, montant=Decimal('9000'), mois=mois)
            Budget.objects.create(
                utilisateur=utilisateur, categorie=categories['Alimentation'], montant=Decimal('3000'), mois=mois
            )
            if decalage < 0:
                Budget.objects.create(
                    utilisateur=utilisateur, categorie=categories['Transport'], montant=Decimal('900'), mois=mois
                )
                Budget.objects.create(
                    utilisateur=utilisateur, categorie=categories['Loisirs'], montant=Decimal('1000'), mois=mois
                )
            else:
                # Mois en cours : Transport entre 80 et 88 % (attention), Loisirs à 115 % ou plus (dépassé)
                Budget.objects.create(
                    utilisateur=utilisateur, categorie=categories['Transport'], mois=mois,
                    montant=arrondi_10(depense_du_mois(categories['Transport'], mois) / Decimal('0.88'), 'haut'),
                )
                Budget.objects.create(
                    utilisateur=utilisateur, categorie=categories['Loisirs'], mois=mois,
                    montant=arrondi_10(depense_du_mois(categories['Loisirs'], mois) / Decimal('1.15'), 'bas'),
                )
