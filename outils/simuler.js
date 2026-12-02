// Simulateur d'équilibrage : fait jouer des parties entre bots raisonnables et mesure
// qui gagne selon le secteur, le lieu, le profil et le budget.
// Usage : node outils/simuler.js [nombre de parties] [victoire]
const M = require("../serveur/jeu/moteur");
const D = require("../serveur/jeu/donnees");
const { flux } = require("../serveur/jeu/hasard");

const N = +process.argv[2] || 2000, VICTOIRE = process.argv[3] || null, REGION = process.argv[4] || "france";

// Meilleurs réglages (prix, salariés) pour un joueur, avec une erreur de lecture « bruit »
function regler(etat, j, h, bruit) {
  const s = D.SECTEURS[j.secteur], b = s.bandes[j.gamme], max = M.maxSalaries(j);
  let mieux = null;
  for (let k = 0; k <= 8; k++) {
    const prix = b[0] + (b[1] - b[0]) * k / 8;
    for (let n = 1; n <= max; n++) {
      const e = M.estimer(etat, j, { prix, salaries: n });
      const marge = e.ca * (1 - s.achats) - n * s.salaire;
      if (!mieux || marge > mieux.marge) mieux = { prix, salaries: n, marge };
    }
  }
  return { prix: Math.round(mieux.prix * (1 + h.normal(0, bruit * .5))), salaries: Math.max(1, Math.round(mieux.salaries * (1 + h.normal(0, bruit)))) };
}

function partie(g) {
  const h = flux("sim", g);
  const joueurs = [0, 1, 2, 3].map((i) => ({ id: "j" + i, nom: "Bot " + i, bot: true }));
  const etat = M.creerPartie("sim-" + g, joueurs, { duree: 5, region: REGION, victoire: VICTOIRE || undefined });
  const secteurs = D.secteursDuLieu(etat.contexte.lieu);
  const J = Object.values(etat.joueurs);
  // secteurs au hasard : on mesure l'équilibre de chaque secteur joué correctement
  J.forEach((j) => { j.secteur = h.choisir(secteurs); j.bruit = h.choisir([.05, .15, .3]); });
  const L = M.genererLocaux(etat);
  // chacun vise le meilleur local compatible qu'il peut se payer
  const choix = {};
  J.forEach((j) => {
    const ok = L.filter((l) => M.compatible(l, j.secteur) && l.pdp <= j.treso + j.pretMax * .5).sort((a, b) => b.score - a.score);
    choix[j.id] = (ok[0] || L.filter((l) => M.compatible(l, j.secteur)).sort((a, b) => a.pdp - b.pdp)[0] || L[0]).id;
  });
  const pris = new Set();
  for (const l of L) {
    const qui = J.filter((j) => choix[j.id] === l.id);
    if (!qui.length) continue;
    const offres = qui.map((j) => ({ joueur: j.id, max: Math.min(j.treso + j.pretMax, Math.round(l.pdp * h.entre(1.1, 1.8))) }));
    const r = M.adjuger(etat, l, offres);
    M.attribuerLocal(etat, r.gagnant, l.id, r.prix); pris.add(l.id);
  }
  J.filter((j) => !j.local).forEach((j) => {
    const libres = L.filter((l) => !pris.has(l.id) && M.compatible(l, j.secteur) && l.pdp <= j.treso + j.pretMax).sort((a, b) => a.pdp - b.pdp);
    const l = libres[0] || L.find((x) => !pris.has(x.id));
    if (!M.compatible(l, j.secteur)) j.secteur = D.secteursDuLieu(etat.contexte.lieu).find((s) => M.compatible(l, s)) || "coiffeur";
    M.attribuerLocal(etat, j.id, l.id, Math.min(l.pdp, j.treso + j.pretMax)); pris.add(l.id);
  });
  J.forEach((j) => {
    j.gamme = j.gammeInit = h.choisir(["entree", "milieu", "milieu", "premium"]);
    j.prix = D.SECTEURS[j.secteur].bandes[j.gamme][0]; j.salaries = 1;
    const r = regler(etat, j, h, j.bruit);
    M.creerCommerce(etat, j.id, { gamme: j.gamme, prix: r.prix, salaries: r.salaries, emprunt: 0 });
  });
  for (let an = 1; an <= etat.duree; an++) {
    const dec = {};
    J.forEach((j) => { const r = regler(etat, j, h, j.bruit); dec[j.id] = { ...r, action: h.choisir(["rien", "insta", "formation", "renov"]) }; });
    M.jouerExercice(etat, dec);
  }
  return etat;
}

// ---- statistiques ----
const st = {}; const add = (cat, cle, gagne, val) => { st[cat] = st[cat] || {}; const o = (st[cat][cle] = st[cat][cle] || { n: 0, g: 0, v: [], f: 0 }); o.n++; o.g += gagne; o.v.push(val); };
let faillites = 0, deterministe = true;
const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const etat = partie(g);
  if (g < 3) deterministe = deterministe && JSON.stringify(partie(g).historique) === JSON.stringify(etat.historique);
  const cl = etat.historique.at(-1).classement;
  for (const j of Object.values(etat.joueurs)) {
    const gagne = cl[0] === j.id ? 1 : 0;
    const res = j.resultats.reduce((a, b) => a + b, 0);
    add("secteur", j.secteur, gagne, res); add("profil", j.profil, gagne, res); add("lieu", etat.contexte.lieu, gagne, res);
    add("budget", etat.contexte.budget, gagne, res); add("gamme", j.gammeInit, gagne, res);
    if (j.faillites) { faillites++; st.secteur[j.secteur].f++; }
  }
}
const med = (v) => { const c = v.slice().sort((a, b) => a - b); return c[Math.floor(c.length / 2)]; };
console.log(`${N} parties de 4 joueurs en ${((Date.now() - t0) / 1000).toFixed(1)} s · victoire : ${VICTOIRE || "tirée"} · région : ${REGION} · déterministe : ${deterministe}`);
console.log(`Faillites : ${(faillites / (N * 4) * 100).toFixed(1)} % des joueurs`);
for (const cat of ["secteur", "gamme", "profil", "budget", "lieu"]) {
  console.log(`\n${cat.toUpperCase()} (victoires attendues ≈ 25 %)`);
  Object.entries(st[cat]).sort((a, b) => b[1].g / b[1].n - a[1].g / a[1].n).forEach(([k, o]) =>
    console.log(`  ${String(k).padEnd(14)} ${String(o.n).padStart(5)} joueurs · victoires ${(o.g / o.n * 100).toFixed(1).padStart(5)} % · résultat cumulé médian ${String(Math.round(med(o.v) / 1000)).padStart(5)} k€${cat === "secteur" ? ` · faillites ${(o.f / o.n * 100).toFixed(1)} %` : ""}`));
}
