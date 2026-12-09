# Gestion des dépenses personnelles (PFA)

Projet de fin d'année réalisé seule.

## Stack

- **Backend** : Django 6 + Django REST Framework + SimpleJWT, dans `backend/`
  - venv : `backend/venv`
  - projet Django : `config` ; app : `depenses`
- **Base de données** : MySQL 8.4, base `gestion_depenses` (utilisateur `root`)
  - mot de passe dans `backend/.env` (`DB_PASSWORD`), chargé avec python-dotenv dans `config/settings.py`
  - `.env` est ignoré par Git (`.gitignore` à la racine)
- **Frontend** : React + Vite dans `frontend/` (axios, react-router-dom, recharts)

## Conventions

- Monnaie : **DH**
- Langue de l'interface : **français**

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
```

## Règles de travail

- Code simple et commenté en français.
- Une étape à la fois.
- Expliquer brièvement ce qui est fait à chaque étape.
- Ne jamais mettre de mot de passe (ou autre secret) en dur dans le code : toujours passer par `backend/.env`.
