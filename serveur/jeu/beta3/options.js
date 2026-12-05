// Mode rapide : un seul « coup de l'année ». Le jeu propose 3 options tirées de ta situation (pas classées
// par qualité : c'est au joueur de juger), et « toutes les options » reste accessible.
const M = require("./marche");
const { CLIENTELES, AMELIORATIONS, B3 } = M;

// clientèles visées par ta gamme, dans l'ordre
const cibles = (g) => Object.entries(B3.affinite[g]).sort((a, b) => b[1] - a[1]).filter((x) => x[1] > .1).map((x) => x[0]);
const possede = (j, id) => j.ameliorations.some((x) => x.id === id);

// toutes les actions possibles cette année
function toutes(e, j) {
  const res = [];
  if (j.ameliorations.length < B3.maxAmeliorations) for (const a of AMELIORATIONS) if (!possede(j, a.id)) res.push({ type: "amelioration", id: a.id });
  if (e.prochain.local && j.niveau >= 2) res.push({ type: "local" });
  if (j.niveau >= 3 && !j.boutique2) res.push({ type: "boutique2", zone: cibles(j.gamme)[0] });
  if (e.prochain.imprevu && e.prochain.imprevu.option) res.push({ type: "imprevu" });
  if (e.annee >= B3.generDes) for (const x of e.joueurs) if (x !== j) for (const coup of Object.keys(M.COUPS)) res.push({ type: "gener", coup, cible: x.id });
  return res;
}

// les 3 options mises en avant : une pour ta clientèle, l'opportunité de l'année, un coup contre le rival qui compte
function propositions(e, j) {
  const res = [], c = cibles(j.gamme);
  const am = AMELIORATIONS.filter((a) => !possede(j, a.id) && j.ameliorations.length < B3.maxAmeliorations);
  // 1. une amélioration pour ta clientèle principale (tournante d'une année à l'autre)
  const pourToi = am.filter((a) => a.attrait && (a.attrait[c[0]] || 1) > 1.05);
  if (pourToi.length) res.push({ type: "amelioration", id: pourToi[(e.annee + j.id.length) % pourToi.length].id });
  // 2. l'opportunité de l'année : local à vendre, sinon 2e boutique, sinon l'imprévu, sinon une amélioration pour ta 2e clientèle
  if (e.prochain.local && j.niveau >= 2) res.push({ type: "local" });
  else if (j.niveau >= 3 && !j.boutique2) res.push({ type: "boutique2", zone: c[0] });
  else if (e.prochain.imprevu && e.prochain.imprevu.option) res.push({ type: "imprevu" });
  else {
    const autre = am.filter((a) => !res.some((r) => r.id === a.id) && a.attrait && (a.attrait[c[1]] || 1) > 1.05);
    if (autre.length) res.push({ type: "amelioration", id: autre[e.annee % autre.length].id });
  }
  // 3. un coup contre le rival qui te gêne le plus (le leader, ou le 2e si c'est toi le leader), à partir de l'année 2
  if (e.annee >= B3.generDes && e.joueurs.length > 1) {
    const cl = M.classement(e).filter((id) => id !== j.id);
    const cible = e.joueurs.find((x) => x.id === cl[0]);
    const proche = cible.dernier && j.dernier && CLIENTELES.some((k) => cible.dernier.affiche[k] > .12 && j.dernier.affiche[k] > .12);
    res.push({ type: "gener", coup: proche ? "prix" : cible.staff <= 8 ? "debaucher" : "rumeur", cible: cible.id });
  } else {
    const autre = am.filter((a) => !res.some((r) => r.id === a.id));
    if (autre.length) res.push({ type: "amelioration", id: autre[(e.annee * 3) % autre.length].id });
  }
  return res.slice(0, 3);
}

// une option → les champs de décision du moteur
function enDecision(o) {
  if (!o) return { grandir: [], gener: null, imprevu: false };
  if (o.type === "gener") return { grandir: [], gener: { type: o.coup, cible: o.cible }, imprevu: false };
  if (o.type === "imprevu") return { grandir: [], gener: null, imprevu: true };
  return { grandir: [o.type === "amelioration" ? { type: "amelioration", id: o.id } : o.type === "boutique2" ? { type: "boutique2", zone: o.zone } : { type: "local" }], gener: null, imprevu: false };
}

module.exports = { toutes, propositions, enDecision, cibles };
