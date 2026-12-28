# Gestion des dépenses personnelles

Application web pour suivre ses dépenses au quotidien, les classer par catégorie, fixer des budgets mensuels et visualiser où part son argent. Les montants sont en **dirhams (DH)** et l'interface est **en français**.

> Projet de fin d'année (PFA) réalisé en solo.

<!-- Décommentez une fois la capture ajoutée :
![Tableau de bord](docs/captures/tableau-de-bord.png)
-->

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Structure du projet](#structure-du-projet)
- [Installation](#installation)
  - [Prérequis](#prérequis)
  - [1. Base de données MySQL](#1-base-de-données-mysql)
  - [2. Backend (Django)](#2-backend-django)
  - [3. Frontend (React)](#3-frontend-react)
- [Compte de démonstration](#compte-de-démonstration)
- [Tests](#tests)
- [API](#api)
- [Branches et contribution](#branches-et-contribution)
- [Captures d'écran](#captures-décran)

---

## Fonctionnalités

**Compte utilisateur**
- Inscription et connexion sécurisées par jetons JWT. Le jeton est renouvelé automatiquement, et l'application déconnecte proprement quand la session expire.
- Chaque nouveau compte reçoit 7 catégories par défaut : Alimentation, Transport, Logement, Santé, Loisirs, Éducation et Autres.
- Une page **Profil** pour modifier son email et changer son mot de passe.
- Chaque utilisateur ne voit que ses propres données.

**Dépenses**
- Ajout, modification et suppression des dépenses (montant, date, catégorie, description).
- Recherche par description, filtres par catégorie et par période, et pagination.
- **Export CSV** des dépenses filtrées. Le fichier s'ouvre directement dans Excel : séparateur `;`, virgule décimale et ligne de total.

**Catégories**
- Création de catégories personnalisées avec une couleur.
- Le nombre de dépenses par catégorie est affiché. Une catégorie qui contient des dépenses ne peut pas être supprimée.

**Budgets**
- Un budget mensuel global et/ou un budget par catégorie.
- Une barre de progression colorée par budget : **OK** sous 80 %, **Attention** entre 80 et 100 %, **Dépassé** au-delà de 100 %.
- Des alertes affichées dès qu'un budget atteint 80 % ou plus.

**Tableau de bord**
- Des indicateurs du mois : total dépensé, comparaison avec le mois précédent, moyenne par jour et nombre de dépenses.
- La répartition par catégorie en graphique en anneau, accompagnée d'un classement.
- L'évolution des 6 derniers mois en courbe.
- Les 5 dernières dépenses et les alertes de budget.
- Un sélecteur de mois pour consulter les mois passés.

**Confort d'utilisation**
- Des notifications (toasts) de succès et d'erreur.
- Des états de chargement (squelettes et boutons avec indicateur).
- Une interface responsive, utilisable sur mobile comme sur ordinateur.
- Des graphiques accessibles, avec un tableau de données lisible par les lecteurs d'écran.

---

## Stack technique

| Partie | Technologies |
|---|---|
| **Backend** | Python, Django 6, Django REST Framework, SimpleJWT, django-cors-headers, python-dotenv |
| **Base de données** | MySQL 8.4 (connecteur PyMySQL) |
| **Frontend** | React 19, Vite, Tailwind CSS 4, React Router, Axios, Recharts |
| **Qualité** | Tests d'API Django (`APITestCase`), Oxlint |

---

## Structure du projet

```
gestion-depenses/
├── backend/                  # API Django
│   ├── config/               # Paramètres du projet (settings, urls)
│   ├── depenses/             # Application : modèles, API, statistiques, tests
│   │   └── management/commands/seed_demo.py
│   ├── .env.example          # Modèle du fichier de configuration
│   ├── manage.py
│   └── requirements.txt
├── frontend/                 # Application React
│   └── src/
│       ├── api/              # Client Axios (JWT + rafraîchissement auto)
│       ├── components/       # Composants réutilisables et graphiques
│       ├── context/          # Authentification et notifications
│       ├── pages/            # Tableau de bord, Dépenses, Catégories, Budgets, Profil…
│       └── utils/            # Formatage (DH, dates), validation, téléchargement
└── docs/captures/            # Captures d'écran du README
```

---

## Installation

Les commandes ci-dessous sont écrites pour **Windows (PowerShell)**. Sous macOS ou Linux, les équivalents sont indiqués en commentaire.

### Prérequis

- [Python](https://www.python.org/downloads/) 3.12 ou plus récent
- [Node.js](https://nodejs.org/) 20 ou plus récent (avec npm)
- [MySQL](https://dev.mysql.com/downloads/) 8
- [Git](https://git-scm.com/)

```powershell
git clone https://github.com/Janan21/gestion-depenses.git
cd gestion-depenses
```

### 1. Base de données MySQL

Créez la base dans un client MySQL (MySQL Workbench ou la ligne de commande `mysql -u root -p`) :

```sql
CREATE DATABASE gestion_depenses CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

> Le projet se connecte avec l'utilisateur `root` sur `localhost:3306`. Ces valeurs se modifient dans `backend/config/settings.py`.

### 2. Backend (Django)

**a. Créer et activer l'environnement virtuel**

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1          # macOS/Linux : source venv/bin/activate
```

> Si PowerShell refuse d'exécuter le script, lancez d'abord :
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

**b. Installer les dépendances**

```powershell
pip install -r requirements.txt
```

**c. Configurer les secrets**

Copiez le modèle puis remplissez le fichier `.env` :

```powershell
Copy-Item .env.example .env            # macOS/Linux : cp .env.example .env
```

| Variable | Rôle |
|---|---|
| `DB_PASSWORD` | Mot de passe de l'utilisateur MySQL `root` |
| `SECRET_KEY` | Clé secrète Django (voir la commande ci-dessous) |
| `DEMO_PASSWORD` | *(optionnel)* mot de passe du compte de démo |

Pour générer une `SECRET_KEY` :

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

> ⚠️ Le fichier `.env` contient des secrets : il est exclu de Git et ne doit jamais être partagé.

**d. Créer les tables et lancer l'API**

```powershell
python manage.py migrate
python manage.py runserver
```

L'API répond sur <http://localhost:8000/api/>.

*Facultatif :* créez un compte administrateur avec `python manage.py createsuperuser`. L'interface d'administration est ensuite disponible sur <http://localhost:8000/admin/>.

### 3. Frontend (React)

Ouvrez un **second terminal**, en laissant le backend tourner dans le premier :

```powershell
cd frontend
npm install
npm run dev
```

L'application s'ouvre sur <http://localhost:5173>. Créez un compte, ou utilisez le compte de démonstration ci-dessous.

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production dans `dist/` |
| `npm run lint` | Analyse du code avec Oxlint |

---

## Compte de démonstration

Une commande remplit l'application avec un utilisateur `demo`. Il reçoit environ 3 mois de dépenses réalistes en DH (loyer, courses, transport, loisirs…) et des budgets qui montrent les trois statuts.

```powershell
cd backend
python manage.py seed_demo                        # mot de passe généré et affiché
python manage.py seed_demo --password MonMotDePasse
```

Si l'option `--password` est absente, la commande utilise `DEMO_PASSWORD` du fichier `.env`. Sinon, elle génère un mot de passe et l'affiche. Relancer la commande recrée le compte de démo à zéro, sans toucher aux autres utilisateurs.

---

## Tests

Le backend contient 58 tests d'API : authentification, CRUD, isolation entre utilisateurs, statistiques, budgets, export CSV, profil et données de démo.

```powershell
cd backend
python manage.py test depenses
```

> Django crée une base de test temporaire : l'utilisateur MySQL doit avoir le droit de créer des bases.

---

## API

Toutes les routes, sauf l'inscription et la connexion, exigent l'en-tête `Authorization: Bearer <jeton>`.

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/auth/register/` | Inscription |
| POST | `/api/auth/login/` | Connexion (renvoie `access` et `refresh`) |
| POST | `/api/auth/refresh/` | Renouveler le jeton d'accès |
| GET / PATCH | `/api/auth/me/` | Consulter ou modifier son profil |
| POST | `/api/auth/change-password/` | Changer son mot de passe |
| CRUD | `/api/categories/` | Catégories |
| CRUD | `/api/depenses/` | Dépenses. Filtres : `search`, `categorie`, `date_debut`, `date_fin`, `page` |
| GET | `/api/depenses/export/` | Export CSV (mêmes filtres) |
| CRUD | `/api/budgets/` | Budgets mensuels |
| GET | `/api/stats/resume/?mois=AAAA-MM` | Indicateurs du mois |
| GET | `/api/stats/par-categorie/?mois=AAAA-MM` | Répartition par catégorie |
| GET | `/api/stats/evolution/` | Total des 6 derniers mois |
| GET | `/api/stats/budgets/?mois=AAAA-MM` | Consommation des budgets |

---

## Branches et contribution

Le dépôt suit un modèle **Git Flow simplifié** :

| Branche | Rôle | Reçoit du code depuis |
|---|---|---|
| `main` | **Production** : version stable, déployée en production | `develop` (et `hotfix/*` en urgence) |
| `develop` | **Recette** : intégration et tests avant la mise en production | `feature/*` |
| `feature/<nom>` | Développement d'une fonctionnalité | — (créée depuis `develop`) |
| `hotfix/<nom>` | Correction urgente en production | — (créée depuis `main`) |

`main` et `develop` sont **protégées** : on ne pousse jamais dessus directement. Tout passe par une *pull request*, et la CI doit être verte avant la fusion.

**Développer une fonctionnalité :**

```powershell
git switch develop
git pull                                # récupérer la dernière version
git switch -c feature/export-pdf        # créer la branche de travail
# ... coder, puis :
git add .
git commit -m "feat: export des dépenses en PDF"
git push -u origin feature/export-pdf
```

Sur GitHub, ouvrez une pull request **`feature/export-pdf` → `develop`**. Une fois la recette validée, ouvrez une pull request **`develop` → `main`** pour mettre en production.

Les messages de commit suivent la convention [Conventional Commits](https://www.conventionalcommits.org/fr/) : `feat:`, `fix:`, `docs:`, `test:`, `ci:`, `chore:`…

---

## Captures d'écran

> 📸 *À compléter :* ajoutez les images dans `docs/captures/` en gardant les noms ci-dessous.

| Écran | Fichier |
|---|---|
| Connexion | `docs/captures/connexion.png` |
| Tableau de bord | `docs/captures/tableau-de-bord.png` |
| Dépenses (filtres et export) | `docs/captures/depenses.png` |
| Budgets | `docs/captures/budgets.png` |
| Profil | `docs/captures/profil.png` |
| Version mobile | `docs/captures/mobile.png` |

<!-- Décommentez ce bloc une fois les captures ajoutées :
![Tableau de bord](docs/captures/tableau-de-bord.png)
![Connexion](docs/captures/connexion.png)
![Dépenses](docs/captures/depenses.png)
![Budgets](docs/captures/budgets.png)
![Profil](docs/captures/profil.png)
![Mobile](docs/captures/mobile.png)
-->
