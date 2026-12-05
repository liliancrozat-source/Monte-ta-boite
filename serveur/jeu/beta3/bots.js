// Bêta 3 · joueurs automatiques, du passif à l'expert. Servent aux bots du jeu et aux simulations.
// L'expert anticipe : il rejoue l'année en interne avec les décisions de l'an dernier des rivaux
// (il ne connaît pas leurs choix de cette année, comme un humain).

const D = require("../donnees");
const { flux } = require("../hasard");
const M = require("./marche");
const { CLIENTELES, AMELIORATIONS, B3 } = M;
const OPT = require("./options");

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
  if (dec.gener && dec.gener.type === "prix") {
    const c = e.joueurs.find((x) => x.id === dec.gener.cible);
    const k = c && c.dernier ? CLIENTELES.slice().sort((a, b) => c.dernier.affiche[b] - c.dernier.affiche[a])[0] : "familles";
    ctx.mods[jv.id] = { ...(ctx.mods[jv.id] || {}), attrait: { ...((ctx.mods[jv.id] || {}).attrait || {}), [k]: 1.3 }, prixMult: .97 };
  }
  const R = M.marche(ev, decs, ctx);
  const rs = R.res.filter((r) => r.u.j === jv);
  const c = M.comptes(ev, jv, dec, rs, ctx);
  const nc = M.noteCible(jv, dec, rs);
  const reste = e.annees - e.annee;
  const noteVal = (nc - j.note) * .5 * .25 * c.ca * Math.min(reste, 3);
  return { score: c.resultat + noteVal, c, rs, nc };
}

function meilleureGestion(e, j, base, gammes, bruit = 0, h = null, ecart = B3.equipeEcart) {
  let best = null;
  // mode rapide : 3 niveaux de prix, équipe automatique à ±ecart personnes
  for (const g of gammes) for (const niv of Object.keys(B3.prixNiveaux)) for (let dl = -ecart; dl <= ecart; dl++) {
    const dec = { ...base, gamme: g, prixNiveau: niv, prix: prixDe(e, j, g, niv), staffAuto: true, staffDelta: dl, staff: 1 };
    const a = anticiper(e, j, dec, base.variante);
    if (bruit) a.score += Math.abs(a.c.ca) * h.normal(0, bruit);
    if (!best || a.score > best.a.score) best = { dec, a };
  }
  return best;
}
function prixDe(e, j, g, niv) { const b = D.SECTEURS[j.secteur].bandes[g]; return b[0] + (b[1] - b[0]) * B3.prixNiveaux[niv]; }

// ---------- stratégies ----------
const STRATEGIES = {
  passif(e, j, h) {
    const s = D.SECTEURS[j.secteur];
    return { gamme: "milieu", prixNiveau: "moyen", prix: prixDe(e, j, "milieu", "moyen"), staffAuto: true, staffDelta: 0, staff: 1 };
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
    const niv = h.proba(.6) ? "moyen" : h.choisir(["bas", "haut"]);
    const dl = j.dernier && j.dernier.note < 3.3 ? 1 : h.proba(.2) ? h.choisir([-1, 1]) : 0;   // « ils attendent trop », il ajoute quelqu'un
    const dec = { gamme: g, prixNiveau: niv, prix: prixDe(e, j, g, niv), staffAuto: true, staffDelta: dl, staff: 1, grandir: [], gener: null, imprevu: false, emprunt: 0 };
    // il prend souvent l'une des 3 options mises en avant, s'il a de quoi la payer
    const props = OPT.propositions({ ...e }, { ...j, gamme: g });
    const coutOpt = (o) => o.type === "amelioration" ? M.coutAmelio(j, AMELIORATIONS.find((a) => a.id === o.id)) : o.type === "local" ? M.coutA(j, e.prochain.local.prix) : o.type === "boutique2" ? M.coutA(j, 58000) : o.type === "imprevu" ? M.coutA(j, e.prochain.imprevu.option.cout) : M.coutA(j, M.COUPS[o.coup].cout);
    const r = h.entre(0, 1);
    const o = r < .5 ? props[0] : r < .75 ? props[1] : r < .92 ? props[2] : null;
    if (o && j.treso > 1.8 * coutOpt(o)) Object.assign(dec, OPT.enDecision(o));
    if (j.treso < 0) dec.emprunt = -j.treso + 20000;
    return dec;
  },

  expert(e, j, h, opts = {}) {
    const reste = e.annees - e.annee + 1;
    const gammes = opts.gamme ? [opts.gamme] : ["entree", "milieu", "premium"];
    const base = { grandir: [], gener: null, imprevu: false, emprunt: 0 };
    const bruit = opts.bruit || 0;
    // le bon joueur garde sa gamme sauf si l'autre est nettement mieux
    let best = meilleureGestion(e, j, base, gammes, bruit, h, opts.ecart ?? B3.equipeEcart);
    if (bruit && j.dernier && best.dec.gamme !== j.gamme && !opts.gamme) {
      const garde = meilleureGestion(e, j, base, [j.gamme], bruit, h, opts.ecart ?? B3.equipeEcart);
      if (garde.a.score > best.a.score * .85) best = garde;
    }
    const ref = best.a.score;
    // le coup de l'année : on évalue toutes les options et on garde la meilleure (une seule en mode rapide)
    const options = [];
    const horizon = Math.min(reste, 4) * .85;
    if (e.prochain.imprevu && e.prochain.imprevu.option) {
      const a = anticiper(e, j, { ...best.dec, imprevu: true });
      options.push({ choix: { type: "imprevu" }, cout: 0, valeur: a.score - ref });
    }
    for (const a of AMELIORATIONS) {
      if (j.ameliorations.some((x) => x.id === a.id) || j.ameliorations.length >= B3.maxAmeliorations) continue;
      const cout = M.coutAmelio(j, a);
      const v = { ameliorations: j.ameliorations.concat([{ id: a.id, cout, an: e.annee }]) };
      const g = meilleureGestion(e, j, { ...base, variante: v }, [best.dec.gamme], 0, null, 1);
      options.push({ choix: { type: "amelioration", id: a.id }, cout, valeur: (g.a.score - ref + cout / B3.amortissement) * horizon * (1 + h.normal(0, bruit * 4)) + cout * .3 - cout });
    }
    if (e.prochain.local && j.niveau >= 2) {
      const cout = M.coutA(j, e.prochain.local.prix);
      const v = { locaux: j.locaux.concat([{ m2: e.prochain.local.m2, cout, an: e.annee }]) };
      const g = meilleureGestion(e, j, { ...base, variante: v }, [best.dec.gamme], 0, null, 1);
      options.push({ choix: { type: "local" }, cout, valeur: (g.a.score - ref) * horizon + cout * .8 - cout });
    }
    if (j.niveau >= 3 && !j.boutique2) {
      const cout = M.coutA(j, 58000);
      let mieux = null;
      for (const z of CLIENTELES) {
        const g = meilleureGestion(e, j, { ...base, variante: { boutique2: { zone: z, cout, an: e.annee } } }, [best.dec.gamme], 0, null, 1);
        const val = (g.a.score - ref) * horizon + cout * .8 - cout;
        if (!mieux || val > mieux.valeur) mieux = { choix: { type: "boutique2", zone: z }, cout, valeur: val };
      }
      options.push(mieux);
    }
    // gêner : ce que le rival perd compte à moitié (ça profite aussi aux autres), plus ce que je gagne moi-même
    if (e.annee >= B3.generDes && e.joueurs.length > 1) {
      const cl = M.classement(e).filter((id) => id !== j.id);
      const enTete = M.classement(e)[0] === j.id;
      const cible = e.joueurs.find((x) => x.id === cl[0]);
      const ecart = (M.valeur(cible) - M.valeur(j)) / Math.max(50000, Math.abs(M.valeur(j)));
      if (cible.dernier && (!enTete || ecart > -.15)) {
        const partage = 1 / (e.joueurs.length - 1);
        const marge = Math.max(0, cible.dernier.ca - cible.dernier.achats - cible.dernier.salaires);
        for (const type of Object.keys(M.COUPS)) {
          const cout = M.coutA(j, M.COUPS[type].cout);
          let degat = 0, gainMoi = 0;
          if (type === "debaucher") degat = marge * (cible.staff <= 4 ? .2 : cible.staff <= 8 ? .14 : .08) * .7;
          if (type === "rumeur") degat = marge * .25 * Math.exp(-.8 * 3.5) * .1 + marge * .06;
          if (type === "prix") { const a = anticiper(e, j, { ...best.dec, gener: { type, cible: cible.id } }); gainMoi = a.score - ref; degat = marge * .03; }
          const val = gainMoi + degat * B3.multiResultat * partage * (opts.agressif ? 2.5 : 1) - cout - (M.COUPS[type].detection * 3000);
          options.push({ choix: { type: "gener", coup: type, cible: cible.id }, cout, valeur: val });
        }
      }
    }
    options.sort((a, b) => b.valeur - a.valeur);
    const taux = B3.taux[j.niveau];
    let caisse = j.treso - 15000;
    for (const o of options) {
      if (o.valeur <= 0) break;
      if (o.cout > 0 && caisse < o.cout) {
        const manque = o.cout - caisse;
        if (opts.prudent || o.valeur < manque * taux * 3 * (opts.emprunteur ? .5 : 1)) continue;
        best.dec.emprunt = (best.dec.emprunt || 0) + manque;
      }
      Object.assign(best.dec, OPT.enDecision(o.choix));
      break;
    }
    if (j.treso < 0) best.dec.emprunt = (best.dec.emprunt || 0) - j.treso + 15000;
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
