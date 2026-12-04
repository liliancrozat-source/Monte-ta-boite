// Simulations d'équilibrage de la bêta 2 : parties complètes entre bots, avec le vrai déroulé.
// node outils/simuler-b2.js [parties par config=60] [durée=5] [difficulté=normal]
const R = require("../serveur/jeu/deroule");
const B2 = require("../serveur/jeu/beta2");

const N = +process.argv[2] || 60, DUREE = +process.argv[3] || 5, DIFF = process.argv[4] || "normal";
const pc = (x) => (100 * x).toFixed(0) + " %";
const moy = (l) => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
const med = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

function partie(graine, n) {
  const parts = Array.from({ length: n }, (_, k) => ({ id: String(k), nom: "B" + k, bot: true }));
  const e = R.demarrer(graine, parts, { duree: DUREE, exercices: DUREE, difficulte: DIFF, coups: true }, 1e12);
  e.duree = DUREE;
  let now = 1e12;
  for (let k = 0; k < 40000 && e.deroule.phase !== "fin"; k++) { const r = R.avancer(e, now); now = Math.max(now + 500, r || now + 1000); }
  return e;
}

const S = { parties: 0, evenements: [], types: {}, boutiques: [], agrandis: [], niveaux: { 1: 0, 2: 0, 3: 0 }, encheres: 0, disputees: 0, liberes: [],
  faillites: 0, joueurs: 0, secteurs: {}, niv2An: [], ecart: [], leaderAn2: 0, gagnantStrat: { expansion: 0, sans: 0 }, strat: { expansion: 0, sans: 0 }, valeurs: [], parNiveau: { 1: [], 2: [], 3: [] }, renta: [] };
for (const n of [2, 3, 4, 5, 6]) for (let g = 0; g < N; g++) {
  const e = partie(`b2-${DUREE}-${n}-${g}`, n);
  if (e.deroule.phase !== "fin") { console.log("partie bloquée", n, g); continue; }
  S.parties++;
  const hist = e.historique;
  S.evenements.push(hist.filter((x) => x.evenement).length);
  for (const x of hist) if (x.evenement) S.types[x.evenement] = (S.types[x.evenement] || 0) + 1;
  S.liberes.push(e.quartier.cases.filter((k) => k.libereEn).length);
  for (const x of hist) for (const r of (x.revelations || { publiques: [] }).publiques.filter((r) => r.type === "local")) { S.encheres++; if (r.dispute) S.disputees++; }
  const fin = hist.at(-1).classement, gagnant = e.joueurs[fin[0]];
  const vals = fin.map((id) => B2.valeurEntreprise(e.joueurs[id]));
  S.ecart.push((vals[0] - vals.at(-1)) / Math.max(1, Math.abs(vals[0])));
  if (hist[1] && hist[1].classement[0] === fin[0]) S.leaderAn2++;
  for (const j of Object.values(e.joueurs)) {
    S.joueurs++; S.faillites += j.faillites > 0 ? 1 : 0;
    const sx = S.secteurs[j.secteur] = S.secteurs[j.secteur] || { n: 0, g: 0, f: 0 }; sx.n++; if (j === gagnant) sx.g++; if (j.faillites) sx.f++;
    const an2 = hist.findIndex((x) => x.bilans[j.id] && x.bilans[j.id].niveau >= 2); if (an2 >= 0) S.niv2An.push(an2 + 1);
    const nb = (j.boutiques || []).length, ag = (j.agrandissements || []).length;
    S.boutiques.push(nb); S.agrandis.push(ag);
    const niv = B2.niveauDe(j); S.niveaux[niv]++;
    S.parNiveau[niv].push(B2.valeurEntreprise(j));
    const k = nb + ag > 0 ? "expansion" : "sans";
    S.strat[k]++; if (j === gagnant) S.gagnantStrat[k]++;
    for (const b of j.boutiques || []) if (b.dernier && b.age >= 2) S.renta.push(b.dernier.resultat);
  }
}
console.log(`Bêta 2 · ${S.parties} parties de ${DUREE} ans (2 à 6 joueurs) · bots ${DIFF}`);
console.log(`Événements par partie : ${moy(S.evenements).toFixed(1)} · types ${JSON.stringify(S.types)}`);
console.log(`Locaux libérés en cours de partie : ${moy(S.liberes).toFixed(1)} par partie · locaux achetés : ${(S.encheres / S.parties).toFixed(1)} par partie, dont ${pc(S.disputees / Math.max(1, S.encheres))} disputés`);
console.log(`2es boutiques : ${pc(S.boutiques.filter((x) => x > 0).length / S.joueurs)} des joueurs en ont au moins une · agrandis : ${pc(S.agrandis.filter((x) => x > 0).length / S.joueurs)}`);
console.log(`Résultat annuel médian d'une 2e boutique (après sa 1re année) : ${Math.round(med(S.renta) / 1000)} k€ · en perte : ${pc(S.renta.filter((x) => x < 0).length / Math.max(1, S.renta.length))}`);
console.log(`Niveau final : 1 → ${pc(S.niveaux[1] / S.joueurs)} · 2 → ${pc(S.niveaux[2] / S.joueurs)} · 3 → ${pc(S.niveaux[3] / S.joueurs)}`);
console.log(`Valeur médiane par niveau final : ${[1, 2, 3].map((k) => k + " → " + Math.round(med(S.parNiveau[k]) / 1000) + " k€").join(" · ")}`);
console.log(`Niveau 2 atteint en année : ${[1, 2, 3, 4, 5].map((a) => a + " → " + S.niv2An.filter((x) => x === a).length).join(" · ")}`);
console.log(`Par secteur (victoires pour ${pc(S.parties / S.joueurs)} attendu, faillites) : ${Object.entries(S.secteurs).sort((a, b) => b[1].g / b[1].n - a[1].g / a[1].n).map(([k, x]) => `${k} ${pc(x.g / x.n)}/${pc(x.f / x.n)} (${x.n})`).join(" · ")}`);
console.log(`Faillites : ${pc(S.faillites / S.joueurs)} des joueurs`);
console.log(`Victoires : joueurs qui se sont étendus ${pc(S.gagnantStrat.expansion / Math.max(1, S.strat.expansion))} (part attendue ≈ ${pc(S.parties / S.joueurs)}) · sans expansion ${pc(S.gagnantStrat.sans / Math.max(1, S.strat.sans))}`);
console.log(`Effet boule de neige : le 1er après l'année 2 gagne ${pc(S.leaderAn2 / S.parties)} des parties · écart médian 1er-dernier ${pc(med(S.ecart))} de la valeur du 1er`);
