"use strict";
// Bots de la bêta 4 : prévoient l'année avec le moteur et choisissent les options les plus rentables.
const M = require("./moteur");
// chance de tenter la liquidation de stock, selon le style du bot
const LIQ = { agressif: .6, gros: .45, bon: .35, expert: .3, normal: .3, prudent: .05, facile: .25 };
const { P, clamp } = M;

// prévision du résultat de l'année pour j avec une décision donnée (les autres gardent leurs réglages)
function prevoir(e, j, d, tmp = {}) {
  const sauve = { niv: { ...j.niv }, surface: j.surface, contrats: j.contrats };
  if (tmp.niv) Object.assign(j.niv, tmp.niv);
  if (tmp.surface) j.surface = tmp.surface;
  const b2Avant = j.b2; if (tmp.b2) j.b2 = tmp.b2;
  const renAvant = j.renov; if (tmp.renov) j.renov = (j.renov || 0) + 1;
  const vitAvant = j.vitrines; if (tmp.vitrine) j.vitrines = (j.vitrines || 0) + 1;
  const chefAvant = j.chef; if (tmp.chef) j.chef = true;
  if (tmp.contrat) j.contrats = j.contrats.concat([{ k: tmp.contrat, fin: e.an + 2 }]);
  const decs = {}; e.joueurs.forEach((x) => { if (x.gamme) decs[x.id] = { gamme: x.gamme, prix: x.prix || P.GAMMES[x.gamme].ref }; });
  decs[j.id] = { gamme: j.gamme, prix: d.prix };
  const mods = {}; mods[j.id] = tmp.mods || {};
  const dem = M.demandes(e, decs, mods)[j.id];
  const r = M.resultatAn(e, j, { staff: d.staff, prix: d.prix, salaire: d.salaire || "normal", surface: j.surface }, dem, tmp.mods || {});
  Object.assign(j, { niv: sauve.niv, surface: sauve.surface, contrats: sauve.contrats, chef: chefAvant, vitrines: vitAvant, b2: b2Avant, renov: renAvant });
  return { ...r, demande: dem };
}
// valeur d'une année = résultat + effet de la réputation sur les années restantes
function score(e, j, r, restant) { return r.resultat + Math.max(0, restant - 1) * .35 * Math.abs(r.marge) * ((r.rep / j.rep) ** 1.2 - 1); }

function meilleureGestion(e, j, opts = {}) {
  const G = P.GAMMES[j.gamme], restant = (e.annees || P.ANS) - e.an + 1;
  let best = null;
  const prix = [0, .17, .33, .5, .67, .83, 1].map((t) => Math.round(G.bande[0] + (G.bande[1] - G.bande[0]) * t));
  const lo = j.staff === 0 ? 1 : Math.max(1, j.staff - 2), hi = j.staff === 0 || opts.large ? Math.max(8, j.staff + 5) : j.staff + 2;
  for (const p of prix) for (let s = lo; s <= hi; s++) {
    const r = prevoir(e, j, { staff: s, prix: p }, opts.tmp);
    const chg = s > j.staff ? (s - j.staff) * P.EMBAUCHE : (j.staff - s) * P.LICENCIE;
    const sc = score(e, j, r, restant) - chg + (opts.bruit ? opts.bruit() * Math.abs(r.marge) * .15 : 0);
    if (!best || sc > best.sc) best = { sc, staff: s, prix: p, r };
  }
  return best;
}
// ce qu'on peut dépenser : la caisse moins les remboursements, en gardant de quoi tenir une demi-année de charges
// (les ventes rentrent au fil de l'année, les achats se paient tout de suite)
function disponible(j) { const c = M.chargesFixes(j, j.staff, j.salaire); return j.caisse - c.remb - .5 * (c.loyer + c.sal); }

function decider(e, j, strat, h) {
  const strat0 = strat; const noB2 = strat.includes("nob2"); strat = strat.split(":")[0];
  const restant = (e.annees || P.ANS) - e.an + 1;
  const bruitF = strat === "bon" ? () => (h() - .5) * 2 : null;
  const d = { staff: j.staff, prix: j.prix, salaire: "normal", amelio: [], agrandir: 0, emprunt: 0, affaires: {}, coup: null };
  if (j.staff === 0 && (strat === "passif" || strat === "normal")) d.staff = Math.max(1, Math.round(j.surface * P.GAMMES[j.gamme].m2 * .7 / P.GAMMES[j.gamme].prod));
  if (strat === "passif") return d;
  if (strat === "normal") {
    // règle simple : prix de référence, équipe pour couvrir la demande de l'an dernier (avec erreur)
    const G = P.GAMMES[j.gamme];
    d.prix = G.ref;
    const der = j.hist.at(-1);
    if (der) { const besoin = Math.round(der.demande * (.85 + h() * .3) / G.prod); d.staff = clamp(besoin, Math.max(1, j.staff - 1), j.staff + 1); }
    let dispo = disponible(j) - (d.staff - j.staff) * P.EMBAUCHE;
    if (h() < .4) { const f = ["mkt", "salle", "carte"][Math.floor(h() * 3)]; const c = P.AMELIO[Math.min(3, j.niv[f])]; if (dispo > c * 1.5) { d.amelio.push(f); dispo -= c; } }
    if (e.an >= 4 && !j.b2 && h() < .5) { const occ = new Set(e.joueurs.flatMap((x) => [x.local.id].concat(x.b2 ? [x.b2.local.id] : []))); const libres = e.q.locaux.filter((x) => !occ.has(x.id)); const c = 30 * P.TRAVAUX + P.B2_FIXE; if (libres.length && dispo > c * 1.3) { d.ouvrir2 = { local: libres[Math.floor(h() * libres.length)].id, surface: 30 }; dispo -= c; d.staff += 2; } }
    e.affaires.forEach((a, i) => { const o = M.offreAffaire(e, j, a); if (!o) return;
      if (a.type === "associe") { if (dispo < 15000 && h() < .6) { d.affaires[i] = 0; dispo += o.prix; } return; }
      if (a.type === "liquidation") { if (dispo > o.prix * 2 && h() < (LIQ[strat] ?? .3)) { d.affaires[i] = 0; dispo -= o.prix; } return; }
      if (a.type === "voisin") { if (dispo > o.prix * 1.3 && h() < .5) { d.affaires[i] = [0, .1, .2][Math.floor(h() * 3)]; dispo -= o.prix; d.staff += 1; } return; }
      if (h() < .45 && (a.type === "grossiste" || a.type === "chef" || dispo > o.prix * 1.4)) { d.affaires[i] = a.type === "grossiste" ? 0 : [0, .1, .2][Math.floor(h() * 3)]; dispo -= a.type === "chef" ? 0 : o.prix; } });
    return d;
  }
  // ===== expert, bon, agressif, prudent, gros =====
  const g = meilleureGestion(e, j, { bruit: bruitF });
  d.staff = g.staff; d.prix = g.prix;
  let dispo = disponible(j) - (d.staff > j.staff && j.staff > 0 ? (d.staff - j.staff) * P.EMBAUCHE : 0) - .5 * (g.staff - j.staff) * P.SALAIRE;
  const base = g.r;
  const valeurDe = (tmp, ans) => { // gain sur les années restantes
    const r = prevoir(e, j, { staff: d.staff, prix: d.prix }, tmp);
    const r2 = meilleureGestion(e, j, { tmp, large: !!(tmp.surface || tmp.b2) }).r;
    const gain = Math.max(r.resultat, r2.resultat) - base.resultat;
    return gain * Math.min(ans, restant) * (bruitF ? 1 + bruitF() * .3 : 1);
  };
  // options : améliorations, affaires
  const opts = [];
  for (const f of ["mkt", "salle", "carte"]) {
    const c = P.AMELIO[Math.min(3, j.niv[f])];
    let v;
    if (f === "salle") { const r = prevoir(e, j, { staff: d.staff, prix: d.prix }, { niv: { salle: j.niv.salle + 1 } }); v = (score(e, j, r, restant) - score(e, j, base, restant)) * Math.min(restant, 4) * .8; }
    else v = valeurDe({ niv: { [f]: j.niv[f] + 1 } }, restant);
    v += c * P.INVEST_VALEUR * (restant <= 2 ? 1 : .5); // ce qui reste dans la valeur de la boîte
    opts.push({ t: "amelio", f, c, v });
  }
  if (e.an >= P.B2_AN && !j.b2 && !noB2) {
    const occ = new Set(e.joueurs.flatMap((x) => [x.local.id].concat(x.b2 ? [x.b2.local.id] : [])));
    for (const l of e.q.locaux.filter((x) => !occ.has(x.id))) for (const s2 of [20, 30, 40]) {
      const c = s2 * P.TRAVAUX * (M.PROFILS[j.profil].travaux || 1) + P.B2_FIXE;
      const g2 = meilleureGestion(e, j, { tmp: { b2: { local: l, surface: s2 } }, large: true });
      const gainAn = g2.r.resultat - base.resultat - Math.max(0, g2.staff - d.staff) * P.EMBAUCHE / Math.max(1, restant);
      opts.push({ t: "b2", l, s2, c, v: gainAn * restant * (bruitF ? 1 + bruitF() * .3 : 1) + c * P.INVEST_VALEUR, staff: g2.staff, prix: g2.prix });
    }
  }
  if (e.an >= P.B2_AN && (j.renov || 0) < 2 && !strat0.includes("noren")) { const c = P.RENOV[j.renov || 0]; const g2 = meilleureGestion(e, j, { tmp: { renov: true }, large: true }); opts.push({ t: "renov", c, v: (g2.r.resultat - base.resultat) * restant * (bruitF ? 1 + bruitF() * .3 : 1) + c * P.INVEST_VALEUR, staff: g2.staff, prix: g2.prix }); }
  { const m2 = 10, c = m2 * P.AGRANDIR_M2; opts.push({ t: "agrandir", m2, c, v: valeurDe({ surface: j.surface + m2 }, restant) + c * P.INVEST_VALEUR }); }
  e.affaires.forEach((a, i) => {
    const o = M.offreAffaire(e, j, a);
    if (!o) return;
    if (a.type === "liquidation") { if (disponible(j) > o.prix * 2 && h() < (LIQ[strat] ?? .3)) d.affaires[i] = 0; return; }
    if (a.type === "associe") { // de l'argent tout de suite, contre une part des bénéfices : utile quand la caisse est à sec
      if (disponible(j) < 20000 && strat !== "prudent") d.affaires[i] = 0;
      return;
    }
    let v = 0, c = o.prix, extra = null;
    if (a.type === "promoteur") { v = valeurDe({ surface: j.surface + o.m2, vitrine: true }, restant) + c * P.INVEST_VALEUR; }
    if (a.type === "contrat") v = valeurDe({ contrat: a.k }, 3);
    if (a.type === "article") v = valeurDe({ mods: { article: true } }, 1);
    if (a.type === "grossiste") { const n = e.joueurs.length, q = .5; v = base.march * (.3 * q ** (n - 1) + .1 * (n - 1) * (1 - q) * q ** Math.max(0, n - 2)); c = 4000; v = h() < clamp(v / c * .5, .15, .85) ? Math.max(v, c * 1.3) : 0; }
    if (a.type === "chef") v = valeurDe({ chef: true }, restant);
    if (a.type === "foodtruck") v = valeurDe({ mods: { truck: true } }, 1);
    if (a.type === "voisin") {
      if (noB2 || d.ouvrir2) return;
      const l = e.q.locaux.find((x) => x.id === a.local);
      const g2 = meilleureGestion(e, j, { tmp: { b2: { local: l, surface: o.m2 } }, large: true });
      v = (g2.r.resultat - base.resultat) * restant + c * P.INVEST_VALEUR; extra = g2;
    }
    opts.push({ t: "affaire", i, a, c, v, prix: o.prix, extra });
  });
  // coups
  const cl = M.classement(e), leader = e.joueurs[cl[0] === j.id ? cl[1] : cl[0]];
  if (e.an >= 2 && (strat === "agressif" || (strat !== "prudent" && M.valeur(leader) > M.valeur(j) * 1.15))) {
    // débaucher fait mal à une boutique pleine, la rumeur à une boutique qui a de la place
    const der = leader.hist.at(-1), plein = der && der.servi >= der.demande * .95;
    // pas d'attaque automatique dès qu'on passe devant : même un agressif ne frappe pas à tous les tours, ni deux ans de suite la même cible
    const recidive = j.dernierCoupAn === e.an - 1 && j.dernierCible === leader.id;
    d.coup = (!recidive && h() < (strat === "agressif" ? .6 : .35)) ? { type: plein && leader.staff > 2 ? "debaucher" : "rumeur", cible: leader.id } : null;
    if (d.coup) dispo -= M.COUPS[d.coup.type] * 1.6; // en comptant le risque de payer des dommages
  }
  // choix : par rentabilité, dans la limite de la trésorerie (+ emprunt si très rentable)
  opts.sort((a, b) => (b.v - b.c) / Math.max(1, b.c) - (a.v - a.c) / Math.max(1, a.c));
  const peutEmprunter = strat !== "prudent";
  for (const o of opts) {
    if (o.v <= o.c * (strat === "gros" ? 1.05 : 1.2)) continue;
    if (o.t === "amelio" && d.amelio.length >= P.AMELIO_PAR_AN) continue;
    let cout = o.c;
    if (o.t === "affaire" && o.a.type !== "grossiste") {
      // surenchère en % : plus l'affaire vaut par rapport à son prix, plus on monte
      const marge = o.v / Math.max(1, o.prix) - 1;
      const pct = clamp(Math.round(marge * (strat === "agressif" ? .6 : .4) * 10) / 10, 0, .5);
      d.affaires[o.i] = pct; cout = o.prix * (1 + pct);
    } else if (o.t === "affaire") d.affaires[o.i] = 0;
    if (cout > dispo) {
      const manque = cout - dispo;
      if (peutEmprunter && o.v > o.c * 1.6 && manque < 60000 && M.dette(j) + d.emprunt + manque < 120000) { d.emprunt += Math.ceil(manque / 5000) * 5000; dispo += Math.ceil(manque / 5000) * 5000; }
      else { if (o.t === "affaire") delete d.affaires[o.i]; d._renonce = (d._renonce || 0) + 1; continue; }
    }
    if (o.t === "amelio") d.amelio.push(o.f);
    if (o.t === "agrandir") d.agrandir = o.m2;
    if (o.t === "affaire" && o.extra) { if (d.ouvrir2) { delete d.affaires[o.i]; continue; } const add = Math.max(0, o.extra.staff - d.staff); dispo -= add * (P.EMBAUCHE + P.SALAIRE); d.staff += add; d.prix = o.extra.prix; d._voisin = true; }
    if (o.t === "renov") { if (d.renov) { dispo += o.c; continue; } d.renov = true; const extra = Math.max(0, o.staff - d.staff); dispo -= extra * (P.EMBAUCHE + P.SALAIRE); d.staff = Math.max(d.staff, o.staff); d.prix = o.prix; }
    if (o.t === "b2") { if (d.ouvrir2 || d._voisin) { dispo += o.c; continue; } d.ouvrir2 = { local: o.l.id, surface: o.s2 }; const extra = Math.max(0, o.staff - d.staff); dispo -= extra * (P.EMBAUCHE + P.SALAIRE); d.staff = Math.max(d.staff, o.staff); d.prix = o.prix; }
    dispo -= cout;
  }
  if (dispo < 0 && peutEmprunter) d.emprunt += Math.ceil(-dispo / 5000) * 5000;
  return d;
}

// ----- ouverture -----
function valeurLocal(e, j, l, gamme, surface) {
  const sv = { local: j.local, surface: j.surface, gamme: j.gamme };
  j.local = l; j.surface = surface; j.gamme = gamme; j.staff = 0;
  e.an = 1;
  const best = meilleureGestion(e, j);
  e.an = 0;
  Object.assign(j, sv);
  return best;
}
function planOuverture(e, j, l, strat, h) {
  const fTr = (M.PROFILS[j.profil].travaux || 1) * P.TRAVAUX;
  let best = null;
  const force = strat.includes(":") && P.GAMMES[strat.split(":")[1]] ? strat.split(":")[1] : null;
  for (const gamme of Object.keys(P.GAMMES).filter((g) => !force || g === force)) for (let s = 20; s <= 90; s += 10) {
    const cout = s * fTr;
    const reste = j.caisse - cout - s * M.loyerM2(l);
    const emprunt = reste < 15000 ? 15000 - reste : 0;
    if (emprunt > (strat === "prudent" ? 0 : strat === "gros" ? 80000 : 30000)) continue;
    const g = valeurLocal(e, j, l, gamme, s);
    const sc = g.r.resultat * 4 + cout * P.INVEST_VALEUR - emprunt * .45 + (strat === "bon" ? (h() - .5) * 8000 : 0);
    if (!best || sc > best.sc) best = { sc, gamme, surface: s, emprunt, staff: g.staff, prix: g.prix };
  }
  return best;
}
function ouverture(e, strats, h) {
  const libres = e.q.locaux.slice(), J = e.joueurs, pris = {};
  let attente = J.filter((j) => !j.local).map((j) => j.id);
  for (let tour = 0; attente.length && tour < 10; tour++) {
    const voeux = attente.map((id) => {
      const j = J[id], s = strats[id];
      let opts;
      if (s === "normal" || s === "passif") {
        const l = libres[Math.floor(h() * libres.length)];
        opts = [{ l, p: { gamme: ["entree", "milieu", "premium"][Math.floor(h() * 3)], surface: 30 + Math.floor(h() * 4) * 10, emprunt: 0 } }];
        return { id, l: opts[0].l, plan: opts[0].p, pct: l.type === "coin" ? .1 : 0 };
      }
      opts = libres.map((l) => ({ l, p: planOuverture(e, j, l, s, h) })).filter((x) => x.p).sort((a, b) => b.p.sc - a.p.sc);
      if (!opts.length) { const l = libres[0]; return { id, l, plan: { gamme: "milieu", surface: 30, emprunt: 0 }, pct: 0 }; }
      const ecart = opts[1] ? opts[0].p.sc - opts[1].p.sc : 0;
      return { id, l: opts[0].l, plan: opts[0].p, pct: clamp(Math.round(ecart / 40000 * 10) / 10, 0, .5) };
    });
    const parLocal = {};
    voeux.forEach((v) => (parLocal[v.l.id] = parLocal[v.l.id] || []).push(v));
    for (const lid in parLocal) {
      const vs = parLocal[lid].sort((a, b) => b.pct - a.pct || h() - .5);
      const g = vs[0], j = J[g.id];
      const pasDePorte = vs.length > 1 ? Math.round(g.l.type === "coin" ? 8000 * (1 + g.pct) : 4000 * (1 + g.pct)) : 0;
      if (g.plan.emprunt > 0) { j.caisse += g.plan.emprunt; j.dettes.push({ capital: g.plan.emprunt, reste: g.plan.emprunt }); j.emprunte += g.plan.emprunt; }
      M.ouvrir(e, j, g.l, g.plan.surface, g.plan.gamme, pasDePorte);
      j.staff = 0; j.prix = P.GAMMES[g.plan.gamme].ref;
      pris[g.id] = { local: g.l, dispute: vs.length > 1, pasDePorte };
      libres.splice(libres.indexOf(g.l), 1);
    }
    attente = attente.filter((id) => !pris[id]);
  }
  // équipe initiale : 0 → réglée à l'année 1
  return pris;
}
module.exports = { decider, ouverture, prevoir, meilleureGestion, disponible, planOuverture };
