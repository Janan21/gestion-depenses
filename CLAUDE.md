# Gestion des dépenses personnelles (PFA + projet DevOps EMSI)

Projet réalisé seule, qui sert à deux évaluations :
1. **PFA** : l'application web (Django + React) — terminée.
2. **Projet DevOps individuel EMSI** : industrialiser cette application
   (CI/CD, Infrastructure as Code, cloud, monitoring). Le projet est présenté en **soutenance**.

## Stack applicative

- **Backend** : Django 6 + Django REST Framework + SimpleJWT, dans `backend/`
  - venv : `backend/venv` ; dépendances : `backend/requirements.txt`
  - projet Django : `config` ; app : `depenses`
- **Base de données** : MySQL 8.4, base `gestion_depenses` (utilisateur `root`)
  - secrets dans `backend/.env` (`DB_PASSWORD`, `SECRET_KEY`, `DEMO_PASSWORD` optionnel), chargés avec python-dotenv dans `config/settings.py`
  - `.env` est ignoré par Git ; le modèle versionné est `backend/.env.example`
- **Frontend** : React 19 + Vite + Tailwind dans `frontend/` (axios, react-router-dom, recharts)

## Stack DevOps (cible)

| Domaine | Outils |
|---|---|
| Code & CI/CD | GitHub + GitHub Actions |
| Registre d'images | GHCR (GitHub Container Registry) |
| Qualité du code | SonarCloud |
| Sécurité (DevSecOps) | Gitleaks (secrets), Bandit (code Python), Trivy (images et dépendances) |
| Conteneurs | Docker |
| Déploiement | Helm sur K3s (Kubernetes léger) |
| Infrastructure as Code | Terraform (création des ressources Azure) + Ansible (configuration des VM) |
| Cloud | Azure |
| Monitoring | Prometheus (métriques) + Grafana (tableaux de bord) + Loki (logs) + Alertmanager (alertes) |

## Conventions

- Monnaie : **DH**
- Langue de l'interface : **français**
- Git : branche principale `main` ; messages de commit en français

## Commandes utiles (PowerShell)

```powershell
# Backend (depuis backend/)
.\venv\Scripts\Activate.ps1
python manage.py runserver        # API sur http://localhost:8000
python manage.py makemigrations
python manage.py migrate
python manage.py test depenses    # tests du backend
python manage.py seed_demo        # compte "demo" + 3 mois de dépenses (mot de passe : --password, DEMO_PASSWORD ou généré)

# Frontend (depuis frontend/)
npm run dev                       # http://localhost:5173
npm run build
npm run lint                      # oxlint
```

## Règles de travail

- **Une étape à la fois** : ne pas enchaîner plusieurs briques DevOps sans validation.
- **Expliquer chaque choix simplement** (pourquoi cet outil, ce qu'il apporte, quelle alternative) :
  l'explication doit pouvoir être reprise telle quelle en soutenance.
- Code et fichiers de configuration simples et commentés en français.
- **Aucun secret dans le code ni dans Git** : `backend/.env` en local ; secrets GitHub Actions,
  secrets Kubernetes ou variables Terraform sensibles pour la CI/CD et le cloud.
  Ne jamais afficher le contenu d'un `.env` ou d'un secret.
- **À la fin de chaque étape, proposer un message de commit** (en français), sans committer
  sauf demande explicite.
