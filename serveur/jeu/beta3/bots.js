// Bêta 3 · joueurs automatiques, du passif à l'expert. Servent aux bots du jeu et aux simulations.
// L'expert anticipe : il rejoue l'année en interne avec les décisions de l'an dernier des rivaux
// (il ne connaît pas leurs choix de cette année, comme un humain).

const D = require("../donnees");
const { flux } = require("../hasard");
const M = require("./marche");
const { CLIENTELES, AMELIORATIONS, B3 } = M;

const mid = (b) => (b[0] + b[1]) / 2;
const principale = { entree: "etudiants", milieu: "familles", premium: "aises" };

// Ce que la jauge de l'écran Gestion montre : la demande estimée cette année à ce prix (rivaux comme l'an dernier).
function demandeEstimee(e, j, gamme, prix) {
  const a = anticiper(e, j, { gamme, prix, staff: 200, grandir: [], gener: null, imprevu: false, emprunt: 0 });
  return a.rs.find((r) => r.u.principale).demande;
}

// ---------- anticipation ----------
function anticiper(e, j, dec, variante = {}) {
  const jv = { ...j, ...variante };
  const joueurs = e.joueurs.map((x) => (x === j ? jv : x));
  const ev = { ...e, joueurs };
  const decs = {};
  for (const x of joueurs) decs[x.id] = x === jv ? dec : M.decisionParDefaut(x);
  const P = e.prochain;
  const ctx = { mods: {}, depenses: {}, imprevuMult: P.imprevu ? { k: P.imprevu.k, mult: P.imprevu.mult } : null };
  if (dec.imprevu && P.imprevu && P.imprevu.option) {
    ctx.mods[jv.id] = { attrait: { [P.imprevu.k]: P.imprevu.option.effet } };
    ctx.depenses[jv.id] = M.coutA(jv, P.imprevu.option.cout);
  }
  const R = M.marche(ev, decs, ctx);
  const rs = R.res.filter((r) => r.u.j === jv);
  const c = M.comptes(ev, jv, dec, rs, ctx);
  const nc = M.noteCible(jv, dec, rs);
  const reste = e.annees - e.annee;
  const noteVal = (nc - j.note) * .5 * .25 * c.ca * Math.min(reste, 3);
  return { score: c.resultat + noteVal, c, rs, nc };
}

function meilleureGestion(e, j, base, gammes, bruit = 0, h = null) {
  const s = D.SECTEURS[j.secteur];
  let best = null;
  for (const g of gammes) {
    const b = s.bandes[g];
    for (const pos of [0, .25, .5, .75, 1, 1.1]) {
      const prix = b[0] + (b[1] - b[0]) * pos;
      // première passe pour estimer la demande
      const essai = anticiper(e, j, { ...base, gamme: g, prix, staff: 60 }, base.variante);
      const dem = essai.rs.find((r) => r.u.principale).demande;
      const prod = s.prod * B3.gammeProd[g];
      for (const u of [.7, .85, 1, 1.15]) {
        const staff = Math.max(1, Math.ceil(dem * u / prod));
        const dec = { ...base, gamme: g, prix, staff };
        const a = anticiper(e, j, dec, base.variante);
        if (bruit) a.score += Math.abs(a.c.ca) * h.normal(0, bruit);
        if (!best || a.score > best.a.score) best = { dec, a };
      }
    }
  }
  return best;
}

// ---------- stratégies ----------
const STRATEGIES = {
  passif(e, j, h) {
    const s = D.SECTEURS[j.secteur];
    const dem = demandeEstimee(e, j, "milieu", mid(s.bandes.milieu));
    return { gamme: "milieu", prix: mid(s.bandes.milieu), staff: Math.max(1, Math.round(dem * 1.0 / (s.prod * B3.gammeProd.milieu))) };
  },

  // un joueur moyen : il lit les jauges, vise sa clientèle, ne calcule pas
  normal(e, j, h) {
    const s = D.SECTEURS[j.secteur];
    // il lit « Ton marché » : il vise plutôt la clientèle où il y a de la place
    const lire = () => {
      if (h.proba(.35)) return h.choisir(["entree", "milieu", "premium"]);
      const occupe = (g) => e.joueurs.filter((x) => x !== j && x.gamme === g).length;
      return ["entree", "milieu", "premium"].sort((x, y) => occupe(x) - occupe(y) + h.normal(0, .3))[0];
    };
    if (!j.memo) j.memo = { gamme: lire() };
    if (j.dernier && j.dernier.resultat < 0 && h.proba(.3)) j.memo.gamme = lire();
    const g = j.memo.gamme, b = s.bandes[g];
    const prod = s.prod * B3.gammeProd[g];
    const prix = b[0] + (b[1] - b[0]) * h.entre(.3, .7);
    const dem = demandeEstimee(e, j, g, prix) * h.entre(.85, 1.15);   // il lit la fourchette, pas un chiffre exact
    let u = h.entre(.9, 1.1);
    if (j.dernier && j.dernier.note < 3.3) u += .08;   // « ils attendent trop », il embauche
    const dec = { gamme: g, prix, staff: Math.max(1, Math.round(dem * u / prod)), grandir: [], gener: null, imprevu: false, emprunt: 0 };
    const cibles = Object.entries(B3.affinite[g]).sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => x[0]);
    const dispo = j.ameliorations.length >= B3.maxAmeliorations ? [] : AMELIORATIONS.filter((a) => !j.ameliorations.some((x) => x.id === a.id) && Object.entries(a.attrait).some(([k, v]) => cibles.includes(k) && v > 1.05));
    if (dispo.length && h.proba(.6)) { const a = h.choisir(dispo); if (j.treso > 2.5 * M.coutAmelio(j, a)) dec.grandir.push({ type: "amelioration", id: a.id }); }
    if (e.prochain.local && j.niveau >= 2 && j.treso > 2 * M.coutA(j, e.prochain.local.prix)) dec.grandir.push({ type: "local" });
    if (j.niveau >= 3 && !j.boutique2 && j.treso > 1.5 * M.coutA(j, 58000)) dec.grandir.push({ type: "boutique2", zone: cibles[0] });
    if (h.proba(.2) && e.joueurs.length > 1) { const c = h.choisir(e.joueurs.filter((x) => x !== j)); dec.gener = { type: j.treso > 4 * M.coutA(j, 20000) ? h.choisir(["debaucher", "prix"]) : "prix", cible: c.id }; }
    if (e.prochain.imprevu && e.prochain.imprevu.option && h.proba(.4) && j.treso > 3 * M.coutA(j, e.prochain.imprevu.option.cout)) dec.imprevu = true;
    if (j.treso < 0) dec.emprunt = -j.treso + 20000;
    return dec;
  },

  expert(e, j, h, opts = {}) {
    const reste = e.annees - e.annee + 1;
    const gammes = opts.gamme ? [opts.gamme] : ["entree", "milieu", "premium"];
    const base = { grandir: [], gener: null, imprevu: false, emprunt: 0 };
    const bruit = opts.bruit || 0;
    // le bon joueur garde sa gamme sauf si l'autre est nettement mieux
    let best = meilleureGestion(e, j, base, gammes, bruit, h);
    if (bruit && j.dernier && best.dec.gamme !== j.gamme && !opts.gamme) {
      const garde = meilleureGestion(e, j, base, [j.gamme], bruit, h);
      if (garde.a.score > best.a.score * .85) best = garde;
    }
    const ref = best.a.score;
    // imprévu
    if (e.prochain.imprevu && e.prochain.imprevu.option) {
      const a = anticiper(e, j, { ...best.dec, imprevu: true });
      if (a.score > ref + 500) best.dec.imprevu = true;
    }
    // grandir : valeur = gain annuel × années restantes (escompté) + valeur résiduelle − coût
    const options = [];
    const horizon = Math.min(reste, 4) * .85;
    for (const a of AMELIORATIONS) {
      if (j.ameliorations.some((x) => x.id === a.id) || j.ameliorations.length >= B3.maxAmeliorations) continue;
      const cout = M.coutAmelio(j, a);
      const v = { ameliorations: j.ameliorations.concat([{ id: a.id, cout, an: e.annee }]) };
      const g = meilleureGestion(e, j, { ...base, variante: v }, [best.dec.gamme]);
      options.push({ choix: { type: "amelioration", id: a.id }, cout, valeur: (g.a.score - ref + cout / B3.amortissement) * horizon * (1 + h.normal(0, bruit * 4)) + cout * .3 - cout });
    }
    if (e.prochain.local && j.niveau >= 2) {
      const cout = M.coutA(j, e.prochain.local.prix);
      const v = { locaux: j.locaux.concat([{ m2: e.prochain.local.m2, cout, an: e.annee }]) };
      const g = meilleureGestion(e, j, { ...base, variante: v }, [best.dec.gamme]);
      options.push({ choix: { type: "local" }, cout, valeur: (g.a.score - ref) * horizon + cout * .8 - cout });
    }
    if (j.niveau >= 3 && !j.boutique2) {
      const cout = M.coutA(j, 58000);
      let mieux = null;
      for (const z of CLIENTELES) {
        const g = meilleureGestion(e, j, { ...base, variante: { boutique2: { zone: z, cout, an: e.annee } } }, [best.dec.gamme]);
        const val = (g.a.score - ref) * horizon + cout * .8 - cout;
        if (!mieux || val > mieux.valeur) mieux = { choix: { type: "boutique2", zone: z }, cout, valeur: val };
      }
      options.push(mieux);
    }
    options.sort((a, b) => b.valeur - a.valeur);
    const taux = B3.taux[j.niveau];
    let caisse = j.treso - 15000;
    for (const o of options.slice(0, 2)) {
      if (o.valeur <= 0) break;
      if (caisse < o.cout) {
        const manque = o.cout - caisse;
        const coutDette = manque * taux * 3;
        if (opts.prudent || o.valeur < coutDette * (opts.emprunteur ? .5 : 1)) continue;
        best.dec.emprunt = (best.dec.emprunt || 0) + manque;
        caisse += manque;
      }
      caisse -= o.cout;
      best.dec.grandir.push(o.choix);
    }
    if (j.treso < 0) best.dec.emprunt = (best.dec.emprunt || 0) - j.treso + 15000;
    // gêner : viser le leader (ou le 2e si on est en tête), si ça vaut le coup
    const cl = M.classement(e).filter((id) => id !== j.id);
    const enTete = M.classement(e)[0] === j.id;
    if (cl.length && (opts.agressif || h.proba(enTete ? .3 : .6))) {
      const cible = e.joueurs.find((x) => x.id === cl[0]);
      const proche = cible.dernier && j.dernier && CLIENTELES.some((k) => cible.dernier.affiche[k] > .15 && j.dernier.affiche[k] > .15);
      const type = proche && h.proba(.4) ? "prix" : (cible.staff <= 8 ? "debaucher" : "rumeur");
      if (type === "prix" || caisse > M.coutA(j, M.COUPS[type].cout) * 2) best.dec.gener = { type, cible: cible.id };
    }
    return best.dec;
  },
};
STRATEGIES.expertChic = (e, j, h) => STRATEGIES.expert(e, j, h, { gamme: "premium" });
STRATEGIES.expertClassique = (e, j, h) => STRATEGIES.expert(e, j, h, { gamme: "milieu" });
STRATEGIES.expertPetitPrix = (e, j, h) => STRATEGIES.expert(e, j, h, { gamme: "entree" });
STRATEGIES.agressif = (e, j, h) => STRATEGIES.expert(e, j, h, { agressif: true });
STRATEGIES.emprunteur = (e, j, h) => STRATEGIES.expert(e, j, h, { emprunteur: true });
STRATEGIES.prudent = (e, j, h) => STRATEGIES.expert(e, j, h, { prudent: true });
STRATEGIES.bon = (e, j, h) => STRATEGIES.expert(e, j, h, { bruit: .06 });
STRATEGIES.pacifique = (e, j, h) => { const d = STRATEGIES.expert(e, j, h); d.gener = null; return d; };

function decider(e, j, strategie) {
  const h = flux(e.graine, "bot", j.id, e.annee);
  return STRATEGIES[strategie](e, j, h);
}

module.exports = { STRATEGIES, decider, anticiper, meilleureGestion };
