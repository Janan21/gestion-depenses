from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import stats
from .views import (
    BudgetViewSet,
    CategorieViewSet,
    ChangerMotDePasseView,
    DepenseViewSet,
    InscriptionView,
    MoiView,
)

# Le router crée automatiquement les routes CRUD de chaque ViewSet :
#   GET/POST          /api/depenses/        (liste, création)
#   GET/PUT/PATCH/DELETE /api/depenses/<id>/ (détail, modification, suppression)
router = DefaultRouter()
router.register('categories', CategorieViewSet, basename='categorie')
router.register('depenses', DepenseViewSet, basename='depense')
router.register('budgets', BudgetViewSet, basename='budget')

urlpatterns = [
    # Authentification
    path('auth/register/', InscriptionView.as_view(), name='register'),
    path('auth/login/', TokenObtainPairView.as_view(), name='login'),      # renvoie access + refresh
    path('auth/refresh/', TokenRefreshView.as_view(), name='refresh'),    # nouveau jeton d'accès
    path('auth/me/', MoiView.as_view(), name='me'),                       # GET / PATCH (email)
    path('auth/change-password/', ChangerMotDePasseView.as_view(), name='change-password'),
    # Statistiques (paramètre ?mois=AAAA-MM facultatif, mois courant par défaut)
    path('stats/resume/', stats.resume, name='stats-resume'),
    path('stats/par-categorie/', stats.par_categorie, name='stats-par-categorie'),
    path('stats/evolution/', stats.evolution, name='stats-evolution'),
    path('stats/budgets/', stats.budgets, name='stats-budgets'),
    # Catégories, dépenses, budgets
    path('', include(router.urls)),
]
