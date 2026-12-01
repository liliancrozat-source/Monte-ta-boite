# Monte ta boîte : l'appli

Jeu de gestion de commerce entre amis, pensé pour le téléphone (appli web installable).

## Organisation

- `serveur/` : le serveur (Node + Express) et la base de données (Postgres).
  - `index.js` : démarrage, fichiers de l'appli, routes.
  - `db.js` + `schema.sql` : connexion à la base et création des tables.
  - `comptes.js` : inscription, connexion, sessions.
- `public/` : l'appli affichée sur le téléphone.
  - `index.html`, `manifest.webmanifest`, `sw.js`, `icones/` : installation sur l'écran d'accueil.
  - `app/principal.js` : session et navigation ; `app/ecrans/` : un fichier par écran ; `app/composants.js` : éléments communs ; `app/style.css` : le style.

## Variables d'environnement

- `DATABASE_URL` (obligatoire) : adresse de la base Postgres (Neon en ligne).
- `PORT` : fourni par l'hébergeur.

## Lancer en local

```
DATABASE_URL=postgres://utilisateur:motdepasse@localhost:5432/base npm start
```
