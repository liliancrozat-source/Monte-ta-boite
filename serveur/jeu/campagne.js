// Campagne solo : les niveaux, chapitre par chapitre. Chaque niveau impose un contexte (quartier, règle, climat,
// banque, budget), un ou plusieurs secteurs au choix, des bots avec leur style, une durée, et UNE mission en 3 paliers.
// ★1 = la mission (c'est elle qui ouvre le niveau suivant), ★2 et ★3 = la même mission, en plus dur.
// Une faillite ne rapporte rien. Les étoiles gagnées restent acquises d'une tentative à l'autre.
// Seuils de la bêta 4 calibrés en simulation (décembre 2026), joueur simulé moyen ou bon en alternance.

const M = require("./moteur");

const SEUIL_CHAPITRE_2 = 15;
const euros = (n) => Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ") + " €";
const kE = (n) => n >= 1e6 ? String(Math.round(n / 1e5) / 10).replace(".", ",") + " M€" : Math.round(n / 1000) + " 000 €";

// Aides pour les missions
const dernier = (etat) => etat.historique.at(-1);
const rang = (etat, id) => dernier(etat).classement.indexOf(id) + 1;
const bilan = (etat, id) => dernier(etat).bilans[id];
const autres = (etat, id) => Object.values(etat.joueurs).filter((j) => j.id !== id);
const treso = (e, id) => e.joueurs[id].treso;
const nette = (e, id) => M.tresoNette(e.joueurs[id]);
const jamaisRouge = (e, id) => e.historique.every((h) => h.bilans[id].treso >= 0);
const sansDette = (e, id) => e.joueurs[id].dette < 1;

// Bêta 2 : la campagne apprend une notion par niveau, et se joue comme les parties entre amis (valeur d'entreprise,
// plan du quartier, niveaux d'enseigne, améliorations, marché qui bouge, 2es boutiques, repreneur la dernière année).
const B2 = require("./beta2");
// bêta 3 : la valeur vient du moteur de marché (trésorerie − dettes + 2 × dernier résultat + investissements)
const M3 = require("./beta3/marche");
const valeur = (e, id) => e.b3 ? M3.valeur(e.b3.joueurs.find((x) => x.id === id)) : B2.valeurEntreprise(e.joueurs[id]);
const anNiveau = (e, id, n) => { const k = e.historique.findIndex((h) => h.bilans[id] && h.bilans[id].niveau >= n); return k < 0 ? null : k + 1; };

const NIVEAUX3 = [
  {
    n: 1, titre: "Le premier comptoir", tuto: true,
    histoire: "Ton premier commerce : un bar dans le Marais. Un seul voisin, un coiffeur. Choisis ton local sur le plan, puis vise une clientèle : on t'explique tout en route.",
    secteurs: ["bar"], duree: 3, difficulte: "facile", profil: "enfant",
    contexte: { regle: "pietonne", climat: "croissance", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ secteur: "coiffeur", style: "prudent" }],
    mission: "Fais grandir ta boîte", mesure: valeur, unite: "€", seuils: [100000, 450000, 750000],
    palier: (x) => "Finir avec une boîte qui vaut " + kE(x),
  },
  {
    n: 2, titre: "La boulangerie du coin",
    histoire: "Une boulangerie vient de fermer rue des Archives. Le quartier grouille de touristes et de familles : règle ton équipe pour ne refuser personne, sans payer des bras pour rien. Regarde la jauge de remplissage.",
    secteurs: ["boulangerie"], duree: 3, difficulte: "facile",
    contexte: { regle: "marche", climat: "touristes", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ secteur: "bar" }, { secteur: "vetements" }],
    mission: "Sers tout le quartier", mesure: (e, id) => bilan(e, id).clients, unite: "clients/jour", seuils: [140, 210, 360],
    palier: (x) => "Servir " + x + " clients par jour la dernière année",
  },
  {
    n: 3, titre: "À toi de choisir",
    histoire: "Petit budget, coûts qui flambent, et un quartier plein d'étudiants qui comptent chaque euro. Choisis ton commerce et qui tu vises : les étudiants nombreux, ou les autres, moins disputés ?",
    secteurs: ["bar", "restaurant", "boulangerie"], duree: 3, difficulte: "normal",
    contexte: { regle: "etudiant", climat: "inflation", banque: "normale", budget: 60000, victoire: "valeur" },
    bots: [{}, {}],
    mission: "Fais fructifier un petit budget", mesure: valeur, unite: "€", seuils: [150000, 550000, 800000],
    palier: (x) => "Finir avec une boîte qui vaut " + kE(x),
  },
  {
    n: 4, titre: "La guerre des restos",
    histoire: "Trois restaurants dans la même rue, il y en a un de trop. Un concurrent de ton secteur te prend plus de clients que les autres. Démarque-toi par ta clientèle, et si besoin gêne un rival.",
    secteurs: ["restaurant"], duree: 3, difficulte: "facile",
    contexte: { regle: "marche", climat: "croissance", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ secteur: "restaurant", style: "opportuniste" }, { secteur: "restaurant", style: "prudent" }, { secteur: "vetements" }],
    mission: "Sois le meilleur resto de la rue",
    paliers: [
      { txt: "Finir devant au moins un des 2 autres restos", test: (e, id) => autres(e, id).some((j) => j.secteur === "restaurant" && rang(e, j.id) > rang(e, id)) },
      { txt: "Finir devant les 2 autres restos", test: (e, id) => autres(e, id).filter((j) => j.secteur === "restaurant").every((j) => rang(e, j.id) > rang(e, id)) },
      { txt: "Finir 1er de tout le quartier", test: (e, id) => rang(e, id) === 1 },
    ],
  },
  {
    n: 5, titre: "Le local de rêve", reve: true,
    histoire: "Un local d'angle de 140 m², tout près du métro, se libère rue des Francs-Bourgeois. Trois concurrents le veulent aussi. Décroche-le aux enchères, puis fais-le rapporter.",
    secteurs: ["bar", "restaurant", "vetements"], duree: 3, difficulte: "normal",
    contexte: { regle: "pietonne", climat: "touristes", banque: "genereuse", budget: 150000, victoire: "valeur" },
    bots: [{ style: "ambitieux", intensite: .5 }, { style: "ambitieux", intensite: .5 }, { style: "ambitieux", intensite: .5 }],
    mission: "Décroche le local de rêve et rentabilise-le", mesure: (e, id) => bilan(e, id).resultat, unite: "€", seuils: [10000, 120000, 200000],
    condition: (e, id) => e.joueurs[id].local && e.joueurs[id].local.id === e.reve,
    palier: (x, k) => k === 0 ? "Décrocher le local de rêve et y faire " + kE(x) + " de bénéfice la dernière année" : "Dans le local de rêve, " + kE(x) + " de bénéfice la dernière année",
  },
  {
    n: 6, titre: "Une bonne adresse",
    histoire: "Une boutique de vêtements haut de gamme dans un quartier qui s'embourgeoise. Ici, on ne brade pas : soigne ta note, remplis ta boutique, et fais-en une adresse qui compte.",
    secteurs: ["vetements"], gamme: "premium", duree: 5, difficulte: "normal",
    contexte: { regle: "embourgeoise", climat: "croissance", banque: "normale", budget: 150000, victoire: "valeur" },
    bots: [{ secteur: "vetements" }, {}, {}],
    mission: "Deviens une adresse qui compte",
    paliers: [
      { txt: "Devenir une Bonne adresse", test: (e, id) => anNiveau(e, id, 2) !== null },
      { txt: "Devenir une Bonne adresse dès l'année 3", test: (e, id) => (anNiveau(e, id, 2) || 99) <= 3 },
      { txt: "Bonne adresse dès l'année 3, et finir 1er du quartier", test: (e, id) => (anNiveau(e, id, 2) || 99) <= 3 && rang(e, id) === 1 },
    ],
  },
  {
    n: 7, titre: "La crise",
    histoire: "Les aisés se serrent la ceinture, la banque ne prête presque plus, et le quartier bouge chaque année. Lis les annonces, garde de la trésorerie, et tiens cinq ans sans jamais passer dans le rouge.",
    secteurs: ["boulangerie", "coiffeur", "restaurant", "bar"], duree: 5, difficulte: "normal",
    contexte: { regle: "logement", climat: "crise", banque: "frileuse", budget: 60000, victoire: "valeur" },
    bots: [{}, {}, {}],
    mission: "Traverse la crise sans jamais être dans le rouge", mesure: valeur, unite: "€", seuils: [150000, 450000, 800000], condition: jamaisRouge,
    palier: (x, k) => k === 0 ? "Jamais sous 0 € et une boîte qui vaut " + kE(x) : "Jamais sous 0 € et " + kE(x) + " de valeur",
  },
  {
    n: 8, titre: "Coups bas", coups: true,
    histoire: "Tes quatre voisins ne reculent devant rien : débauchages, rumeurs, prix cassés. Tes clients fidèles te protègent des rumeurs. Rends-leur la monnaie si tu l'oses, sans te faire prendre.",
    secteurs: null, duree: 5, difficulte: "normal",
    contexte: { regle: "mode", climat: "croissance", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ style: "fourbe" }, { style: "fourbe" }, { style: "fourbe" }, { style: "fourbe" }],
    mission: "Survis aux coups bas et passe devant",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang(e, id) === 1 },
      { txt: "Finir 1er en ayant réussi un coup sans te faire prendre", test: (e, id) => rang(e, id) === 1 && (e.joueurs[id].coupsReussis || 0) > 0 && !e.joueurs[id].demasque },
    ],
  },
  {
    n: 9, titre: "L'institution",
    histoire: "Une banque très généreuse et pas d'impôt les deux premières années : c'est le moment de grandir. Prends ta part du quartier, soigne ta note, et deviens une institution qui ouvre une 2e boutique.",
    secteurs: null, duree: 5, difficulte: "normal",
    contexte: { regle: "franche", climat: "croissance", banque: "genereuse", budget: 100000, victoire: "valeur" },
    bots: [{}, {}, {}],
    mission: "Deviens une institution du quartier",
    paliers: [
      { txt: "Devenir une Bonne adresse", test: (e, id) => anNiveau(e, id, 2) !== null },
      { txt: "Devenir une Institution", test: (e, id) => anNiveau(e, id, 3) !== null },
      { txt: "Devenir une Institution et ouvrir une 2e boutique", test: (e, id) => anNiveau(e, id, 3) !== null && (e.joueurs[id].boutiques || []).length >= 1 },
    ],
    mesure: valeur, unite: "€",
  },
  {
    n: 10, titre: "Le grand final", boss: true,
    histoire: "Loyers qui explosent, coûts qui grimpent, et les quatre meilleurs entrepreneurs du Marais en face. Gagne ici et le Vieux-Port est à toi.",
    secteurs: null, duree: 5, difficulte: "normal",
    contexte: { regle: "logement", climat: "inflation", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ style: "ambitieux" }, { style: "opportuniste" }, { style: "prudent" }, { style: "ambitieux" }],
    mission: "Bats les meilleurs du Marais",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang(e, id) === 1 },
      { txt: "Finir 1er avec une boîte qui vaut au moins 900 000 €", test: (e, id) => rang(e, id) === 1 && valeur(e, id) >= 900000 },
    ],
    mesure: valeur, unite: "€",
  },
];

// Bêta 4 (décembre 2026) : la campagne se joue avec les règles des parties entre amis (la trésorerie au cœur).
// v4 : climat et règle du quartier, imprévu (false = aucun), profil et apport du joueur, style de chaque bot, gamme imposée.
const M4 = require("./beta4/moteur");
const j4 = (e, id) => e.b4 && e.b4.joueurs[e.b4.ordre.indexOf(id)];
const valeur4 = (e, id) => (j4(e, id) ? M4.valeur(j4(e, id)) : 0);
const affairesGagnees = (e, id) => e.historique.reduce((n, h) => n + ((h.rapport && h.rapport.affaires) || []).filter((x) => (x.gagnants || []).includes(id)).length, 0);
const aB2 = (e, id) => !!(j4(e, id) && j4(e, id).b2);
const renov = (e, id) => !!(j4(e, id) && j4(e, id).renov);
const rang4 = (e, id) => dernier(e).classement.indexOf(id) + 1;
const jamaisDecouvert = (e, id) => e.historique.every((h) => h.bilans[id] && h.bilans[id].treso >= 0);
const coin = (e, id) => { const j = j4(e, id); return !!(j && j.local && j.local.type === "coin"); };
const NIVEAUX = [
  {
    n: 1, titre: "Ta boutique", tuto: true,
    histoire: "Ton tout premier commerce, dans un quartier calme, avec un seul voisin pas bien méchant. Ici, rien que l'essentiel : choisis ton local, puis règle ton équipe et ton prix. On t'explique tout en route.",
    secteurs: ["bar"], duree: 3, difficulte: "facile",
    v4: { profil: "heritier", apport: 80000, bots: ["passif"], climat: "calme", regle: "normal", imprevu: false, affaires: false, coups: false, handicaps: false },
    bots: [{}],
    mission: "Tiens ta boutique 3 ans",
    paliers: [
      { txt: "Finir les 3 ans sans faire faillite", test: (e, id) => !(e.joueurs[id].faillites > 0) },
      { txt: "Finir avec une boîte qui vaut 70 000 €", test: (e, id) => valeur4(e, id) >= 70000 },
      { txt: "Finir avec une boîte qui vaut 100 000 €", test: (e, id) => valeur4(e, id) >= 100000 },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 2, titre: "Grandir",
    histoire: "Ta boutique tourne : place aux nouveautés. Chaque année, le quartier propose des affaires à saisir, et tu peux grandir ou améliorer ta boutique. Toujours un quartier calme et des voisins tranquilles.",
    nouveau: ["Nouveau : grandir et les affaires", "Sur « Ta boutique », Grandir (agrandir ou ouvrir une 2e boutique dès l'année 3) et Améliorer (une amélioration par an). Puis l'étape 2, les affaires du quartier : chacun répond en secret, et tu ne paies que si tu gagnes."],
    secteurs: ["boulangerie"], duree: 3, difficulte: "facile",
    v4: { profil: "commercial", apport: 60000, bots: ["passif", "normal"], climat: "calme", regle: "familial", imprevu: false, coups: false, handicaps: false },
    bots: [{}, {}],
    mission: "Fais grandir ta boîte",
    paliers: [
      { txt: "Finir les 3 ans sans faire faillite", test: (e, id) => !(e.joueurs[id].faillites > 0) },
      { txt: "Remporter au moins une affaire du quartier", test: (e, id) => affairesGagnees(e, id) >= 1 },
      { txt: "Une affaire gagnée et une boîte qui vaut 100 000 €", test: (e, id) => affairesGagnees(e, id) >= 1 && valeur4(e, id) >= 100000 },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 3, titre: "Le quartier s'agite",
    histoire: "Tes voisins deviennent moins sages : ils peuvent te jouer des coups en douce, et un imprévu va tomber. Le jeu freine aussi celui qui mène et aide celui qui est dernier. Tu connais tout le jeu après ce niveau.",
    nouveau: ["Nouveau : coups en douce et imprévu", "Dès l'année 2, en bas des affaires, un coup en douce contre un voisin (rumeur ou débauchage), avec 1 chance sur 3 de te faire prendre. Un imprévu tombera une fois dans la partie. Et le 1er reçoit un bâton dans les roues, le dernier un coup de pouce, annoncés en début d'année."],
    secteurs: ["bar", "restaurant", "boulangerie"], duree: 3, difficulte: "facile",
    v4: { profil: "debrouillard", apport: 60000, bots: ["normal", "agressif"], climat: "calme", regle: "normal", imprevu: { type: "froid", an: 2 } },
    bots: [{}, {}],
    mission: "Garde la tête froide",
    paliers: [
      { txt: "Finir les 3 ans sans faire faillite", test: (e, id) => !(e.joueurs[id].faillites > 0) },
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 4, titre: "Une boutique pleine",
    histoire: "Une saison touristique record, des familles partout : les clients ne manquent pas. Regarde la jauge des clients et ce qui te limite : ton équipe ou ta salle. Le but, n'en laisser repartir aucun.",
    secteurs: ["boulangerie"], duree: 3, difficulte: "facile",
    v4: { profil: "commercial", apport: 65000, bots: ["normal", "normal"], climat: "touristes", regle: "familial", imprevu: false },
    bots: [{}, {}],
    mission: "Sers tout le quartier", mesure: (e, id) => bilan(e, id).clients, unite: "clients/jour", seuils: [40, 55, 70],
    palier: (x) => "Servir " + x + " clients par jour la dernière année",
  },
  {
    n: 5, titre: "Petit budget",
    histoire: "Tu démarres avec trois fois rien, et une nouvelle fac ouvre dans le quartier. Chaque euro compte : choisis bien ton local, ta gamme, et ne te mets pas à découvert.",
    secteurs: ["bar", "restaurant", "boulangerie"], duree: 3, difficulte: "normal",
    v4: { profil: "debrouillard", apport: 45000, bots: ["normal", "bon"], climat: "calme", regle: "fac", imprevu: { type: "panne", an: 2 } },
    bots: [{}, {}],
    mission: "Fais fructifier un petit budget", mesure: valeur4, unite: "€", seuils: [50000, 80000, 100000],
    palier: (x) => "Finir avec une boîte qui vaut " + kE(x),
  },
  {
    n: 6, titre: "Au carrefour",
    histoire: "Les touristes affluent et les emplacements du carrefour, au centre du plan (★), sont les plus passants. Trois concurrents bien armés les veulent aussi. Décroches-en un, quitte à surenchérir, puis fais-le rapporter.",
    secteurs: ["bar", "restaurant", "vetements"], duree: 3, difficulte: "normal",
    v4: { profil: "heritier", apport: 80000, bots: ["gros", "bon", "bon"], climat: "touristes", regle: "normal", imprevu: { type: "tournage", an: 2 } },
    bots: [{}, {}, {}],
    mission: "Ouvre au carrefour et rentabilise ta boutique", mesure: (e, id) => bilan(e, id).resultat, unite: "€", seuils: [4000, 15000, 26000],
    condition: coin,
    palier: (x, k) => k === 0 ? "Ouvrir au carrefour (★ au centre du plan) et y faire " + kE(x) + " de bénéfice la dernière année" : "Au carrefour, " + kE(x) + " de bénéfice la dernière année",
  },
  {
    n: 7, titre: "Une adresse chic",
    histoire: "Le quartier s'embourgeoise et ta gamme est chic. Ici, on ne brade pas : soigne tes salariés, ta salle, ne laisse repartir personne, et fais monter ta réputation.",
    secteurs: ["vetements"], gamme: "premium", duree: 5, difficulte: "normal",
    v4: { profil: "cuisinier", apport: 65000, bots: ["bon", "normal", "normal"], climat: "calme", regle: "embourgeoise", gamme: "premium" },
    bots: [{}, {}, {}],
    mission: "Fais monter ta réputation", mesure: (e, id) => bilan(e, id).note, unite: "★", seuils: [3.4, 3.8, 4.2],
    palier: (x) => "Finir avec une réputation de " + String(x).replace(".", ",") + " ★",
  },
  {
    n: 8, titre: "La crise",
    histoire: "Les aisés se serrent la ceinture, le quartier vieillit, et une nouvelle taxe tombera en année 3. Garde de la trésorerie : cinq ans sans jamais passer à découvert.",
    secteurs: ["boulangerie", "coiffeur", "restaurant", "bar"], duree: 5, difficulte: "normal",
    v4: { profil: "debrouillard", apport: 60000, bots: ["bon", "bon", "prudent"], climat: "crise", regle: "vieillit", imprevu: { type: "taxe", an: 3 } },
    bots: [{}, {}, {}],
    mission: "Traverse la crise sans jamais être à découvert", mesure: valeur4, unite: "€", seuils: [70000, 115000, 150000], condition: jamaisDecouvert,
    palier: (x, k) => k === 0 ? "Jamais à découvert et une boîte qui vaut " + kE(x) : "Jamais à découvert et " + kE(x) + " de valeur",
  },
  {
    n: 9, titre: "Coups bas", coups: true,
    histoire: "Tes trois voisins ne reculent devant rien : rumeurs et débauchages à tour de bras. Tiens bon, et rends-leur la monnaie si tu l'oses, sans te faire prendre.",
    secteurs: null, duree: 5, difficulte: "normal",
    v4: { profil: "cuisinier", apport: 65000, botsApport: 42000, bots: ["agressif", "agressif", "agressif"], climat: "reprise", regle: "normal" },
    bots: [{}, {}, {}],
    mission: "Survis aux coups bas et passe devant",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
      { txt: "Finir 1er en ayant réussi un coup sans te faire prendre", test: (e, id) => rang4(e, id) === 1 && (e.joueurs[id].coupsReussis || 0) > 0 && !e.joueurs[id].demasque },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 10, titre: "Le grand final", boss: true,
    histoire: "Un grand événement en année 3, des loyers qui s'envolent, et les trois meilleurs entrepreneurs du quartier en face. Gagne ici et tu as tout vu.",
    secteurs: null, duree: 5, difficulte: "difficile",
    v4: { profil: "commercial", apport: 70000, botsApport: 80000, bots: ["expert", "bon", "agressif"], climat: "jo", regle: "embourgeoise", imprevu: { type: "loyers", an: 4 } },
    bots: [{}, {}, {}],
    mission: "Bats les meilleurs du quartier",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
      { txt: "Finir 1er avec une boîte qui vaut au moins 150 000 €", test: (e, id) => rang4(e, id) === 1 && valeur4(e, id) >= 150000 },
    ],
    mesure: valeur4, unite: "€",
  },
  // ===== Chapitre 2 : le Vieux-Port, Marseille. Plus long, plus dur, toujours 4 joueurs au plus =====
  {
    n: 11, titre: "La bataille du carrefour",
    histoire: "Bienvenue au Vieux-Port. La rue devient piétonne en année 3 et trois concurrents lorgnent le même carrefour, dont un qui ne recule devant rien. Dispute les affaires et passe devant.",
    secteurs: ["restaurant", "bar"], duree: 4, difficulte: "normal",
    v4: { profil: "commercial", apport: 60000, botsApport: 60000, bots: ["agressif", "bon", "normal"], climat: "reprise", regle: "pietonne" },
    bots: [{}, {}, {}],
    mission: "Passe devant tout le monde",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
      { txt: "Finir 1er sans jamais être à découvert", test: (e, id) => rang4(e, id) === 1 && jamaisDecouvert(e, id) },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 12, titre: "Deux boutiques",
    histoire: "La reprise est là et les familles sont nombreuses : c'est le moment de grandir. Ouvre une 2e boutique dans une autre zone pour attirer sa clientèle, sans laisser filer ta réputation.",
    secteurs: null, duree: 5, difficulte: "normal",
    v4: { profil: "debrouillard", apport: 70000, botsApport: 70000, bots: ["bon", "bon", "gros"], climat: "reprise", regle: "familial" },
    bots: [{}, {}, {}],
    mission: "Ouvre une 2e boutique et reste devant",
    paliers: [
      { txt: "Ouvrir une 2e boutique", test: (e, id) => aB2(e, id) },
      { txt: "2e boutique, les 2 premiers et 3,3 ★", test: (e, id) => aB2(e, id) && rang4(e, id) <= 2 && bilan(e, id).note >= 3.3 },
      { txt: "2e boutique, 3,3 ★ et finir 1er", test: (e, id) => aB2(e, id) && rang4(e, id) === 1 && bilan(e, id).note >= 3.3 },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 13, titre: "Le dernier arrivé",
    histoire: "Tu arrives avec trois fois rien, face à trois rivaux qui ont de gros moyens. Ne te ruine pas : grandis au bon moment et rattrape ton retard.",
    secteurs: null, duree: 5, difficulte: "normal",
    v4: { profil: "debrouillard", apport: 40000, botsApport: 80000, bots: ["bon", "gros", "bon"], climat: "calme", regle: "normal" },
    bots: [{}, {}, {}],
    mission: "Rattrape les gros",
    paliers: [
      { txt: "Finir avec une boîte qui vaut 75 000 €", test: (e, id) => valeur4(e, id) >= 75000 },
      { txt: "Finir dans les 2 premiers", test: (e, id) => valeur4(e, id) >= 75000 && rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 14, titre: "Petit prix, gros volume",
    histoire: "Les étudiants envahissent le port et ta gamme est petit prix. Tes marges sont faibles : tu ne gagnes qu'en servant énormément de monde.",
    secteurs: ["boulangerie", "bar"], gamme: "entree", duree: 5, difficulte: "normal",
    v4: { profil: "commercial", apport: 55000, botsApport: 60000, bots: ["bon", "normal", "normal"], climat: "calme", regle: "fac", gamme: "entree" },
    bots: [{}, {}, {}],
    mission: "Sers les foules", mesure: (e, id) => bilan(e, id).clients, unite: "clients/jour", seuils: [55, 80, 105],
    palier: (x) => "Servir " + x + " clients par jour la dernière année",
  },
  {
    n: 15, titre: "Sans la banque",
    histoire: "Les banques ont fermé le robinet : personne ne peut emprunter, toi comme tes rivaux. Tu grandis uniquement avec ce que ta boutique rapporte.",
    secteurs: null, duree: 5, difficulte: "normal",
    v4: { profil: "debrouillard", apport: 65000, botsApport: 60000, bots: ["bon", "bon", "normal"], climat: "calme", regle: "normal", emprunt: false },
    bots: [{}, {}, {}],
    mission: "Grandis sans un euro de crédit", mesure: valeur4, unite: "€", seuils: [100000, 140000, 180000],
    palier: (x) => "Finir avec une boîte qui vaut " + kE(x),
  },
  {
    n: 16, titre: "Les requins",
    histoire: "Trois requins se partagent le quai et ne reculent devant rien : rumeurs et débauchages tous les ans. Tiens bon, et rends-leur la monnaie si tu l'oses.",
    secteurs: null, duree: 5, difficulte: "normal",
    v4: { profil: "cuisinier", apport: 60000, botsApport: 55000, bots: ["agressif", "agressif", "agressif"], climat: "reprise", regle: "normal" },
    bots: [{}, {}, {}],
    mission: "Survis aux requins",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
      { txt: "Finir 1er sans t'être jamais fait prendre", test: (e, id) => rang4(e, id) === 1 && !e.joueurs[id].demasque },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 17, titre: "La saison",
    histoire: "Six ans au rythme des touristes, et une vague de froid tombera en année 4. Les années fastes doivent payer le creux : garde de la réserve.",
    secteurs: null, duree: 6, difficulte: "normal",
    v4: { profil: "commercial", apport: 60000, bots: ["bon", "normal", "gros"], climat: "touristes", regle: "normal", imprevu: { type: "froid", an: 4 } },
    bots: [{}, {}, {}],
    mission: "Passe la saison", mesure: (e, id) => bilan(e, id).resultat, unite: "€", seuils: [10000, 30000, 50000],
    palier: (x) => "Faire " + kE(x) + " de bénéfice la dernière année",
  },
  {
    n: 18, titre: "Le chic dans la crise",
    histoire: "Ta gamme est chic, mais les aisés se serrent la ceinture et le quartier vieillit. Garde une belle réputation sans jamais passer à découvert.",
    secteurs: ["vetements", "restaurant"], gamme: "premium", duree: 5, difficulte: "normal",
    v4: { profil: "cuisinier", apport: 60000, bots: ["bon", "bon", "prudent"], climat: "crise", regle: "vieillit", gamme: "premium" },
    bots: [{}, {}, {}],
    mission: "Reste chic quand tout baisse", mesure: (e, id) => bilan(e, id).note, unite: "★", seuils: [3.9, 4.2, 4.5], condition: jamaisDecouvert,
    palier: (x) => "Jamais à découvert et " + String(x).replace(".", ",") + " ★ de réputation",
  },
  {
    n: 19, titre: "L'empire",
    histoire: "Six ans pour bâtir un empire sur le port : une 2e boutique, une grande rénovation, et la première place face à un expert.",
    secteurs: null, duree: 6, difficulte: "difficile",
    v4: { profil: "heritier", apport: 60000, botsApport: 80000, bots: ["expert", "bon", "gros"], climat: "reprise", regle: "embourgeoise" },
    bots: [{}, {}, {}],
    mission: "Bâtis un empire",
    paliers: [
      { txt: "Ouvrir une 2e boutique et faire une grande rénovation", test: (e, id) => aB2(e, id) && renov(e, id) },
      { txt: "2e boutique, rénovation et finir dans les 2 premiers", test: (e, id) => aB2(e, id) && renov(e, id) && rang4(e, id) <= 2 },
      { txt: "2e boutique, rénovation et finir 1er", test: (e, id) => aB2(e, id) && renov(e, id) && rang4(e, id) === 1 },
    ],
    mesure: valeur4, unite: "€",
  },
  {
    n: 20, titre: "Le boss du Vieux-Port", boss: true,
    histoire: "Trois experts tiennent le port, un grand événement attire les foules et les loyers s'envolent en année 4. Six ans pour les détrôner.",
    secteurs: null, duree: 6, difficulte: "difficile",
    v4: { profil: "heritier", apport: 80000, botsApport: 70000, bots: ["expert", "expert", "expert"], climat: "jo", regle: "embourgeoise", imprevu: { type: "loyers", an: 4 } },
    bots: [{}, {}, {}],
    mission: "Détrône les rois du port",
    paliers: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang4(e, id) <= 2 },
      { txt: "Finir 1er", test: (e, id) => rang4(e, id) === 1 },
      { txt: "Finir 1er avec une boîte qui vaut au moins 200 000 €", test: (e, id) => rang4(e, id) === 1 && valeur4(e, id) >= 200000 },
    ],
    mesure: valeur4, unite: "€",
  },
];

// Les 3 paliers d'un niveau : [{ txt, test }]
function paliersDe(x) {
  if (x.paliers) return x.paliers;
  return x.seuils.map((v, k) => ({ txt: x.palier(v, k), test: (e, id) => (!x.condition || x.condition(e, id)) && x.mesure(e, id) >= v }));
}

const niveau = (n) => NIVEAUX.find((x) => x.n === Number(n)) || null;

// Ce que l'appli affiche d'un niveau (sans les fonctions de test)
function publicNiveau(x) {
  return { n: x.n, titre: x.titre, histoire: x.histoire, mission: x.mission, secteurs: x.secteurs, gamme: x.gamme || null, duree: x.duree, difficulte: x.difficulte, nouveau: x.nouveau || null,
    budget: (x.v4 && x.v4.apport) || (x.v4 && x.v4.profil === "heritier" ? 80000 : x.v4 ? 60000 : x.contexte.budget), banque: "normale", nbBots: x.bots.length, coups: !!x.coups, boss: !!x.boss, tuto: !!x.tuto,
    etoiles: paliersDe(x).map((p) => p.txt), unite: x.mesure ? x.unite : null };
}

// Étoiles d'une partie terminée : chaque palier demande le précédent. Une faillite ou un abandon ne rapporte rien.
function etoilesDe(etat, id) {
  const x = etat.version === 3 ? NIVEAUX3.find((y) => y.n === Number(etat.campagne)) : niveau(etat.campagne), j = etat.joueurs[id];
  if (!x || !etat.historique.length) return { faites: [false, false, false], mesure: null };
  const fini = etat.historique.length >= etat.duree && !j.forfait;
  const faites = [];
  let ok = fini && j.faillites === 0;
  for (const p of paliersDe(x)) { ok = ok && !!p.test(etat, id); faites.push(ok); }
  const m0 = fini && x.mesure ? x.mesure(etat, id) : null;
  const arr = (v) => (v === null ? null : v < 10 ? Math.round(v * 100) / 100 : Math.round(v));
  // condition ratée (pas sur un coin, passé à découvert…) : le chiffre ne compte pas pour le record
  const condRatee = m0 !== null && x.condition && !x.condition(etat, id) ? (x.condition === coin ? "tu n'étais pas au carrefour" : x.condition === jamaisDecouvert ? "tu es passé à découvert" : "la condition n'est pas remplie") : null;
  return { faites, mesure: condRatee ? null : arr(m0), brute: arr(m0), condRatee };
}

// Options du moteur pour un niveau
function optionsMoteur(x) {
  const ctx = x.contexte || { regle: "pietonne", climat: "croissance", banque: "normale", budget: 100000, victoire: "valeur" };
  return { duree: x.duree, region: x.n > 10 ? "marseille" : "paris", coups: true, contexte: { lieu: x.n > 10 ? "vieuxport" : "marais", ...ctx } };
}

module.exports = { NIVEAUX3, NIVEAUX, SEUIL_CHAPITRE_2, niveau, publicNiveau, etoilesDe, optionsMoteur, paliersDe, euros };
