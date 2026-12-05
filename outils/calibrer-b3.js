// Calibre la demande par secteur pour que chaque secteur gagne à peu près sa part (tous experts, 2 à 4 joueurs).
// node outils/calibrer-b3.js [itérations=6] [parties=80]
const D = require("../serveur/jeu/donnees");
const M = require("../serveur/jeu/beta3/marche");
const BOTS = require("../serveur/jeu/beta3/bots");
const { flux } = require("../serveur/jeu/hasard");
const IT = +process.argv[2] || 6, N = +process.argv[3] || 80;
const SD = M.B3.secteurDemande;
for (const s of D.SECTEURS_COMMUNS) SD[s] = SD[s] || 1;
console.log("départ", JSON.stringify(SD));
for (let it = 0; it < IT; it++) {
  const st = {}; for (const s of D.SECTEURS_COMMUNS) st[s] = { n: 0, g: 0 };
  for (const n of [2, 3, 4]) for (let g = 0; g < N; g++) {
    const graine = `cal-${it}-${n}-${g}`, h = flux(graine, "setup");
    const e = M.creerPartie({ graine, lieu: h.choisir(D.LIEUX_PARIS), annees: 5, joueurs: Array.from({ length: n }, (_, i) => ({ id: String(i), secteur: h.choisir(D.SECTEURS_COMMUNS) })) });
    for (let a = 1; a <= 5; a++) { const d = {}; for (const j of e.joueurs) d[j.id] = BOTS.decider(e, j, "expert"); M.resoudre(e, d); }
    const w = M.classement(e)[0];
    for (const j of e.joueurs) { st[j.secteur].n += 1 / n; st[j.secteur].g += j.id === w ? 1 : 0; }
  }
  const ratio = {};
  for (const s of D.SECTEURS_COMMUNS) { ratio[s] = st[s].g / st[s].n; SD[s] = +(SD[s] * Math.pow(1 / Math.max(.2, ratio[s]), .25)).toFixed(3); }
  console.log(it, Object.entries(ratio).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(" · "));
}
console.log(JSON.stringify(SD));
