// Moteur de Monte ta boîte : tirage du contexte, locaux, création du commerce, calcul des exercices, score.
// Déterministe : tout le hasard passe par des flux à graine (hasard.js), jamais par Math.random.
// L'état est un objet JSON simple, rangé tel quel dans la colonne « jeu » de la partie.

const { flux } = require("./hasard");
const D = require("./donnees");
const Q = require("./quartier");
const B2 = require("./beta2");

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const arrondi = (x, pas) => Math.round(x / pas) * pas;
const mult = (...v) => v.reduce((a, b) => a * (b === undefined ? 1 : b), 1);

// ================= Lancement =================

// options : { duree, region: "paris" | "france", classe, victoire?, contexte?: { lieu, regle, climat, banque, budget, victoire }, profils?: { id: profil } }
function creerPartie(graine, joueurs, options = {}) {
  const h = flux(graine, "contexte");
  const region = options.region || "paris";
  const force = options.contexte || {}; // campagne : contexte imposé par le niveau
  // on tire toujours tout, dans le même ordre, puis on remplace ce qui est imposé
  const lieuTire = h.choisir(region === "paris" ? D.LIEUX_PARIS : Object.keys(D.LIEUX));
  const lieu = force.lieu || lieuTire;
  const victoiresPossibles = Object.keys(D.VICTOIRES).filter((v) => !options.classe || D.VICTOIRES[v].classe);
  const victoireTiree = h.choisir(victoiresPossibles); // tirée quand même : l'ordre des tirages ne change pas
  const budgetTire = h.choisir(D.BUDGETS);
  const budget = force.budget ? D.BUDGETS.find((b) => b.montant === force.budget) : budgetTire;
  const regle = h.choisir(D.REGLES).id, climat = h.choisir(D.CLIMATS).id, banque = h.choisir(D.BANQUES).id;
  const contexte = {
    lieu,
    regle: force.regle || regle,
    climat: force.climat || climat,
    banque: force.banque || banque,
    budget: budget.montant,
    victoire: force.victoire || options.victoire || "valeur",
    gouts: {},
  };
  // la demande par secteur garde le caractère du quartier, mais varie à chaque partie
  for (const s of D.secteursDuLieu(lieu)) contexte.gouts[s] = (D.LIEUX[lieu].gouts[s] || 1) * h.entre(.75, 1.25);
  const profils = h.melanger(D.PROFILS);
  const etat = {
    version: 2, graine: String(graine), duree: options.duree || 5, classe: !!options.classe,
    annee: 0, phase: "secteur", contexte, tendances: {}, locaux: [], joueurs: {}, historique: [],
    options: { coups: !!options.coups },
    // le grand événement de la ville tombe une fois, la même année pour tous
    anneeEvenement: 2 + Math.floor(h.nombre() * Math.max(1, Math.min(3, (options.duree || 5) - 2))),
    creances: [], partenariats: [],
  };
  for (const s of Object.keys(contexte.gouts)) etat.tendances[s] = 1;
  joueurs.forEach((j, i) => {
    const impose = options.profils && options.profils[j.id] && D.PROFILS.find((x) => x.id === options.profils[j.id]);
    const p = impose || profils[i % profils.length];
    const treso = arrondi(budget.montant * (p.effets.treso || 1), 1000);
    etat.joueurs[j.id] = {
      id: j.id, nom: j.nom, bot: !!j.bot, profil: p.id,
      treso, dette: 0, pretMax: arrondi(treso * plafondPret(etat, p), 1000),
      secteur: null, local: null, gamme: null, prix: null, salaries: 0,
      note: noteRef(etat), renov: 0, innovations: [], faillites: 0, equipe: [], momentsVus: [], coupsTentes: 0,
      caCumule: 0, resultats: [], pretsAccordes: 0, enseigne: null,
    };
  });
  return etat;
}

function plafondPret(etat, profil) {
  const b = D.BANQUES.find((x) => x.id === etat.contexte.banque);
  return Math.max(.5, b.fois + (profil.effets.pretFois || 0));
}
const profilDe = (j) => D.PROFILS.find((p) => p.id === j.profil);
const regleDe = (etat) => D.REGLES.find((r) => r.id === etat.contexte.regle);
const climatDe = (etat) => D.CLIMATS.find((c) => c.id === etat.contexte.climat);
const banqueDe = (etat) => D.BANQUES.find((b) => b.id === etat.contexte.banque);
const tauxBanque = (etat, j) => Math.max(.01, banqueDe(etat).taux + (profilDe(j).effets.taux || 0) - (j.remiseTaux || 0));
const tauxDe = (etat, j) => j.tauxPerso !== undefined && j.dette > 0 ? j.tauxPerso : tauxBanque(etat, j);
// Chance que la banque accepte un taux demandé : 100 % au taux affiché, −40 points par point de taux en moins (au moins 10 %)
const chanceEmprunt = (etat, j, demande) => { const r = Math.max(0, tauxBanque(etat, j) - demande); return Math.max(.1, 1 - 40 * r); };

// ---------- Locaux ----------
const ATOUTS = [
  { id: "terrasse", nom: "Terrasse", clients: 1.05, score: 2 },
  { id: "angle", nom: "Angle de rue, double vitrine", clients: 1.08, score: 2 },
  { id: "cuisine", nom: "Cuisine équipée", score: 1 },
  { id: "licence", nom: "Licence IV déjà en place", clients: 1.05, pour: ["bar", "boite", "brasserie"], score: 1 },
  { id: "cave", nom: "Cave voûtée", capacite: 1.1, score: 1 },
  { id: "neuf", nom: "Refait à neuf", note: .1, score: 2 },
];
const DEFAUTS = [
  { id: "travaux", nom: "Travaux à prévoir", cout: 10000, score: -2 },
  { id: "bail", nom: "Bail court (3 ans)", score: -1 },
  { id: "pascuisine", nom: "Pas d'extraction : pas de cuisine", interdit: ["restaurant", "boulangerie", "tacos"], score: -1 },
  { id: "cour", nom: "Au fond d'une cour", clients: .85, score: -2 },
  { id: "revise", nom: "Loyer révisé chaque année", loyerParAn: .04, score: -1 },
];

function genererLocaux(etat) {
  const h = flux(etat.graine, "locaux", etat.annee);
  // bêta 2 : les locaux sont les cases libres du plan du quartier
  if (etat.version >= 2) {
    if (!etat.quartier) Q.genererQuartier(etat);
    const L = Q.locauxLibres(etat, h);
    L.forEach((l, i) => { l.id = i; });
    etat.locaux = L;
    return L;
  }
  const lieu = D.LIEUX[etat.contexte.lieu], regle = regleDe(etat);
  const n = Object.keys(etat.joueurs).length + 2;
  let surfaces = h.melanger([35, 45, 60, 70, 80, 100, 120, 140, 180]).slice(0, n);
  if (!surfaces.some((m) => m >= 120)) surfaces[0] = 140;   // toujours de quoi ouvrir une boîte ou une salle
  if (!surfaces.some((m) => m >= 90)) surfaces[1] = 100;
  const rues = h.melanger(RUES[etat.contexte.lieu] || ["rue du Commerce"]);
  const L = surfaces.map((m2, i) => {
    const passage = h.entier(1, 3);
    const atout = h.proba(.75) ? h.choisir(ATOUTS).id : null;
    let defaut = h.proba(.7) ? h.choisir(DEFAUTS).id : null;
    if (atout === "cuisine" && defaut === "pascuisine") defaut = "travaux";
    const loyerMois = arrondi(m2 * lieu.loyer * (regle.effets.loyer || 1) * [.8, 1, 1.3][passage - 1], 50);
    const score = passage * 2 + (atout ? ATOUTS.find((a) => a.id === atout).score : 0) + (defaut ? DEFAUTS.find((d) => d.id === defaut).score : 0) + m2 / 50;
    return { id: i, rue: `${h.entier(2, 60)} ${rues[i % rues.length]}`, m2, passage, atout, defaut, loyerMois, score };
  });
  L.slice().sort((a, b) => a.score - b.score).forEach((l, rang) => { l.pdp = Math.max(3000, arrondi(etat.contexte.budget * (.08 + rang * .07), 1000)); });
  etat.locaux = L;
  return L;
}
const atoutDe = (l) => l && l.atout ? ATOUTS.find((a) => a.id === l.atout) : null;
const defautDe = (l) => l && l.defaut ? DEFAUTS.find((d) => d.id === l.defaut) : null;
function compatible(l, secteur) {
  const s = D.SECTEURS[secteur], d = defautDe(l);
  return l.m2 >= s.min && !(d && d.interdit && d.interdit.includes(secteur));
}

// Enchère : le plus offrant l'emporte, au prix de la 2e offre plus un palier (comme une enchère montante).
// offres : [{ joueur, max }] ; renvoie { gagnant, prix }.
function adjuger(etat, local, offres) {
  const pas = Math.max(1000, arrondi(local.pdp * .08, 1000));
  const h = flux(etat.graine, "enchere", etat.annee, local.id);
  const tri = h.melanger(offres).sort((a, b) => b.max - a.max);
  const prix = tri.length > 1 ? Math.min(tri[0].max, Math.max(local.pdp, tri[1].max + pas)) : local.pdp;
  return { gagnant: tri[0].joueur, prix, pas };
}

// Attribue un local à un joueur, au prix donné. L'emprunt couvre ce qui dépasse la trésorerie.
function attribuerLocal(etat, joueurId, localId, prix) {
  const j = etat.joueurs[joueurId], l = etat.locaux[localId];
  const manque = Math.max(0, prix - j.treso);
  if (manque > j.pretMax) throw new Error("Au-delà du plafond de la banque");
  j.local = { ...l };
  j.treso -= prix - manque;
  j.dette += manque; j.pretMax -= manque;
  j.paye = prix;
  const d = defautDe(l); if (d && d.cout) j.treso -= d.cout;
}

// Création du commerce : enseigne, gamme, prix, salariés, emprunt en plus.
function creerCommerce(etat, joueurId, { enseigne, gamme, prix, salaries, emprunt = 0 }) {
  const j = etat.joueurs[joueurId], s = D.SECTEURS[j.secteur], b = s.bandes[gamme];
  j.enseigne = enseigne || s.nom;
  j.gamme = gamme;
  j.prix = borne(prix, b[0], b[1]);
  j.salaries = borne(Math.round(salaries), 0, maxSalaries(j));
  const e = Math.min(Math.max(0, emprunt), j.pretMax);
  j.dette += e; j.treso += e; j.pretMax -= e;
  require("./contenu").ajusterEquipe(flux(etat.graine, "equipe", 0, joueurId), j);
}
const maxSalaries = (j) => Math.max(1, Math.min(50, Math.ceil(j.local.m2 * D.SECTEURS[j.secteur].dens / D.SECTEURS[j.secteur].prod * 1.3) + 1));

// ================= Calcul d'une année =================
// Bêta 2 : salle « serrée » au-delà de 85 %, et écart entre haute et basse saison selon le tourisme du quartier
const SERRE = .85;
// note de départ (et note « normale » pour la demande) : 3,5 en bêta 2, sous le seuil de Bonne adresse
const noteRef = (etat) => etat.version >= 2 ? B2.B2.noteDepart : D.REGLAGES.noteDepart;
// prix le plus haut permis : en bêta 2, on peut dépasser la gamme de 20 % (la note en pâtit)
const prixHaut = (etat, s, gamme) => { const b = s.bandes[gamme]; if (etat.version < 2) return b[1]; const pas = b[1] - b[0] > 40 ? 5 : b[1] - b[0] > 10 ? 1 : .5; return Math.round(b[1] * B2.B2.prixAuDela / pas) * pas; };
const saisonDe = (lieu) => borne(.12 + (lieu.touristes - 1) * .4, .08, .3);

// Demande, capacité et ventes d'un joueur pour des réglages donnés (sans hasard : sert aussi aux estimations affichées).
function estimer(etat, j, r = {}, mods = {}) {
  const ctx = etat.contexte, s = D.SECTEURS[j.secteur], lieu = D.LIEUX[ctx.lieu];
  const regle = regleDe(etat).effets, climat = climatDe(etat).effets, prof = profilDe(j).effets;
  const gamme = r.gamme || j.gamme, prix = r.prix ?? j.prix, sal = r.salaries ?? j.salaries;
  const l = j.local, atout = atoutDe(l), defaut = defautDe(l);
  const an = etat.annee || 1;

  const pouvoir = lieu.pouvoir * (climat.pouvoir || 1) * (1 + (regle.pouvoirParAn || 0) * (an - 1));
  const touristes = 1 + (lieu.touristes * (climat.touristes || 1) - 1) * .3 * (prof.touristes || 1);
  // Volume selon la gamme : l'entrée de gamme attire beaucoup plus de monde, le premium beaucoup moins,
  // à peu près à proportion des prix. Le pouvoir d'achat du quartier fait pencher la balance.
  const milieu = (s.bandes.milieu[0] + s.bandes.milieu[1]) / 2, moy = (x) => (x[0] + x[1]) / 2;
  const gammeMult = gamme === "entree" ? Math.pow(milieu / moy(s.bandes.entree), 1.25) * Math.sqrt(1 / pouvoir) * (climat.entree || 1)
    : gamme === "premium" ? Math.pow(milieu / moy(s.bandes.premium), 1.2) * Math.pow(pouvoir, 1.2) * (climat.premium || 1) * (s.premiumDur ? .45 : 1) : 1;

  // part de clientèle selon le prix comparé à ce que la clientèle accepte
  const niv = B2.niveauDe(j);
  const b = s.bandes[gamme], ref = (b[0] + b[1]) / 2 * Math.pow(pouvoir, .3) * (climat.prixAccepte || 1) * (prof.prixAccepte || 1) * (j.prixMult || 1) * (niv >= 3 ? B2.B2.prixNiveau3 : 1);
  const part = borne(1 - D.REGLAGES.elasticite * (regle.sensPrix || 1) * (prix - ref) / ref, .15, 1.5);

  // concurrence directe entre joueurs du même secteur : un petit effet seulement
  const memes = Object.values(etat.joueurs).filter((x) => x.secteur === j.secteur && !x.elimine).length;
  const concurrence = 1 / (1 + .12 * (memes - 1));

  const marketing = (mods.marketing || 1);
  let demande = mult(
    s.base, Math.pow(lieu.affluence, .7), touristes, ctx.gouts[j.secteur] || 1, etat.tendances[j.secteur] || 1,
    regle.affluence, (regle.secteurs || {})[j.secteur], climat.affluence, (climat.secteurs || {})[j.secteur],
    gammeMult, part, concurrence, l.passageMult || [.8, 1, 1.2][l.passage - 1], l.case !== undefined ? Q.voisinage(etat, l.case, j.secteur, j.id) : 1, atout && (!atout.pour || atout.pour.includes(j.secteur)) && atout.clients || 1, defaut && defaut.clients || 1,
    Math.pow(j.note / noteRef(etat), 1.5), j.clientele || 1, Math.pow(1.04, j.renov), marketing, mods.clients, j.bonusClients || 1, B2.B2.bonusNiveau[niv], j.commJusqua && an <= j.commJusqua ? 1.1 : 1,
  );
  for (const i of j.innovations) if (i.reussie && i.clients) demande *= i.clients;
  if (an === 1) demande *= s.demarrage; else if (an === 2 && s.demarrage < 1) demande *= (1 + s.demarrage) / 2;

  // le premium demande plus de temps par client, l'entrée de gamme va plus vite
  const prodMult = (j.prodMult || 1) * (prof.prod || 1) * (an <= 2 ? (prof.prodDebut || 1) : 1) * (gamme === "entree" ? 1.15 : gamme === "premium" ? .7 : 1);
  if (etat.version >= 2) {
    // Bêta 2 : une salle bondée se paie (au-delà de 85 % de la salle, chaque salarié en plus sert moitié moins),
    // et la demande n'est pas la même en haute et en basse saison.
    const mult = (mods.capacite || 1) * (j.capaciteMult || 1);
    const capLocal = l.m2 * s.dens * (atout && atout.capacite || 1) * (gamme === "entree" ? 1.3 : gamme === "premium" ? .8 : 1) * mult;
    let capEquipe = sal * s.prod * prodMult * mult;
    const serre = SERRE * capLocal;
    if (capEquipe > serre) capEquipe = serre + (capEquipe - serre) * .5;
    const capacite = Math.min(capEquipe, capLocal), a = saisonDe(lieu);
    const haute = demande * (1 + a), basse = demande * (1 - a);
    const clients = Math.max(0, .5 * Math.min(haute, capacite) + .5 * Math.min(basse, capacite));
    const refuses = .5 * Math.max(0, haute - capacite) + .5 * Math.max(0, basse - capacite);
    let ca = clients * prix * (j.prixReel || 1) * (s.mensuel ? 12 : s.jours) * (mods.ca || 1);
    for (const i of j.innovations) if (i.reussie && i.ca) ca *= i.ca;
    return { demande, capacite, clients, ca, ref, part, refuses, haute, basse, capLocal, occPic: capLocal > 0 ? Math.min(haute, capacite) / capLocal : 0, remplissage: capacite > 0 ? clients / capacite : 0 };
  }
  const capacite = Math.min(sal * s.prod * prodMult, l.m2 * s.dens * (atout && atout.capacite || 1) * (gamme === "entree" ? 1.3 : gamme === "premium" ? .8 : 1)) * (mods.capacite || 1) * (j.capaciteMult || 1);
  const clients = Math.max(0, Math.min(demande, capacite));
  let ca = clients * prix * (j.prixReel || 1) * (s.mensuel ? 12 : s.jours) * (mods.ca || 1);
  for (const i of j.innovations) if (i.reussie && i.ca) ca *= i.ca;
  return { demande, capacite, clients, ca, ref, part, remplissage: capacite > 0 ? clients / capacite : 0 };
}

// Joue un exercice pour tous les joueurs.
// decisions : { [joueurId]: { prix, salaries, gamme, action, emprunt, rembourser, mods } }
// mods vient des moments forts, affaires, deals et coups : { clients, capacite, ca, cout, extra, note, marketing }
function jouerExercice(etat, decisions = {}) {
  etat.annee += 1;
  const an = etat.annee, regle = regleDe(etat).effets, climat = climatDe(etat).effets;
  const h = flux(etat.graine, "exercice", an);
  // bêta 2 : les tendances de l'année sont tirées avant les décisions (annoncées aux joueurs), pas ici
  if (etat.version < 2) for (const s of Object.keys(etat.tendances)) etat.tendances[s] = borne(etat.tendances[s] * (1 + h.normal(0, .05)), .7, 1.4);
  const bilans = {};

  for (const id of Object.keys(etat.joueurs)) {
    const j = etat.joueurs[id];
    const d = decisions[id] || {};
    const prof = profilDe(j).effets, s = D.SECTEURS[j.secteur];
    const hj = flux(etat.graine, "exercice", an, "joueur", id);
    const mods = { ...(d.mods || {}) };
    let cout = mods.cout || 0, extra = mods.extra || 0;
    // bêta 2 : les améliorations s'amortissent (1/5 de leur prix par an)
    const amort = B2.amortissementDe(j, an); cout += amort;

    // réglages de l'année
    if (d.gamme && d.gamme !== j.gamme) { cout += D.REGLAGES.changementGamme; j.gamme = d.gamme; }
    const bande = s.bandes[j.gamme];
    const haut = prixHaut(etat, s, j.gamme);
    if (d.prix !== undefined) j.prix = borne(d.prix, bande[0], haut); else j.prix = borne(j.prix, bande[0], haut);
    if (d.salaries !== undefined) {
      const n = borne(Math.round(d.salaries), 0, maxSalaries(j));
      if (n < j.salaries) cout += (j.salaries - n) * D.REGLAGES.indemnite;
      j.salaries = n;
    }
    let emprunt = null;
    if (d.emprunt > 0) {
      const e = Math.min(d.emprunt, j.pretMax), base = tauxBanque(etat, j);
      const demande = d.tauxDemande !== undefined ? borne(d.tauxDemande, base - .02, base) : base;
      const chance = chanceEmprunt(etat, j, demande), accepte = demande >= base - 1e-9 || flux(etat.graine, "emprunt", an, id).proba(chance);
      if (accepte) {
        const ancien = tauxDe(etat, j);
        j.tauxPerso = (j.dette * ancien + e * demande) / Math.max(1, j.dette + e);
        j.dette += e; j.treso += e; j.pretMax -= e;
      }
      emprunt = { montant: Math.round(e), taux: demande, accepte, chance, negocie: demande < base - 1e-9 };
    }

    if (d.demenagement) { j.local = { ...d.demenagement.local }; cout += d.demenagement.frais; mods.ca = (mods.ca || 1) * .96; }

    // action de l'année
    const action = D.ACTIONS[d.action] || D.ACTIONS.rien;
    cout += action.cout;
    if (action.clients) mods.marketing = 1 + (action.clients - 1) * (regle.marketing || 1) * (prof.marketing || 1);
    if (action.durable) j.renov += 1;

    // hasard de l'année : irrégularité propre au secteur
    // bêta 2 : moins de hasard pur (le marché bouge, mais de façon annoncée) : c'est l'adaptation qui doit payer
    mods.clients = (mods.clients || 1) * Math.max(.4, 1 + hj.normal(0, s.vol * (etat.version >= 2 ? .5 : 1)));

    const e = estimer(etat, j, {}, mods);
    const couts = climat.couts || 1;
    const achats = e.ca * s.achats * (prof.achats || 1) * couts * (j.gamme === "entree" ? .92 : j.gamme === "premium" ? 1.12 : 1) * (mods.achats || 1) * (j.achatsMult || 1);
    const salaires = j.salaries * s.salaire * (prof.salaires || 1) * (j.salairesMult || 1) * couts + (j.surcoutSalaires || 0);
    const loyer = j.local.loyerMois * 12 * (prof.loyer || 1) * Math.pow(1 + ((defautDe(j.local) || {}).loyerParAn || 0), an - 1) * (j.loyerMult || 1);
    const fixe = (s.fixe * (prof.fixe || 1) * couts + (regle.fixe || 0)) * (j.fixeMult || 1) + (j.fixeEnPlus || 0);
    const taux = tauxDe(etat, j);
    const interets = j.dette * taux;
    const bt = B2.jouerBoutiques(etat, j, { clients: mods.clients, marketing: mods.marketing }, an);
    const caTotal = e.ca + bt.total.ca;
    const ebe = caTotal + extra - achats - bt.total.achats - salaires - bt.total.salaires - loyer - bt.total.loyer - fixe - bt.total.fixe - cout;
    const avantImpot = ebe - interets;
    const sansImpot = regle.sansImpot && an <= regle.sansImpot;
    const impot = avantImpot > 0 && !sansImpot ? avantImpot * D.REGLAGES.impot * (prof.impot || 1) : 0;
    const resultat = avantImpot - impot;

    // remboursement du capital emprunté (sur 5 ans) et trésorerie
    const remboursement = Math.min(j.dette, j.dette / D.REGLAGES.dureePret);
    j.treso += resultat - remboursement;
    j.dette -= remboursement;
    j.pretMax += remboursement * .5; // la banque refait un peu confiance à ceux qui remboursent
    let agios = 0;
    if (j.treso < 0) { agios = -j.treso * D.REGLAGES.agios; j.treso -= agios; }

    // note des clients
    const refuses = e.refuses !== undefined ? e.refuses : Math.max(0, e.demande - e.capacite), tauxRefus = e.demande > 0 ? refuses / e.demande : 0;
    // chaque cause est gardée pour l'expliquer dans le bilan
    const causes = [];
    const cause = (txt, v) => { if (Math.abs(v) >= .005) causes.push({ txt, v }); return v; };
    let dn = cause("événements et choix de l'année", (action.note || 0) + (mods.note || 0)) + cause("ton profil", prof.qualite || 0)
      + cause("ta gamme", (j.gamme === "premium" ? .05 : 0) + (regle.qualite ? (j.gamme === "premium" ? .05 : -.03) : 0));
    if (etat.version >= 2 && an >= 2 && !d.neuf) dn += cause("rien de neuf cette année : les clients se lassent", -.12);
    if (tauxRefus > .1) dn += cause("clients refusés (file d'attente)", -.15 * Math.min(1, tauxRefus * 2));
    if (j.prix > bande[1]) dn += cause("prix au-dessus de ta gamme", -.2 * Math.min(1, (j.prix / bande[1] - 1) / (B2.B2.prixAuDela - 1)));
    else if (j.prix > e.ref * 1.15) dn += cause("prix jugés élevés", -.08);
    if (e.remplissage < .5) dn += cause("service aux petits soins (salle calme)", .03);
    if (e.occPic !== undefined) dn += cause("salle trop serrée en haute saison", -Math.max(0, e.occPic - SERRE) * .8);
    if (an === 1 && atoutDe(j.local) && atoutDe(j.local).note) dn += cause("l'atout de ton local", atoutDe(j.local).note);
    const noteAvant = j.note;
    j.note = borne(j.note + dn + hj.normal(0, .05), 1, 5);
    // bêta 2 : la clientèle se construit. Une année bien tenue (bonne note, clients bien servis) fidélise et le
    // bouche-à-oreille amène du monde pour de bon ; une mauvaise année en fait perdre. C'est ce qui fait grandir une boîte.
    const clienteleAvant = j.clientele || 1;
    if (etat.version >= 2) {
      let g = j.note >= 4 ? 1.1 : j.note >= 3.5 ? 1.07 : j.note >= 3.2 ? 1.03 : .95;
      if (tauxRefus > .45) g = .95; else if (tauxRefus > .3) g = Math.min(g, 1);   // trop de monde refusé : on ne fidélise pas
      j.clientele = borne(clienteleAvant * g, .7, 1.8);
    }
    // les améliorations de note (rénovation, formation…) sont appliquées avant l'année : on les rappelle aussi
    const bonusAm = j.noteAmeliorations || 0;
    if (bonusAm) { causes.push({ txt: "tes améliorations", v: bonusAm }); j.noteAmeliorations = 0; }
    causes.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));

    // faillite : au-delà du découvert autorisé, on repart petit, sans être éliminé
    let faillite = false;
    if (j.treso < -D.REGLAGES.decouvert && etat.version >= 2) {
      // bêta 2 : redressement judiciaire. Tu gardes ton local et ton équipe ; la banque reprend ton découvert
      // dans ta dette (remboursée sur 5 ans), plus de nouvel emprunt cette année, et 20 % de ta valeur finale est retenue.
      faillite = true; j.faillites += 1; j.redressements = (j.redressements || 0) + 1;
      j.dette += -j.treso + 10000; j.treso = 10000; j.pretMax = 0;
      j.note = borne(j.note - .2, 1, 5); causes.push({ txt: "redressement judiciaire", v: -.2 }); causes.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
    } else if (j.treso < -D.REGLAGES.decouvert) {
      faillite = true; j.faillites += 1;
      j.treso = 10000; j.dette = 0; j.pretMax = 20000;
      j.salaries = Math.min(j.salaries, 1); j.gamme = "entree";
      j.prix = s.bandes.entree[0]; j.note = Math.min(j.note, 3.2);
      j.local = { ...j.local, m2: Math.max(s.min, 35), loyerMois: arrondi(j.local.loyerMois * Math.max(s.min, 35) / j.local.m2 * .8, 50) };
    }

    j.caCumule += caTotal + extra;
    j.resultats.push(resultat);
    bilans[id] = {
      clients: Math.round(e.clients), refuses: Math.round(refuses), remplissage: e.remplissage,
      ca: Math.round(caTotal + extra), achats: Math.round(achats + bt.total.achats), salaires: Math.round(salaires + bt.total.salaires), loyer: Math.round(loyer + bt.total.loyer),
      fixe: Math.round(fixe + bt.total.fixe), boutiques: bt.detail, amort: Math.round(amort), noteAvant: Math.round((noteAvant - bonusAm) * 10) / 10, clientele: etat.version >= 2 ? Math.round(((j.clientele || 1) / clienteleAvant - 1) * 100) : undefined, noteCauses: causes.slice(0, 3).map((c) => ({ txt: c.txt, v: Math.round(c.v * 100) / 100 })), niveau: B2.niveauDe(j), caPrincipale: Math.round(e.ca), autres: Math.round(cout), interets: Math.round(interets), impot: Math.round(impot), agios: Math.round(agios),
      resultat: Math.round(resultat), treso: Math.round(j.treso), dette: Math.round(j.dette), note: Math.round(j.note * 10) / 10, faillite, emprunt,
    };
  }
  const classement = classer(etat);
  etat.historique.push({ annee: an, bilans, classement });
  if (an >= etat.duree) etat.phase = "fin";
  return { bilans, classement };
}

// Les coûts de l'année qui vient, pour l'estimation de résultat affichée au joueur (mêmes formules que jouerExercice,
// sans le hasard ni les événements) : taux d'achats par gamme, coût d'un salarié, charges fixes (loyer, frais, amortissements, intérêts).
function chargesEstimees(etat, j) {
  const an = (etat.annee || 0) + 1, s = D.SECTEURS[j.secteur], prof = profilDe(j).effets, regle = regleDe(etat).effets, couts = climatDe(etat).effets.couts || 1;
  const achats = {}; for (const g of Object.keys(s.bandes)) achats[g] = s.achats * (prof.achats || 1) * couts * (g === "entree" ? .92 : g === "premium" ? 1.12 : 1) * (j.achatsMult || 1);
  const loyer = j.local.loyerMois * 12 * (prof.loyer || 1) * Math.pow(1 + ((defautDe(j.local) || {}).loyerParAn || 0), an - 1) * (j.loyerMult || 1);
  const fixe = (s.fixe * (prof.fixe || 1) * couts + (regle.fixe || 0)) * (j.fixeMult || 1) + (j.fixeEnPlus || 0);
  return { achats, salaire: s.salaire * (prof.salaires || 1) * (j.salairesMult || 1) * couts, fixes: Math.round(loyer + fixe + B2.amortissementDe(j, an) + j.dette * tauxDe(etat, j)), impot: D.REGLAGES.impot * (prof.impot || 1) };
}

// ================= Score et classement =================

const tresoNette = (j) => j.treso - j.dette + j.pretsAccordes;
function score(etat, j) {
  switch (etat.contexte.victoire) {
    case "valeur": return B2.valeurEntreprise(j);
    case "riche": return tresoNette(j);
    case "revente": { const r = j.resultats.slice(-2); return tresoNette(j) + 3 * (r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0); }
    case "grosse": return j.caCumule;
    case "reputation": return j.note;
  }
  return tresoNette(j);
}
// Les joueurs en faillite passent derrière tous les autres ; égalité départagée par le résultat cumulé.
function classer(etat) {
  return Object.values(etat.joueurs)
    .map((j) => ({ id: j.id, score: score(etat, j), faillites: j.faillites, cumul: j.resultats.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => (etat.version < 2 && (a.faillites > 0) - (b.faillites > 0)) || b.score - a.score || b.cumul - a.cumul)
    .map((x) => x.id);
}

// ---------- Rues (pour nommer les locaux) ----------
const RUES = {
  marais: ["rue des Rosiers", "rue Vieille-du-Temple", "rue de Bretagne", "rue des Archives", "rue de Turenne", "rue du Temple", "rue de Saintonge", "rue Charlot", "rue des Francs-Bourgeois"],
  champs: ["rue de Berri", "rue Marbeuf", "rue de Ponthieu", "rue La Boétie", "rue Washington", "rue Lord-Byron", "rue de Bassano", "rue Balzac", "rue Quentin-Bauchart"],
  montmartre: ["rue Lepic", "rue des Abbesses", "rue Tholozé", "rue Caulaincourt", "rue Ravignan", "rue Durantin", "rue Norvins", "rue des Martyrs", "rue Houdon"],
  chatelet: ["rue Rambuteau", "rue Saint-Denis", "rue Berger", "rue de la Ferronnerie", "rue Montorgueil", "rue Pierre-Lescot", "rue des Halles", "rue Saint-Honoré", "rue Tiquetonne"],
  canal: ["quai de Valmy", "rue Beaurepaire", "rue de Lancry", "rue Bichat", "quai de Jemmapes", "rue Dieu", "rue Yves-Toudic", "rue de Marseille", "rue Alibert"],
  barbes: ["boulevard Barbès", "rue Myrha", "rue Poulet", "rue Dejean", "rue de la Goutte-d'Or", "rue Doudeauville", "rue Polonceau", "rue Léon", "rue Custine"],
  vieuxport: ["quai du Port", "rue de la Loge", "quai de Rive-Neuve", "rue Sainte", "cours d'Estienne-d'Orves", "rue de la Paix-Marcel-Paul", "rue Francis-Davso", "rue Caisserie", "place aux Huiles"],
  promenade: ["promenade des Anglais", "rue de France", "rue Masséna", "rue de la Buffa", "rue Meyerbeer", "rue du Congrès", "rue de Rivoli", "rue Halévy", "rue Dalpozzo"],
  presquile: ["rue Mercière", "rue de la République", "rue Victor-Hugo", "rue des Marronniers", "rue Ferrandière", "rue Saint-Jean", "rue du Garet", "rue Paul-Chenavard", "quai Saint-Antoine"],
  vieuxlille: ["rue de la Monnaie", "rue Esquermoise", "rue de Gand", "rue Basse", "rue des Chats-Bossus", "rue Royale", "rue de la Clef", "place aux Oignons", "rue Lepelletier"],
};

module.exports = {
  RUES, SERRE, saisonDe, noteRef, prixHaut, chargesEstimees, creerPartie, genererLocaux, adjuger, attribuerLocal, creerCommerce, jouerExercice, estimer,
  classer, score, tresoNette, compatible, maxSalaries, profilDe, tauxDe, tauxBanque, chanceEmprunt, ATOUTS, DEFAUTS,
};
