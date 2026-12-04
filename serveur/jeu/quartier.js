// Bêta 2 : le quartier, un plan vu de dessus, différent à chaque partie.
// Un modèle fixe la croix des deux rues ; le hasard de la partie place le square, le métro,
// les commerces du quartier (gris) et les locaux libres. Tout est déterministe (flux à graine).
// Coordonnées : un plan de 390 × 430, celui des maquettes ; le client le dessine tel quel.

const { flux } = require("./hasard");
const D = require("./donnees");

const LARGEUR = 390, HAUTEUR = 430, RUE = 30;
const arrondi = (x, pas) => Math.round(x / pas) * pas;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

// Modèles : où se croisent les deux rues. Quatre croix différentes = quatre formes de quartier.
const MODELES = [
  { id: "croix", rx: 180, ry: 168 },
  { id: "est", rx: 250, ry: 200 },
  { id: "ouest", rx: 140, ry: 230 },
  { id: "nord", rx: 215, ry: 130 },
];
const HAUT_RANGEE = 92;         // hauteur d'une rangée de boutiques
const MARGE = 8;

// Découpe un îlot (rectangle entre les rues) en cases : rangées × colonnes.
function decouper(ilot, largeurCase) {
  const rangees = Math.max(1, Math.round((ilot.h - MARGE) / HAUT_RANGEE));
  const cols = Math.max(1, Math.floor((ilot.w - MARGE) / largeurCase));
  const w = (ilot.w - MARGE * (cols + 1)) / cols, hR = (ilot.h - MARGE) / rangees;
  const cases = [];
  for (let r = 0; r < rangees; r++) for (let c = 0; c < cols; c++) {
    // la rangée « sur rue » est celle qui touche la grande rue horizontale
    const surRue = ilot.sud ? r === 0 : r === rangees - 1;
    cases.push({ ilot: ilot.id, r, c, x: Math.round(ilot.x + MARGE + c * (w + MARGE)), w: Math.round(w),
      y: Math.round(ilot.y + (r + 1) * hR), h: Math.round(hR - MARGE * 2), surRue });
  }
  return { rangees, cols, cases };
}

// Génère le quartier d'une partie. nbJoueurs fixe la densité et le nombre de locaux libres.
function genererQuartier(etat) {
  const h = flux(etat.graine, "quartier");
  const n = Object.keys(etat.joueurs).length;
  const modele = h.choisir(MODELES);
  const { rx, ry } = modele;
  const rues = h.melanger(require("./moteur").RUES[etat.contexte.lieu] || ["rue du Commerce", "rue de la Gare"]);
  const ilots = [
    { id: "no", x: 0, y: 0, w: rx, h: ry, sud: false },
    { id: "ne", x: rx + RUE, y: 0, w: LARGEUR - rx - RUE, h: ry, sud: false },
    { id: "so", x: 0, y: ry + RUE, w: rx, h: HAUTEUR - ry - RUE, sud: true },
    { id: "se", x: rx + RUE, y: ry + RUE, w: LARGEUR - rx - RUE, h: HAUTEUR - ry - RUE, sud: true },
  ];
  const largeurCase = n > 4 ? 44 : n > 2 ? 50 : 56;
  let cases = [];
  const grilles = {};
  for (const il of ilots) { const g = decouper(il, largeurCase); grilles[il.id] = g; cases = cases.concat(g.cases); }

  // le square : un bloc de 2 colonnes × toutes les rangées (ou 3 colonnes si l'îlot n'a qu'une rangée), collé à un carrefour
  const candidats = ilots.filter((il) => grilles[il.id].cols >= 3);
  const ilSq = h.choisir(candidats.length ? candidats : ilots);
  const g = grilles[ilSq.id], largeurSq = Math.min(g.cols - 1, 3);
  const versCroix = ilSq.id === "no" || ilSq.id === "so"; // côté gauche : le carrefour est à droite
  const c0 = versCroix ? g.cols - largeurSq : 0;
  const dansSquare = (k) => k.ilot === ilSq.id && k.c >= c0 && k.c < c0 + largeurSq && (g.rangees === 1 || k.surRue);
  const sq = cases.filter(dansSquare);
  const square = { x: Math.min(...sq.map((k) => k.x)), y: Math.min(...sq.map((k) => k.y - k.h)), w: 0, h: 0 };
  square.w = Math.max(...sq.map((k) => k.x + k.w)) - square.x; square.h = Math.max(...sq.map((k) => k.y)) - square.y;
  cases = cases.filter((k) => !dansSquare(k));

  // le métro : une case sur rue, dans un autre îlot que le square, de préférence près du carrefour
  const pourMetro = cases.filter((k) => k.ilot !== ilSq.id && k.surRue);
  const km = h.choisir(pourMetro.length ? pourMetro : cases);
  const metro = { x: km.x, y: km.y - km.h, w: km.w, h: km.h };
  cases = cases.filter((k) => k !== km);

  // numérotation, voisins (même îlot, même rangée, colonne adjacente), passage, rue
  cases.forEach((k, i) => { k.id = i; });
  const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + (r.h || 0) / 2 });
  const cm = centre(metro), cs = centre(square);
  for (const k of cases) {
    k.voisins = cases.filter((o) => o.ilot === k.ilot && o.r === k.r && Math.abs(o.c - k.c) === 1).map((o) => o.id);
    const ck = { x: k.x + k.w / 2, y: k.y - k.h / 2 };
    const dm = Math.hypot(ck.x - cm.x, ck.y - cm.y);
    const ds = Math.max(0, Math.hypot(ck.x - cs.x, ck.y - cs.y) - Math.min(square.w, square.h) / 2);
    // multiplicateur de passage : de 0,85 (rien autour) à environ 1,25 (collé au métro et au square)
    k.passageMult = +(0.8 + 0.32 * Math.exp(-dm / 140) + 0.2 * Math.exp(-ds / 100) + (k.surRue ? 0.04 : 0)).toFixed(3);
    k.passage = k.passageMult < 0.93 ? 1 : k.passageMult < 0.99 ? 2 : 3;
    k.pres = [dm < 90 && "metro", ds < 50 && "square"].filter(Boolean);
    k.rue = `${h.entier(2, 60)} ${k.surRue ? rues[0] : k.ilot === "no" || k.ilot === "so" ? rues[1] : rues[2] || rues[1]}`;
  }

  // qui occupe quoi : ~2 locaux libres par joueur, le reste = commerces du quartier (gris)
  const libresVoulus = Math.min(cases.length - 2, 2 * n);
  const ordre = h.melanger(cases);
  // au moins un local libre près d'un pôle, et pas tous collés aux pôles
  ordre.sort((a, b) => (b.pres.length > 0) - (a.pres.length > 0));
  const libres = new Set([ordre[0].id, ...h.melanger(ordre.slice(1)).slice(0, libresVoulus - 1).map((k) => k.id)]);
  const secteurs = D.secteursDuLieu(etat.contexte.lieu);
  for (const k of cases) {
    if (libres.has(k.id)) k.etat = "libre";
    else { k.etat = "commerce"; k.secteur = h.choisir(secteurs); }
  }
  etat.quartier = { modele: modele.id, rx, ry, largeur: LARGEUR, hauteur: HAUTEUR, rue: RUE, rues: rues.slice(0, 3), square, metro, cases };
  return etat.quartier;
}

// Les locaux à vendre (libres) au format du jeu : surface, loyer, pas-de-porte, atout ou défaut.
function locauxLibres(etat, h) {
  const q = etat.quartier, lieu = D.LIEUX[etat.contexte.lieu];
  const regle = D.REGLES.find((r) => r.id === etat.contexte.regle);
  const M = require("./moteur");
  const libres = q.cases.filter((k) => k.etat === "libre");
  // mêmes surfaces que la bêta 1 (de 35 à 180 m²), toujours de quoi ouvrir une boîte ou une salle ;
  // les plus grandes vont aux cases les plus larges
  const S = [35, 45, 60, 70, 80, 100, 120, 140, 180];
  let surfaces = [];
  while (surfaces.length < libres.length) surfaces = surfaces.concat(h.melanger(S));
  surfaces = surfaces.slice(0, libres.length);
  if (!surfaces.some((m) => m >= 120)) surfaces[0] = 140;
  if (!surfaces.some((m) => m >= 90) && surfaces.length > 1) surfaces[1] = 100;
  surfaces.sort((a, b) => a - b);
  const rangLargeur = libres.slice().sort((a, b) => a.w - b.w || h.nombre() - .5);
  const m2De = new Map(rangLargeur.map((k, i) => [k.id, surfaces[i]]));
  const L = libres.map((k) => {
    const m2 = m2De.get(k.id);
    const atout = h.proba(.5) ? h.choisir(M.ATOUTS.filter((a) => a.id !== "terrasse" && a.id !== "angle")).id : null;
    let defaut = h.proba(.5) ? h.choisir(M.DEFAUTS.filter((d) => d.id !== "cour")).id : null;
    if (atout === "cuisine" && defaut === "pascuisine") defaut = "travaux";
    const loyerMois = arrondi(m2 * lieu.loyer * (regle.effets.loyer || 1) * (0.8 + (k.passageMult - 0.83) * 1.5), 50);
    const score = k.passageMult * 8 + (atout ? 1 : 0) - (defaut ? 1 : 0) + m2 / 50;
    return { id: k.id, case: k.id, rue: k.rue, m2, passage: k.passage, passageMult: k.passageMult, pres: k.pres, atout, defaut, loyerMois, score };
  });
  // le prix suit la valeur du local (passage, surface, atout ou défaut), à proportion et non au rang :
  // deux locaux proches coûtent à peu près pareil, un bien meilleur coûte nettement plus
  const smin = Math.min(...L.map((l) => l.score)), smax = Math.max(...L.map((l) => l.score));
  for (const l of L) l.pdp = Math.max(3000, arrondi(etat.contexte.budget * (.08 + .56 * (l.score - smin) / Math.max(1e-6, smax - smin)), 1000));
  return L;
}

// Les commerces à côté changent ta clientèle : un concurrent du même secteur en prend, un voisin complémentaire en amène.
const COMPLEMENTS = {};
for (const [a, b] of require("./contenu").PARTENARIATS) { (COMPLEMENTS[a] = COMPLEMENTS[a] || []).push(b); (COMPLEMENTS[b] = COMPLEMENTS[b] || []).push(a); }
const RAYON = 80;
// deux cases voisines (même rayon que l'effet de voisinage)
function proches(etat, a, b) {
  const q = etat.quartier; if (!q) return false; const x = q.cases[a], y = q.cases[b]; if (!x || !y) return false;
  return Math.hypot((x.x + x.w / 2) - (y.x + y.w / 2), (x.y - x.h / 2) - (y.y - y.h / 2)) < RAYON;
}
function voisinage(etat, caseId, secteur, proprio) {
  const q = etat.quartier; if (!q) return 1;
  const k = q.cases[caseId]; if (!k) return 1;
  let m = 1;
  const pres = (o) => Math.hypot((o.x + o.w / 2) - (k.x + k.w / 2), (o.y - o.h / 2) - (k.y - k.h / 2)) < RAYON;
  // occupants : commerces du quartier + boutiques des joueurs
  const occ = [];
  for (const o of q.cases) if (o.id !== k.id && o.etat === "commerce" && pres(o)) occ.push({ secteur: o.secteur, proprio: null, concurrent: o.concurrent });
  for (const j of Object.values(etat.joueurs)) for (const b of boutiquesDe(j)) {
    const o = q.cases[b.case]; if (!o || o.id === k.id || !pres(o)) continue;
    occ.push({ secteur: j.secteur, proprio: j.id });
  }
  for (const o of occ) {
    if (o.secteur === secteur) m *= o.proprio === proprio ? 0.94 : o.concurrent !== undefined ? 0.9 : 0.92;   // un concurrent venu exprès pour toi prend plus   // tes propres boutiques se volent un peu de clients
    else if ((COMPLEMENTS[secteur] || []).includes(o.secteur)) m *= 1.03;
  }
  return borne(m, 0.7, 1.12);
}

// Toutes les boutiques d'un joueur : la principale (son local) et les suivantes.
function boutiquesDe(j) {
  const l = [];
  if (j.local && j.local.case !== undefined) l.push({ case: j.local.case, principale: true });
  for (const b of j.boutiques || []) l.push(b);
  for (const c of j.agrandissements || []) l.push({ case: c, extension: true });
  return l;
}

// Vue publique du quartier pour le client : géométrie, occupants, ce qui est à vendre.
function vueQuartier(etat) {
  const q = etat.quartier; if (!q) return null;
  const proprio = {};
  for (const j of Object.values(etat.joueurs)) for (const b of boutiquesDe(j)) proprio[b.case] = { joueur: j.id, secteur: j.secteur, extension: !!b.extension, principale: !!b.principale, terrasse: !!b.principale && (j.ameliorations || []).includes("terrasse") || undefined };
  return {
    modele: q.modele, rx: q.rx, ry: q.ry, largeur: q.largeur, hauteur: q.hauteur, rue: q.rue, rues: q.rues, square: q.square, metro: q.metro,
    cases: q.cases.map((k) => ({ id: k.id, x: k.x, y: k.y, w: k.w, h: k.h, ilot: k.ilot, r: k.r, c: k.c, passage: k.passage, pres: k.pres,
      etat: proprio[k.id] ? "joueur" : k.etat, secteur: proprio[k.id] ? proprio[k.id].secteur : k.secteur, ...(proprio[k.id] || {}),
      bientot: etat.annonce && etat.annonce.case === k.id || undefined, concurrent: k.concurrent })),
    // partenariats en cours : un trait entre les deux boutiques sur le plan
    partenariats: (etat.partenariats || []).filter((p) => p.fin >= etat.annee + 1 && etat.joueurs[p.a].local && etat.joueurs[p.b].local)
      .map((p) => ({ a: etat.joueurs[p.a].local.case, b: etat.joueurs[p.b].local.case })),
  };
}

module.exports = { proches, genererQuartier, locauxLibres, voisinage, boutiquesDe, vueQuartier, MODELES };
