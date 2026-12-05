// Bêta 3 dans le jeu en ligne : le quartier est un marché de 4 clientèles.
// Le choix du secteur et du local (plan, enchères) reste celui de la bêta 2 ; ensuite chaque année
// se joue avec le moteur beta3/marche.js. Ici : création depuis l'état en ligne, décisions, résolution,
// et ce que voit chaque joueur.

const D = require("./donnees");
const M3 = require("./beta3/marche");
const BOTS3 = require("./beta3/bots");
const OPT = require("./beta3/options");
const { CLIENTELES, NOMS, B3, AMELIORATIONS } = M3;

const ids = (etat) => Object.keys(etat.joueurs);
const mid = (b) => (b[0] + b[1]) / 2;
const STRATEGIE = { facile: "normal", normal: "bon", difficile: "expert" };
const NOMS_COUPS = { debaucher: "Débaucher", prix: "Casser les prix", rumeur: "Rumeur" };
const deK = (k) => (k === "etudiants" ? "d'étudiants" : "de " + NOMS[k].toLowerCase());
const NOMS_NIVEAUX = { 1: "Petite boutique", 2: "Bonne adresse", 3: "Institution" };

// ---------- zones du plan : un îlot = une clientèle ----------
// le square attire les aisés, le métro les étudiants ; les deux autres îlots : familles et touristes
function zonesQuartier(q) {
  const ilots = [
    { id: "no", x: 0, y: -14, w: q.rx, h: q.ry + 14 },
    { id: "ne", x: q.rx + q.rue, y: -14, w: q.largeur - q.rx - q.rue, h: q.ry + 14 },
    { id: "so", x: 0, y: q.ry + q.rue, w: q.rx, h: q.hauteur - q.ry - q.rue },
    { id: "se", x: q.rx + q.rue, y: q.ry + q.rue, w: q.largeur - q.rx - q.rue, h: q.hauteur - q.ry - q.rue },
  ];
  const dedans = (r, il) => { const cx = r.x + r.w / 2, cy = r.y + r.h / 2; return cx >= il.x && cx <= il.x + il.w && cy >= il.y && cy <= il.y + il.h; };
  const sq = ilots.find((il) => dedans(q.square, il)) || ilots[0];
  const me = ilots.find((il) => il !== sq && dedans(q.metro, il)) || ilots.find((il) => il !== sq);
  const reste = ilots.filter((il) => il !== sq && il !== me);
  const zone = { [sq.id]: "aises", [me.id]: "etudiants", [reste[0].id]: "familles", [reste[1].id]: "touristes" };
  return { zone, rects: ilots.map((il) => ({ ...il, k: zone[il.id] })) };
}
// combien il y a de chaque clientèle dans ce quartier (tiré à la création de la partie),
// corrigé par la règle et le climat imposés (campagne) : crise, quartier étudiant, embourgeoisement…
const CLIMAT_K = { crise: { aises: .85, familles: .95, etudiants: 1.05 }, croissance: { aises: 1.1, touristes: 1.05 }, touristes: { touristes: 1.25 }, morosite: { aises: .95, familles: .95, etudiants: .95, touristes: .95 } };
const REGLE_K = { etudiant: { etudiants: 1.3 }, embourgeoise: { aises: 1.2, etudiants: .9 }, marche: { familles: 1.1 }, pietonne: { touristes: 1.15, familles: 1.05 }, travaux: { aises: .9, familles: .9, etudiants: .9, touristes: .9 }, vieillissant: { familles: 1.1, etudiants: .8 } };
const BANQUE = { genereuse: { taux: .7, emprunt: 1.5 }, normale: { taux: 1, emprunt: 1 }, frileuse: { taux: 1.4, emprunt: .6 } };
function contexteB3(etat) {
  const ctx = etat.contexte, demande = { ...M3.profilClienteles(etat.graine + ":b3") };
  if (etat.campagne) for (const m of [CLIMAT_K[ctx.climat], REGLE_K[ctx.regle]]) if (m) for (const [k, v] of Object.entries(m)) demande[k] = +(demande[k] * v).toFixed(3);
  const reglages = etat.campagne ? { ...(BANQUE[ctx.banque] || {}), sansImpot: ctx.regle === "franche" ? 2 : 0, couts: ctx.climat === "inflation" ? 1.08 : 1 } : {};
  return { demande, reglages };
}
const profil = (etat) => contexteB3(etat).demande;
const tailleK = (m) => (m >= 1.25 ? "beaucoup" : m <= .8 ? "peu" : null);
function zonesVue(etat) {
  if (!etat.quartier) return null;
  const p = etat.b3 ? etat.b3.demande : profil(etat);
  return zonesQuartier(etat.quartier).rects.map((r) => ({ ...r, taille: tailleK(p[r.k]) }));
}
function zoneDeCase(etat, caseId) {
  const k = etat.quartier && etat.quartier.cases.find((c) => c.id === caseId);
  return k ? zonesQuartier(etat.quartier).zone[k.ilot] : null;
}
function zoneDe(etat, j) {
  const q = etat.quartier, k = j.local && q && q.cases.find((c) => c.id === j.local.case);
  if (!k) return "familles";
  return zonesQuartier(q).zone[k.ilot] || "familles";
}

// ---------- création ----------
function init(etat) {
  const joueurs = ids(etat).map((id) => {
    const j = etat.joueurs[id];
    j.enseigne = j.enseigne || D.SECTEURS[j.secteur].nom;
    return { id, nom: j.nom, secteur: j.secteur, zone: zoneDe(etat, j), m2: (j.local && j.local.m2) || 70, loyerAn: (j.local ? j.local.loyerMois : 4000) * 12,
      treso: Math.round(j.treso), dette: Math.round(j.dette || 0), passage: (j.local && j.local.passageMult) || 1 };
  });
  const c = contexteB3(etat);
  etat.b3 = M3.creerDepuis({ graine: etat.graine + ":b3", lieu: etat.contexte.lieu, annees: etat.duree, joueurs, demande: c.demande, reglages: c.reglages });
  etat.b3.sansCoups = !!etat.campagne && !etat.options.coups && etat.campagne < 4;
  etat.b3.gammeImposee = etat.gammeImposee || null;
  etat.contexte.victoire = "valeur";
  synchroniser(etat);
}
const jb = (etat, id) => etat.b3.joueurs.find((x) => x.id === id);

// ---------- décisions ----------
function nettoyer(etat, id, x = {}) {
  const j = jb(etat, id), s = D.SECTEURS[j.secteur];
  const gamme = etat.b3.gammeImposee || (s.bandes[x.gamme] ? x.gamme : j.gamme);
  const b = s.bandes[gamme];
  const prix = Math.max(b[0] * .85, Math.min(b[1] * 1.2, +x.prix || j.prix));
  const staff = Math.max(1, Math.min(60, Math.round(+x.staff || j.staff)));
  const emprunt = Math.max(0, Math.min(500000, Math.round(+x.emprunt || 0)));
  const grandir = [];
  for (const g of Array.isArray(x.grandir) ? x.grandir.slice(0, 2) : []) {
    if (g && g.type === "amelioration" && AMELIORATIONS.some((a) => a.id === g.id)) grandir.push({ type: "amelioration", id: g.id });
    else if (g && g.type === "local") grandir.push({ type: "local" });
    else if (g && g.type === "boutique2" && CLIENTELES.includes(g.zone)) grandir.push({ type: "boutique2", zone: g.zone });
  }
  const gener = !etat.b3.sansCoups && x.gener && M3.COUPS[x.gener.type] && etat.joueurs[x.gener.cible] && x.gener.cible !== id ? { type: x.gener.type, cible: String(x.gener.cible) } : null;
  if (B3.rapide) {
    const prixNiveau = B3.prixNiveaux[x.prixNiveau] ? x.prixNiveau : "moyen";
    const staffDelta = Math.max(-B3.equipeEcart, Math.min(B3.equipeEcart, Math.round(+x.staffDelta || 0)));
    // le coup choisi doit faire partie des options possibles cette année
    const possibles = OPT.toutes(etat.b3, j).filter((o) => !(etat.b3.sansCoups && o.type === "gener"));
    const o = x.coup && possibles.find((p) => cleOpt(p) === cleOpt(x.coup));
    return { gamme, prixNiveau, prix: b[0] + (b[1] - b[0]) * B3.prixNiveaux[prixNiveau], staffAuto: true, staffDelta, staff: j.staff, emprunt, ...OPT.enDecision(o), valide: x.valide !== false };
  }
  return { gamme, prix, staff, emprunt, grandir, gener, imprevu: !!x.imprevu, valide: x.valide !== false };
}
// en campagne, le style du bot (prudent, ambitieux…) devient une façon de jouer la bêta 3
const cleOpt = (o) => [o.type, o.id || "", o.coup || "", o.cible || "", o.zone || ""].join(":");
// ce qu'affiche une option du coup de l'année
function decrireOpt(etat, j, o) {
  const e = etat.b3, P = e.prochain;
  const base = { cle: cleOpt(o), o };
  if (o.type === "amelioration") { const a = AMELIORATIONS.find((x) => x.id === o.id); const rat = e.joueurs.length >= 3 && e.annee > 1 && M3.classement(e).slice(-2).includes(j.id);
    return { ...base, titre: a.nom, texte: a.effet, revers: a.revers, cout: Math.round(M3.coutAmelio(j, a) * (rat ? B3.rattrapage : 1)), k: a.k, tag: a.k ? NOMS[a.k].toUpperCase() : "TOUS" }; }
  if (o.type === "local") return { ...base, titre: "Racheter le local voisin", texte: `+${P.local.m2} m², plus de place et plus visible`, revers: "Le moins bien classé l'emporte si plusieurs le veulent", cout: M3.coutA(j, P.local.prix), tag: "LOCAL À VENDRE" };
  if (o.type === "boutique2") return { ...base, titre: "Ouvrir une 2e boutique", texte: `Chez les ${NOMS[o.zone].toLowerCase()}, tenue par un gérant`, revers: "Un gérant à payer chaque année", cout: M3.coutA(j, 58000), k: o.zone, tag: "INSTITUTION" };
  if (o.type === "imprevu") return { ...base, titre: P.imprevu.option.nom, texte: `${P.imprevu.nom} : plus ${deK(P.imprevu.k)} chez toi cette année`, revers: "Si tout le monde y va, l'effet se partage", cout: M3.coutA(j, P.imprevu.option.cout), k: P.imprevu.k, tag: "IMPRÉVU" };
  const c = M3.COUPS[o.coup], nomC = etat.joueurs[o.cible].nom;
  const txt = { debaucher: `${nomC} perd 8 à 20 % de capacité, selon son équipe`, prix: `Tu lui prends des clients sur sa clientèle principale, ta marge baisse un peu`, rumeur: `Sa satisfaction baisse, moins s'il a des clients fidèles` }[o.coup];
  return { ...base, titre: `${NOMS_COUPS[o.coup]} · ${nomC}`, texte: txt, risque: c.detection >= 1 ? "Il saura que c'est toi" : `1 chance sur ${Math.round(1 / c.detection)} qu'il sache que c'est toi`, cout: M3.coutA(j, c.cout), tag: "CONTRE " + nomC.toUpperCase(), cible: o.cible };
}

function decisionsBots(etat) {
  const strat = STRATEGIE[etat.difficulte] || "bon", res = {};
  for (const id of ids(etat)) if (etat.joueurs[id].bot) {
    const o = etat.joueurs[id];
    // campagne : des adversaires à la portée d'un joueur qui découvre (moyens, bons en difficile) ; le style « fourbe » gêne chaque année
    const st = etat.campagne ? (etat.difficulte === "difficile" ? "bon" : "normal") : strat;
    const d = BOTS3.decider(etat.b3, jb(etat, id), st);
    if (etat.campagne && o.perso && o.perso.style === "fourbe" && !etat.b3.sansCoups) {
      const cl = M3.classement(etat.b3).filter((x) => x !== id);
      if (cl.length) d.gener = { type: ["debaucher", "rumeur", "prix"][(etat.b3.annee + +id) % 3], cible: cl[0] };
    }
    if (etat.b3.sansCoups) d.gener = null;
    res[id] = d;
  }
  return res;
}

// ---------- résolution d'une année ----------
function resoudre(etat, decisionsHumains) {
  const e = etat.b3, P = e.prochain;
  const decisions = { ...decisionsBots(etat) };
  for (const id of ids(etat)) if (!etat.joueurs[id].bot) decisions[id] = decisionsHumains[id] || M3.decisionParDefaut(jb(etat, id));
  const avant = Object.fromEntries(e.joueurs.map((j) => [j.id, { niveau: j.niveau, affiche: j.dernier ? j.dernier.affiche : null, locaux: j.locaux.length }]));
  const decs = JSON.parse(JSON.stringify(decisions));
  const rapports = M3.resoudre(e, decisions);
  // ce qui s'est passé, pour la révélation et le bilan
  const evenements = [];
  if (P.imprevu) evenements.push({ type: "imprevu", texte: P.imprevu.nom, k: P.imprevu.k, option: !!P.imprevu.option, pct: Math.round((P.imprevu.mult - 1) * 100), pris: ids(etat).filter((id) => rapports[id].imprevu) });
  for (const id of ids(etat)) {
    const r = rapports[id];
    for (const s of r.subi) evenements.push({ type: "coup", coup: s.type, cible: id, par: s.par, pct: s.pct, perte: s.perte, k: s.k });
    if (r.grandir.includes("local")) evenements.push({ type: "local", par: id, perdants: ids(etat).filter((k) => rapports[k].localPerdu) });
    if (r.grandir.includes("boutique2")) evenements.push({ type: "boutique2", par: id });
    const j = jb(etat, id);
    if (j.niveau > avant[id].niveau) evenements.push({ type: "niveau", par: id, niveau: j.niveau });
  }
  if (P.annonce) evenements.push({ type: "annonce", texte: P.annonce.txt, k: P.annonce.k, mult: P.annonce.mult });
  etat.annee += 1;
  const cl = M3.classement(e);
  const entree = {
    annee: etat.annee, classement: cl, b3: true,
    bilans: Object.fromEntries(e.joueurs.map((j) => [j.id, { ca: Math.round(j.dernier.ca), resultat: Math.round(j.dernier.resultat), treso: Math.round(j.treso), dette: Math.round(j.dettes.reduce((a, d) => a + d.reste, 0)),
      clients: Math.round(j.dernier.servi), note: Math.round(j.note * 100) / 100, niveau: j.niveau, salaries: j.dernier.staff, gamme: j.dernier.gamme, prix: j.dernier.prix,
      part: j.dernier.part, affiche: j.dernier.affiche, remplissage: j.dernier.remplissage, refus: j.dernier.refus, valeur: Math.round(M3.valeur(j)),
      avant: avant[j.id], rapport: rapports[j.id], decision: decs[j.id] }])),
    scores: Object.fromEntries(e.joueurs.map((j) => [j.id, Math.round(M3.valeur(j))])),
    evenements,
  };
  etat.historique.push(entree);
  synchroniser(etat);
  return entree;
}

// les champs de la bêta 2 que lisent le profil, les titres, les succès et l'écran de fin
function synchroniser(etat) {
  for (const j of etat.b3.joueurs) {
    const o = etat.joueurs[j.id];
    o.treso = j.treso; o.dette = j.dettes.reduce((a, d) => a + d.reste, 0); o.pretsAccordes = 0;
    o.note = j.note; o.salaries = j.staff; o.gamme = j.gamme; o.prix = j.prix; o.niveauB3 = j.niveau;
    o.resultats = j.historique.map((x) => x.resultat); o.caCumule = j.historique.reduce((a, x) => a + x.ca, 0);
    o.innovations = o.innovations || []; o.faillites = j.redressements;
    o.boutiques = j.boutique2 ? [{ local: { paye: j.boutique2.cout }, b3: true }] : [];
  }
  // les coups de l'année, comptés une seule fois (titres de fin et succès)
  const h = etat.historique.at(-1);
  if (h && h.b3 && !h.compte) {
    h.compte = true;
    for (const ev of h.evenements) if (ev.type === "coup") {
      const auteur = Object.entries(h.bilans).find(([, b]) => b.decision && b.decision.gener && b.decision.gener.cible === ev.cible && b.decision.gener.type === ev.coup);
      if (!auteur) continue;
      const o = etat.joueurs[auteur[0]];
      o.coupsTentes = (o.coupsTentes || 0) + 1;
      if (ev.par) o.demasque = (o.demasque || 0) + 1; else o.coupsReussis = (o.coupsReussis || 0) + 1;
    }
  }
}

// ---------- ce que voit le joueur pendant son année ----------
// 10 bonshommes par clientèle, répartis entre les joueurs selon les parts (plus forts restes)
function dixGens(parts) {
  const ent = parts.map((p) => ({ id: p.id, n: Math.floor(p.v * 10), r: p.v * 10 - Math.floor(p.v * 10) }));
  let reste = Math.round(parts.reduce((a, p) => a + p.v, 0) * 10) - ent.reduce((a, x) => a + x.n, 0);
  for (const x of ent.slice().sort((a, b) => b.r - a.r)) { if (reste <= 0) break; x.n++; reste--; }
  const gens = [];
  for (const x of ent.sort((a, b) => b.n - a.n)) for (let i = 0; i < x.n; i++) gens.push(x.id);
  while (gens.length < 10) gens.push(null);
  return gens.slice(0, 10);
}
// Le marché comme il se présente : les rivaux gardent leurs réglages de l'an dernier.
function previsionMarche(etat, decMoi, idMoi, variante) {
  const e = etat.b3, P = e.prochain;
  const jv = variante ? { ...jb(etat, idMoi), ...variante } : null;
  const ev = jv ? { ...e, joueurs: e.joueurs.map((x) => (x.id === idMoi ? jv : x)) } : e;
  const decs = Object.fromEntries(ev.joueurs.map((x) => [x.id, x.id === idMoi && decMoi ? decMoi : M3.decisionParDefaut(x)]));
  const ctx = { mods: {}, depenses: {}, imprevuMult: P.imprevu ? { k: P.imprevu.k, mult: P.imprevu.mult } : null };
  return M3.marche(ev, decs, ctx);
}
function partsDe(R, id) {
  const a = {};
  for (const k of CLIENTELES) a[k] = R.U.reduce((t, u, i) => t + (u.j.id === id ? R.affiche[i][k] : 0), 0);
  return a;
}

function vueAnnee(etat, id) {
  const e = etat.b3, j = jb(etat, id), s = D.SECTEURS[j.secteur], P = e.prochain;
  const R = previsionMarche(etat, null, id);
  const parJoueur = Object.fromEntries(e.joueurs.map((x) => [x.id, partsDe(R, x.id)]));
  const moiRes = R.res.filter((r) => r.u.j.id === id);
  const demMoi = moiRes.reduce((a, r) => a + r.demande, 0);
  const mesGens = CLIENTELES.reduce((a, k) => a + Math.round(parJoueur[id][k] * 10), 0);
  const marche = CLIENTELES.map((k) => {
    const gens = dixGens(e.joueurs.map((x) => ({ id: x.id, v: parJoueur[x.id][k] })));
    const libres = gens.filter((g) => g === null).length;
    const moi = gens.filter((g) => g === id).length;
    return { k, nom: NOMS[k], gens, libres, fideles: Math.min(moi, Math.round(j.fideles[k] * moi * 2)),
      etat: libres <= 1 ? "bondé" : libres + " libres", lecture: e.joueurs.map((x) => ({ id: x.id, n: gens.filter((g) => g === x.id).length })).filter((x) => x.n > 0) };
  });
  const seuils = M3.niveauSeuils(e);
  const rattrapage = e.joueurs.length >= 3 && e.annee > 1 && M3.classement(e).slice(-2).includes(id);
  const gammes = {};
  for (const g of ["entree", "milieu", "premium"]) {
    const b = s.bandes[g], min = b[0] * .85, max = b[1] * 1.2;
    const points = [];
    for (let i = 0; i <= 8; i++) {
      const prix = min + (max - min) * i / 8;
      const Rg = previsionMarche(etat, { gamme: g, prix, staff: 200, grandir: [], gener: null, imprevu: false, emprunt: 0 }, id);
      const p = Rg.res.find((r) => r.u.j.id === id && r.u.principale);
      points.push({ prix: Math.round(prix * 100) / 100, demande: Math.round(p.demande * 10) / 10, capLocal: Math.round(p.capLocal) });
    }
    gammes[g] = { bande: b, min: Math.round(min * 100) / 100, max: Math.round(max * 100) / 100, prod: s.prod * B3.gammeProd[g], points,
      affinite: Object.entries(B3.affinite[g]).sort((x, y) => y[1] - x[1]).filter((x) => x[1] > .1).map((x) => x[0]) };
  }
  const possede = (aid) => j.ameliorations.some((a) => a.id === aid);
  const rivaux = e.joueurs.filter((x) => x.id !== id);
  return {
    an: e.annee, annees: e.annees, treso: Math.round(j.treso), dette: Math.round(j.dettes.reduce((a, d) => a + d.reste, 0)),
    annonce: P.annonce ? { texte: P.annonce.txt, k: P.annonce.k, hausse: P.annonce.mult > 1, pct: Math.round(Math.abs(P.annonce.mult - 1) * 100) } : null,
    imprevu: P.imprevu ? { id: P.imprevu.id, nom: P.imprevu.nom, k: P.imprevu.k, pct: Math.round((P.imprevu.mult - 1) * 100),
      option: P.imprevu.option ? { nom: P.imprevu.option.nom, cout: M3.coutA(j, P.imprevu.option.cout) } : null } : null,
    local: P.local ? { prix: M3.coutA(j, P.local.prix), m2: P.local.m2, permis: j.niveau >= 2 } : null,
    marche, bonhomme: mesGens ? Math.max(1, Math.round(demMoi / mesGens)) : Math.round(demMoi / 2 || 0),
    niveau: { n: j.niveau, nom: NOMS_NIVEAUX[j.niveau], part: j.dernier ? j.dernier.part : CLIENTELES.reduce((t, k) => t + parJoueur[id][k] * B3.pop[k] * B3.poidsPart[k], 0) / CLIENTELES.reduce((t, k) => t + B3.pop[k] * B3.poidsPart[k], 0),
      note: Math.round(j.note * 100) / 100, seuils: { 2: seuils[2], 3: seuils[3] } },
    zone: j.zone, secteur: j.secteur, unite: s.unite, salaire: s.salaire,
    actuel: { gamme: j.gamme, prix: Math.round(j.prix * 100) / 100, staff: j.staff },
    gammes,
    noteBase: { note: j.note, amelios: j.ameliorations.length, noteAmel: M3.somme(j.ameliorations, "note"), capAmel: M3.produit(j.ameliorations, "cap"), prixHautAmel: M3.produit(j.ameliorations, "prixHaut"), niveau: j.niveau, locaux: j.locaux.length, seuilAttente: B3.seuilAttente, attente: B3.note.attente, attentionne: B3.note.attentionne, refus: B3.note.refus, qualitePrix: B3.qualitePrix, prixHaut: B3.note.prixHaut, memoire: B3.note.memoire },
    dernier: j.dernier ? { remplissage: j.dernier.remplissage, note: Math.round(j.dernier.note * 100) / 100, servi: Math.round(j.dernier.servi), refus: j.dernier.refus, staff: j.dernier.staff, prix: j.dernier.prix, gamme: j.dernier.gamme } : null,
    ameliorations: AMELIORATIONS.map((a) => ({ id: a.id, k: a.k, nom: a.nom, cout: Math.round(M3.coutAmelio(j, a) * (rattrapage ? B3.rattrapage : 1)), possede: possede(a.id),
      effet: a.effet, revers: a.revers, note: a.note || 0, cap: a.cap || 1, prixHaut: a.prixHaut || 1, panier: a.panier || 1,
      synergie: !!a.k && !possede(a.id) && j.ameliorations.some((x) => (AMELIORATIONS.find((y) => y.id === x.id) || {}).k === a.k) })),
    maxAmeliorations: B3.maxAmeliorations, rattrapage,
    synergie: Math.round((M3.SYNERGIE - 1) * 100), notoriete: Math.round((j.notoriete ?? 1) * 100),
    boutique2: { possede: !!j.boutique2, permis: j.niveau >= 3, cout: M3.coutA(j, 58000) },
    coups: Object.entries(M3.COUPS).map(([type, c]) => ({ type, nom: NOMS_COUPS[type], cout: M3.coutA(j, c.cout), detection: c.detection })),
    gammeImposee: e.gammeImposee || null,
    rapide: B3.rapide, prixNiveaux: B3.prixNiveaux, equipeAuto: B3.equipeAuto, equipeEcart: B3.equipeEcart,
    propositions: OPT.propositions(e, j).filter((o) => !(e.sansCoups && o.type === "gener")).map((o) => decrireOpt(etat, j, o)),
    toutes: OPT.toutes(e, j).filter((o) => !(e.sansCoups && o.type === "gener")).map((o) => decrireOpt(etat, j, o)),
    generDes: B3.generDes, imprevuTexte: P.imprevu ? { nom: P.imprevu.nom, k: P.imprevu.k, pct: Math.round((P.imprevu.mult - 1) * 100) } : null,
    cibles: e.sansCoups ? [] : rivaux.map((x) => ({ id: x.id, nom: etat.joueurs[x.id].nom, info: x.boutique2 ? "2 boutiques" : x.staff <= 4 ? "petite équipe" : x.staff <= 8 ? "équipe moyenne" : "grosse équipe", staff: x.staff })),
    emprunt: { taux: B3.taux[j.niveau], duree: B3.dureeEmprunt, max: Math.round(Math.max(60000 * M3.echelleSecteur(j.secteur), 3 * Math.max(0, j.dernier ? j.dernier.resultat + j.dernier.amort : 0)) - j.dettes.reduce((a, d) => a + d.reste, 0)) },
  };
}

// ---------- le bilan de l'année (et la révélation de ce qui s'est passé) ----------
function pourquoi(etat, id, k, h) {
  const b = h.bilans[id], r = b.rapport, dec = b.decision || {};
  const nom = (x) => etat.joueurs[x] ? etat.joueurs[x].nom : "?";
  for (const s of r.subi) if (s.type === "prix" && s.k === k) return `${nom(s.par)} a cassé ses prix chez eux.`;
  if (r.imprevu && h.evenements.some((ev) => ev.type === "imprevu" && ev.k === k)) return "Ta mise sur l'imprévu a payé.";
  const am = (dec.grandir || []).find((g) => g.type === "amelioration" && (AMELIORATIONS.find((a) => a.id === g.id) || {}).k === k);
  if (am) return `Ton ${AMELIORATIONS.find((a) => a.id === am.id).nom.toLowerCase()} les a attirés.`;
  for (const s of r.subi) if (s.type === "debaucher") return "Ton équipe a perdu un pilier : moins de place pour eux.";
  if (b.refus > .1) return "Salle trop pleine : des clients refusés sont partis chez les autres.";
  return "";
}
function vueBilan(etat, id) {
  const h = etat.historique.at(-1);
  if (!h || !h.b3) return null;
  const prec = etat.historique.at(-2), e = etat.b3, j = jb(etat, id), b = h.bilans[id];
  const classement = h.classement.map((k, i) => { const x = h.bilans[k], o = etat.joueurs[k]; return {
    id: k, nom: o.nom, enseigne: o.enseigne, secteur: o.secteur, valeur: x.valeur, niveau: x.niveau, nouveauNiveau: x.niveau > x.avant.niveau,
    mouvement: prec ? prec.classement.indexOf(k) - i : 0, gamme: x.gamme }; });
  const clienteles = CLIENTELES.map((k) => {
    const gens = dixGens(e.joueurs.map((x) => ({ id: x.id, v: h.bilans[x.id].affiche[k] })));
    const n = gens.filter((g) => g === id).length;
    const avant = prec && prec.bilans[id] && prec.bilans[id].affiche ? dixGens(e.joueurs.map((x) => ({ id: x.id, v: prec.bilans[x.id].affiche[k] }))).filter((g) => g === id).length : null;
    return { k, nom: NOMS[k], gens, n, delta: avant === null ? null : n - avant, pourquoi: avant !== null && n !== avant ? pourquoi(etat, id, k, h) : "" };
  });
  const seuils = M3.niveauSeuils(e);
  const nomJ = (x) => (x === id ? "toi" : etat.joueurs[x] ? etat.joueurs[x].nom : "?");
  const Sujet = (x) => (x === id ? "Tu" : nomJ(x));
  const evenements = h.evenements.map((ev) => {
    switch (ev.type) {
      case "coup": {
        const tu = ev.par === id, cibleMoi = ev.cible === id;
        const qui = ev.par ? (tu ? "Tu" : nomJ(ev.par)) : "Quelqu'un";
        const aux = tu ? "as" : cibleMoi ? "t'a" : "a";
        const quoi = ev.coup === "debaucher" ? `${aux} débauché un employé${cibleMoi ? "" : " de " + nomJ(ev.cible)} (−${Math.round(ev.pct * 100)} % de capacité)`
          : ev.coup === "rumeur" ? `${cibleMoi ? "a lancé une rumeur sur toi" : aux + " lancé une rumeur sur " + nomJ(ev.cible)} (note −${String((ev.perte || 0).toFixed(1)).replace(".", ",")})`
          : `${tu ? "as" : "a"} cassé ${tu ? "tes" : "ses"} prix face à ${nomJ(ev.cible)} chez les ${NOMS[ev.k].toLowerCase()}`;
        return { ic: "⚡", texte: `${qui} ${quoi}.`, moi: cibleMoi || tu, riposte: cibleMoi && !!ev.par ? ev.par : null };
      }
      case "local": return { ic: "🔑", texte: `${Sujet(ev.par)} ${ev.par === id ? "rachètes" : "rachète"} le local voisin${ev.perdants.length ? " (" + ev.perdants.map(nomJ).join(", ") + " le voulai" + (ev.perdants.length > 1 ? "ent" : "t") + " aussi)" : ""}.`, moi: ev.par === id || ev.perdants.includes(id) };
      case "boutique2": return { ic: "🏪", texte: `${Sujet(ev.par)} ${ev.par === id ? "ouvres" : "ouvre"} une 2e boutique.`, moi: ev.par === id };
      case "niveau": return { ic: "⭐", texte: `${Sujet(ev.par)} ${ev.par === id ? "deviens" : "devient"} ${ev.niveau === 3 ? "une Institution" : "une Bonne adresse"}.`, moi: ev.par === id };
      case "imprevu": return ev.option === false ? { ic: "🌧️", texte: `${ev.texte} : ${ev.pct > 0 ? "+" : "−"}${Math.abs(ev.pct)} % ${deK(ev.k)} cette année.`, moi: false } : { ic: "🎪", texte: `${ev.texte} : ${!ev.pris.length ? "personne n'en a profité" : ev.pris.length === 1 && ev.pris[0] === id ? "tu es le seul à en avoir profité" : ev.pris.map((x) => x === id ? "toi" : nomJ(x)).join(", ") + " en " + (ev.pris.length > 1 ? "ont" : "a") + " profité"}.`, moi: ev.pris.includes(id) };
      case "annonce": return { ic: "📣", texte: `L'an prochain : ${ev.texte.charAt(0).toLowerCase() + ev.texte.slice(1)} (${ev.mult > 1 ? "+" : "−"}${Math.round(Math.abs(ev.mult - 1) * 100)} % ${deK(ev.k)}).`, moi: false };
    }
    return null;
  }).filter(Boolean);
  return {
    an: h.annee, annees: etat.duree, classement,
    moi: { resultat: b.resultat, treso: b.treso, ca: b.ca, clients: b.clients, note: b.note, part: b.part, remplissage: b.remplissage },
    clienteles,
    parts: etat.historique.filter((x) => x.b3 && x.bilans[id]).map((x) => ({ an: x.annee, part: x.bilans[id].part })),
    niveau: { n: j.niveau, nom: NOMS_NIVEAUX[j.niveau], part: b.part, note: j.note, seuils: { 2: seuils[2], 3: seuils[3] } },
    evenements,
  };
}

module.exports = { init, nettoyer, resoudre, vueAnnee, vueBilan, zonesQuartier, zonesVue, zoneDeCase, NOMS_NIVEAUX };
