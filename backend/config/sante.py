"""
Endpoints de santé, utilisés par les sondes Kubernetes.

- /health/live/ (liveness)  : « le processus répond-il ? »
  Si cette sonde échoue, Kubernetes REDÉMARRE le conteneur.
  Elle ne teste pas la base : une panne MySQL ne doit pas faire redémarrer
  en boucle tous les pods, ce qui n'arrangerait rien.

- /health/ (readiness)      : « l'application peut-elle servir des requêtes ? »
  Elle vérifie la connexion à la base. Si elle échoue, Kubernetes RETIRE
  temporairement le pod du trafic, sans le redémarrer.

Ce sont de simples vues Django (pas DRF) : aucune authentification JWT,
car les sondes de Kubernetes n'envoient pas de jeton.
"""
import logging

from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.views.decorators.http import require_GET

logger = logging.getLogger(__name__)


@require_GET
def vivant(request):
    """Liveness : répond 200 dès que Django tourne."""
    return JsonResponse({'status': 'ok'})


@require_GET
def pret(request):
    """Readiness : 200 si la base répond, 503 sinon."""
    try:
        # Requête minimale qui force un aller-retour avec MySQL
        with connection.cursor() as curseur:
            curseur.execute('SELECT 1')
            curseur.fetchone()
    except DatabaseError:
        logger.exception('Sonde /health/ : base de données injoignable')
        return JsonResponse(
            {'status': 'erreur', 'database': 'injoignable'}, status=503
        )
    return JsonResponse({'status': 'ok', 'database': 'ok'})
