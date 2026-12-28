"""
Routes principales du projet.

- /admin/        : interface d'administration Django
- /api/          : toutes les routes de l'application (voir depenses/urls.py)
- /health/       : sonde readiness (vérifie la base) — Kubernetes
- /health/live/  : sonde liveness (le processus répond) — Kubernetes
- /metrics       : métriques Prometheus (django-prometheus)
"""
from django.contrib import admin
from django.urls import include, path

from config import sante

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('depenses.urls')),  # toutes les routes de l'API
    path('health/', sante.pret, name='health'),
    path('health/live/', sante.vivant, name='health-live'),
    path('', include('django_prometheus.urls')),  # ajoute /metrics
]
