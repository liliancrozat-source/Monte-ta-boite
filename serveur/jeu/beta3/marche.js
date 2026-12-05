// Bêta 3 · cœur du moteur : le quartier est un marché de 4 clientèles que tous les commerces se partagent.
// Module pur et déterministe (graine), sans interface : il sert au simulateur avant d'être branché au jeu.
//
// Une année :
//   1. annonce (connue avant de décider) : évolution d'une clientèle, imprévu, local à vendre ;
//   2. chaque joueur décide : gamme, prix, équipe, emprunt, jusqu'à 2 « grandir », 1 « gêner », imprévu ;
//   3. resoudre() : attractivité → parts par clientèle → clients servis, refus redistribués → note,
//      fidèles, comptes, niveaux.

const D = require("../donnees");
const { flux } = require("../hasard");

const CLIENTELES = ["aises", "familles", "etudiants", "touristes"];
const NOMS = { aises: "Aisés", familles: "Familles", etudiants: "Étudiants", touristes: "Touristes" };

// Tous les réglages d'équilibrage au même endroit (calibrés par outils/simuler-b3.js).
const B3 = {
  pop: { aises: .15, familles: .30, etudiants: .35, touristes: .20 },        // part des visites du quartier
  poidsPart: { aises: 3, familles: 1.5, etudiants: 1, touristes: 2 },        // poids dans « ta part du quartier »
  // chaque gamme attire 3 clientèles sur 4, une surtout
  affinite: {
    entree: { etudiants: 1.3, familles: .9, touristes: .5, aises: .04 },
    milieu: { familles: 1, touristes: .6, aises: .45, etudiants: .15 },
    premium: { aises: 1, touristes: .75, familles: .45, etudiants: .04 },
  },
  sensPrix: { etudiants: 1.9, familles: 1.3, touristes: .8, aises: .4 },  // sensibilité au prix
  sansCommerce: .55,          // attrait de « aller ailleurs / ne rien acheter »
  autreSecteur: .45,          // un commerce d'un autre secteur te prend moins qu'un concurrent direct
  echelle: 1.95,               // visites totales = base du secteur × affluence × échelle
  zone: { chez: 1.3, voisin: 1, loin: .8 },
  note: { depart: 3.5, effet: .8, memoire: .5, attente: 1.8, refus: 1.3, prixHaut: 3, amelioration: .05, bruit: .08, attentionne: .12 },
  niveaux: { 2: { part: .75, note: 3.45 }, 3: { part: 1.0, note: 3.7 } }, // part × (1 / nb de joueurs)
  bonusNiveau: { 1: 1, 2: 1.06, 3: 1.12 },
  taux: { 1: .07, 2: .05, 3: .03 }, decouvert: .12, dureeEmprunt: 5,
  fidele: { gain: .14, perte: .6, max: .6 },
  redistribue: .6,            // part des clients refusés qui vont chez un rival
  impot: .25, amortissement: 5,
  tresoDepart: 30000,
  rapide: true,
  prixNiveaux: { bas: .15, moyen: .5, haut: .85 },   // mode rapide : 3 niveaux de prix dans la gamme
  equipeAuto: .95,          // mode rapide : ton gérant dimensionne l'équipe sur la demande ; tu peux ajouter ou retirer 2 personnes
  equipeEcart: 2,             // mode rapide : un seul coup par an (grandir, gêner ou l'imprévu)
  generDes: 2,              // on peut gêner un rival à partir de l'année 2
  loyerAnnee1: .5,          // première année : 6 mois de loyer offerts (lancement plus doux)
  notoriete: { depart: .3, gain: .22, note: .15, grandir: .04 },
  surfaceParClient: 1.15,    // taille du local de départ : de quoi servir un peu plus que la demande d'un commerce seul
  achatsGamme: { entree: -.04, milieu: 0, premium: .08 },
  qualitePrix: .9,
  gammeProd: { entree: 1.6, milieu: 1, premium: .55 },   // clients servis par salarié
  gammeCap: { entree: 1.4, milieu: 1, premium: .65 },     // clients accueillis par m²
  seuilAttente: .85,
  prixAmelio: 1.2,
  maxAmeliorations: 4,      // 4 emplacements : il faut choisir
  chance: .2, 
  bruitMarche: .08,         // chaque clientèle varie un peu sans prévenir              // part de chance dans l'attrait de l'année (invisible à l'avance)
  rattrapage: .7,           // les 2 derniers paient leurs améliorations 30 % moins cher (3 joueurs et plus)
  localAttrait: 1.12,
  secteurDemande: { restaurant: 1.4, boulangerie: 1.25, bar: .88, coiffeur: 1.12, vetements: .8, sport: 1.33, boite: .93 }, // outils/calibrer-b3.js
  frequence: .45,            // on revient plus souvent dans un commerce pas cher : visites × (prix milieu / prix de la gamme)^frequence          // prix en haut de bande : note un peu plus basse ; en bas : un peu plus haute
  multiResultat: 2,
};

// Catalogue des améliorations : chacune a son effet et son revers. k = la clientèle qu'elle vise surtout.
// attrait : multiplicateurs par clientèle ; cap : places ; panier : prix encaissé ; note : satisfaction ;
// fidele : fidélisation plus rapide ; prixHaut : plafond de prix sans fâcher ; salaire : coût en plus (en salaires).
const AMELIORATIONS = [
  { id: "terrasse", k: "touristes", nom: "Terrasse", cout: 30000, attrait: { touristes: 1.14, etudiants: 1.06 }, cap: 1.15, effet: "+15 % de places, plus de touristes et d'étudiants", revers: "La plus chère" },
  { id: "cave", k: "aises", nom: "Cave à vins", cout: 26000, attrait: { aises: 1.1 }, prixHaut: 1.08, effet: "Plus d'aisés, et tes prix peuvent monter 8 % plus haut sans fâcher", revers: "N'attire personne d'autre" },
  { id: "salon", k: "aises", nom: "Salon feutré", cout: 28000, attrait: { aises: 1.08, familles: 1.03 }, cap: .9, note: .07, effet: "Les aisés adorent, tous tes clients sont plus contents", revers: "−10 % de places" },
  { id: "menu", k: "familles", nom: "Menu du midi", cout: 16000, attrait: { familles: 1.2, etudiants: 1.12 }, panier: .98, effet: "Beaucoup plus de familles et d'étudiants le midi", revers: "Panier moyen −2 %" },
  { id: "enfants", k: "familles", nom: "Coin enfants", cout: 20000, attrait: { familles: 1.08 }, fidele: { familles: .12 }, cap: .95, note: .03, effet: "Les familles reviennent et deviennent vite fidèles", revers: "−5 % de places" },
  { id: "formule", k: "etudiants", nom: "Formule étudiante", cout: 14000, attrait: { etudiants: 1.25, aises: .94 }, effet: "Les étudiants affluent", revers: "Les aisés te boudent un peu" },
  { id: "anglais", k: "touristes", nom: "Carte en anglais", cout: 7000, attrait: { touristes: 1.09 }, effet: "Un peu plus de touristes", revers: "Effet léger, mais pas cher" },
  { id: "livraison", k: null, nom: "Livraison", cout: 22000, attrait: { aises: 1.03, familles: 1.04, etudiants: 1.04, touristes: 1 }, cap: 1.12, salaire: .4, effet: "+12 % de clients servis sans prendre de place en salle", revers: "Un livreur à payer chaque année" },
];
const amelio = (id) => AMELIORATIONS.find((x) => x.id === id);
const produit = (ams, champ) => ams.reduce((p, a) => p * ((amelio(a.id) || {})[champ] || 1), 1);
const somme = (ams, champ) => ams.reduce((t, a) => t + ((amelio(a.id) || {})[champ] || 0), 0);
const SYNERGIE = 1.06;   // deux améliorations qui visent la même clientèle se renforcent

const COUPS = {
  debaucher: { cout: 20000, detection: 1 / 3 },
  prix: { cout: 0, detection: 1 },
  rumeur: { cout: 9000, detection: 1 / 2 },
};

const IMPREVUS = [
  { id: "festival", k: "touristes", nom: "Le festival du quartier", mult: 1.4, option: { nom: "Tenir un stand", cout: 8000, effet: 1.7 } },
  { id: "salon", k: "aises", nom: "Un salon professionnel", mult: 1.3, option: { nom: "Privatiser une soirée", cout: 12000, effet: 1.6 } },
  { id: "rentree", k: "etudiants", nom: "La rentrée universitaire", mult: 1.25, option: { nom: "Distribuer des flyers", cout: 5000, effet: 1.6 } },
  { id: "kermesse", k: "familles", nom: "La fête des écoles", mult: 1.2, option: { nom: "Sponsoriser", cout: 6000, effet: 1.6 } },
  { id: "greve", k: "etudiants", nom: "Grève des transports", mult: .75 },
  { id: "pluie", k: "touristes", nom: "Un été pourri", mult: .7 },
];
const ANNONCES = [
  { k: "etudiants", mult: 1.3, txt: "Une école ouvre près du métro" },
  { k: "familles", mult: 1.2, txt: "Une crèche et des logements neufs" },
  { k: "aises", mult: 1.25, txt: "Des bureaux de standing s'installent" },
  { k: "touristes", mult: 1.3, txt: "Le quartier entre dans les guides" },
  { k: "etudiants", mult: .8, txt: "La fac déménage en banlieue" },
  { k: "aises", mult: .8, txt: "Le siège d'une grande banque part" },
  { k: "touristes", mult: .8, txt: "Des travaux ferment le musée" },
  { k: "familles", mult: .85, txt: "Les loyers chassent les familles" },
];

// ---------- utilitaires ----------
const arrondi = (x, pas = 1) => Math.round(x / pas) * pas;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const mid = (b) => (b[0] + b[1]) / 2;
const anneeFacteur = (s) => (s.mensuel ? 12 : s.jours);
// taille économique d'un secteur, pour mettre les coûts d'achat à l'échelle
function echelleSecteur(sec) {
  const s = D.SECTEURS[sec];
  return borne(s.base * anneeFacteur(s) * mid(s.bandes.milieu) / 600000, .5, 2.2);
}
const coutA = (j, cout) => arrondi(cout * echelleSecteur(j.secteur), 500);
const coutAmelio = (j, a) => coutA(j, a.cout * B3.prixAmelio);

// ---------- création ----------
// Chaque partie, le quartier a son profil : parfois une clientèle très nombreuse et une rare, parfois tout s'équilibre.
function profilClienteles(graine) {
  const h = flux(graine, "clienteles");
  const p = Object.fromEntries(CLIENTELES.map((k) => [k, +h.entre(.9, 1.1).toFixed(2)]));
  if (h.proba(.7)) {
    const [fort, faible] = h.melanger(CLIENTELES);
    p[fort] = +h.entre(1.3, 1.5).toFixed(2); p[faible] = +h.entre(.65, .78).toFixed(2);
  }
  return p;
}
function creerPartie({ graine, lieu = "marais", joueurs, annees = 5 }) {
  const h = flux(graine, "creation");
  const zones = h.melanger(CLIENTELES.concat(CLIENTELES));
  const e = {
    graine, lieu, annees, annee: 1, demande: profilClienteles(graine),
    joueurs: joueurs.map((p, i) => {
      const s = D.SECTEURS[p.secteur];
      const m2 = Math.round(Math.max(s.min, Math.min(180, s.base * B3.surfaceParClient / s.dens)) / 5) * 5;
      const zone = zones[i];
      const j = {
        id: p.id || String(i), nom: p.nom || "J" + i, secteur: p.secteur, zone, m2,
        loyerAn: m2 * D.LIEUX[lieu].loyer * 12,
        gamme: "milieu", prix: mid(s.bandes.milieu), staff: 1,
        note: B3.note.depart, treso: B3.tresoDepart, dettes: [], ameliorations: [], fideles: Object.fromEntries(CLIENTELES.map((k) => [k, 0])),
        locaux: [], boutique2: null, niveau: 1, dernier: null, historique: [], redressements: 0,
        notoriete: B3.notoriete.depart, passage: +h.entre(.85, 1.2).toFixed(3),
      };
      j.staff = Math.max(1, Math.round(s.base * .35 / s.prod));
      return j;
    }),
    historique: [],
  };
  annoncer(e);
  return e;
}

// Partie créée depuis le jeu en ligne : les joueurs ont déjà leur local (surface, loyer, zone du plan) et leur trésorerie.
function creerDepuis({ graine, lieu, annees, joueurs, demande, reglages }) {
  const e = { graine, lieu, annees, annee: 1, demande: { ...(demande || profilClienteles(graine)) }, historique: [], reglages: reglages || {} };
  e.joueurs = joueurs.map((p) => {
    const s = D.SECTEURS[p.secteur];
    const j = {
      id: p.id, nom: p.nom, secteur: p.secteur, zone: p.zone, m2: p.m2, loyerAn: p.loyerAn,
      gamme: "milieu", prix: mid(s.bandes.milieu), staff: 1,
      note: B3.note.depart, treso: p.treso, dettes: p.dette > 0 ? [{ reste: p.dette, annuite: p.dette / B3.dureeEmprunt, taux: B3.taux[1] }] : [],
      ameliorations: [], fideles: Object.fromEntries(CLIENTELES.map((k) => [k, 0])),
      locaux: [], boutique2: null, niveau: 1, dernier: null, historique: [], redressements: 0,
      notoriete: B3.notoriete.depart, passage: p.passage || 1,
    };
    j.staff = Math.max(1, Math.round(s.base * .35 / s.prod));
    return j;
  });
  annoncer(e);
  return e;
}

// Ce que tout le monde sait avant de décider.
function annoncer(e) {
  const h = flux(e.graine, "annonce", e.annee);
  const a = e.annee >= 2 && h.proba(.7) ? h.choisir(ANNONCES) : null;
  const imp = h.proba(.8) ? h.choisir(IMPREVUS) : null;
  const local = h.proba(.55) ? { prix: 34000 + h.entier(-6, 10) * 1000, m2: 40 } : null;
  e.prochain = { annonce: a, imprevu: imp, local };
}

// ---------- attractivité et marché ----------
function zoneMult(zoneCommerce, k) {
  if (zoneCommerce === k) return B3.zone.chez;
  const voisins = { aises: ["touristes", "familles"], familles: ["aises", "etudiants"], etudiants: ["familles", "touristes"], touristes: ["etudiants", "aises"] };
  return voisins[zoneCommerce].includes(k) ? B3.zone.voisin : B3.zone.loin;
}
function ameliorationMult(ams, k) {
  const n = ams.filter((a) => (amelio(a.id) || {}).k === k).length;
  return ams.reduce((p, a) => p * (((amelio(a.id) || {}).attrait || {})[k] || 1), 1) * (n >= 2 ? SYNERGIE : 1);
}
// une « unité » = une boutique (la principale ou la 2e)
function unites(j, dec) {
  const s = D.SECTEURS[j.secteur];
  const u = [{ j, principale: true, zone: j.zone, m2: j.m2 + j.locaux.reduce((a, l) => a + l.m2, 0), staff: dec.staff }];
  if (j.boutique2) u.push({ j, principale: false, zone: j.boutique2.zone, m2: 70, staff: null, gerant: true });
  return u.map((x) => ({ ...x, s }));
}
function attrait(u, dec, k, ctx) {
  const j = u.j, s = u.s;
  const b = s.bandes[dec.gamme];
  const r = dec.prix / mid(b);
  let a = B3.affinite[dec.gamme][k] * Math.exp(-B3.sensPrix[k] * (r - 1)) * Math.exp(B3.note.effet * (j.note - 3.5));
  a *= zoneMult(u.zone, k) * ameliorationMult(j.ameliorations, k) * (1 + j.fideles[k]) * B3.bonusNiveau[j.niveau];
  if (u.principale) a *= Math.pow(B3.localAttrait, j.locaux.length);
  a *= (j.notoriete ?? 1) * (j.passage || 1);
  if (!u.principale) a *= .85;
  const m = ctx.mods[j.id] || {};
  if (m.attrait && m.attrait[k]) a *= m.attrait[k];
  if (m.chance) a *= m.chance;
  return a;
}

// Résout le marché pour un ensemble de décisions. Pur : ne modifie pas e (sert aussi aux bots pour anticiper).
function marche(e, decisions, ctx) {
  const L = D.LIEUX[e.lieu];
  const U = [];
  for (const j of e.joueurs) for (const u of unites(j, decisions[j.id])) U.push(u);
  const A = U.map((u) => Object.fromEntries(CLIENTELES.map((k) => [k, attrait(u, decisions[u.j.id], k, ctx)])));
  const demandeK = (k) => e.demande[k] * (ctx.imprevuMult && ctx.imprevuMult.k === k ? ctx.imprevuMult.mult : 1) * (ctx.bruitK ? ctx.bruitK[k] : 1);
  // parts affichées (« sur 10 ») : un seul gâteau par clientèle, tous secteurs confondus
  const affiche = U.map(() => ({}));
  for (const k of CLIENTELES) {
    const tot = A.reduce((t, a) => t + a[k], 0) + B3.sansCommerce;
    U.forEach((u, i) => (affiche[i][k] = A[i][k] / tot));
  }
  // clients réels : un concurrent direct pèse plein, un autre secteur pèse moins
  const res = U.map((u, i) => {
    const s = u.s, dec = decisions[u.j.id];
    const parK = {};
    const freq = Math.pow(mid(s.bandes.milieu) / mid(s.bandes[dec.gamme]), B3.frequence);
    for (const k of CLIENTELES) {
      let den = A[i][k] + B3.sansCommerce;
      U.forEach((v, jx) => { if (jx !== i) den += A[jx][k] * (v.j.secteur === u.j.secteur ? 1 : B3.autreSecteur) * (v.j === u.j ? .5 : 1); });
      parK[k] = (A[i][k] / den) * B3.pop[k] * demandeK(k) * s.base * (B3.secteurDemande[u.j.secteur] || 1) * L.affluence * B3.echelle * (.75 + .25 * e.joueurs.length) * (L.gouts[u.j.secteur] || 1) * freq;
    }
    const demande = CLIENTELES.reduce((t, k) => t + parK[k], 0);
    const m = ctx.mods[u.j.id] || {};
    const prodMult = B3.gammeProd[dec.gamme] * (m.prod || 1);
    const staff = u.staff == null ? Math.max(1, Math.ceil(demande * .9 / (s.prod * prodMult)))
      : dec.staffAuto ? Math.max(1, Math.round(demande * B3.equipeAuto / (s.prod * prodMult)) + Math.max(-B3.equipeEcart, Math.min(B3.equipeEcart, dec.staffDelta || 0)))
      : u.staff;
    const capLocal = u.m2 * s.dens * B3.gammeCap[dec.gamme] * (u.principale ? produit(u.j.ameliorations, "cap") : 1);
    const capEquipe = staff * s.prod * prodMult;
    const cap = Math.min(capLocal, capEquipe);
    return { u, i, parK, demande, cap, capEquipe, capLocal, staff };
  });
  // refus, puis redistribution aux rivaux qui ont de la place
  for (const r of res) r.servi = Math.min(r.demande, r.cap);
  for (const r of res) {
    const refus = r.demande - r.servi;
    if (refus <= 0) continue;
    const autres = res.filter((x) => x.u.j !== r.u.j && x.u.j.secteur === r.u.j.secteur);
    const poids = autres.map((x) => Math.max(0, x.cap - x.servi) > 0 ? CLIENTELES.reduce((t, k) => t + A[x.i][k] * r.parK[k], 0) : 0);
    const tp = poids.reduce((a, b) => a + b, 0);
    if (!tp) continue;
    autres.forEach((x, n) => { const gain = Math.min(x.cap - x.servi, refus * B3.redistribue * poids[n] / tp); x.servi += gain; x.recupere = (x.recupere || 0) + gain; });
  }
  return { U, res, affiche };
}

// ---------- décisions par défaut ----------
function decisionParDefaut(j) {
  return { gamme: j.gamme, prix: j.prix, staff: j.staff, emprunt: 0, grandir: [], gener: null, imprevu: false };
}
function niveauSeuils(e) {
  const n = e.joueurs.length;
  return { 2: { part: B3.niveaux[2].part / n, note: B3.niveaux[2].note }, 3: { part: B3.niveaux[3].part / n, note: B3.niveaux[3].note } };
}

// Comptes d'une année pour un joueur (mutualisé entre résoudre et l'anticipation des bots).
function comptes(e, j, dec, rs, ctx) {
  const s = D.SECTEURS[j.secteur];
  const fa = anneeFacteur(s);
  let ca = 0, salaires = 0, loyer = 0, gerant = 0;
  for (const r of rs) {
    ca += r.servi * fa * dec.prix * (ctx.mods[j.id] && ctx.mods[j.id].prixMult || 1) * (r.u.principale ? produit(j.ameliorations, "panier") : 1);
    salaires += (r.staff + (r.u.principale ? somme(j.ameliorations, "salaire") : 0)) * s.salaire;
    if (r.u.principale) loyer += j.loyerAn * (e.annee === 1 ? B3.loyerAnnee1 : 1);   // le local voisin est racheté : pas de loyer en plus
    else { loyer += 70 * D.LIEUX[e.lieu].loyer * 12; gerant += 42000; }
  }
  const achats = ca * (s.achats + B3.achatsGamme[dec.gamme]) * ((e.reglages || {}).couts || 1);
  const fixe = s.fixe * (j.boutique2 ? 1.6 : 1);
  const amort = j.ameliorations.reduce((a, x) => a + (e.annee - x.an < B3.amortissement ? x.cout / B3.amortissement : 0), 0);
  const interets = j.dettes.reduce((a, d) => a + d.reste * d.taux, 0) + (j.treso < 0 ? -j.treso * B3.decouvert : 0);
  const coutsCoups = (ctx.depenses && ctx.depenses[j.id]) || 0;
  const avantImpot = ca - achats - salaires - loyer - gerant - fixe - amort - interets - coutsCoups;
  const rg = e.reglages || {};
  const impot = avantImpot > 0 && !(rg.sansImpot && e.annee <= rg.sansImpot) ? avantImpot * B3.impot : 0;
  return { ca, achats, salaires, loyer: loyer + gerant, fixe, amort, interets, coutsCoups, resultat: avantImpot - impot, impot };
}

// Note visée par le service de l'année.
function noteCible(j, dec, rs) {
  const s = D.SECTEURS[j.secteur], N = B3.note;
  const p = rs.find((r) => r.u.principale);
  const u = p.demande / Math.max(1, p.capEquipe);
  let c = 3.5;
  if (u > B3.seuilAttente) c -= Math.min(.8, (u - B3.seuilAttente) * N.attente * (dec.gamme === "premium" ? 1.4 : 1));
  if (u < .7) c += N.attentionne;
  const refus = Math.max(0, p.demande - p.cap) / Math.max(1, p.demande);
  c -= refus * N.refus;
  const haut = s.bandes[dec.gamme][1] * produit(j.ameliorations, "prixHaut");
  if (dec.prix > haut) c -= (dec.prix / haut - 1) * N.prixHaut;
  const bas = s.bandes[dec.gamme][0];
  c -= B3.qualitePrix * ((Math.min(dec.prix, haut) - bas) / (haut - bas) - .5);
  c += somme(j.ameliorations, "note");
  c += (j.niveau - 1) * .1 + j.locaux.length * .08;
  return c;
}

// ---------- résolution d'une année ----------
function appliquerGrandir(e, j, choix, ctx, h) {
  const fait = [];
  for (const g of (choix || []).slice(0, 2)) {
    if (g.type === "amelioration") {
      const a = AMELIORATIONS.find((x) => x.id === g.id);
      if (!a || j.ameliorations.some((x) => x.id === a.id) || j.ameliorations.length >= B3.maxAmeliorations) continue;
      const cout = coutAmelio(j, a) * (ctx.rattrapage && ctx.rattrapage.includes(j.id) ? B3.rattrapage : 1);
      j.treso -= cout; j.ameliorations.push({ id: a.id, cout, an: e.annee }); fait.push(a.id);
    } else if (g.type === "boutique2") {
      if (j.niveau < 3 || j.boutique2) continue;
      const cout = coutA(j, 58000);
      j.treso -= cout; j.boutique2 = { zone: g.zone || j.zone, cout, an: e.annee }; fait.push("boutique2");
    }
    // le local voisin est attribué à part (conflits)
  }
  return fait;
}

function resoudre(e, decisions) {
  const h = flux(e.graine, "annee", e.annee);
  const P = e.prochain;
  const ctx = { mods: {}, depenses: {}, imprevuMult: P.imprevu ? { k: P.imprevu.k, mult: P.imprevu.mult } : null };
  const classementAvant = classement(e);
  if (e.joueurs.length >= 3 && e.annee > 1) ctx.rattrapage = classementAvant.slice(-2);
  ctx.bruitK = Object.fromEntries(CLIENTELES.map((k) => [k, Math.exp(h.normal(0, B3.bruitMarche))]));
  for (const j of e.joueurs) { const m = ctx.mods[j.id] = ctx.mods[j.id] || {}; m.chance = Math.exp(h.normal(0, B3.chance)); }
  for (const j of e.joueurs) {
    const d = decisions[j.id] = { ...decisionParDefaut(j), ...(decisions[j.id] || {}) };
    if (e.annee < B3.generDes) d.gener = null;
    if (B3.rapide) {   // un seul coup : grandir, sinon l'imprévu, sinon gêner
      d.grandir = (d.grandir || []).slice(0, 1);
      if (d.grandir.length) { d.imprevu = false; d.gener = null; } else if (d.imprevu) d.gener = null;
    }
  }
  // annonce de l'an dernier qui prend effet
  if (e.annonceEnCours) { e.demande[e.annonceEnCours.k] *= e.annonceEnCours.mult; e.annonceEnCours = null; }
  const rapports = {};
  for (const j of e.joueurs) {
    const d = decisions[j.id], s = D.SECTEURS[j.secteur];
    const b = s.bandes[d.gamme];
    if (B3.rapide && B3.prixNiveaux[d.prixNiveau]) d.prix = b[0] + (b[1] - b[0]) * B3.prixNiveaux[d.prixNiveau];
    d.prix = borne(d.prix, b[0] * .85, b[1] * 1.2);
    d.staff = borne(Math.round(d.staff || 1), 1, 60);
    rapports[j.id] = { grandir: [], coup: null, subi: [], imprevu: false };
    // emprunt
    if (d.emprunt > 0) {
      const max = Math.max(60000 * echelleSecteur(j.secteur), 3 * Math.max(0, j.dernier ? j.dernier.resultat + j.dernier.amort : 0)) * ((e.reglages || {}).emprunt || 1);
      const deja = j.dettes.reduce((a, x) => a + x.reste, 0);
      const montant = Math.max(0, Math.min(d.emprunt, max - deja));
      if (montant > 0) { j.dettes.push({ reste: montant, annuite: montant / B3.dureeEmprunt, taux: B3.taux[j.niveau] * ((e.reglages || {}).taux || 1) }); j.treso += montant; rapports[j.id].emprunt = montant; }
    }
    rapports[j.id].grandir = appliquerGrandir(e, j, d.grandir, ctx, h);
    if (d.imprevu && P.imprevu && P.imprevu.option) {
      const c = coutA(j, P.imprevu.option.cout);
      j.treso -= c; ctx.depenses[j.id] = (ctx.depenses[j.id] || 0) + c;
      const m = ctx.mods[j.id] = ctx.mods[j.id] || {}; m.attrait = m.attrait || {};
      m.attrait[P.imprevu.k] = (m.attrait[P.imprevu.k] || 1) * P.imprevu.option.effet;
      rapports[j.id].imprevu = true;
    }
  }
  // local à vendre : au moins bien classé parmi ceux qui le veulent (niveau 2 minimum)
  if (P.local) {
    const veulent = e.joueurs.filter((j) => decisions[j.id].grandir.some((g) => g.type === "local") && j.niveau >= 2);
    if (veulent.length) {
      const prio = (j) => (decisions[j.id].gener && decisions[j.id].gener.type === "herbe" ? -10 : 0) - classementAvant.indexOf(j.id);
      const gagnant = veulent.slice().sort((a, b) => prio(a) - prio(b))[0];
      const cout = coutA(gagnant, P.local.prix);
      gagnant.treso -= cout; gagnant.locaux.push({ m2: P.local.m2, cout, an: e.annee });
      rapports[gagnant.id].grandir.push("local");
      for (const j of veulent) if (j !== gagnant) rapports[j.id].localPerdu = true;
    }
  }
  // coups contre les rivaux
  for (const j of e.joueurs) {
    const g = decisions[j.id].gener;
    if (!g || !e.joueurs.find((x) => x.id === g.cible) || g.cible === j.id) continue;
    const cible = e.joueurs.find((x) => x.id === g.cible);
    const fid = CLIENTELES.reduce((a, k) => a + cible.fideles[k], 0) / 4;
    const decouvert = h.proba((COUPS[g.type] || { detection: 0 }).detection);
    if (g.type === "debaucher") {
      const c = coutA(j, COUPS.debaucher.cout);
      j.treso -= c; ctx.depenses[j.id] = (ctx.depenses[j.id] || 0) + c;
      const st = decisions[cible.id].staff;
      const pct = (st <= 4 ? .2 : st <= 8 ? .14 : .08) * h.entre(.8, 1.2);
      const mc = ctx.mods[cible.id] = ctx.mods[cible.id] || {}; mc.prod = (mc.prod || 1) * (1 - pct);
      const mj = ctx.mods[j.id] = ctx.mods[j.id] || {}; mj.prod = (mj.prod || 1) * 1.08;
      rapports[cible.id].subi.push({ type: "debaucher", par: decouvert ? j.id : null, pct });
    } else if (g.type === "rumeur") {
      const c = coutA(j, COUPS.rumeur.cout);
      j.treso -= c; ctx.depenses[j.id] = (ctx.depenses[j.id] || 0) + c;
      const perte = h.entre(.15, .35) * (1 - fid);
      cible.note -= perte;
      rapports[cible.id].subi.push({ type: "rumeur", par: decouvert ? j.id : null, perte });
    } else if (g.type === "prix") {
      // tu casses les prix sur la clientèle principale de la cible
      const k = cible.dernier ? CLIENTELES.slice().sort((a, b) => cible.dernier.affiche[b] - cible.dernier.affiche[a])[0] : "familles";
      const mj = ctx.mods[j.id] = ctx.mods[j.id] || {}; mj.attrait = mj.attrait || {};
      mj.attrait[k] = (mj.attrait[k] || 1) * 1.3; mj.prixMult = .97;
      rapports[cible.id].subi.push({ type: "prix", par: j.id, k });
    }
    rapports[j.id].coup = g.type;
  }
  // marché
  const M = marche(e, decisions, ctx);
  const seuils = niveauSeuils(e);
  for (const j of e.joueurs) {
    const d = decisions[j.id];
    const rs = M.res.filter((r) => r.u.j === j);
    const affiche = {};
    for (const k of CLIENTELES) affiche[k] = M.U.reduce((t, u, i) => t + (u.j === j ? M.affiche[i][k] : 0), 0);
    const part = CLIENTELES.reduce((t, k) => t + affiche[k] * B3.pop[k] * B3.poidsPart[k], 0) / CLIENTELES.reduce((t, k) => t + B3.pop[k] * B3.poidsPart[k], 0);
    if (d.staffAuto) d.staff = rs.find((r) => r.u.principale).staff;
    const cpt = comptes(e, j, d, rs, ctx);
    // note
    const cible = noteCible(j, d, rs) + h.normal(0, B3.note.bruit);
    j.note = borne(j.note * B3.note.memoire + cible * (1 - B3.note.memoire), 1, 5);
    // notoriété : on te connaît un peu plus chaque année, plus vite si tes clients sont contents et si tu grandis
    j.notoriete = Math.min(1, (j.notoriete ?? 1) + B3.notoriete.gain + B3.notoriete.note * (j.note - 3.5) + B3.notoriete.grandir * ((d.grandir || []).length));
    // fidèles
    const p = rs.find((r) => r.u.principale);
    const refus = Math.max(0, p.demande - p.cap) / Math.max(1, p.demande);
    for (const k of CLIENTELES) {
      const bonus = j.ameliorations.reduce((t, a) => t + (((amelio(a.id) || {}).fidele || {})[k] || 0), 0);
      if (j.niveau >= 2 && j.note >= 3.7 && refus < .1 && affiche[k] > .08) j.fideles[k] = Math.min(B3.fidele.max, j.fideles[k] + B3.fidele.gain * (j.note - 3.4) + bonus);
      else if (bonus && j.note >= 3.5 && affiche[k] > .08) j.fideles[k] = Math.min(B3.fidele.max, j.fideles[k] + bonus);
      else j.fideles[k] *= B3.fidele.perte;
    }
    // trésorerie, remboursements
    j.treso += cpt.resultat + cpt.amort;   // l'amortissement n'est pas une sortie d'argent (déjà payé)
    for (const dt of j.dettes) { const r = Math.min(dt.reste, dt.annuite); dt.reste -= r; j.treso -= r; }
    j.dettes = j.dettes.filter((x) => x.reste > 1);
    // redressement si la trésorerie s'effondre
    if (j.treso < -150000 * echelleSecteur(j.secteur)) {
      j.dettes.push({ reste: -j.treso, annuite: -j.treso / 8, taux: .04 }); j.treso = 0; j.redressements++;
    }
    // niveau
    let niv = 1;
    if (part >= seuils[2].part && j.note >= seuils[2].note) niv = 2;
    if (part >= seuils[3].part && j.note >= seuils[3].note) niv = 3;
    j.niveau = Math.max(j.niveau, niv); // on ne redescend pas (à discuter)
    j.gamme = d.gamme; j.prix = d.prix; j.staff = d.staff;
    j.dernier = { ...cpt, part, affiche, servi: rs.reduce((a, r) => a + r.servi, 0), demande: rs.reduce((a, r) => a + r.demande, 0), remplissage: p.servi / Math.max(1, p.cap), refus, note: j.note, niveau: j.niveau, staff: d.staff, prix: d.prix, gamme: d.gamme };
    j.historique.push({ annee: e.annee, ...j.dernier, valeur: valeur(j) });
    Object.assign(rapports[j.id], { part, affiche, note: j.note, resultat: cpt.resultat, niveau: j.niveau });
  }
  if (P.annonce) e.annonceEnCours = P.annonce;
  e.historique.push({ annee: e.annee, rapports, imprevu: P.imprevu && P.imprevu.id, annonce: P.annonce && P.annonce.txt, classement: classement(e) });
  e.annee++;
  if (e.annee <= e.annees) annoncer(e);
  return rapports;
}

// Valeur de la boîte : trésorerie − dettes + 3 × dernier résultat + ce qui a été investi et pas encore amorti.
function valeur(j) {
  const dette = j.dettes.reduce((a, d) => a + d.reste, 0);
  const res = j.dernier ? j.dernier.resultat : 0;
  const invest = j.locaux.reduce((a, l) => a + l.cout * .8, 0) + (j.boutique2 ? j.boutique2.cout * .8 : 0)
    + j.ameliorations.reduce((a, x) => a + x.cout * .3, 0);
  return (j.treso - dette + B3.multiResultat * res + invest) * Math.pow(.8, j.redressements);
}
function classement(e) { return e.joueurs.slice().sort((a, b) => valeur(b) - valeur(a)).map((j) => j.id); }

module.exports = { B3, CLIENTELES, NOMS, AMELIORATIONS, IMPREVUS, ANNONCES, COUPS, SYNERGIE, profilClienteles, produit, somme, creerPartie, creerDepuis, attrait, ameliorationMult, resoudre, marche, comptes, noteCible, valeur, classement, decisionParDefaut, niveauSeuils, coutA, coutAmelio, echelleSecteur, unites };
