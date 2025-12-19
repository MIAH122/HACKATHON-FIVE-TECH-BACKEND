# EduCheck Backend - Auth & Profiles

Ajout d'un système d'inscription / connexion et d'un profil utilisateur léger basé sur SQLite.

Installation (dans `backend/`):

- Copier `.env.example` en `.env` et définir `JWT_SECRET`.
- Installer dépendances: `npm install` (ou `npm ci`)
- Démarrer: `npm run dev` ou `npm start`

Lancer le backend Python (Flask) contenu dans `backend_py/` depuis le dossier `backend/`:

- Depuis la racine du projet (recommandé):
	- python -m backend_py.main
- Si vous êtes dans `backend/` (option pratique fournie):
	- ./run_backend_py.sh
	- ou `python run_backend_py.py`

Remarque: `python -m backend_py.main` exécuté depuis `backend/` ne fonctionne pas sans ajuster PYTHONPATH, d'où l'existence de `run_backend_py.sh` / `run_backend_py.py`.

Avant d'exécuter le backend Python, installez ses dépendances (depuis `backend/`):

- Créer et activer un environnement virtuel (optionnel mais recommandé) :
	- python -m venv .venv && source .venv/bin/activate
- Installer les dépendances :
	- pip install -r ../backend_py/requirements.txt

Utiliser le Makefile à la racine pour lancer les deux backends en développement :

- depuis la racine du projet :
	- make dev
	- make stop

Ou via npm (si vous préférez) :

- npm run dev



Endpoints principaux:

- POST `/api/auth/register` { email, password, name } → s'inscrire et recevoir JWT
- POST `/api/auth/login` { email, password } → récupérer JWT
- GET `/api/profile/me` (Bearer token) → obtenir profil
- PUT `/api/profile/me` (Bearer token) { name, bio, password } → mettre à jour profil

La base utilise SQLite (fichier `backend/database/educheck.sqlite` par défaut). Le schéma est synchronisé automatiquement au démarrage.
