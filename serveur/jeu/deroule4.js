// Bêta 4 dans le jeu en ligne : la trésorerie au cœur.
// Après le choix du secteur : l'ouverture (profil tiré, emplacement disputé, gamme, surface), puis chaque année
// « ta boutique » + « le quartier » (affaires, coup en douce), la révélation et le bilan. Moteur : beta4/moteur.js.
// Dans le moteur les joueurs sont indexés 0..n-1 ; ici on traduit vers les ids de la partie en ligne.

const D = require("./donnees");
const M4 = require("./beta4/moteur");
const B4 = require("./beta4/bots");
const { P } = M4;

const ids = (etat) => Object.keys(etat.joueurs);
const STRATEGIE = { facile: "normal", normal: "bon", difficile: "expert" };
const K = { A: "aises", E: "etudiants", F: "familles", T: "touristes" };
const POS = ["no", "ne", "so", "se"];
const PROFILS = {
  heritier: { nom: "L'héritier", ic: "💰", atout: "Un gros apport de départ, sans autre bonus" },
  debrouillard: { nom: "Le débrouillard", ic: "🔧", atout: "Tes travaux coûtent 20 % moins cher : ouverture, agrandissement et 2e boutique" },
  cuisinier: { nom: "L'ancien cuisinier", ic: "📋", atout: "Ta carte démarre au niveau 1 : chaque client dépense 5 % de plus, et +4 % de clients" },
  commercial: { nom: "Le commercial", ic: "📣", atout: "Ton marketing démarre au niveau 1 : +8 % de clients qui veulent venir" },
};
const AFF = {
  promoteur: { titre: "Le promoteur agrandit l'immeuble", ic: "🏗️" },
  contrat: { titre: "Un contrat exclusif", ic: "🤝" },
  article: { titre: "Un article dans le journal", ic: "📰" },
  chef: { titre: "Un chef cherche du travail", ic: "👨‍🍳" },
  grossiste: { titre: "Le grossiste casse ses prix", ic: "📦" },
  foodtruck: { titre: "Un stand au festival du quartier", ic: "🚚", effet: "+20 % de clients cette année, servis au stand" },
  associe: { titre: "Un associé veut investir", ic: "💼", effet: "De l'argent tout de suite contre une part de tes bénéfices" },
  voisin: { titre: "Un local se libère à côté", ic: "🔑", effet: "Ta 2e boutique tout de suite, moins cher" },
  liquidation: { titre: "Un concurrent liquide son stock", ic: "🏷️", effet: "Seul acheteur : le double · à deux : remboursés · à trois ou plus : perdu" },
};
const FAM = { mkt: "Marketing", salle: "Salle", carte: "Carte" };
const COUPS = { rumeur: { nom: "Rumeur", cout: 4000, effet: "−10 % de clients cette année pour la cible" }, debaucher: { nom: "Débauchage", cout: 8000, effet: "la cible perd un salarié" } };
const BATON = { loyer: "Le propriétaire augmente le loyer", salaire: "Les salariés demandent une augmentation", attrait: "Un concurrent s'installe et prend des clients" };
const AIDE = { subvention: "Subvention de la mairie", bouche: "Bouche-à-oreille", loyer: "Propriétaire compréhensif" };

const stratDe = (etat, j) => j.strat || STRATEGIE[etat.difficulte] || "bon";
const idx = (etat, id) => etat.b4.ordre.indexOf(id);
const jb = (etat, id) => etat.b4.joueurs[idx(etat, id)];
const refDe = (etat, i) => etat.b4.ordre[i];
const rngDe = (etat, ...t) => M4.rng(etat.b4.seed + ":" + t.join(":"));

// ---------- création (dès le lancement : le profil et l'apport s'affichent avec les cartes de la partie) ----------
function init(etat) {
  const ordre = ids(etat);
  // campagne : climat, règle, imprévu, profil et style des bots imposés par le niveau
  const niv = etat.campagne ? require("./campagne").niveau(etat.campagne) : null, c4 = (niv && niv.v4) || {};
  let k = 0;
  const joueurs = ordre.map((id) => { const o = etat.joueurs[id];
    if (o.bot) { const st = (c4.bots || [])[k++]; return { nom: o.nom, ref: id, strat: st || undefined, apport: c4.botsApport }; }
    return { nom: o.nom, ref: id, profil: c4.profil, apport: c4.apport }; });
  const e = M4.creerPartie(etat.graine + ":b4", joueurs, { annees: etat.duree, climat: c4.climat, regle: c4.regle, imprevu: c4.imprevu });
  if (c4.gamme) e.gammeImposee = c4.gamme;
  if (c4.affaires === false) e.sansAffaires = true;
  if (c4.coups === false) e.sansCoups = true;
  if (c4.handicaps === false) e.sansHandicaps = true;
  if (c4.emprunt === false) e.sansEmprunt = true; // campagne : la banque ne prête pas
  e.ordre = ordre;
  etat.b4 = e;
  etat.contexte.victoire = "valeur";
  for (const j of e.joueurs) etat.joueurs[j.ref].treso = j.caisse;
}

// ---------- ouverture ----------
// Chacun choisit son local en même temps. Si plusieurs veulent le même, ceux-là (et eux seuls) font une offre secrète
// sur le pas-de-porte avec un curseur ; la plus forte l'emporte, les autres choisissent un autre local.
const BASE_PDP = (l) => (l.type === "coin" ? 8000 : 4000);
const travauxM2 = (j) => P.TRAVAUX * (M4.PROFILS[j.profil].travaux || 1);
function nettoyerOuverture(etat, id, x = {}, repli = false) {
  const e = etat.b4, j = jb(etat, id);
  const l = e.q.locaux.find((y) => y.id === +x.local);
  if (!l) throw new Error("Choisis un local.");
  if (repli && occupes(e).has(l.id)) throw new Error("Ce local est déjà pris.");
  const gamme = etat.b4.gammeImposee || (P.GAMMES[x.gamme] ? x.gamme : null);
  if (!gamme) throw new Error("Choisis ta gamme.");
  const surface = Math.max(20, Math.min(90, Math.round((+x.surface || 40) / 5) * 5));
  const emprunt = etat.b4.sansEmprunt ? 0 : Math.max(0, Math.min(80000, Math.round((+x.emprunt || 0) / 5000) * 5000));
  if (resteApres(j, l, surface, emprunt) < 5000) throw new Error("Pas assez d'argent : réduis la surface ou emprunte.");
  return { local: l.id, gamme, surface, emprunt };
}
const resteApres = (j, l, surface, emprunt) => j.caisse + emprunt - surface * travauxM2(j) - surface * M4.loyerM2(l);
function occupes(e) { return new Set(e.joueurs.filter((j) => j.local).flatMap((j) => [j.local.id].concat(j.b2 ? [j.b2.local.id] : []))); }
// le vœu d'un bot : le meilleur local libre, et l'offre qu'il ferait s'il est disputé (selon l'écart avec le suivant)
function voeuBot(etat, j, strat, h) {
  const e = etat.b4, libres = e.q.locaux.filter((l) => !occupes(e).has(l.id));
  const opts = libres.map((l) => ({ l, p: B4.planOuverture(e, j, l, strat, h) })).filter((x) => x.p).sort((a, b) => b.p.sc - a.p.sc);
  if (!opts.length) return { local: libres[0].id, gamme: "milieu", surface: 30, emprunt: 0, pct: 0 };
  const ecart = opts[1] ? opts[0].p.sc - opts[1].p.sc : 0;
  const o = { local: opts[0].l.id, gamme: opts[0].p.gamme, surface: opts[0].p.surface, emprunt: opts[0].p.emprunt, pct: Math.max(0, Math.min(.6, ecart / 40000 + (h() - .5) * .1)) };
  if (e.sansEmprunt && o.emprunt) { // sans banque : la surface que permet l'apport seul
    const l = opts[0].l; o.emprunt = 0;
    o.surface = Math.max(20, Math.min(o.surface, Math.floor((j.caisse - 8000) / (travauxM2(j) + M4.loyerM2(l)) / 10) * 10));
  }
  return o;
}
function installer(etat, j, v, pdp = 0) {
  const e = etat.b4, l = e.q.locaux.find((y) => y.id === v.local);
  if (v.emprunt > 0 && !e.sansEmprunt) { j.caisse += v.emprunt; j.dettes.push({ capital: v.emprunt, reste: v.emprunt }); j.emprunte += v.emprunt; }
  M4.ouvrir(e, j, l, v.surface, v.gamme, pdp);
  j.staff = 0; j.prix = P.GAMMES[v.gamme].ref; j.pdp = pdp; j.dispute = pdp > 0;
  // la première année de loyer se paie à l'ouverture : un local cher se sent tout de suite dans la caisse
  j.creditLoyer = Math.round(v.surface * M4.loyerM2(l)); j.caisse -= j.creditLoyer;
}
// offre maximale possible pour un joueur sur un local disputé (il doit lui rester 5 000 €)
function offreMax(etat, id) { const d = etat.deroule, v = d.voeux[id], j = jb(etat, id), l = etat.b4.q.locaux.find((y) => y.id === v.local); return Math.max(BASE_PDP(l), Math.floor((resteApres(j, l, v.surface, v.emprunt) - 5000) / 100) * 100); }
function nettoyerOffre(etat, id, x = {}) {
  const d = etat.deroule, c = (d.conflits || []).find((k) => k.ids.includes(id));
  if (!c) throw new Error("Tu n'es pas dans une dispute.");
  const l = etat.b4.q.locaux.find((y) => y.id === c.local);
  return Math.max(BASE_PDP(l), Math.min(offreMax(etat, id), Math.round((+x.montant || BASE_PDP(l)) / 100) * 100));
}
// 1. les vœux de tous : ceux qui sont seuls sur leur local s'installent ; renvoie les disputes
function resoudreOuverture(etat, choix) {
  const e = etat.b4, d = etat.deroule, h = rngDe(etat, "ouverture"), strat = STRATEGIE[etat.difficulte] || "bon";
  const voeux = {};
  for (const j of e.joueurs) {
    const o = etat.joueurs[j.ref];
    voeux[j.id] = o.bot || !choix[j.ref] ? voeuBot(etat, j, o.bot ? stratDe(etat, j) : "bon", h) : choix[j.ref];
    if (!o.bot && !choix[j.ref]) (d.auto = d.auto || []).push(j.ref);
  }
  // test local uniquement : un bot vise le même local que le premier humain
  if (process.env.MTB_TEST_DISPUTE) { const hum = e.joueurs.find((j) => !etat.joueurs[j.ref].bot && choix[j.ref]), bot = e.joueurs.find((j) => etat.joueurs[j.ref].bot); if (hum && bot) voeux[bot.id] = { ...voeux[bot.id], local: choix[hum.ref].local }; }
  d.voeux = Object.fromEntries(Object.entries(voeux).map(([i, v]) => [refDe(etat, +i), v]));
  const parLocal = {};
  for (const [i, v] of Object.entries(voeux)) (parLocal[v.local] = parLocal[v.local] || []).push(+i);
  d.conflits = []; d.offres = {}; d.disputes = [];
  for (const lid of Object.keys(parLocal)) {
    const is = parLocal[lid];
    if (is.length === 1) { installer(etat, e.joueurs[is[0]], voeux[is[0]]); continue; }
    const ids = is.map((i) => refDe(etat, i)), l = e.q.locaux.find((y) => y.id === +lid);
    d.conflits.push({ local: +lid, ids });
    // les bots font leur offre tout de suite
    for (const i of is) if (etat.joueurs[refDe(etat, i)].bot) d.offres[refDe(etat, i)] = Math.min(offreMax(etat, refDe(etat, i)), Math.round(BASE_PDP(l) * (1 + voeux[i].pct) / 100) * 100);
  }
  return d.conflits.some((c) => c.ids.some((id) => !etat.joueurs[id].bot));
}
// 2. les disputes se tranchent : la plus grosse offre l'emporte ; renvoie les humains qui doivent se replier
function resoudreOffres(etat) {
  const e = etat.b4, d = etat.deroule, h = rngDe(etat, "offres");
  const perdantsHumains = [], perdantsBots = [];
  for (const c of d.conflits) {
    const l = e.q.locaux.find((y) => y.id === c.local);
    const offres = c.ids.map((id) => ({ id, montant: d.offres[id] || BASE_PDP(l), t: h() })).sort((a, b) => b.montant - a.montant || a.t - b.t);
    const g = offres[0];
    installer(etat, jb(etat, g.id), d.voeux[g.id], g.montant);
    d.disputes.push({ local: c.local, gagnant: g.id, offres: offres.map((x) => ({ id: x.id, montant: x.montant })) });
    for (const x of offres.slice(1)) (etat.joueurs[x.id].bot ? perdantsBots : perdantsHumains).push(x.id);
  }
  d.perdantsBots = perdantsBots;
  return perdantsHumains;
}
// 3. ceux qui ont perdu une dispute choisissent un autre local (sans dispute cette fois)
function finirOuverture(etat, replis = {}) {
  const e = etat.b4, h = rngDe(etat, "repli"), d = etat.deroule;
  for (const id of d.perdants || []) {
    const j = jb(etat, id), v0 = d.voeux[id], r = replis[id];
    let v = r && !occupes(e).has(r.local) ? r : null;
    if (!v) { const b = voeuBot(etat, j, "bon", h); v = { ...b, gamme: v0.gamme, surface: v0.surface, emprunt: v0.emprunt }; }
    installer(etat, j, v);
  }
  for (const id of d.perdantsBots || []) { const j = jb(etat, id); installer(etat, j, voeuBot(etat, j, stratDe(etat, j), h)); }
  synchroniser(etat);
}

// ---------- une année ----------
function debuterAnnee(etat) {
  const e = etat.b4;
  M4.debutAnnee(e);
  // la demande prévue pour chaque prix (les rivaux gardent leurs réglages) : de quoi estimer son année
  e.prev = e.joueurs.map((j) => {
    const G = P.GAMMES[j.gamme];
    return [0, .125, .25, .375, .5, .625, .75, .875, 1].map((t) => { const prix = Math.round((G.bande[0] + (G.bande[1] - G.bande[0]) * t) * 10) / 10; return { prix, demande: Math.round(B4.prevoir(e, j, { staff: 99, prix }).demande * 10) / 10 }; });
  });
  // ce que chaque achat certain ajouterait aux clients (en proportion) : un repère sous la jauge, qui ne la change pas
  e.ratios = e.joueurs.map((j) => { try {
    const prix = j.prix || P.GAMMES[j.gamme].ref, base = B4.prevoir(e, j, { staff: 99, prix }).demande || 1;
    const r = (tmp) => Math.round(B4.prevoir(e, j, { staff: 99, prix }, tmp).demande / base * 1000) / 1000;
    const out = { mkt: r({ niv: { ...j.niv, mkt: j.niv.mkt + 1 } }), carte: r({ niv: { ...j.niv, carte: j.niv.carte + 1 } }) };
    if (e.an >= P.B2_AN && (j.renov || 0) < 2) out.renov = r({ renov: true });
    if (e.an >= P.B2_AN && !j.b2) { out.b2 = {}; for (const l of M4.locauxLibres(e)) out.b2[l.id] = r({ b2: { local: l, surface: 30 } }); }
    return out;
  } catch (err) { return null; } });
}
// Première partie : le jeu se débloque année après année (1 : prix et équipe, 2 : + affaires et salaires, 3 : tout).
// Renvoie 0 pour un joueur sans aide. Ce qui n'est pas encore débloqué est réglé de façon neutre.
function niveauPremiere(etat, id) { return (etat.premiere || []).includes(String(id)) ? Math.min(3, etat.b4.an) : 0; }
function nettoyer(etat, id, x = {}) {
  const d = nettoyerBrut(etat, id, x), n = niveauPremiere(etat, id);
  if (n && n < 2) Object.assign(d, { salaire: "normal", affaires: {} });
  if (n && n < 3) Object.assign(d, { amelio: [], agrandir: 0, emprunt: 0, coup: null, ouvrir2: null, renov: false });
  return d;
}
function nettoyerBrut(etat, id, x = {}) {
  const e = etat.b4, j = jb(etat, id), G = P.GAMMES[j.gamme];
  const prix = Math.max(G.bande[0], Math.min(G.bande[1], Math.round((+x.prix || j.prix) * 2) / 2));
  const staff = Math.max(1, Math.min(30, Math.round(+x.staff || j.staff || 1)));
  const salaire = ["bien", "normal", "sous"].includes(x.salaire) ? x.salaire : "normal";
  const amelio = [...new Set((Array.isArray(x.amelio) ? x.amelio : []).filter((f) => FAM[f]))].slice(0, P.AMELIO_PAR_AN);
  const agrandir = [0, 10, 20].includes(+x.agrandir) ? +x.agrandir : 0;
  const emprunt = e.sansEmprunt ? 0 : Math.max(0, Math.min(100000, Math.round((+x.emprunt || 0) / 1000) * 1000));
  const affaires = {};
  e.affaires.forEach((a, i) => { const r = x.affaires && x.affaires[i]; if (r === undefined || r === null || r === false) return; affaires[i] = M4.offreSansCout(a.type) ? 0 : Math.max(0, Math.min(.5, Math.round(+r * 10) / 10)); });
  let coup = null;
  if (e.an >= 2 && x.coup && COUPS[x.coup.type]) { const c = idx(etat, String(x.coup.cible)); if (c >= 0 && c !== j.id) coup = { type: x.coup.type, cible: c }; }
  let ouvrir2 = null;
  if (e.an >= P.B2_AN && !j.b2 && x.ouvrir2) { const l = e.q.locaux.find((y) => y.id === +x.ouvrir2.local); if (l && !occupes(e).has(l.id)) ouvrir2 = { local: l.id, surface: Math.max(20, Math.min(60, Math.round((+x.ouvrir2.surface || 30) / 10) * 10)) }; }
  const renov = e.an >= P.B2_AN && (j.renov || 0) < 2 && !!x.renov;
  return { staff, prix, salaire, amelio, agrandir, emprunt, affaires, coup, ouvrir2, renov, valide: x.valide !== false };
}
const defaut = (j) => ({ staff: Math.max(1, j.staff), prix: j.prix, salaire: j.salaire || "normal", amelio: [], agrandir: 0, emprunt: 0, affaires: {}, coup: null });
// ---------- l'écart entre la jauge et la réalité ----------
// On repart de ce que la jauge annonçait (rivaux à leur prix de l'an dernier, rien d'acheté) et on ajoute les changements
// de l'année un par un : prix des rivaux, achats des rivaux, tes achats, coups en douce, imprévu. La somme tombe sur la vraie demande.
const NIV_NOM = { mkt: "marketing", carte: "carte" };
function ecarts(e, J0, decs, rapport) {
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const J1 = e.joueurs, n = J0.length;
  const demande = (J, prix, mods) => { const ec = { ...e, joueurs: J }, d = {}; J.forEach((j) => (d[j.id] = { gamme: j.gamme, prix: prix[j.id] })); return M4.demandes(ec, d, mods); };
  const prixAvant = {}, prixApres = {};
  J0.forEach((j) => (prixAvant[j.id] = j.prix || P.GAMMES[j.gamme].ref)); J1.forEach((j) => (prixApres[j.id] = j.prix));
  const article = new Set(); for (const a of rapport.affaires) if (a.type === "article") a.gagnants.forEach((g) => article.add(g));
  const champs = ["niv", "renov", "b2", "vitrines", "chef", "contrats", "surface"];
  // ce que chacun a acheté cette année et qui attire des clients
  const achats = (i) => { const a = J0[i], b = J1[i], l = [];
    for (const f of ["mkt", "carte"]) if ((b.niv[f] || 0) > (a.niv[f] || 0)) l.push(NIV_NOM[f]);
    if ((b.renov || 0) > (a.renov || 0)) l.push("rénovation"); if (b.b2 && !a.b2) l.push("2e boutique");
    if ((b.vitrines || 0) > (a.vitrines || 0)) l.push("vitrine du promoteur"); if (b.chef && !a.chef) l.push("chef");
    if (b.contrats.length > a.contrats.length) l.push("contrat"); if (article.has(i)) l.push("article de journal");
    return l; };
  const out = {};
  for (let moi = 0; moi < n; moi++) {
    // la jauge prend ton nouveau prix, les rivaux à l'ancien
    const p0 = { ...prixAvant, [moi]: prixApres[moi] };
    const J = clone(J0), mods = {}; J.forEach((j) => (mods[j.id] = {}));
    const etapes = []; let v = demande(J, p0, mods)[moi]; const prevu = v;
    const pas = (cle, details, apres) => { const w = apres(); const dlt = w - v; if (Math.abs(dlt) >= .5) etapes.push({ cle, delta: Math.round(dlt * 10) / 10, details }); v = w; };
    // 1. les prix des rivaux
    pas("prix", J1.filter((j) => j.id !== moi && prixApres[j.id] !== prixAvant[j.id]).map((j) => ({ ref: j.ref, de: prixAvant[j.id], a: prixApres[j.id] })), () => demande(J, prixApres, mods)[moi]);
    // 2. ce que les rivaux ont acheté
    const qui = [];
    for (let i = 0; i < n; i++) if (i !== moi) { for (const f of champs) J[i][f] = clone(J1[i][f]); if (article.has(i)) mods[i].article = true; const l = achats(i); if (l.length) qui.push({ ref: J1[i].ref, quoi: l }); }
    pas("rivaux", qui, () => demande(J, prixApres, mods)[moi]);
    // 3. tes achats
    for (const f of champs) J[moi][f] = clone(J1[moi][f]); if (article.has(moi)) mods[moi].article = true;
    pas("moi", achats(moi), () => demande(J, prixApres, mods)[moi]);
    // 4. coups en douce : rumeurs, et réputation perdue par ceux qui se font démasquer
    const coups = [];
    for (const c of rapport.coups) {
      if (c.pris) J[c.de].rep = M4.clamp(J[c.de].rep - .3, 1, 5);
      if (c.type === "rumeur") mods[c.cible].rumeur = true;
      if (c.type === "rumeur" || c.pris) coups.push({ type: c.type, cible: J1[c.cible].ref, de: c.pris || c.de === moi ? J1[c.de].ref : null, pris: c.pris });
    }
    pas("coups", coups, () => demande(J, prixApres, mods)[moi]);
    // 5. l'imprévu
    const im = rapport.imprevu;
    if (im && !["taxe", "loyers", "penurie", "prime"].includes(im.type)) {
      if (im.type === "hygiene") J.forEach((j) => { if (!j.niv.salle) j.rep = M4.clamp(j.rep - .3, 1, 5); });
      if (["critique", "froid", "tournage"].includes(im.type)) J.forEach((j) => (mods[j.id].imprevu = 1 + (im.effets[j.id] || 0) / 100));
      pas("imprevu", { type: im.type, nom: im.nom, ic: im.ic }, () => demande(J, prixApres, mods)[moi]);
    }
    // ce qui reste (arrondis, cas rares) va dans la dernière étape, pour que le compte tombe juste
    const reel = J1[moi].hist.at(-1).demande, reste = reel - v;
    if (Math.abs(reste) >= .5) { if (etapes.length) etapes.at(-1).delta = Math.round((etapes.at(-1).delta + reste) * 10) / 10; else etapes.push({ cle: "autre", delta: Math.round(reste * 10) / 10, details: null }); }
    out[J1[moi].ref] = { prevu: Math.round(prevu * 10) / 10, reel: Math.round(reel * 10) / 10, etapes };
  }
  return out;
}
function resoudre(etat, decisionsHumains) {
  const e = etat.b4, strat = STRATEGIE[etat.difficulte] || "bon";
  const decs = {};
  for (const j of e.joueurs) {
    const o = etat.joueurs[j.ref];
    if (o.bot) decs[j.id] = B4.decider(e, j, stratDe(etat, j), rngDe(etat, "bot", e.an, j.id));
    else { const d = decisionsHumains[j.ref]; decs[j.id] = d ? { ...d } : defaut(j); }
    // sans trésorerie, un humain ne peut pas dépenser ce qu'il n'a pas : on complète par un emprunt automatique si la caisse plonge
  }
  // les bots ne s'acharnent pas tous sur la même cible : au plus un coup en douce de bot par victime et par an
  const hc = rngDe(etat, "coups", e.an, 0), parCible = {};
  for (const j of e.joueurs) { const c = decs[j.id] && decs[j.id].coup; if (c && etat.joueurs[j.ref].bot) (parCible[c.cible] = parCible[c.cible] || []).push(j.id); }
  for (const ids of Object.values(parCible)) if (ids.length > 1) { const garde = ids[Math.floor(hc() * ids.length)]; ids.forEach((id) => { if (id !== garde) decs[id].coup = null; }); }
  const avant = e.joueurs.map((j) => ({ caisse: j.caisse, dette: M4.dette(j), staff: j.staff, rang: M4.classement(e).indexOf(j.id), rep: j.rep, investi: j.investi, surface: M4.surfTot(j), b2: !!j.b2, renov: j.renov || 0 }));
  const copie = JSON.parse(JSON.stringify(decs));
  // ce que la jauge annonçait (situation de départ) et ce qu'y ajoutent tes propres achats : pour expliquer l'écart au bilan
  const prevus = e.an >= 1 ? e.joueurs.map((j) => { try {
    const d = decs[j.id], prix = Math.min(Math.max(d.prix ?? j.prix, P.GAMMES[j.gamme].bande[0]), P.GAMMES[j.gamme].bande[1]);
    const p0 = B4.prevoir(e, j, { staff: 99, prix }).demande;
    const niv = { ...j.niv }; for (const f of (d.amelio || []).slice(0, P.AMELIO_PAR_AN)) niv[f]++;
    const l2 = d.ouvrir2 && e.an >= P.B2_AN && !j.b2 ? e.q.locaux.find((x) => x.id === d.ouvrir2.local) : null;
    const tmp = { niv, renov: !!(d.renov && e.an >= P.B2_AN && (j.renov || 0) < 2), b2: l2 ? { local: l2, surface: d.ouvrir2.surface } : undefined };
    const p1 = B4.prevoir(e, j, { staff: 99, prix }, tmp).demande;
    const raisons = [];
    if ((d.amelio || []).includes("mkt")) raisons.push("ton marketing");
    if ((d.amelio || []).includes("carte")) raisons.push("ta carte");
    if (tmp.renov) raisons.push("ta rénovation");
    if (tmp.b2) raisons.push("ta 2e boutique");
    return { p0, p1, raisons };
  } catch (_) { return null; } }) : [];
  const J0 = JSON.parse(JSON.stringify(e.joueurs));
  const rapport = M4.resoudre(e, decs);
  let ecart = {}; try { ecart = ecarts(e, J0, decs, rapport); } catch (err) { console.error("écart", err.message); }
  etat.annee += 1;
  const cl = M4.classement(e);
  const batons = (e.batons || []).filter((b) => b.an === e.an), aides = (e.aides || []).filter((a) => a.an === e.an);
  const entree = {
    annee: etat.annee, b4: true,
    classement: cl.map((i) => refDe(etat, i)),
    scores: Object.fromEntries(e.joueurs.map((j) => [j.ref, Math.round(M4.valeur(j))])),
    bilans: Object.fromEntries(e.joueurs.map((j) => {
      const x = j.hist.at(-1), a = avant[j.id], dec = copie[j.id];
      const capital = a.dette + (dec.emprunt || 0) - M4.dette(j);
      const frais = x.decouvert ? x.decouvert * P.DECOUVERT : 0;
      const exploitation = x.marge - x.loyer - x.sal - x.interets - x.impot;
      const avance = x.an === 1 ? Math.round(x.loyerAvance || 0) : 0;
      const achats = Math.round(a.caisse + (dec.emprunt || 0) + exploitation - capital - frais + avance - j.caisse);
      // trois paquets pour le bilan : ce qui est rentré, faire tourner la boutique, investir et rembourser (le compte tombe juste)
      const f = x.fl, emp = dec.emprunt || 0;
      const rentre = x.ventes + emp + f.dommagesRecus + f.associeRecu + f.liqGain;
      let tourner = x.march + (x.loyer - (x.loyerAvance || 0)) + x.sal + x.interets + x.impot + frais + f.embauche + f.affaires + f.coups + f.dommagesPayes + f.imprevu;
      const investir = f.invest + x.capital + f.associePaye;
      tourner += a.caisse + rentre - tourner - investir - j.caisse; // le reste éventuel (arrondis) va dans le fonctionnement
      const flux = { debut: Math.round(a.caisse), fin: Math.round(j.caisse), emprunt: emp,
        rentre: Math.round(rentre), tourner: Math.round(tourner), investir: Math.round(investir),
        detail: { ventes: Math.round(x.ventes), dommagesRecus: Math.round(f.dommagesRecus), march: Math.round(x.march), loyer: Math.round(x.loyer - (x.loyerAvance || 0)), sal: Math.round(x.sal), interets: Math.round(x.interets), impot: Math.round(x.impot),
          frais: Math.round(frais), embauche: Math.round(f.embauche), affaires: Math.round(f.affaires), coups: Math.round(f.coups), dommagesPayes: Math.round(f.dommagesPayes), imprevu: Math.round(f.imprevu), invest: Math.round(f.invest), capital: Math.round(x.capital), associeRecu: Math.round(f.associeRecu), liqGain: Math.round(f.liqGain), associePaye: Math.round(f.associePaye) } };
      const clients = { demande: Math.round(x.demande), servi: Math.round(x.servi), capSalle: Math.round(x.capSalle), capEquipe: Math.round(x.capEquipe), limite: x.limite, debauche: f.debauche, repAvant: Math.round(a.rep * 10) / 10, rep: Math.round(j.rep * 10) / 10 };
      if (ecart[j.ref]) clients.ecart = ecart[j.ref];
      const pv = prevus[j.id];
      if (pv) {
        clients.prevu = Math.round(pv.p0);
        const r = pv.p1 - pv.p0 >= 1 ? pv.raisons.slice() : [];
        if (rapport.affaires.some((af) => af.type === "contrat" && af.gagnants.includes(j.id))) r.push("ton contrat");
        if (x.demande - pv.p1 >= 2) r.push("les rivaux et le quartier");
        clients.raisons = r;
      }
      return [j.ref, { flux, cl: clients, ca: Math.round(x.ventes), resultat: Math.round(x.resultat), treso: Math.round(j.caisse), dette: Math.round(M4.dette(j)), clients: Math.round(x.servi), demande: Math.round(x.demande),
        note: Math.round(j.rep * 100) / 100, salaries: j.staff, prix: j.prix, valeur: Math.round(M4.valeur(j)), surface: j.surface + (j.b2 ? j.b2.surface : 0), b2: !!j.b2, renov: j.renov || 0,
        lignes: { avance, debut: Math.round(a.caisse), emprunt: dec.emprunt || 0, achats, marge: Math.round(x.marge), ventes: Math.round(x.ventes), march: Math.round(x.march), loyer: Math.round(x.loyer), sal: Math.round(x.sal), interets: Math.round(x.interets), impot: Math.round(x.impot), capital: Math.round(capital), frais: Math.round(frais) },
        decision: dec }];
    })),
    rapport: {
      affaires: rapport.affaires.map((r) => ({ type: r.type, k: K[r.k], candidats: r.candidats.map((c) => ({ id: refDe(etat, c.id), r: c.r })), gagnants: r.gagnants.map((g) => refDe(etat, g)), issue: r.issue, mise: r.mise })),
      coups: rapport.coups.map((c) => ({ type: c.type, cible: refDe(etat, c.cible), de: c.pris ? refDe(etat, c.de) : null, auteurSecret: refDe(etat, c.de), dommages: c.dommages || 0 })),
      b2: (rapport.b2 || []).map((i) => refDe(etat, i)),
      b2Infos: (rapport.b2 || []).map((i) => { const l = e.joueurs[i].b2.local; return { id: refDe(etat, i), k: K[l.k], type: l.type }; }),
      renov: e.joueurs.filter((j) => (j.renov || 0) > avant[j.id].renov).map((j) => j.ref),
      batons: batons.map((b) => ({ id: refDe(etat, b.id), type: b.type, niveau: b.niveau })),
      aides: aides.map((a) => ({ id: refDe(etat, a.id), type: a.t })),
      evenement: { k: K[e.evts[e.an].k], pct: Math.round(e.evts[e.an].pct * 100) },
      imprevu: rapport.imprevu ? { ...rapport.imprevu, effets: Object.fromEntries(Object.entries(rapport.imprevu.effets).map(([i, v]) => [refDe(etat, +i), v])) } : null,
    },
  };
  etat.historique.push(entree);
  synchroniser(etat);
  return entree;
}
// les champs que lisent le profil, les titres, les succès et l'écran de fin
function synchroniser(etat) {
  for (const j of etat.b4.joueurs) {
    const o = etat.joueurs[j.ref];
    o.treso = j.caisse; o.dette = M4.dette(j); o.pretsAccordes = 0; o.note = j.rep; o.salaries = j.staff; o.gamme = j.gamme; o.prix = j.prix;
    o.resultats = j.hist.map((x) => x.resultat); o.caCumule = j.hist.reduce((a, x) => a + x.ventes, 0);
    o.innovations = o.innovations || []; o.faillites = j.hist.filter((x) => x.caisse < -30000).length; // un découvert n'est pas une faillite
    o.boutiques = j.b2 ? [{ local: { paye: 0 }, b4: true }] : [];
    o.coupsTentes = j.coups; o.demasque = j.demasque; o.coupsReussis = j.coups - j.demasque;
    if (j.local) { o.local = o.local || {}; o.local.m2 = j.surface + (j.b2 ? j.b2.surface : 0); }
  }
}

// ---------- ce que voit chaque joueur ----------
function vueQuartier(etat, id) {
  const e = etat.b4;
  const qui = {};
  for (const j of e.joueurs) if (j.local) { qui[j.local.id] = { joueur: j.ref, surface: j.surface }; if (j.b2) qui[j.b2.local.id] = { joueur: j.ref, surface: j.b2.surface, b2: true }; }
  return {
    zones: e.q.zones.map((z, i) => ({ pos: POS[i], k: K[z], metro: e.q.metro === i, foule: M4.foule(e, i, Math.max(1, e.an)), tendance: M4.tendance(e, i, Math.max(1, e.an)) })),
    locaux: e.q.locaux.map((l) => ({ id: l.id, pos: POS[l.zone], k: K[l.k], type: l.type, metro: l.metro, loyerM2: Math.round(M4.loyerM2(l)), passage: Math.round(M4.passage(l) * 100) / 100, ...(qui[l.id] || {}) })),
  };
}
const TAG = { fort: "en nombre", monte: "↗ en hausse", baisse: "↘ en baisse", bas: "moins nombreux", pic: "en affluence" };
function vueClimat(etat) {
  const e = etat.b4, c = M4.CLIMATS[e.climat], r = M4.REGLES[e.regle];
  const carte = (x) => ({ ic: x.ic, nom: x.nom, desc: x.desc, tags: x.tags.map(([k, t, quand]) => ({ k: K[k], fleche: TAG[t], quand })) });
  return { climat: carte(c), regle: carte(r) };
}
function vueProfil(etat, id) { const j = jb(etat, id); return { id: j.profil, ...PROFILS[j.profil], apport: j.apport || M4.PROFILS[j.profil].apport, travauxM2: travauxM2(j) }; }
const gammesVue = () => Object.fromEntries(Object.entries(P.GAMMES).map(([g, G]) => [g, { bande: G.bande, ref: G.ref, prod: G.prod, m2: G.m2, vise: Object.entries(G.aff).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => K[x[0]]) }]));
function vueOuverture(etat, id) {
  const e = etat.b4, d = etat.deroule, j = jb(etat, id);
  const c = d.phase === "offre4" ? (d.conflits || []).find((k) => k.ids.includes(id)) : null;
  let conflit = null;
  if (c) { const l = e.q.locaux.find((y) => y.id === c.local), v = d.voeux[id];
    conflit = { local: c.local, k: K[l.k], type: l.type, metro: l.metro, base: BASE_PDP(l), max: offreMax(etat, id), reste: Math.round(resteApres(j, l, v.surface, v.emprunt)), autres: c.ids.filter((x) => x !== id), mienne: (d.offres || {})[id] ?? null }; }
  return { climat: vueClimat(etat), profil: vueProfil(etat, id), caisse: Math.round(j.caisse), quartier: vueQuartier(etat, id), gammes: gammesVue(), gammeImposee: e.gammeImposee || null, sansEmprunt: !!e.sansEmprunt,
    mien: d.phase === "repli4" ? (d.replis || {})[id] || null : (d.choix || {})[id] || null, repli: d.phase === "repli4", perdant: (d.perdants || []).includes(id),
    voeu: d.voeux ? d.voeux[id] : null, disputes: d.disputes || [], conflit, enDispute: d.phase === "offre4" ? (d.conflits || []).length : 0,
    // pour ceux qui attendent : quels locaux sont disputés, entre qui, et qui a déjà fait son offre (les montants restent secrets)
    litiges: d.phase === "offre4" ? (d.conflits || []).map((k) => { const l = e.q.locaux.find((y) => y.id === k.local);
      return { local: k.local, k: K[l.k], type: l.type, ids: k.ids, envoye: k.ids.filter((x) => (d.offres || {})[x] != null) }; }) : [] };
}
function vueAnnee(etat, id) {
  const e = etat.b4, j = jb(etat, id), G = P.GAMMES[j.gamme], ev = e.evts[e.an];
  const c = M4.chargesFixes(j, j.staff, j.salaire);
  const der = j.hist.at(-1);
  const libres = e.q.locaux.filter((l) => !occupes(e).has(l.id));
  const cl = M4.classement(e);
  return {
    an: e.an, annees: e.annees, evenement: { k: K[ev.k], pct: Math.round(ev.pct * 100) },
    caisse: Math.round(j.caisse), charges: { loyer: Math.round(c.loyer), sal: Math.round(c.sal), remb: Math.round(c.remb) }, dispo: Math.round(B4.disponible(j)),
    salaireBase: P.SALAIRE, salaireMult: (j.h && j.h.salaire) || 1, loyerMult: (j.h && j.h.loyer) || 1, licencie: P.LICENCIE,
    staff: j.staff, prix: j.prix, salaire: j.salaire || "normal", gamme: j.gamme, bande: G.bande, prod: G.prod, m2: G.m2,
    surface: j.surface, surfaceTot: j.surface + (j.b2 ? j.b2.surface : 0), capSalle: Math.round(M4.surfTot(j) * G.m2), jours: P.JOURS, march: P.MARCH, impot: P.IMPOT, carte: j.niv.carte,
    interets: Math.round(j.dettes.reduce((s, x) => s + x.reste * P.TAUX, 0)), loyerPaye: Math.round(j.creditLoyer || 0),
    prev: e.prev[j.id], ratios: (e.ratios || [])[j.id] || null, rep: Math.round(j.rep * 100) / 100,
    dernier: der ? { demande: Math.round(der.demande), servi: Math.round(der.servi), cap: Math.round(der.cap), resultat: Math.round(der.resultat), rep: Math.round(der.rep * 100) / 100 } : null,
    voisins: e.joueurs.filter((x) => x.id !== j.id).map((x) => ({ id: x.ref, prix: x.prix, gamme: x.gamme })),
    niv: { ...j.niv }, amelios: Object.entries(FAM).map(([f, nom]) => ({ f, nom, niveau: j.niv[f], cout: P.AMELIO[Math.min(3, j.niv[f])] })),
    agrandirM2: P.AGRANDIR_M2, loyerM2: Math.round(M4.loyerM2(j.local)),
    palier: e.an >= P.B2_AN, b2: j.b2 ? { k: K[j.b2.local.k], surface: j.b2.surface } : null,
    b2Libres: libres.map((l) => ({ id: l.id, pos: POS[l.zone], k: K[l.k], type: l.type, metro: l.metro, loyerM2: Math.round(M4.loyerM2(l)) })), b2Fixe: P.B2_FIXE, travauxM2: travauxM2(j),
    renov: { niveau: j.renov || 0, cout: (j.renov || 0) < 2 ? P.RENOV[j.renov || 0] : null },
    emprunt: { taux: P.TAUX, duree: P.DUREE },
    affaires: e.affaires.map((a, i) => { const o = M4.offreAffaire(e, j, a);
      const base = { i, type: a.type, k: K[a.k], ...AFF[a.type], gagnants: M4.GAGNANTS(e, a) };
      if (!o) return { ...base, indispo: a.type === "voisin" ? "Tu as déjà une 2e boutique." : "Tu as déjà un associé." };
      const l = a.local != null ? e.q.locaux.find((x) => x.id === a.local) : null;
      return { ...base, prix: o.prix, m2: o.m2 || null, part: o.part || null, rend: o.rend || null, normal: o.normal || null, lieu: l ? (l.type === "coin" ? "au carrefour" : "rue calme") : null }; }),
    coups: e.an >= 2 && !e.sansCoups ? Object.entries(COUPS).map(([type, x]) => ({ type, ...x })) : [],
    cibles: e.joueurs.filter((x) => x.id !== j.id).map((x) => ({ id: x.ref, rang: cl.indexOf(x.id) + 1 })),
    rang: cl.indexOf(j.id) + 1,
    handicap: j.h ? { baton: j.h.type ? { type: j.h.type, texte: BATON[j.h.type], niveau: j.h.niveau, effet: j.h.type === "loyer" ? Math.round((j.h.loyer - 1) * 100) : j.h.type === "salaire" ? Math.round((j.h.salaire - 1) * 100) : Math.round((1 - j.h.attrait) * 100) } : null,
      aide: j.h.aide ? { type: j.h.aide, texte: AIDE[j.h.aide] } : null } : null,
    premiere: niveauPremiere(etat, id) ? { niveau: niveauPremiere(etat, id), ref: G.ref } : null,
    imprevu: e.imprevuAnnonce ? { ic: e.imprevuAnnonce.ic, nom: e.imprevuAnnonce.nom, texte: e.imprevuAnnonce.texte } : null, embauche: (j.h && j.h.embauche) || P.EMBAUCHE,
    sansEmprunt: !!e.sansEmprunt,
    nouveaux: (() => { const h = etat.historique.at(-1); return h && h.b4 && h.rapport.b2Infos ? h.rapport.b2Infos.filter((x) => x.id !== id) : []; })(),
    annonces: (e.batons || []).filter((b) => b.an === e.an).map((b) => ({ id: refDe(etat, b.id), texte: BATON[b.type], baton: true })).concat((e.aides || []).filter((a) => a.an === e.an).map((a) => ({ id: refDe(etat, a.id), texte: AIDE[a.t], aide: true }))),
  };
}
function vueBilan(etat, id) {
  const h = etat.historique.at(-1);
  if (!h || !h.b4) return null;
  const prec = etat.historique.at(-2), b = h.bilans[id], j = jb(etat, id);
  return {
    an: h.annee, annees: etat.duree,
    classement: h.classement.map((k, i) => ({ id: k, nom: etat.joueurs[k].nom, servi: h.bilans[k].clients, valeur: h.bilans[k].valeur, treso: h.bilans[k].treso, surface: h.bilans[k].surface, b2: h.bilans[k].b2, renov: h.bilans[k].renov, mouvement: prec ? prec.classement.indexOf(k) - i : 0 })),
    jours: P.JOURS, moi: { ...b.lignes, salaries: b.salaries, fin: b.treso, resultat: b.resultat, clients: b.clients, demande: b.demande, note: b.note, valeur: b.valeur },
    valeur: { caisse: b.treso, investi: Math.round(j.investi * P.INVEST_VALEUR), dettes: b.dette, resultat: Math.round(Math.max(0, b.resultat) * P.RESULTAT_VALEUR) },
    flux: b.flux || null, cl: b.cl || null,
    rapport: { ...h.rapport, coups: h.rapport.coups.map((c) => ({ type: c.type, cible: c.cible, de: c.de || (c.auteurSecret === id ? id : null), pris: !!c.de, nom: COUPS[c.type].nom, dommages: c.dommages || 0 })) },
    affairesTitres: AFF, batonsTextes: BATON, aidesTextes: AIDE,
    quartier: vueQuartier(etat, id),
  };
}
module.exports = { ecarts, vueClimat, init, nettoyerOuverture, nettoyerOffre, resoudreOffres, resoudreOuverture, finirOuverture, debuterAnnee, nettoyer, resoudre, synchroniser, vueOuverture, vueAnnee, vueBilan, vueQuartier, vueProfil, PROFILS };
