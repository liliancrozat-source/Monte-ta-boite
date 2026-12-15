// Fabrique chaque scénario du défi du jour et le fait jouer par des bots de niveaux différents.
// Usage : node outils/defi.js [id du scénario] [nombre de graines]
const X = require("../serveur/jeu/defi");
const id = process.argv[2] && process.argv[2] !== "tous" ? process.argv[2] : null, N = +process.argv[3] || 3;
const k = (v, n = 4) => (Math.abs(v) >= 1e6 ? (n + 1 - Math.floor(v / 1e7)) + "e" : Math.abs(v) < 2000 ? String(v) : Math.round(v / 1000) + "k");
for (const sc of X.SCENARIOS.filter((s) => !id || s.id === id)) {
  let ok = 0; const lignes = [];
  for (let g = 0; g < N; g++) {
    const t = Date.now(); let d, ev;
    try { d = X.fabriquer(sc, "test:" + sc.id + ":" + g); ev = X.evaluer(d); } catch (err) { lignes.push("  ERREUR " + err.stack.split("\n").slice(0, 3).join(" | ")); continue; }
    if (ev.ok) ok++;
    const j = d.etat.b4.joueurs[d.etat.b4.ordre.indexOf(d.place)];
    lignes.push(`  ${ev.ok ? "ok " : "NON"} passif ${k(ev.passif)} normal ${k(ev.normal)} bon ${k(ev.bon)} expert ${k(ev.expert)}  écart ${Math.round(ev.ecart * 100)} %  (${j.secteur}, an ${d.depart}, caisse ${k(j.caisse)}, ${Date.now() - t} ms)`);
  }
  console.log(`${sc.id} [${sc.mesure || "valeur"}] ${ok}/${N}`); lignes.forEach((l) => console.log(l));
}
