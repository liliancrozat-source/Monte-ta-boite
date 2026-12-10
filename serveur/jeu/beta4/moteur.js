// Bêta 4 « la trésorerie au cœur » : ouverture (profil, emplacement, surface), boutique où chaque changement coûte,
// affaires du quartier, coups en douce, bâtons dans les roues du 1er et coup de pouce au dernier.
// Joueurs indexés 0..n-1 (j.ref = id en ligne). Déterministe par graine, état 100 % JSON (pas de générateur stocké).
"use strict";
function rng(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const P = {
  ANS: 6, JOURS: 70, RATTRAPAGE: 0, BATONS: 1, BATON_MAX: 1.2, AIDE: 1, POP_BASE: 15, POP_ZONE: 40, CROISS: .08, B2_FIXE: 25000, B2_AN: 3, RENOV: [30000, 45000], DEHORS: .9,
  GAMMES: {
    entree: { aff: { E: 1, F: 1, T: .7, A: .3 }, bande: [12, 20], ref: 16, prod: 30, m2: 2.5 },
    milieu: { aff: { F: .9, T: .85, A: .7, E: .5 }, bande: [18, 30], ref: 24, prod: 15, m2: 1.4 },
    premium: { aff: { A: 1, T: .9, F: .5, E: .2 }, bande: [28, 44], ref: 36, prod: 8, m2: .9 },
  },
  ELAST: 2.0, ZONE_CHEZ: 1.4, ZONE_AILLEURS: .8, COIN: 1.2, CALME: .9, METRO: 1.3,
  LOYER_COIN: 400, LOYER_CALME: 200, LOYER_METRO: 1.15, TRAVAUX: 500, AGRANDIR_M2: 700,
  M2_CLIENT: 1.4, PROD: 15, SALAIRE: 6500, EMBAUCHE: 3000, LICENCIE: 3000, MARCH: .40,
  AMELIO: [15000, 22000, 33000, 50000], AMELIO_PAR_AN: 1, DOMMAGES: 2, REP_BIEN: .7, TAUX: .07, DUREE: 5, DECOUVERT: .12,
  STAND: .2, INVEST_VALEUR: .5, COMMERCE_EFFET: .1, RESULTAT_VALEUR: 1.5, IMPOT: .25,
};
const KS = ["A", "E", "F", "T"];
const PROFILS = {
  heritier: { apport: 80000 }, debrouillard: { apport: 60000, travaux: .8 }, cuisinier: { apport: 55000, carte: 1 }, commercial: { apport: 60000, mkt: 1 },
};

// ---------- Climat et règle du quartier : qui fréquente chaque zone, et comment ça évolue ----------
// m(k, an) = multiplicateur de la clientèle k l'année an
const CLIMATS = {
  touristes: { ic: "🧳", nom: "Saison touristique record", desc: "Les hôtels affichent complet cette année et la suivante. Après, ça redevient normal.", m: (k, an) => (k === "T" && an <= 2 ? 1.45 : 1), tags: [["T", "fort", "années 1 et 2"]] },
  rentree: { ic: "🎓", nom: "Rentrée record à la fac", desc: "Une promotion géante arrive : beaucoup d'étudiants les deux premières années.", m: (k, an) => (k === "E" && an <= 2 ? 1.45 : 1), tags: [["E", "fort", "années 1 et 2"]] },
  crise: { ic: "📉", nom: "Crise", desc: "Les clients aisés se serrent la ceinture toute la partie.", m: (k) => (k === "A" ? .75 : 1), tags: [["A", "bas", "toute la partie"]] },
  jo: { ic: "🏅", nom: "Grand événement en année 3", desc: "Une compétition internationale arrive en année 3 : les touristes affluent cette année-là.", m: (k, an) => (k === "T" && an === 3 ? 1.7 : 1), tags: [["T", "pic", "en année 3"]] },
  reprise: { ic: "📈", nom: "Reprise économique", desc: "Ça repart doucement : tout le quartier gagne du monde à partir de l'année 3.", m: (k, an) => (an >= 3 ? 1.12 : 1), tags: [] },
  calme: { ic: "🌤️", nom: "Rien de spécial", desc: "Une année comme les autres pour démarrer.", m: () => 1, tags: [] },
};
const REGLES = {
  embourgeoise: { ic: "🏛️", nom: "Le quartier s'embourgeoise", desc: "De nouveaux habitants aisés arrivent, les étudiants partent peu à peu.", m: (k, an) => (k === "A" ? Math.pow(1.09, an - 1) : k === "E" ? Math.pow(.91, an - 1) : 1), tags: [["A", "monte", "chaque année"], ["E", "baisse", "chaque année"]] },
  fac: { ic: "🏗️", nom: "Une nouvelle fac ouvre", desc: "Les étudiants seront de plus en plus nombreux à partir de l'année 2.", m: (k, an) => (k === "E" ? Math.pow(1.1, Math.max(0, an - 1)) : 1), tags: [["E", "monte", "dès l'année 2"]] },
  familial: { ic: "🧺", nom: "Quartier familial", desc: "Écoles, square, marché : les familles sont nombreuses toute la partie.", m: (k) => (k === "F" ? 1.3 : 1), tags: [["F", "fort", "toute la partie"]] },
  vieillit: { ic: "👵", nom: "Le quartier vieillit", desc: "Les familles restent, les étudiants se font rares.", m: (k, an) => (k === "E" ? Math.pow(.92, an - 1) : k === "F" ? 1.1 : 1), tags: [["E", "baisse", "chaque année"], ["F", "fort", "toute la partie"]] },
  pietonne: { ic: "🚶", nom: "La rue devient piétonne en année 3", desc: "Plus de promeneurs à partir de l'année 3 : touristes et familles en profitent.", m: (k, an) => (an >= 3 && (k === "T" || k === "F") ? 1.2 : 1), tags: [["T", "monte", "dès l'année 3"], ["F", "monte", "dès l'année 3"]] },
  normal: { ic: "🏙️", nom: "Quartier sans histoire", desc: "Rien ne bouge particulièrement.", m: () => 1, tags: [] },
};
const FOULE_LOYER = { 1: .8, 2: 1, 3: 1.3 };
// chaque commerce attire un peu plus une clientèle et un peu moins une autre : [favorisée, délaissée]
const COMMERCE = { restaurant: ["T", "E"], boulangerie: ["F", "A"], bar: ["E", "F"], coiffeur: ["A", "T"], vetements: ["T", "F"], sport: ["A", "T"], boite: ["E", "A"],
  bateaux: ["T", "E"], casino: ["A", "E"], tacos: ["E", "A"], brasserie: ["T", "F"] };
const multK = (e, k, an) => (e.climat ? CLIMATS[e.climat].m(k, an) * REGLES[e.regle].m(k, an) : 1);
// fréquentation d'une zone : 1 peu de monde, 2 du monde, 3 la foule ; tendance sur 2 ans
function foule(e, z, an) {
  const k = e.q.zones[z], v = multK(e, k, an);
  return v >= 1.12 ? 3 : v <= .9 ? 1 : 2;
}
function tendance(e, z, an) {
  const k = e.q.zones[z], a = multK(e, k, an), b = multK(e, k, Math.min(e.annees, an + 2));
  return b / a >= 1.12 ? "+" : b / a <= .88 ? "-" : "";
}

// ---------- L'imprévu : son effet dépend de ce que chacun a préparé ----------
// coups en douce : leur prix (démasqué, on en verse P.DOMMAGES fois le prix à sa victime)
const COUPS = { rumeur: 4000, debaucher: 8000 };
const IMPREVUS = {
  // annoncés au début de l'année, avant les choix : il faut s'adapter
  taxe: { avant: true, ic: "🧾", nom: "Nouvelle taxe locale", texte: "Tout le monde paie 8 000 € tout de suite, avant de faire ses choix." },
  loyers: { avant: true, ic: "🏢", nom: "Les propriétaires augmentent les loyers", texte: "Tous les loyers prennent +20 % cette année." },
  penurie: { avant: true, ic: "🧑‍🍳", nom: "Pénurie de personnel", texte: "Embaucher coûte 6 000 € par personne cette année, et tous les salaires prennent +8 %." },
  prime: { avant: true, ic: "🎁", nom: "Prime de la mairie aux commerçants", texte: "Tout le monde reçoit 5 000 € tout de suite." },
  // dévoilés à la révélation, après les choix
  hygiene: { ic: "🧪", nom: "Contrôle d'hygiène surprise", texte: "Les boutiques dont la salle n'a jamais été améliorée paient une amende et perdent un peu de réputation." },
  panne: { ic: "🔌", nom: "Grosse panne dans l'immeuble", texte: "Tout le monde paie les réparations, selon la taille de sa boutique : 150 € le m²." },
  critique: { ic: "🍷", nom: "Un critique passe dans le quartier", texte: "Très bonne réputation : +15 % de clients cette année. Réputation basse : −10 %." },
  greve: { ic: "🚚", nom: "Grève des livreurs", texte: "Les marchandises coûtent 10 % plus cher cette année, et la remise du grossiste tombe à l'eau." },
  froid: { ic: "🥶", nom: "Vague de froid", texte: "−15 % de clients pour tout le monde, sauf les boutiques petit prix qui tiennent le coup." },
  tournage: { ic: "🎬", nom: "Un film se tourne dans le quartier", texte: "Les coins au carrefour profitent du monde : +20 % de clients cette année, +5 % pour les rues calmes." },
};

// ---------- Quartier ----------
function creerQuartier(h, n) {
  const pool = ["A", "E", "F", "T", "A", "E", "F", "T"];
  const zones = [];
  while (zones.length < 4) { const k = pool.splice(Math.floor(h() * pool.length), 1)[0]; if (zones.filter((z) => z === k).length < 2) zones.push(k); }
  const metro = Math.floor(h() * 4);
  const locaux = [];
  zones.forEach((k, z) => { locaux.push({ id: z * 2, zone: z, k, type: "coin", metro: z === metro }); locaux.push({ id: z * 2 + 1, zone: z, k, type: "calme", metro: z === metro }); });
  // à 2-3 joueurs on retire des rues calmes
  const garder = n <= 2 ? 5 : n === 3 ? 6 : 8;
  while (locaux.length > garder) { const i = locaux.findIndex((l, j) => l.type === "calme" && j % 3 === locaux.length % 3) ; locaux.splice(i >= 0 ? i : locaux.findIndex((l) => l.type === "calme"), 1); }
  return { zones, metro, locaux };
}
const loyerM2 = (l) => (l.type === "coin" ? P.LOYER_COIN : P.LOYER_CALME) * (l.metro ? P.LOYER_METRO : 1) * (FOULE_LOYER[l.foule] || 1);
const passage = (l) => (l.type === "coin" ? P.COIN : P.CALME) * (l.metro ? P.METRO : 1);

function creerPartie(seed, joueurs, opts = {}) {
  const h = rng(seed + ":creation");
  const q = creerQuartier(h, joueurs.length);
  const e = { seed, annees: opts.annees || P.ANS, q, an: 0, climat: null, regle: null, evts: [], log: [], joueurs: joueurs.map((j, i) => {
    const tire = Object.keys(PROFILS)[Math.floor(h() * 4)], pr = PROFILS[j.profil] ? j.profil : tire;
    return { id: i, ref: j.ref, nom: j.nom, strat: j.strat, profil: pr, apport: j.apport || PROFILS[pr].apport, caisse: j.apport || PROFILS[pr].apport, dettes: [], gamme: null, local: null, surface: 0, staff: 0, prix: 0, salaire: "normal",
      rep: 3, niv: { mkt: PROFILS[pr].mkt || 0, salle: 0, carte: PROFILS[pr].carte || 0 }, investi: 0, contrats: [], chef: false, hist: [], coups: 0, demasque: 0, decouvert: 0, emprunte: 0 };
  }) };
  // climat et règle : jamais une zone pleine qui monte encore (sinon tout le monde fonce au même endroit)
  const cs = Object.keys(CLIMATS), rs = Object.keys(REGLES);
  for (let essai = 0; essai < 40; essai++) {
    e.climat = cs[Math.floor(h() * cs.length)]; e.regle = rs[Math.floor(h() * rs.length)];
    const ok = e.q.zones.every((k, z) => !(foule(e, z, 1) === 3 && tendance(e, z, 1) === "+") && multK(e, k, 1) * multK(e, k, e.annees) < 1.9);
    if (ok) break;
  }
  if (opts.sansClimat) { e.climat = "calme"; e.regle = "normal"; }
  if (opts.climat && CLIMATS[opts.climat]) e.climat = opts.climat; // campagne : climat et règle imposés
  if (opts.regle && REGLES[opts.regle]) e.regle = opts.regle;
  // un seul imprévu par partie, jamais l'année 1, dévoilé à la révélation
  const ti = ["taxe", "taxe", "loyers", "loyers", "penurie", "prime", "hygiene", "panne", "panne", "critique", "greve", "froid", "froid", "tournage"];
  e.imprevu = { type: ti[Math.floor(h() * ti.length)], an: 2 + Math.floor(h() * Math.max(1, e.annees - 1)) };
  if (opts.imprevu === false) e.imprevu = null;
  else if (opts.imprevu && IMPREVUS[opts.imprevu.type || opts.imprevu]) e.imprevu = { type: opts.imprevu.type || opts.imprevu, an: Math.min(e.annees, opts.imprevu.an || e.imprevu.an) };
  // le loyer suit la foule du début de partie
  for (const l of e.q.locaux) l.foule = foule(e, l.zone, 1);
  return e;
}

// ---------- Marché ----------
function population(e, k, an) {
  const n = e.q.zones.filter((z) => z === k).length;
  let p = (P.POP_BASE + P.POP_ZONE * n) * Math.pow(1 + P.CROISS, an - 1) * (e.joueurs.length / 4 * .5 + .5) * 1.0;
  const ev = e.evts[an]; if (ev && ev.k === k) p *= 1 + ev.pct;
  return p * multK(e, k, an);
}
function attrait(e, j, k, d, mods = {}) {
  const G = P.GAMMES[d.gamme || j.gamme];
  const prix = d.prix ?? j.prix;
  let a = G.aff[k] * Math.exp(-P.ELAST * (prix / G.ref - 1));
  a *= Math.pow(j.rep / 3, 1.2);
  const fl = (l) => (l.k === k ? P.ZONE_CHEZ : P.ZONE_AILLEURS) * passage(l);
  a *= fl(j.local) + (j.b2 ? .65 * fl(j.b2.local) : 0);
  a *= 1 + .08 * j.niv.mkt + .04 * j.niv.carte;
  for (const c of j.contrats) if (c.k === k && c.fin >= e.an) a *= 1.5;
  a *= 1 + .2 * (j.vitrines || 0);
  a *= Math.pow(1.5, j.renov || 0);
  const cm = COMMERCE[j.secteur];
  if (cm) { // le bonus du commerce se partage : seul +10 %, à deux +5 % chacun, à trois ou plus plus rien ; le malus reste
    const n = e.joueurs.filter((x) => x.secteur === j.secteur).length;
    a *= cm[0] === k ? 1 + P.COMMERCE_EFFET * (n === 1 ? 1 : n === 2 ? .5 : 0) : cm[1] === k ? 1 - P.COMMERCE_EFFET : 1; }
  if (mods.article) a *= 1.25;
  if (j.chef) a *= 1.15;
  if (mods.rumeur) a *= .9;
  if (mods.imprevu) a *= mods.imprevu;
  if (j.h) a *= j.h.attrait || 1;
  return a;
}
// demande de chaque joueur (clients/jour) vu les décisions de tous
function demandes(e, decs, mods = {}) {
  const out = {}; e.joueurs.forEach((j) => (out[j.id] = 0));
  for (const k of KS) {
    const pop = population(e, k, e.an);
    const att = e.joueurs.map((j) => (j.local ? attrait(e, j, k, decs[j.id] || {}, mods[j.id] || {}) : 0));
    const tot = att.reduce((a, b) => a + b, 0) + P.DEHORS;
    e.joueurs.forEach((j, i) => (out[j.id] += pop * att[i] / tot));
  }
  return out;
}
const surfTot = (j, s) => ((s ?? j.surface) + (j.b2 ? j.b2.surface : 0)) * (1 + .15 * (j.renov || 0));
function capacite(j, staff, surface) { const G = P.GAMMES[j.gamme]; return Math.min(surfTot(j, surface) * G.m2, staff * G.prod); }
function chargesFixes(j, staff, salaire, surface) {
  const loyer = ((surface ?? j.surface) * loyerM2(j.local) + (j.b2 ? j.b2.surface * loyerM2(j.b2.local) : 0)) * (j.h && j.h.loyer || 1);
  const sal = staff * P.SALAIRE * (salaire === "bien" ? 1.1 : salaire === "sous" ? .85 : 1) * (j.h && j.h.salaire || 1);
  const remb = j.dettes.reduce((s, d) => s + (d.reste > 0 ? d.capital / P.DUREE + d.reste * P.TAUX : 0), 0);
  return { loyer, sal, remb };
}
function resultatAn(e, j, d, dem, mods = {}) {
  const cap = capacite(j, d.staff, d.surface);
  const servi = Math.min(dem, cap);
  const stand = mods.truck ? P.STAND * dem : 0; // le stand du festival sert en plus, sans place ni salarié
  const ventes = (servi + stand) * d.prix * P.JOURS * (1 + .05 * j.niv.carte);
  const march = ventes * P.MARCH * (1 - (mods.grossiste || 0)) * (mods.marchPlus || 1);
  const ch = chargesFixes(j, d.staff, d.salaire, d.surface);
  const interets = j.dettes.reduce((s, x) => s + x.reste * P.TAUX, 0);
  const marge = ventes - march;
  const avantImpot = marge - ch.loyer - ch.sal - interets;
  const impot = Math.max(0, avantImpot) * P.IMPOT;
  const resultat = avantImpot - impot;
  const ratio = dem > 0 ? cap / dem : 1;
  let cible = 3 + .35 * j.niv.salle + (d.salaire === "bien" ? P.REP_BIEN : d.salaire === "sous" ? -.5 : 0) + (ratio >= 1 ? .3 : -1.6 * (1 - ratio)) + (j.chef ? .5 : 0);
  const rep = clamp(j.rep * .6 + cible * .4, 1, 5);
  const capSalle = surfTot(j, d.surface) * P.GAMMES[j.gamme].m2, capEquipe = d.staff * P.GAMMES[j.gamme].prod;
  return { cap, servi, stand, ventes, march, marge, ...ch, interets, impot, resultat, rep, ratio, capSalle, capEquipe, limite: capEquipe < capSalle ? "equipe" : "salle" };
}

// ---------- Affaires ----------
const AFFAIRES = ["promoteur", "grossiste", "chef", "contrat", "article", "foodtruck", "associe", "voisin", "liquidation"];
const BLUFF = ["grossiste", "liquidation"]; // jamais les deux la même année
const VOISIN_M2 = 25, ASSOCIE = { apport: 25000, part: .25, rend: 30000 };
const locauxLibres = (e) => { const occ = new Set(e.joueurs.filter((x) => x.local).flatMap((x) => [x.local.id].concat(x.b2 ? [x.b2.local.id] : []))); return e.q.locaux.filter((l) => !occ.has(l.id)); };
// 2 affaires par an, tirées à égalité ; on évite de revoir une affaire déjà sortie dans la partie
function tirerAffaires(e, h) {
  const vues = e.affairesVues || (e.affairesVues = []);
  const libres = locauxLibres(e);
  const permis = AFFAIRES.filter((t) => t !== "voisin" || (e.an >= P.B2_AN && libres.length && e.joueurs.some((j) => !j.b2)));
  const neuves = permis.filter((t) => !vues.includes(t)), deja = permis.filter((t) => vues.includes(t));
  const out = [];
  for (const pool of [neuves, deja]) while (out.length < 2 && pool.length) {
    const t = pool.splice(Math.floor(h() * pool.length), 1)[0];
    if (BLUFF.includes(t) && out.some((x) => BLUFF.includes(x.type))) continue;
    const a = { type: t, k: KS[Math.floor(h() * 4)] };
    if (t === "voisin") { const l = libres[Math.floor(h() * libres.length)]; a.local = l.id; a.k = l.k; }
    out.push(a); vues.push(t);
  }
  return out;
}
// prix personnalisé de chaque affaire pour un joueur
function offreAffaire(e, j, a) {
  const vref = Math.max(30000, j.hist.length ? j.hist.at(-1).ventes : 60000);
  switch (a.type) {
    case "promoteur": { const m2 = Math.max(10, Math.round(j.surface * .3 / 5) * 5); return { m2, prix: m2 * 300 }; }
    case "grossiste": return { prix: 4000 };
    case "chef": return { prix: 6000 }; // salaire annuel de référence
    case "contrat": return { prix: Math.round(vref * .05 / 500) * 500 };
    case "article": return { prix: Math.round(vref * .03 / 500) * 500 };
    case "liquidation": return { prix: Math.max(3000, Math.round(vref * .05 / 500) * 500) };
    case "foodtruck": return { prix: Math.round(vref * .06 / 500) * 500 };
    case "associe": return j.associe ? null : { prix: ASSOCIE.apport, part: ASSOCIE.part, rend: ASSOCIE.rend };
    case "voisin": { if (j.b2) return null; const normal = VOISIN_M2 * P.TRAVAUX * (PROFILS[j.profil].travaux || 1) + P.B2_FIXE; return { m2: VOISIN_M2, prix: Math.round(normal * .7 / 500) * 500, normal: Math.round(normal / 500) * 500 }; }
  }
}
const offreSansCout = (t) => t === "grossiste" || t === "associe" || t === "liquidation"; // on accepte ou on passe, sans surenchère
const GAGNANTS = (e, a) => (a.type === "promoteur" ? (e.joueurs.length >= 5 ? 2 : 1) : 1);

// ---------- Une année ----------
// decs[id] = { staff, prix, salaire, amelio:[fam], agrandir:m2, emprunt, affaires:{idx: pct|null|'oui'}, coup:{type,cible} }
function debutAnnee(e) {
  e.an++;
  const h = rng(e.seed + ":annee:" + e.an);
  e.evts[e.an] = { k: KS[Math.floor(h() * 4)], pct: h() < .5 ? .3 : -.2 };
  e.affaires = e.sansAffaires ? [] : tirerAffaires(e, h); // campagne : les premiers niveaux introduisent les règles une à une
  e.imprevuAnnonce = null;
  // bâtons dans les roues : le 1er subit un coup annoncé, selon son avance (plafonné, et sans aggravation s'il reste 1er)
  e.joueurs.forEach((j) => (j.h = null));
  if (P.BATONS && !e.sansHandicaps && e.an >= 2 && e.joueurs.length >= 2) {
    const cl = classement(e), L = e.joueurs[cl[0]], S = e.joueurs[cl[1]];
    L.serie = (e.leaderPrec === L.id ? (L.serie || 0) : 0) + 1; e.leaderPrec = L.id;
    const avance = clamp((valeur(L) - valeur(S)) / Math.max(1, Math.abs(valeur(L))), 0, .5);
    const f = P.BATONS * Math.min(P.BATON_MAX, .5 + 2 * avance); // plus il mène, plus ça pique, jusqu'au plafond
    const types = ["loyer", "salaire", "attrait"];
    const t = types[(e.an + L.id) % 3];
    L.h = { type: t, niveau: L.serie, loyer: t === "loyer" ? 1 + .15 * f : 1, salaire: t === "salaire" ? 1 + .12 * f : 1, attrait: t === "attrait" ? 1 - .08 * f : 1 };
    e.batons = (e.batons || []).concat([{ an: e.an, id: L.id, ...L.h, avance }]);
  }
  // coup de pouce au dernier : aide annoncée, plus forte s'il est loin et s'il reste dernier
  if (P.AIDE && !e.sansHandicaps && e.an >= 2 && e.joueurs.length >= 2) {
    const cl = classement(e), D = e.joueurs[cl.at(-1)], A = e.joueurs[cl.at(-2)];
    D.serieD = (e.dernierPrec === D.id ? (D.serieD || 0) : 0) + 1; e.dernierPrec = D.id;
    const retard = clamp((valeur(A) - valeur(D)) / Math.max(1, Math.abs(valeur(A))), 0, .6);
    const f = P.AIDE * Math.min(3, D.serieD) * (.5 + 2 * retard);
    const t = ["subvention", "bouche", "loyer"][(e.an + D.id) % 3];
    if (t === "subvention") D.caisse += Math.round(5000 * f / 500) * 500;
    D.h = Object.assign(D.h || {}, { aide: t, attrait: (D.h && D.h.attrait || 1) * (t === "bouche" ? 1 + .1 * f : 1), loyer: (D.h && D.h.loyer || 1) * (t === "loyer" ? 1 - .15 * f : 1) });
    e.aides = (e.aides || []).concat([{ an: e.an, id: D.id, t, f }]);
  }
  // l'imprévu de la partie, s'il tombe avant les choix
  if (e.imprevu && e.imprevu.an === e.an && IMPREVUS[e.imprevu.type].avant) {
    const t = e.imprevu.type, eff = {};
    for (const j of e.joueurs) {
      const H = (j.h = j.h || {});
      if (t === "taxe") { j.caisse -= 8000; eff[j.id] = -8000; }
      if (t === "prime") { j.caisse += 5000; eff[j.id] = 5000; }
      if (t === "loyers") { H.loyer = (H.loyer || 1) * 1.2; eff[j.id] = 20; }
      if (t === "penurie") { H.embauche = 6000; H.salaire = (H.salaire || 1) * 1.08; eff[j.id] = 8; }
    }
    e.imprevuAnnonce = { type: t, ...IMPREVUS[t], effets: eff };
  }
}
function resoudre(e, decs) {
  const an = e.an, h = rng(e.seed + ":resolution:" + e.an), J = e.joueurs, rapport = { an, affaires: [], coups: [] };
  const rang = classement(e); // pour les égalités
  const mods = {}; J.forEach((j) => (mods[j.id] = {}));
  const fl = {}; J.forEach((j) => (fl[j.id] = { invest: 0, affaires: 0, coups: 0, dommagesRecus: 0, dommagesPayes: 0, embauche: 0, imprevu: 0, debauche: 0, associeRecu: 0, associePaye: 0, liqGain: 0 }));
  // 1. boutique : équipe, salaires, améliorations, agrandissement direct, emprunt
  for (const j of J) {
    const d = decs[j.id];
    const remise = an >= 2 && rang.indexOf(j.id) >= J.length - 2 ? 1 - P.RATTRAPAGE : 1;
    d.prix = clamp(d.prix, ...P.GAMMES[j.gamme].bande); d.salaire = d.salaire || "normal";
    const delta = d.staff - j.staff;
    if (j.staff > 0) { const c = delta > 0 ? delta * ((j.h && j.h.embauche) || P.EMBAUCHE) : -delta * P.LICENCIE; j.caisse -= c; fl[j.id].embauche += c; } // l'équipe de départ s'embauche sans frais
    if (d.emprunt > 0 && !e.sansEmprunt) { j.caisse += d.emprunt; j.dettes.push({ capital: d.emprunt, reste: d.emprunt }); j.emprunte += d.emprunt; }
    for (const f of (d.amelio || []).slice(0, P.AMELIO_PAR_AN)) { const c = P.AMELIO[Math.min(3, j.niv[f])] * remise; j.caisse -= c; j.investi += c; fl[j.id].invest += c; j.niv[f]++; }
    if (d.renov && e.an >= P.B2_AN && (j.renov || 0) < 2) { const c = P.RENOV[j.renov || 0] * remise; j.caisse -= c; j.investi += c; fl[j.id].invest += c; j.renov = (j.renov || 0) + 1; }
    if (d.agrandir) { const c = d.agrandir * P.AGRANDIR_M2; j.caisse -= c; j.investi += c; fl[j.id].invest += c; j.surface += d.agrandir; }
    j.staff = d.staff; j.prix = d.prix; j.salaire = d.salaire;
  }
  // 1b. deuxième boutique (dès l'année B2_AN) ; collision : le moins bien classé passe d'abord
  const occupes = () => new Set(J.flatMap((x) => [x.local.id].concat(x.b2 ? [x.b2.local.id] : [])));
  for (const id of rang.slice().reverse()) {
    const j = J[id], o = decs[id].ouvrir2;
    if (!o || j.b2 || an < P.B2_AN) continue;
    const l = e.q.locaux.find((x) => x.id === o.local);
    if (!l || occupes().has(l.id)) { rapport.b2rate = (rapport.b2rate || 0) + 1; continue; }
    const c = (o.surface * P.TRAVAUX * (PROFILS[j.profil].travaux || 1) + P.B2_FIXE) * (an >= 2 && rang.indexOf(j.id) >= J.length - 2 ? 1 - P.RATTRAPAGE : 1);
    j.caisse -= c; j.investi += c; fl[j.id].invest += c; j.b2 = { local: l, surface: o.surface }; rapport.b2 = (rapport.b2 || []).concat([id]);
  }
  // 2. affaires
  e.affaires.forEach((a, idx) => {
    const libres = a.type === "voisin" ? new Set(locauxLibres(e).map((l) => l.id)) : null;
    const offres = J.map((j) => ({ j, o: offreAffaire(e, j, a), r: decs[j.id].affaires?.[idx] })).filter((x) => x.o && x.r != null && x.r !== false
      && (a.type !== "voisin" || (!x.j.b2 && libres.has(a.local)))).map((x) => (a.type === "associe" ? { ...x, r: 0 } : x));
    const R = { type: a.type, k: a.k, candidats: offres.map((x) => ({ id: x.j.id, r: x.r })), gagnants: [] };
    if (a.type === "grossiste") {
      const n = offres.length;
      for (const x of offres) { x.j.caisse -= 4000; fl[x.j.id].affaires += 4000; mods[x.j.id].grossiste = n === 1 ? .3 : n === 2 ? .1 : 0; R.gagnants.push(x.j.id); }
    } else if (a.type === "liquidation") {
      // seul : tu revends le double · à deux : remboursés · à trois ou plus (ou si tout le monde y va) : mise perdue
      const n = offres.length, issue = n === 1 && J.length > 1 ? "double" : n === 2 && J.length > 2 ? "rembourse" : "perdu";
      R.issue = issue; R.mise = offres[0] ? offres[0].o.prix : 0;
      for (const x of offres) {
        if (issue === "rembourse") continue;
        x.j.caisse -= x.o.prix; fl[x.j.id].affaires += x.o.prix;
        if (issue === "double") { x.j.caisse += 2 * x.o.prix; fl[x.j.id].liqGain += 2 * x.o.prix; R.gagnants.push(x.j.id); }
      }
    } else {
      offres.sort((x, y) => y.r - x.r || rang.indexOf(y.j.id) - rang.indexOf(x.j.id));
      const nG = GAGNANTS(e, a);
      for (const x of offres.slice(0, nG)) {
        const cout = x.o.prix * (1 + x.r);
        R.gagnants.push(x.j.id);
        if (a.type === "associe") { x.j.caisse += x.o.prix; fl[x.j.id].associeRecu += x.o.prix; x.j.associe = { part: x.o.part, reste: x.o.rend }; continue; }
        if (a.type === "promoteur" || a.type === "voisin") fl[x.j.id].invest += cout; else fl[x.j.id].affaires += cout;
        if (a.type === "voisin") { x.j.caisse -= cout; x.j.investi += cout; x.j.b2 = { local: e.q.locaux.find((l) => l.id === a.local), surface: x.o.m2 }; }
        else if (a.type === "foodtruck") { x.j.caisse -= cout; mods[x.j.id].truck = true; }
        else if (a.type === "promoteur") { x.j.caisse -= cout; x.j.investi += cout; x.j.surface += x.o.m2; x.j.vitrines = (x.j.vitrines || 0) + 1; }
        else if (a.type === "chef") { x.j.caisse -= cout; x.j.chef = true; }
        else if (a.type === "contrat") { x.j.caisse -= cout; x.j.contrats.push({ k: a.k, fin: an + 2 }); }
        else if (a.type === "article") { x.j.caisse -= cout; mods[x.j.id].article = true; }
      }
    }
    rapport.affaires.push(R);
  });
  // 3. coups
  for (const j of J) {
    const c = decs[j.id].coup; if (!c || e.sansCoups) continue;
    const t = J[c.cible]; if (!t || t === j) continue;
    j.coups++; j.dernierCoupAn = an; j.dernierCible = t.id;
    const pris = h() < 1 / 3, cout = COUPS[c.type];
    j.caisse -= cout; fl[j.id].coups += cout;
    if (c.type === "rumeur") mods[t.id].rumeur = true;
    if (c.type === "debaucher" && t.staff > 1) { t.staff--; fl[t.id].debauche++; }
    // démasqué : il verse le double du prix du coup à sa victime, et sa réputation en prend un coup
    const dommages = pris ? P.DOMMAGES * cout : 0;
    if (pris) { j.demasque++; j.rep = clamp(j.rep - .3, 1, 5); j.caisse -= dommages; t.caisse += dommages; fl[j.id].dommagesPayes += dommages; fl[t.id].dommagesRecus += dommages; }
    rapport.coups.push({ de: j.id, cible: t.id, type: c.type, pris, dommages });
  }
  // 3b. l'imprévu de la partie (une seule fois)
  if (e.imprevuAnnonce) rapport.imprevu = e.imprevuAnnonce;
  if (e.imprevu && e.imprevu.an === an && !IMPREVUS[e.imprevu.type].avant) {
    const t = e.imprevu.type, eff = {};
    for (const j of J) {
      const m = mods[j.id];
      if (t === "hygiene") { if (!j.niv.salle) { j.caisse -= 6000; fl[j.id].imprevu += 6000; j.rep = clamp(j.rep - .3, 1, 5); eff[j.id] = -6000; } else eff[j.id] = 0; }
      if (t === "panne") { const c = Math.round(surfTot(j) / (1 + .15 * (j.renov || 0)) * 150); j.caisse -= c; fl[j.id].imprevu += c; eff[j.id] = -c; }
      if (t === "critique") { m.imprevu = j.rep >= 3.4 ? 1.15 : j.rep < 3 ? .9 : 1; eff[j.id] = Math.round((m.imprevu - 1) * 100); }
      if (t === "greve") { m.marchPlus = 1.1; m.grossiste = 0; eff[j.id] = -10; }
      if (t === "froid") { m.imprevu = j.gamme === "entree" ? 1 : .85; eff[j.id] = Math.round((m.imprevu - 1) * 100); }
      if (t === "tournage") { m.imprevu = j.local.type === "coin" ? 1.2 : 1.05; eff[j.id] = Math.round((m.imprevu - 1) * 100); }
    }
    rapport.imprevu = { type: t, ...IMPREVUS[t], effets: eff };
  }
  // 4. marché
  const dd = {}; J.forEach((j) => (dd[j.id] = { gamme: j.gamme, prix: j.prix }));
  const dem = demandes(e, dd, mods);
  for (const j of J) {
    const d = { staff: j.staff, prix: j.prix, salaire: j.salaire, surface: j.surface };
    const r = resultatAn(e, j, d, dem[j.id], mods[j.id]);
    // trésorerie : marge - loyer - salaires - intérêts - capital remboursé
    const capital = j.dettes.reduce((s, x) => s + (x.reste > 0 ? Math.min(x.reste, x.capital / P.DUREE) : 0), 0);
    r.loyerAvance = j.creditLoyer || 0;
    j.caisse += r.marge - r.loyer - r.sal - r.interets - r.impot - capital + (j.creditLoyer || 0); // loyer de l'année 1 déjà payé à l'ouverture
    j.creditLoyer = 0;
    j.dettes.forEach((x) => (x.reste = Math.max(0, x.reste - x.capital / P.DUREE)));
    if (j.associe && j.associe.reste > 0 && r.resultat > 0) { const part = Math.min(j.associe.reste, j.associe.part * r.resultat); j.caisse -= part; j.associe.reste -= part; fl[j.id].associePaye += part; }
    let decouvert = 0;
    if (j.caisse < 0) { decouvert = -j.caisse; j.caisse -= decouvert * P.DECOUVERT; j.decouvert++; }
    j.rep = r.rep;
    j.hist.push({ an, loyerAvance: r.loyerAvance || 0, ...r, fl: fl[j.id], capital, demande: dem[j.id], caisse: j.caisse, dette: dette(j), valeur: 0, decouvert, prix: j.prix, staff: j.staff, surface: j.surface });
    j.hist.at(-1).valeur = valeur(j);
  }
  e.log.push(rapport);
  return rapport;
}
const dette = (j) => j.dettes.reduce((s, x) => s + x.reste, 0);
function valeur(j) { const r = j.hist.length ? j.hist.at(-1).resultat : 0; return j.caisse - dette(j) - (j.associe ? j.associe.reste : 0) + P.INVEST_VALEUR * j.investi + P.RESULTAT_VALEUR * Math.max(0, r); }
function classement(e) { return e.joueurs.slice().sort((a, b) => valeur(b) - valeur(a)).map((j) => j.id); }

// ---------- Ouverture ----------
// choix : [{id, local, pct}] par tours ; puis surface, gamme, staff, prix
function ouvrir(e, j, local, surface, gamme, pasDePorte = 0) {
  j.local = local; j.surface = surface; j.gamme = gamme;
  const tr = surface * P.TRAVAUX * (PROFILS[j.profil].travaux || 1);
  j.caisse -= tr + pasDePorte; j.investi += tr;
}
module.exports = { COUPS, IMPREVUS, CLIMATS, REGLES, foule, tendance, multK, surfTot, P, KS, PROFILS, rng, clamp, creerPartie, debutAnnee, resoudre, demandes, resultatAn, attrait, capacite, chargesFixes, offreAffaire, offreSansCout, COMMERCE, locauxLibres, loyerM2, passage, population, ouvrir, valeur, classement, dette, GAGNANTS, ASSOCIE };
