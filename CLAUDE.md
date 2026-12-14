# Monte ta boîte : fiche projet pour Claude

À lire en premier dans chaque nouvelle session. Elle remplace la relecture de l'ancienne conversation.
Le journal des versions est dans `docs/journal.md`. Lire le code seulement là où la demande l'exige.

## Le projet
- Jeu de gestion de commerce multijoueur (PWA), fait par Lilian pour jouer avec ses amis, chacun sur son téléphone.
- Appli principale : https://monte-ta-boite.onrender.com (branche `main`).
- Serveur test : https://beta-v2.onrender.com (branche `beta2`).
- Dépôt : https://github.com/liliancrozat-source/Monte-ta-boite.
- Règles en vigueur : **bêta 4** (la trésorerie au cœur, des affaires disputées sous enveloppe, des coups en douce, des bâtons pour le 1er et une aide pour le dernier).
- Les écrans d'une année : ta boutique → les affaires → « Ce qui s'est passé » → l'année en direct + le bilan.

## Où on en est (à mettre à jour à la fin de chaque session)
- **Chantier en cours** : le visuel, la fluidité et la finition (pas le gameplay). Le but de Lilian est de passer de « 10/20 » à une appli qui le « choque » avant de la partager plus largement.
- **Fait et en ligne (v155)** :
  - accueil, connexion, début de partie ;
  - écran de décision, affaires, « Ce qui s'est passé », année en direct + bilan, fin de partie, fin de niveau de campagne ;
  - classement, profil, salle d'attente ;
  - créer une partie (rue qui suit le nombre de joueurs, toujours toute la France) ;
  - détails de la carte de campagne (en-tête, niveaux verrouillés numérotés) ;
  - transitions. Détail dans `docs/journal.md`.
- **Sur le serveur test (v156), pas encore en prod** : l'aide « Première partie » (détail dans le journal). Code : `serveur/parties.js` (route `/premiere`, colonne `participants.premiere`), `serveur/direct.js` (`etat.premiere`), `serveur/jeu/deroule4.js` (`niveauPremiere`, `nettoyer` bride les décisions, `vueAnnee.premiere`), `public/app/ecrans/partie.js` (carte de la salle d'attente), `public/app/ecrans/jeu-b4.js` (écran de l'année). Test : `node outils/tests/premiere-partie.js nom`. À faire si Lilian le demande : aider aussi l'ouverture (choix du local).
- **Revenus (décidé le 13/12)** : objectif d'environ 50 € par mois, sans jamais limiter le jeu (tout reste gratuit : parties, durées, campagne, classé). Pistes : pub récompensée volontaire et petits achats, pour des cosmétiques de boutique seulement (devanture, enseigne, couleur), jamais d'avantage en jeu. Bandeau : Lilian en veut un pour avoir une rentrée sûre, même petite (environ 4 à 5 € par mois pour 50 joueurs à 2 min de menus par jour) ; seulement sur le classement et le profil, jamais sur l'accueil ni en partie, ajouté au moment du partage au grand public (pas pendant la phase de test), en même temps que la pub récompensée, et à mesurer avec le tableau admin. Ordre : finition, puis partage plus large et mesure des joueurs qui reviennent après 7 jours, puis devantures personnalisables (gratuites d'abord), puis pub récompensée et achats. Il faudrait une centaine de joueurs réguliers. Le partage au grand public se fera en vraie appli sur les stores, pas en site : prévoir de l'emballer avec un outil comme Capacitor (qui permet AdMob et les achats des stores ; une simple TWA Android ne permet pas AdMob), en soignant le risque de refus d'Apple pour une appli trop « site emballé ».
- **Vidéos TikTok (13-14/12)** : Lilian veut lancer un compte TikTok avec des vidéos à hook accrocheur sur la bataille entre sociétés, qui vendent le jeu directement (pas de format « j'ai créé un jeu pour mes potes »). Il fait la musique et la voix ; Claude fait l'animation et le montage, et peut caler le visuel sur un son qu'il envoie (fichier audio, ou temps forts notés). Version retenue : histoire animée des 3 boutiques (resto, coiffeur, bar) qui grandissent avec leur valeur sur 5 ans, entrecoupée de passages du vrai jeu dans un téléphone, d'environ 3 s chacun pour qu'on puisse lire l'écran (46 s). Commencer à publier quelques vidéos pendant la bêta. Outils dans `outils/video/` (voir Technique).
- **Retours des testeurs** :
  - 13/12 : des nouveaux venus (amis, parents) ont eu peur face à la quantité d'infos et de choix, et on n'a pas le temps de leur faire faire le tuto quand on joue en soirée.

## Comment travailler avec Lilian (règles fixes)
- Répondre en français, direct et concis, sans tiret cadratin. Ne jamais inventer de faits ni de chiffres. Donner son vrai avis et le contredire quand il a tort.
- **Avant tout changement visuel : faire une maquette** (HTML autonome, publiée en artifact) et attendre son avis. Ne pas lui demander d'aller vérifier sur le serveur test.
- Quand la demande est ambiguë, poser une question avant de faire.
- Déploiement :
  - pousser sur `beta2` librement ;
  - pousser sur `main` **seulement si son message le demande** (« mets sur l'appli principale », « oui » juste après qu'on lui a posé la question) ;
  - si un push est refusé par le garde-fou automatique, s'arrêter et lui demander.
- Ne jamais lui demander l'URL de la base Neon (elle est secrète) : on n'a pas accès à la base de production.
- Le jeu est toujours en thème sombre, sans version jour dans les menus. Les animations restent courtes et toujours passables.
- Ne jamais retirer d'information d'un écran sans son accord.
- Quand on reformule ses textes, garder des phrases complètes et ne retirer aucune info.

## Décisions de design déjà tranchées
- **Gardé** :
  - les illustrations (rues de nuit, devantures, bonshommes) : c'est l'identité du jeu ;
  - les blocs : sans eux, il trouve qu'« on n'y comprend plus rien » (essai du 12/12 rejeté).
- **À éviter** :
  - les dégradés et les effets « IA » ;
  - en ajouter encore : il trouve que l'excès de cases bordées + ombres décalées + emojis + pastilles fait « IA ». Le design actuel reste tel quel pour l'instant.
- **Refusé** :
  - le podium sur la fin de partie : il veut la liste classée ;
  - le bandeau des enveloppes et le rappel des annonces en plus sur les affaires : il veut la même info qu'avant ;
  - le plan des locaux en version nuit, puis en rue à faire défiler : le plan vu de haut actuel est le bon (vue d'ensemble) ;
  - le repère sous la jauge : l'animation du bilan explique déjà l'écart.
- **En suspens** (à ne pas relancer sans qu'il en parle) :
  - retirer le choix Clair/Sombre/Auto des réglages ;
  - un carrousel pour « Tes parties » ;
  - renommer le chapitre 1 « Montmartre ».

## Technique
- **Stack** : Node/Express, pg (Postgres), Socket.io, Preact + htm sans build (importmap), service worker PWA.
- **Serveur** (`serveur/`) :
  - `index.js` ;
  - `parties.js`, `temps-reel.js` (socket) ;
  - `profil.js`, `stats.js` (tableau admin, temps menu, revenus pub estimés), `campagne.js`, `succes.js` ;
  - `schema.sql` (appliqué au démarrage).
- **Moteur bêta 4** : `serveur/jeu/deroule4.js` et `serveur/jeu/beta4/`. La fonction `ecarts()` décompose l'écart jauge → réel, cause par cause.
  - Demande d'une clientèle partagée : `pop × attrait / (somme des attraits + 0,9)`.
- **Client** (`public/app/`) :
  - `principal.js` (routes, transitions entre onglets) ;
  - `composants.js` (Barre avec la pastille glissante, Avatar…) ;
  - `style.css` (un seul fichier, les ajouts sont en fin de fichier par thème) ;
  - écrans dans `public/app/ecrans/` :
    - `accueil.js` + `accueil-rue.js` (rue vivante) ;
    - `connexion.js` (ta boutique s'ouvre au pseudo) ;
    - `partie.js` (salle d'attente en rue) ;
    - `debut4.js` (début de partie, 2 onglets) ;
    - `jeu-b4.js` (écran de décision, affaires, bilan) ;
    - `annee-anim.js` (l'année en direct) ;
    - `jeu-annee.js` (fin de partie, fin de niveau) ;
    - `social.js` (classement, rue des ligues) ;
    - `profil.js` ;
    - `stats.js` (admin).
- **Ligues** : Bronze 0, Argent 1100, Or 1250, Platine 1400, Diamant 1550. Tout le monde démarre à 1000.
- **Version** : à chaque déploiement, l'incrémenter à 3 endroits : `public/sw.js` (`mtb-vNN`), `public/app/ecrans/profil.js` (`Version NN`), `public/app/version.js` (`VERSION = NN`).
- Ne jamais déployer de fichier `zz-*` dans `public/`.

## Vidéos (outils/video/)
- `filmer.js` : partie de 5 ans entre 3 comptes (Karim restaurant, Léa coiffeur, Tom bar) filmée en 1080 x 1920 (page zoomée x3), images dans `rush/images/` + `rush/images.json` (heure de chaque image) + `rush/moments.json` (instants clés). Lancer depuis `outils/video` : `PW=$(npm root -g) node filmer.js` (serveur local allumé, supprimer avant les comptes Karim, Léa, Tom).
- `course.html` : l'animation de la course des 3 boutiques (valeurs et événements de la partie filmée codés en dur dans `V` et `AN`). `rendre-course.js` la dessine seule ; `rendre-course-jeu.js` fait le montage mixte (tableau `PLAN` : passages d'animation et passages du jeu dans un téléphone). Avec des temps en argument, ils ne font que des images de contrôle dans `sortie/`.
- Encoder : `ffmpeg -framerate 30 -i sortie/course-jeu/%05d.jpg -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -movflags +faststart video.mp4`.
- `intro.html` / `intro.js` / `monter.py` / `img_a.py` : la première version (simple enregistrement de partie), gardée pour réutiliser l'intro.
- Rien de tout ça n'est déployé : `outils/` n'est pas servi par l'appli.

## Mise en route dans une session neuve
```bash
cd /home/claude
git clone https://github.com/liliancrozat-source/Monte-ta-boite.git monte-ta-boite && cd monte-ta-boite && git checkout beta2 && npm install
# base locale (si postgres manque : apt-get install -y postgresql)
service postgresql start
su postgres -c "psql -c \"create user mtb password 'mtb'\"" ; su postgres -c "createdb -O mtb mtb2"
PORT=3200 DATABASE_URL=postgres://mtb:mtb@localhost:5432/mtb2 node serveur/index.js &
```
- Le serveur local et Postgres s'arrêtent souvent entre deux commandes : relancer les deux en cas d'ECONNREFUSED.
- Déployer :
  - test : `git add -A && git commit -m "vNN : …" && git push origin beta2` ;
  - production, seulement sur demande explicite : `git push origin beta2:main`.

## Tests (Playwright, déjà installé dans l'environnement)
Lancer depuis la racine du dépôt. Les captures vont dans `captures/` (non versionné).
- `node outils/tests/partie-bots.js nom` : partie complète contre 3 bots, captures de chaque écran.
  - Le paramètre `annee >= N` sert à couper avant la fin.
  - La fin est détectée par l'écran `.fin2`.
- `node outils/tests/campagne-niveau1.js nom` : niveau 1 de campagne jusqu'à l'écran de fin.
- `node outils/tests/salle-attente.js` : hôte et invité, arrivée en direct dans la salle d'attente.
- `node outils/tests/connexion.js` : écran de connexion et création de compte.
- Les captures en iPhone 13 se relisent avec l'outil Read. Sur la page, vérifier qu'il n'y a pas d'erreur (pageerror).
