# Journal des versions (récent en haut)

Une ligne par version, pour savoir ce qui est en ligne sans relire l'historique.

- v157 (15/12) : défi du jour. Une partie imposée par jour, la même pour tout le monde, fabriquée à partir de 20 scénarios écrits à la main (`serveur/jeu/defi.js`, `defi-scenarios.js`) : le passé est joué par des bots, on reprend une boutique en cours de route et on joue 3 ans avec les écrans habituels. Carte sur l'accueil (joueurs du jour, amis, série), écran « situation de départ » (valeur des boutiques depuis l'an 1, classement, ta situation, règles du jour), bandeau doré pendant la partie, classement du jour (tous les joueurs / tes amis) à la fin et depuis l'accueil. Un seul essai par jour. Le choix du local seulement dans 3 scénarios. Tables `defis` et `defi_resultats`. Sur le serveur test.
- v156 (13/12) : aide « Première partie », par joueur, dans la vraie partie. Cochée d'office pour un compte qui n'a jamais fini de partie, réglable par le joueur ou par l'hôte dans la salle d'attente (jamais en classée), avec la frise de ce qui se débloque. Année 1 : prix et équipe, avec un réglage conseillé. Année 2 : + affaires et salaires (bloc « Nouveau »). Année 3 : + Grandir, Améliorer, Emprunter et coups en douce. Le serveur règle de façon neutre ce qui n'est pas débloqué. Sur le serveur test.
- v155 (13/12) : « Créer une partie », la boutique ajoutée au + restait invisible (3 boutiques pour 4 joueurs, 5 pour 6). Corrigé. En prod.
- v154 (13/12) : carte de campagne, avec l'en-tête du chapitre qui n'est plus coupé, les niveaux verrouillés numérotés avec un petit cadenas, le nom du niveau sur les enseignes fermées et des cadenas dessinés à la place des emojis. « Créer une partie » : le choix Paris / toute la France est retiré, toujours toute la France (demande de Lilian). En prod.
- v153 (13/12) : « Créer une partie », avec la rue de nuit qui suit le nombre de joueurs (ta boutique allumée, les autres à louer), le repli des options en classée, un interrupteur pour les coups en douce et un récap au-dessus du bouton. En prod.
- v152 (13/12) : écran de connexion, la rue de nuit où le local « À LOUER » devient ta boutique quand tu tapes ton pseudo. En prod.
- v151 (12/12) : fin de niveau de campagne en sombre (étoiles ratées sombres, enseigne = nom du commerce, « +N étoiles » en or). En prod.
- v150 (12/12) : les affaires, avec une enveloppe scellée sur une affaire prise, le coup en douce en sombre et les cibles en portraits. En prod.
- v149 (12/12) : fin de partie, avec la rue de la remise des prix, le classement en liste (pas de podium), la carte elo et la course année par année. En prod.
- v147-148 (12/12) : transitions, avec la pastille de la barre qui glisse, l'entrée des écrans à part et un fondu entre les étapes de partie. La v148 corrige la barre du bas. En prod.
- v146 (12/12) : profil, avec ta boutique la nuit, la courbe d'elo (le serveur renvoie les 12 dernières classées), les chiffres qui défilent et les succès sur une étagère. En prod.
- v145 (12/12) : salle d'attente en rue, où chaque joueur qui rejoint ouvre sa boutique. En prod.
- v143-144 (12/12) : « Ce qui s'est passé » redevient une page avant le bilan, et les lignes de « La jauge prévoyait » se déplient (qui a changé son prix, etc.). En prod.
- v142 (12/12) : écran de décision, avec la jauge au milieu qui s'arrête en haut en version fine, la rue des prix, les barres équipe contre salle, Grandir / Améliorer / Emprunter en feuilles et l'année estimée en cascade. En prod.
- v140-141 (12/12) : classement, avec la rue des ligues (départ à 1000 = Bronze), le podium, ta ligne en bas et les flèches ▲▼. En prod.
- v139 et avant (11-12/12) : thème sombre par défaut, accueil en rue vivante, début de partie en 2 onglets, l'année en direct qui explique la jauge → le réel, le bilan sur une seule page, le tableau admin (temps passé dans les menus, revenus pub estimés).
