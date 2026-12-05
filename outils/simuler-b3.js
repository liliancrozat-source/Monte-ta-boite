// Simulations d'équilibrage de la bêta 3 (cœur du moteur, sans interface).
// node outils/simuler-b3.js [parties par config=150] [années=5]
const D = require("../serveur/jeu/donnees");
const M = require("../serveur/jeu/beta3/marche");
const BOTS = require("../serveur/jeu/beta3/bots");
const { flux } = require("../serveur/jeu/hasard");

const N = +process.argv[2] || 150, ANS = +process.argv[3] || 5;
const pc = (x) => (100 * x).toFixed(0) + " %";
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const med = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const kE = (x) => Math.round(x / 1000) + " k€";

function jouer(graine, strats, opts = {}) {
  const h = flux(graine, "setup");
  const lieu = opts.lieu || h.choisir(D.LIEUX_PARIS);
  const secteurs = strats.map(() => opts.secteur || h.choisir(D.SECTEURS_COMMUNS));
  const e = M.creerPartie({ graine, lieu, annees: ANS, joueurs: strats.map((s, i) => ({ id: String(i), nom: s, secteur: secteurs[i] })) });
  const decs = [];
  for (let a = 1; a <= ANS; a++) {
    const d = {};
    for (const j of e.joueurs) d[j.id] = BOTS.decider(e, j, strats[+j.id]);
    decs.push(JSON.parse(JSON.stringify(d)));
    M.resoudre(e, d);
  }
  return { e, decs, strats };
}

function campagne(nom, configs) {
  const S = { parties: 0, gagne: {}, places: {}, n: {}, valeurs: {} };
  for (const strats of configs) for (let g = 0; g < N; g++) {
    // on fait tourner les sièges pour ne pas favoriser une position
    const rot = strats.map((_, i) => strats[(i + g) % strats.length]);
    const { e } = jouer(`${nom}-${rot.join(",")}-${g}`, rot);
    const cl = M.classement(e);
    S.parties++;
    cl.forEach((id, rang) => {
      const s = rot[+id];
      S.n[s] = (S.n[s] || 0) + 1; S.places[s] = (S.places[s] || 0) + rang / (cl.length - 1);
      if (rang === 0) S.gagne[s] = (S.gagne[s] || 0) + 1;
      (S.valeurs[s] = S.valeurs[s] || []).push(M.valeur(e.joueurs.find((x) => x.id === id)));
    });
  }
  console.log(`\n== ${nom} (${S.parties} parties)`);
  for (const s of Object.keys(S.n).sort((a, b) => (S.gagne[b] || 0) / S.n[b] - (S.gagne[a] || 0) / S.n[a]))
    console.log(`  ${s.padEnd(16)} victoires ${pc((S.gagne[s] || 0) / S.n[s] * (configs.length ? 1 : 1))}  rang moyen ${(S.places[s] / S.n[s]).toFixed(2)} (0 = 1er)  valeur médiane ${kE(med(S.valeurs[s]))}`);
}

function analyse(nom, n) {
  const T = { gammes: {}, secteurs: {}, partsDelta: [], niv: { 1: 0, 2: 0, 3: 0 }, niv2An: [], niv3An: [], emprunts: 0, empruntGagne: 0, joueurs: 0, redr: 0, posPrix: [], util: [], remplissage: [], notes: [], clientsBase: [], resultats: [], leaderAn2: 0, parties: 0, ecart: [], b2: 0, locaux: 0, amelios: [], coups: {}, imprevus: 0, deficit: 0, gammeChange: 0, partsFin: [] };
  for (let g = 0; g < N; g++) {
    const strats = Array(n).fill("expert");
    const { e, decs } = jouer(`${nom}-${g}`, strats);
    T.parties++;
    const cl = M.classement(e);
    if (e.historique[1] && e.historique[1].classement[0] === cl[0]) T.leaderAn2++;
    const vals = cl.map((id) => M.valeur(e.joueurs.find((x) => x.id === id)));
    T.ecart.push((vals[0] - vals.at(-1)) / Math.abs(vals[0]));
    for (const j of e.joueurs) {
      T.joueurs++;
      const gagnant = cl[0] === j.id;
      const gm = decs.at(-1)[j.id].gamme;
      const G = T.gammes[gm] = T.gammes[gm] || { n: 0, g: 0 }; G.n++; if (gagnant) G.g++;
      const sx = T.secteurs[j.secteur] = T.secteurs[j.secteur] || { n: 0, g: 0, v: [] }; sx.n++; if (gagnant) sx.g++; sx.v.push(M.valeur(j));
      T.niv[j.niveau]++;
      const a2 = j.historique.findIndex((x) => x.niveau >= 2); if (a2 >= 0) T.niv2An.push(a2 + 1);
      const a3 = j.historique.findIndex((x) => x.niveau >= 3); if (a3 >= 0) T.niv3An.push(a3 + 1);
      for (let a = 1; a < j.historique.length; a++) T.partsDelta.push(Math.abs(j.historique[a].part - j.historique[a - 1].part));
      T.partsFin.push(j.historique.at(-1).part);
      const emp = decs.some((d) => d[j.id].emprunt > 0); if (emp) { T.emprunts++; if (gagnant) T.empruntGagne++; }
      if (j.redressements) T.redr++;
      if (j.boutique2) T.b2++;
      T.locaux += j.locaux.length;
      T.amelios.push(j.ameliorations.length);
      if (decs.slice(1).some((d, i) => d[j.id].gamme !== decs[i][j.id].gamme)) T.gammeChange++;
      for (const d of decs) { const c = d[j.id].gener; if (c) T.coups[c.type] = (T.coups[c.type] || 0) + 1; if (d[j.id].imprevu) T.imprevus++; }
      const s = D.SECTEURS[j.secteur];
      for (const x of j.historique) {
        const b = s.bandes[x.gamme];
        T.posPrix.push((x.prix - b[0]) / (b[1] - b[0]));
        T.remplissage.push(x.remplissage);
        T.notes.push(x.note);
        T.clientsBase.push(x.servi / s.base);
        T.resultats.push(x.resultat);
        if (x.resultat < 0) T.deficit++;
      }
    }
  }
  const J = T.joueurs, hist = (l, cuts) => cuts.map((c, i) => `${i ? "≤" + c : "<" + c}: ${pc(l.filter((x) => x <= c && (i === 0 || x > cuts[i - 1])).length / l.length)}`).join(" ");
  console.log(`\n== Tous experts, ${n} joueurs (${T.parties} parties)`);
  console.log(`  Gammes finales (victoires / attendu ${pc(1 / n)}) : ${Object.entries(T.gammes).map(([k, x]) => `${k} ${pc(x.g / x.n)} (${pc(x.n / J)} des joueurs)`).join(" · ")}`);
  console.log(`  Secteurs : ${Object.entries(T.secteurs).sort((a, b) => b[1].g / b[1].n - a[1].g / a[1].n).map(([k, x]) => `${k} ${pc(x.g / x.n)}`).join(" · ")}`);
  console.log(`  Niveau final : 1 ${pc(T.niv[1] / J)} · 2 ${pc(T.niv[2] / J)} · 3 ${pc(T.niv[3] / J)} · niv 2 en année ${med(T.niv2An)} (médiane) · niv 3 en année ${med(T.niv3An)}`);
  console.log(`  Part du quartier : variation annuelle médiane ${pc(med(T.partsDelta))} · moyenne ${pc(moy(T.partsDelta))} · part finale médiane ${pc(med(T.partsFin))}, max ${pc(Math.max(...T.partsFin))}`);
  console.log(`  Le 1er après l'an 2 gagne ${pc(T.leaderAn2 / T.parties)} · écart 1er-dernier médian ${pc(med(T.ecart))}`);
  console.log(`  Emprunt : ${pc(T.emprunts / J)} des joueurs empruntent · ils gagnent ${pc(T.empruntGagne / Math.max(1, T.emprunts))} · redressements ${pc(T.redr / J)} · années en perte ${pc(T.deficit / T.resultats.length)}`);
  console.log(`  Grandir : 2e boutique ${pc(T.b2 / J)} · locaux voisins ${(T.locaux / J).toFixed(2)}/joueur · améliorations ${moy(T.amelios).toFixed(1)}/joueur · changent de gamme ${pc(T.gammeChange / J)}`);
  console.log(`  Coups : ${JSON.stringify(T.coups)} · imprévus pris ${(T.imprevus / J).toFixed(1)}/joueur`);
  console.log(`  Prix choisi dans la bande (0 = bas, 1 = haut) : ${hist(T.posPrix, [.1, .4, .6, .9, 9])}`);
  console.log(`  Remplissage : ${hist(T.remplissage, [.7, .8, .9, .97, 1.01])} · note médiane ${med(T.notes).toFixed(2)} (min ${Math.min(...T.notes).toFixed(1)}, max ${Math.max(...T.notes).toFixed(1)})`);
  console.log(`  Clients servis / base du secteur : médiane ${med(T.clientsBase).toFixed(2)} · résultat annuel médian ${kE(med(T.resultats))}`);
}

const quoi = process.argv[4] || "tout";
const t0 = Date.now();
if (quoi === "tout" || quoi === "analyse") for (const n of [2, 3, 4]) analyse("tous-experts-" + n, n);
if (quoi === "tout" || quoi === "skill") {
  campagne("Échelle de niveau à 4", [["expert", "bon", "normal", "passif"]]);
  campagne("Bon contre moyens", [["bon", "normal", "normal", "normal"]]);
  campagne("Échelle à 3", [["bon", "normal", "passif"]]);
  campagne("Échelle à 2", [["expert", "bon"]]);
  campagne("Duel moyen", [["bon", "normal"]]);
}
if (quoi === "tout" || quoi === "dominance") {
  campagne("Gammes forcées contre expert libre", [["expert", "expertChic", "expertClassique", "expertPetitPrix"]]);
  campagne("Style de jeu", [["agressif", "pacifique", "emprunteur", "prudent"]]);
}
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
