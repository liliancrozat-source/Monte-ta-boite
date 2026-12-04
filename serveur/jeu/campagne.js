// Campagne solo : les niveaux, chapitre par chapitre. Chaque niveau impose un contexte (quartier, règle, climat,
// banque, budget), un ou plusieurs secteurs au choix, des bots avec leur style, une durée, et UNE mission en 3 paliers.
// ★1 = la mission (c'est elle qui ouvre le niveau suivant), ★2 et ★3 = la même mission, en plus dur.
// Une faillite ne rapporte rien. Les étoiles gagnées restent acquises d'une tentative à l'autre.
// Seuils calibrés avec outils/campagne.js (bêta 2, décembre 2026) : ★1 réussie ~85 % au début, ~35 à 50 % sur la fin.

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
const valeur = (e, id) => B2.valeurEntreprise(e.joueurs[id]);
const anNiveau = (e, id, n) => { const k = e.historique.findIndex((h) => h.bilans[id] && h.bilans[id].niveau >= n); return k < 0 ? null : k + 1; };

const NIVEAUX = [
  {
    n: 1, titre: "Le premier comptoir", tuto: true,
    histoire: "Ton premier commerce : un bar dans le Marais. Un seul voisin, un coiffeur. Prends tes marques, on t'explique tout en route.",
    secteurs: ["bar"], duree: 3, difficulte: "facile", profil: "enfant",
    contexte: { regle: "pietonne", climat: "croissance", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ secteur: "coiffeur", style: "prudent" }],
    mission: "Fais grandir ta boîte", mesure: valeur, unite: "€", seuils: [600000, 1200000, 1900000],
    palier: (x) => "Finir avec une boîte qui vaut " + kE(x),
  },
  {
    n: 2, titre: "La boulangerie du coin",
    histoire: "Une boulangerie vient de fermer rue des Archives. Les touristes remplissent le quartier l'été et le désertent l'hiver : règle ton équipe pour ne laisser personne repartir les mains vides, sans payer des bras pour rien.",
    secteurs: ["boulangerie"], duree: 3, difficulte: "facile",
    contexte: { regle: "marche", climat: "touristes", banque: "normale", budget: 100000, victoire: "valeur" },
    bots: [{ secteur: "bar" }, { secteur: "vetements" }],
    mission: "Sers tout le quartier", mesure: (e, id) => bilan(e, id).clients, unite: "clients/jour", seuils: [140, 210, 290],
    palier: (x) => "Servir " + x + " clients par jour la dernière année",
  },
  {
    n: 3, titre: "À toi de choisir",
    histoire: "Petit budget, prix qui flambent et clients étudiants qui comptent chaque euro. Choisis ton commerce, ta gamme et ton prix : regarde le résultat estimé avant de valider.",
    secteurs: ["bar", "restaurant", "boulangerie"], duree: 3, difficulte: "normal",
    contexte: { regle: "etudiant", climat: "inflation", banque: "normale", budget: 60000, victoire: "valeur" },
    bots: [{}, {}],
    mission: "Fais fructifier un petit budget", mesure: valeur, unite: "€", seuils: [450000, 900000, 1450000],
    palier: (x) => "Finir avec une boîte qui vaut " + kE(x),
  },
  {
    n: 4, titre: "La guerre des restos",
    histoire: "Trois restaurants dans la même rue, il y en a un de trop. Les voisins du même secteur se prennent des clients : fais en sorte que ce ne soit pas toi qui trinques.",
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
    mission: "Décroche le local de rêve et rentabilise-le", mesure: (e, id) => bilan(e, id).resultat, unite: "€", seuils: [100000, 230000, 340000],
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
      { txt: "Devenir une Bonne adresse dès l'année 2", test: (e, id) => (anNiveau(e, id, 2) || 99) <= 2 },
      { txt: "Bonne adresse dès l'année 2, et finir 1er du quartier", test: (e, id) => (anNiveau(e, id, 2) || 99) <= 2 && rang(e, id) === 1 },
    ],
  },
  {
    n: 7, titre: "La crise",
    histoire: "Les clients comptent chaque euro, la banque ne prête presque plus, et le marché bouge chaque année. Lis les annonces, adapte ton équipe, et tiens cinq ans sans jamais passer dans le rouge.",
    secteurs: ["boulangerie", "coiffeur", "restaurant", "bar"], duree: 5, difficulte: "normal",
    contexte: { regle: "logement", climat: "crise", banque: "frileuse", budget: 60000, victoire: "valeur" },
    bots: [{}, {}, {}],
    mission: "Traverse la crise sans jamais être dans le rouge", mesure: valeur, unite: "€", seuils: [450000, 750000, 1200000], condition: jamaisRouge,
    palier: (x, k) => k === 0 ? "Jamais sous 0 € et une boîte qui vaut " + kE(x) : "Jamais sous 0 € et " + kE(x) + " de valeur",
  },
  {
    n: 8, titre: "Coups bas", coups: true,
    histoire: "Tes quatre voisins ne reculent devant rien : faux avis, contrôles, débauchages. Défends-toi avec un avocat, et rends-leur la monnaie si tu l'oses : un coup contre le 1er frappe plus fort.",
    secteurs: null, duree: 5, difficulte: "difficile",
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
    n: 9, titre: "La deuxième boutique",
    histoire: "Une banque très généreuse et pas d'impôt les deux premières années : c'est le moment de grandir. Ouvre une deuxième boutique tenue par un gérant, et fais monter la valeur de ton affaire.",
    secteurs: null, duree: 5, difficulte: "normal",
    contexte: { regle: "franche", climat: "croissance", banque: "genereuse", budget: 100000, victoire: "valeur" },
    bots: [{}, {}, {}],
    mission: "Ouvre une 2e boutique et fais grimper ta valeur", mesure: valeur, unite: "€", seuils: [1000000, 2000000, 3000000], condition: (e, id) => (e.joueurs[id].boutiques || []).length >= 1,
    palier: (x, k) => k === 0 ? "Ouvrir une 2e boutique et finir avec une boîte qui vaut " + kE(x) : "Une 2e boutique et " + kE(x) + " de valeur",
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
      { txt: "Finir 1er avec une boîte qui vaut au moins 1,5 M€", test: (e, id) => rang(e, id) === 1 && valeur(e, id) >= 1500000 },
    ],
    mesure: valeur, unite: "€",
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
  return { n: x.n, titre: x.titre, histoire: x.histoire, mission: x.mission, secteurs: x.secteurs, gamme: x.gamme || null, duree: x.duree, difficulte: x.difficulte,
    budget: x.contexte.budget, banque: x.contexte.banque, nbBots: x.bots.length, coups: !!x.coups, boss: !!x.boss, tuto: !!x.tuto,
    etoiles: paliersDe(x).map((p) => p.txt), unite: x.mesure ? x.unite : null };
}

// Étoiles d'une partie terminée : chaque palier demande le précédent. Une faillite ou un abandon ne rapporte rien.
function etoilesDe(etat, id) {
  const x = niveau(etat.campagne), j = etat.joueurs[id];
  if (!x || !etat.historique.length) return { faites: [false, false, false], mesure: null };
  const fini = etat.historique.length >= etat.duree && !j.forfait;
  const faites = [];
  let ok = fini && j.faillites === 0;
  for (const p of paliersDe(x)) { ok = ok && !!p.test(etat, id); faites.push(ok); }
  const m = fini && x.mesure ? x.mesure(etat, id) : null;
  return { faites, mesure: m === null ? null : m < 10 ? Math.round(m * 100) / 100 : Math.round(m) };
}

// Options du moteur pour un niveau
function optionsMoteur(x) {
  return { duree: x.duree, region: "paris", coups: !!x.coups, contexte: { lieu: "marais", ...x.contexte } };
}

module.exports = { NIVEAUX, SEUIL_CHAPITRE_2, niveau, publicNiveau, etoilesDe, optionsMoteur, paliersDe, euros };
