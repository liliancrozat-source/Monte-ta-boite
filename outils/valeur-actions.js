// Ce que rapporte chaque action jouée en année 2 (le reste du temps : rien), en trésorerie nette finale,
// comparé à « ne rien faire ». Usage : node outils/valeur-actions.js [parties]
process.argv[2] = process.argv[2] || "1";
const S = require("./simuler");
const M = require("../serveur/jeu/moteur");
const N = +process.argv[3] || 400;
const st = {};
for (let g = 0; g < N; g++) {
  let proposees = [];
  S.force({ an: +process.env.AN || 2, action: (v) => { proposees = v.actions.map((a) => a.id); return "rien"; } });
  const base = S.partie(g).joueurs.j0;
  const t0 = M.tresoNette(base);
  const AN = +process.env.AN || 2, b1 = S.partie(g).historique[AN - 2].bilans.j0, libre = b1.remplissage < .85;
  for (const a of proposees.filter((x) => x !== "rien")) {
    S.force({ an: +process.env.AN || 2, action: () => a });
    const j = S.partie(g).joueurs.j0;
    const o = (st[a] = st[a] || { n: 0, v: [], mieux: 0, vl: [] });
    if (libre) o.vl.push(M.tresoNette(j) - t0);
    o.n++; o.v.push(M.tresoNette(j) - t0); if (M.tresoNette(j) > t0) o.mieux++;
  }
}
const med = (v) => { const c = v.slice().sort((a, b) => a - b); return c[Math.floor(c.length / 2)]; };
console.log("action".padEnd(14), "n".padStart(4), "médiane".padStart(9), "moyenne".padStart(9), "% > rien".padStart(9), "salle<85%".padStart(10), "n".padStart(4));
for (const [a, o] of Object.entries(st).sort((x, y) => med(y[1].v) - med(x[1].v)))
  console.log(a.padEnd(14), String(o.n).padStart(4), String(Math.round(med(o.v))).padStart(9), String(Math.round(o.v.reduce((x, y) => x + y, 0) / o.n)).padStart(9), String(Math.round(100 * o.mieux / o.n)).padStart(8) + "%", String(o.vl.length ? Math.round(med(o.vl)) : "-").padStart(10), String(o.vl.length).padStart(4));
