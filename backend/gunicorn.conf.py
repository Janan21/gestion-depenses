"""
Configuration de gunicorn, le serveur web de production.

Pourquoi gunicorn ? "python manage.py runserver" est un serveur de
développement : un seul processus, pas optimisé, pas sécurisé. gunicorn est
le serveur WSGI standard pour Django en production.

Lancement (depuis backend/) :  gunicorn config.wsgi
Le fichier gunicorn.conf.py est lu automatiquement.
Note : gunicorn ne fonctionne pas sous Windows ; en local on garde runserver,
gunicorn tourne dans le conteneur Linux.
"""
import os

# Écoute sur toutes les interfaces du conteneur, port 8000
bind = f"0.0.0.0:{os.environ.get('PORT', '8000')}"

# 1 processus + plusieurs threads par défaut.
# Pourquoi 1 seul processus ? Les métriques Prometheus sont gardées en mémoire
# de chaque processus : avec plusieurs processus, chaque lecture de /metrics
# tomberait sur un processus différent et les compteurs seraient incohérents.
# Pour monter en charge, on ajoute des pods dans Kubernetes (réplicas)
# plutôt que des processus dans un pod.
workers = int(os.environ.get('GUNICORN_WORKERS', '1'))
threads = int(os.environ.get('GUNICORN_THREADS', '4'))
worker_class = 'gthread'

# Une requête bloquée plus de 30 s est interrompue
timeout = int(os.environ.get('GUNICORN_TIMEOUT', '30'))
# À l'arrêt du pod, laisse 20 s aux requêtes en cours pour se terminer
graceful_timeout = 20

# Journaux d'accès et d'erreurs sur la sortie standard (collectés par Loki)
accesslog = '-'
errorlog = '-'
loglevel = os.environ.get('LOG_LEVEL', 'info').lower()
