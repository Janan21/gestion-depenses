"""
Endpoints de statistiques (/api/stats/...).
Tous les calculs portent uniquement sur les données de l'utilisateur connecté.
Les montants sont renvoyés en nombres (DH), directement utilisables par recharts.
"""
from datetime import date
from decimal import Decimal

from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Budget, Depense

MOIS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
           'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']


# ---------------------------------------------------------------------------
# Fonctions utilitaires
# ---------------------------------------------------------------------------

def lire_mois(request):
    """Lit ?mois=AAAA-MM ; renvoie le 1er jour du mois (mois courant si absent)."""
    valeur = request.query_params.get('mois')
    if not valeur:
        return date.today().replace(day=1)
    try:
        annee, mois = valeur.split('-')
        return date(int(annee), int(mois), 1)
    except ValueError:
        raise ValidationError({'mois': 'Mois invalide, format attendu : AAAA-MM.'})


def decaler_mois(premier_jour, n):
    """Avance (n > 0) ou recule (n < 0) de n mois. Ex : (2026-01-01, -1) -> 2025-12-01."""
    total = premier_jour.year * 12 + (premier_jour.month - 1) + n
    return date(total // 12, total % 12 + 1, 1)


def depenses_du_mois(user, premier_jour):
    """Dépenses de l'utilisateur entre le 1er du mois (inclus) et le 1er du mois suivant (exclu)."""
    return Depense.objects.filter(
        utilisateur=user,
        date__gte=premier_jour,
        date__lt=decaler_mois(premier_jour, 1),
    )


def total(queryset):
    """Somme des montants (0 si aucune dépense)."""
    return queryset.aggregate(s=Sum('montant'))['s'] or Decimal('0')


def pourcentage(partie, tout):
    """partie / tout en %, arrondi à 1 décimale (None si tout = 0)."""
    if not tout:
        return None
    return round(float(partie / tout * 100), 1)


def dh(montant):
    """Decimal -> nombre arrondi à 2 décimales pour la réponse JSON."""
    return round(float(montant), 2)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def resume(request):
    """GET /api/stats/resume/?mois=AAAA-MM : chiffres clés du mois."""
    mois = lire_mois(request)
    precedent = decaler_mois(mois, -1)

    stats_mois = depenses_du_mois(request.user, mois).aggregate(
        total=Sum('montant'), nombre=Count('id')
    )
    total_mois = stats_mois['total'] or Decimal('0')
    total_precedent = total(depenses_du_mois(request.user, precedent))

    # Évolution par rapport au mois précédent (None si le mois précédent est à 0)
    evolution = pourcentage(total_mois - total_precedent, total_precedent)

    return Response({
        'mois': f'{mois:%Y-%m}',
        'total_mois': dh(total_mois),
        'total_mois_precedent': dh(total_precedent),
        'evolution_pourcentage': evolution,
        'nombre_depenses': stats_mois['nombre'],
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def par_categorie(request):
    """GET /api/stats/par-categorie/?mois=AAAA-MM : répartition du mois par catégorie."""
    mois = lire_mois(request)
    lignes = (
        depenses_du_mois(request.user, mois)
        .values('categorie_id', 'categorie__nom', 'categorie__couleur')  # regroupe par catégorie
        .annotate(montant=Sum('montant'))
        .order_by('-montant')  # la plus grosse catégorie d'abord
    )
    total_mois = sum((l['montant'] for l in lignes), Decimal('0'))

    return Response([
        {
            'categorie_id': l['categorie_id'],
            'nom': l['categorie__nom'],
            'couleur': l['categorie__couleur'],
            'montant': dh(l['montant']),
            'pourcentage': pourcentage(l['montant'], total_mois),
        }
        for l in lignes
    ])


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def evolution(request):
    """
    GET /api/stats/evolution/?mois=AAAA-MM : total par mois sur 6 mois,
    du mois indiqué (inclus) aux 5 mois précédents. Sans ?mois : le mois courant.
    """
    mois_courant = lire_mois(request)
    debut = decaler_mois(mois_courant, -5)

    # Une seule requête SQL : somme des dépenses groupée par mois
    totaux = (
        Depense.objects.filter(
            utilisateur=request.user,
            date__gte=debut,
            date__lt=decaler_mois(mois_courant, 1),
        )
        .annotate(m=TruncMonth('date'))
        .values('m')
        .annotate(total=Sum('montant'))
    )
    par_mois = {t['m']: t['total'] for t in totaux}

    # On renvoie les 6 mois, même ceux sans dépense (total = 0)
    resultat = []
    for i in range(6):
        m = decaler_mois(debut, i)
        resultat.append({
            'mois': f'{m:%Y-%m}',
            'libelle': f'{MOIS_FR[m.month - 1]} {m.year}',  # ex : "déc. 2026"
            'total': dh(par_mois.get(m, Decimal('0'))),
        })
    return Response(resultat)


def statut_budget(pct):
    """ok : < 80 % ; attention : 80 à 100 % ; depasse : > 100 %."""
    if pct > 100:
        return 'depasse'
    if pct >= 80:
        return 'attention'
    return 'ok'


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def budgets(request):
    """GET /api/stats/budgets/?mois=AAAA-MM : suivi de chaque budget du mois."""
    mois = lire_mois(request)
    depenses = depenses_du_mois(request.user, mois)

    # Total dépensé par catégorie ce mois-ci (une seule requête)
    par_categorie = dict(
        depenses.values_list('categorie_id').annotate(s=Sum('montant'))
    )
    total_mois = sum(par_categorie.values(), Decimal('0'))

    resultat = []
    budgets_du_mois = Budget.objects.filter(utilisateur=request.user, mois=mois).select_related('categorie')
    for b in budgets_du_mois:
        # Budget global : toutes les dépenses du mois ; sinon celles de sa catégorie
        if b.categorie_id is None:
            depense = total_mois
        else:
            depense = par_categorie.get(b.categorie_id, Decimal('0'))
        pct = pourcentage(depense, b.montant)  # b.montant > 0, donc jamais None
        resultat.append({
            'budget_id': b.id,
            'categorie_id': b.categorie_id,
            'categorie_nom': b.categorie.nom if b.categorie else 'Global',
            'couleur': b.categorie.couleur if b.categorie else None,
            'prevu': dh(b.montant),
            'depense': dh(depense),
            'restant': dh(b.montant - depense),  # négatif si le budget est dépassé
            'pourcentage': pct,
            'statut': statut_budget(pct),
        })

    # Budget global en premier, puis les catégories par ordre alphabétique
    resultat.sort(key=lambda r: (r['categorie_id'] is not None, r['categorie_nom']))
    return Response(resultat)
