// Campagne solo : les niveaux, chapitre par chapitre. Chaque niveau impose un contexte (quartier, règle, climat,
// banque, budget), un ou plusieurs secteurs au choix, des bots avec leur style, une durée, et 3 étoiles.
// Étoile 1 : finir sans faillite. Étoiles 2 et 3 : un objectif propre au niveau.
// Les étoiles se cumulent d'une tentative à l'autre : pas besoin de tout réussir dans la même partie.

const M = require("./moteur");

const SEUIL_CHAPITRE_2 = 15;
const euros = (n) => Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ") + " €";

// Aides pour les tests d'étoiles
const dernier = (etat) => etat.historique.at(-1);
const rang = (etat, id) => dernier(etat).classement.indexOf(id) + 1;
const bilan = (etat, id) => dernier(etat).bilans[id];
const autres = (etat, id) => Object.values(etat.joueurs).filter((j) => j.id !== id);

const NIVEAUX = [
  {
    n: 1, titre: "Le premier comptoir", tuto: true,
    histoire: "Ton premier commerce : un bar rue Vieille-du-Temple. Un seul voisin, un coiffeur. Prends tes marques, on t'explique tout en route.",
    secteurs: ["bar"], duree: 3, difficulte: "facile", profil: "enfant",
    contexte: { regle: "pietonne", climat: "croissance", banque: "normale", budget: 100000, victoire: "riche" },
    bots: [{ secteur: "coiffeur", style: "prudent" }],
    etoiles: [
      { txt: "Finir 1er du quartier", test: (e, id) => rang(e, id) === 1 },
      { txt: "Note des clients d'au moins 3,9", test: (e, id) => e.joueurs[id].note >= 3.9, mesure: (e, id) => e.joueurs[id].note, unite: "note" },
    ],
  },
  {
    n: 2, titre: "La boulangerie du coin",
    histoire: "Une boulangerie vient de fermer rue des Archives. Reprends le flambeau : le marché du dimanche t'amène du monde, à toi de bien servir.",
    secteurs: ["boulangerie"], duree: 3, difficulte: "facile",
    contexte: { regle: "marche", climat: "touristes", banque: "normale", budget: 100000, victoire: "riche" },
    bots: [{ secteur: "bar" }, { secteur: "vetements" }],
    etoiles: [
      { txt: "Aucun client refusé la dernière année", test: (e, id) => { const b = bilan(e, id); return b.refuses <= Math.max(2, (b.clients + b.refuses) * .01); } },
      { txt: "Trésorerie finale d'au moins 400 000 €", test: (e, id) => e.joueurs[id].treso >= 400000, mesure: (e, id) => e.joueurs[id].treso, unite: "€" },
    ],
  },
  {
    n: 3, titre: "À toi de choisir",
    histoire: "Petit budget, prix qui flambent : choisis ton commerce parmi trois et tiens tes comptes sans t'endetter.",
    secteurs: ["bar", "restaurant", "boulangerie"], duree: 3, difficulte: "normal",
    contexte: { regle: "etudiant", climat: "inflation", banque: "normale", budget: 60000, victoire: "riche" },
    bots: [{}, {}],
    etoiles: [
      { txt: "Finir sans aucune dette", test: (e, id) => e.joueurs[id].dette < 1 },
      { txt: "Finir 1er du quartier", test: (e, id) => rang(e, id) === 1 },
    ],
  },
  {
    n: 4, titre: "La guerre des restos",
    histoire: "Trois restaurants dans la même rue, il y en a un de trop. Fais en sorte que ce ne soit pas toi.",
    secteurs: ["restaurant"], duree: 3, difficulte: "facile",
    contexte: { regle: "marche", climat: "croissance", banque: "normale", budget: 100000, victoire: "riche" },
    bots: [{ secteur: "restaurant", style: "opportuniste" }, { secteur: "restaurant", style: "prudent" }, { secteur: "vetements" }],
    etoiles: [
      { txt: "Finir devant les 2 autres restaurants", test: (e, id) => autres(e, id).filter((j) => j.secteur === "restaurant").every((j) => rang(e, j.id) > rang(e, id)) },
      { txt: "Note des clients d'au moins 3,9", test: (e, id) => e.joueurs[id].note >= 3.9, mesure: (e, id) => e.joueurs[id].note, unite: "note" },
    ],
  },
  {
    n: 5, titre: "Le local de rêve", reve: true,
    histoire: "Un local d'angle de 140 m² se libère rue des Francs-Bourgeois. Trois concurrents le veulent aussi : prépare ton enchère.",
    secteurs: ["bar", "restaurant", "vetements"], duree: 3, difficulte: "normal",
    contexte: { regle: "pietonne", climat: "touristes", banque: "genereuse", budget: 150000, victoire: "riche" },
    bots: [{ style: "ambitieux", intensite: .5 }, { style: "ambitieux", intensite: .5 }, { style: "ambitieux", intensite: .5 }],
    etoiles: [
      { txt: "Décrocher le local de rêve", test: (e, id) => e.joueurs[id].local && e.joueurs[id].local.id === e.reve },
      { txt: "Bénéfice d'au moins 250 000 € la dernière année", test: (e, id) => bilan(e, id).resultat >= 250000, mesure: (e, id) => bilan(e, id).resultat, unite: "€" },
    ],
  },
  {
    n: 6, titre: "Le chic du Marais",
    histoire: "Une boutique de vêtements haut de gamme, dans un quartier qui s'embourgeoise. Ici, pas question de brader : tu restes en premium.",
    secteurs: ["vetements"], gamme: "premium", duree: 5, difficulte: "normal",
    contexte: { regle: "embourgeoise", climat: "croissance", banque: "normale", budget: 150000, victoire: "riche" },
    bots: [{ secteur: "vetements" }, {}, {}],
    etoiles: [
      { txt: "Le plus gros chiffre d'affaires du quartier", test: (e, id) => autres(e, id).every((j) => j.caCumule < e.joueurs[id].caCumule) },
      { txt: "Note des clients d'au moins 4,2", test: (e, id) => e.joueurs[id].note >= 4.2, mesure: (e, id) => e.joueurs[id].note, unite: "note" },
    ],
  },
  {
    n: 7, titre: "La crise",
    histoire: "Les clients comptent chaque euro et la banque ne prête presque plus. Tiens bon cinq ans sans jamais passer dans le rouge.",
    secteurs: ["boulangerie", "coiffeur", "restaurant", "bar"], duree: 5, difficulte: "normal",
    contexte: { regle: "vieillissant", climat: "crise", banque: "frileuse", budget: 100000, victoire: "riche" },
    bots: [{}, {}, {}],
    etoiles: [
      { txt: "Trésorerie jamais sous 0 €", test: (e, id) => e.historique.every((h) => h.bilans[id].treso >= 0) },
      { txt: "Finir 1er du quartier", test: (e, id) => rang(e, id) === 1 },
    ],
  },
  {
    n: 8, titre: "Coups bas", coups: true,
    histoire: "Tes trois voisins ne reculent devant rien : faux avis, inspections, rumeurs. Défends-toi, et rends-leur la monnaie si tu l'oses.",
    secteurs: null, duree: 5, difficulte: "normal",
    contexte: { regle: "mode", climat: "croissance", banque: "normale", budget: 100000, victoire: "riche" },
    bots: [{ style: "fourbe" }, { style: "fourbe" }, { style: "fourbe" }],
    etoiles: [
      { txt: "Réussir un coup en douce sans te faire prendre", test: (e, id) => (e.joueurs[id].coupsReussis || 0) > 0 && !e.joueurs[id].demasque },
      { txt: "Finir 1er du quartier", test: (e, id) => rang(e, id) === 1 },
    ],
  },
  {
    n: 9, titre: "Le pari",
    histoire: "30 000 € en poche, mais une banque très généreuse. Emprunte gros, rembourse tout, et vends ton affaire au meilleur prix.",
    secteurs: null, duree: 5, difficulte: "normal",
    contexte: { regle: "franche", climat: "croissance", banque: "genereuse", budget: 30000, victoire: "revente" },
    bots: [{}, {}, {}],
    etoiles: [
      { txt: "Finir sans aucune dette", test: (e, id) => e.joueurs[id].dette < 1 },
      { txt: "Valeur de revente d'au moins 1,5 million €", test: (e, id) => M.score(e, e.joueurs[id]) >= 1500000, mesure: (e, id) => M.score(e, e.joueurs[id]), unite: "€" },
    ],
  },
  {
    n: 10, titre: "Le grand final", boss: true,
    histoire: "Les quatre meilleurs entrepreneurs du Marais t'attendent. Gagne ici et le Vieux-Port est à toi.",
    secteurs: null, duree: 5, difficulte: "difficile",
    contexte: { regle: "logement", climat: "inflation", banque: "normale", budget: 100000, victoire: "riche" },
    bots: [{ style: "ambitieux" }, { style: "opportuniste" }, { style: "prudent" }, { style: "ambitieux" }],
    etoiles: [
      { txt: "Finir dans les 2 premiers", test: (e, id) => rang(e, id) <= 2 },
      { txt: "Finir 1er avec au moins 500 000 € de trésorerie nette", test: (e, id) => rang(e, id) === 1 && M.tresoNette(e.joueurs[id]) >= 500000, mesure: (e, id) => M.tresoNette(e.joueurs[id]), unite: "€" },
    ],
  },
];
const PREMIERE = { txt: "Finir sans faillite" };

const niveau = (n) => NIVEAUX.find((x) => x.n === Number(n)) || null;

// Ce que l'appli affiche d'un niveau (sans les fonctions de test)
function publicNiveau(x) {
  return { n: x.n, titre: x.titre, histoire: x.histoire, secteurs: x.secteurs, gamme: x.gamme || null, duree: x.duree, difficulte: x.difficulte,
    budget: x.contexte.budget, banque: x.contexte.banque, nbBots: x.bots.length, coups: !!x.coups, boss: !!x.boss, tuto: !!x.tuto,
    etoiles: [PREMIERE.txt].concat(x.etoiles.map((e) => e.txt)), unite: x.etoiles[1].unite || null };
}

// Étoiles gagnées à la fin d'une partie : [sans faillite, objectif 2, objectif 3] et la mesure de l'étoile 3 pour le record
function etoilesDe(etat, id) {
  const x = niveau(etat.campagne), j = etat.joueurs[id];
  if (!x || !etat.historique.length) return { faites: [false, false, false], mesure: null };
  const fini = etat.historique.length >= etat.duree && !j.forfait;
  const ok = fini && j.faillites === 0;
  const faites = [ok, ok && !!x.etoiles[0].test(etat, id), ok && !!x.etoiles[1].test(etat, id)];
  const m = fini && x.etoiles[1].mesure ? x.etoiles[1].mesure(etat, id) : null;
  return { faites, mesure: m === null ? null : m < 10 ? Math.round(m * 100) / 100 : Math.round(m) };
}

// Options du moteur pour un niveau
function optionsMoteur(x) {
  return { duree: x.duree, region: "paris", coups: !!x.coups, contexte: { lieu: "marais", ...x.contexte } };
}

module.exports = { NIVEAUX, SEUIL_CHAPITRE_2, niveau, publicNiveau, etoilesDe, optionsMoteur, euros };
