import csv
from datetime import date

from django.db.models import Count, RestrictedError
from django.http import HttpResponse
from rest_framework import filters, generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .models import Budget, Categorie, Depense
from .serializers import (
    BudgetSerializer,
    CategorieSerializer,
    ChangerMotDePasseSerializer,
    DepenseSerializer,
    InscriptionSerializer,
    UtilisateurSerializer,
)


# ---------------------------------------------------------------------------
# Authentification
# ---------------------------------------------------------------------------

class InscriptionView(generics.CreateAPIView):
    """POST /api/auth/register/ : crée un compte (accessible sans être connecté)."""

    serializer_class = InscriptionSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []  # pas besoin de jeton pour s'inscrire


class MoiView(generics.RetrieveUpdateAPIView):
    """
    GET   /api/auth/me/ : renvoie l'utilisateur connecté.
    PATCH /api/auth/me/ : modifie son email (le nom d'utilisateur n'est pas modifiable).
    """

    serializer_class = UtilisateurSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'patch', 'head', 'options']  # pas de PUT : on modifie champ par champ

    def get_object(self):
        return self.request.user


class ChangerMotDePasseView(generics.GenericAPIView):
    """POST /api/auth/change-password/ : { ancien_mot_de_passe, nouveau_mot_de_passe }"""

    serializer_class = ChangerMotDePasseSerializer
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['nouveau_mot_de_passe'])  # hache le mot de passe
        request.user.save()
        return Response({'detail': 'Mot de passe modifié.'})


# ---------------------------------------------------------------------------
# Données de l'utilisateur
# ---------------------------------------------------------------------------

class DonneesUtilisateurViewSet(viewsets.ModelViewSet):
    """
    Base commune : chaque utilisateur ne voit et ne modifie QUE ses propres données.
    Les données d'un autre utilisateur renvoient 404 (comme si elles n'existaient pas).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return self.queryset.filter(utilisateur=self.request.user)

    def perform_create(self, serializer):
        # L'utilisateur est assigné automatiquement, il n'est jamais envoyé par le client
        serializer.save(utilisateur=self.request.user)


class CategorieViewSet(DonneesUtilisateurViewSet):
    """CRUD des catégories : /api/categories/"""

    # annotate : compte les dépenses de chaque catégorie en une seule requête SQL
    queryset = Categorie.objects.annotate(nb_depenses=Count('depenses'))
    serializer_class = CategorieSerializer

    def destroy(self, request, *args, **kwargs):
        # Une catégorie qui contient des dépenses ne peut pas être supprimée (on_delete=RESTRICT)
        try:
            return super().destroy(request, *args, **kwargs)
        except RestrictedError:
            return Response(
                {'detail': 'Impossible de supprimer une catégorie qui contient des dépenses.'},
                status=status.HTTP_400_BAD_REQUEST,
            )


class DepensePagination(PageNumberPagination):
    page_size = 10  # 10 dépenses par page (?page=2 pour la suivante)


def lire_date(params, nom):
    """Lit un paramètre de date (AAAA-MM-JJ) dans l'URL ; renvoie None s'il est absent."""
    valeur = params.get(nom)
    if not valeur:
        return None
    try:
        return date.fromisoformat(valeur)
    except ValueError:
        raise ValidationError({nom: 'Date invalide, format attendu : AAAA-MM-JJ.'})


class DepenseViewSet(DonneesUtilisateurViewSet):
    """
    CRUD des dépenses : /api/depenses/
    Filtres possibles dans l'URL :
      ?categorie=3  ?date_debut=2026-12-01  ?date_fin=2026-12-31  ?search=courses
    """

    # select_related : charge la catégorie dans la même requête SQL (plus rapide)
    queryset = Depense.objects.select_related('categorie')
    serializer_class = DepenseSerializer
    pagination_class = DepensePagination
    filter_backends = [filters.SearchFilter]
    search_fields = ['description']  # utilisé par ?search=

    def get_queryset(self):
        qs = super().get_queryset()  # déjà filtré sur l'utilisateur connecté
        params = self.request.query_params

        categorie = params.get('categorie')
        if categorie:
            if not categorie.isdigit():
                raise ValidationError({'categorie': 'Identifiant de catégorie invalide.'})
            qs = qs.filter(categorie_id=categorie)

        date_debut = lire_date(params, 'date_debut')
        if date_debut:
            qs = qs.filter(date__gte=date_debut)

        date_fin = lire_date(params, 'date_fin')
        if date_fin:
            qs = qs.filter(date__lte=date_fin)

        return qs

    @action(detail=False, methods=['get'], url_path='export')
    def export(self, request):
        """
        GET /api/depenses/export/ : fichier CSV des dépenses, avec les mêmes filtres que la liste
        (catégorie, dates, recherche), sans pagination.
        Format prévu pour Excel en français : séparateur ";" et virgule décimale.
        """
        depenses = self.filter_queryset(self.get_queryset())  # filtres + recherche

        reponse = HttpResponse(content_type='text/csv; charset=utf-8')
        reponse['Content-Disposition'] = f'attachment; filename="depenses_{date.today():%Y-%m-%d}.csv"'
        reponse.write('﻿')  # BOM : indique l'UTF-8 à Excel (sinon les accents s'affichent mal)

        ecrivain = csv.writer(reponse, delimiter=';')
        ecrivain.writerow(['Date', 'Catégorie', 'Description', 'Montant (DH)'])
        total = 0
        for d in depenses:
            ecrivain.writerow([
                d.date.strftime('%d/%m/%Y'),
                d.categorie.nom,
                d.description,
                f'{d.montant:.2f}'.replace('.', ','),  # 120.50 -> 120,50
            ])
            total += d.montant
        ecrivain.writerow([])
        ecrivain.writerow(['', '', 'Total', f'{total:.2f}'.replace('.', ',')])
        return reponse


class BudgetViewSet(DonneesUtilisateurViewSet):
    """CRUD des budgets : /api/budgets/"""

    queryset = Budget.objects.select_related('categorie')
    serializer_class = BudgetSerializer
