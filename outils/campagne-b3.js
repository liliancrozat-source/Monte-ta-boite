// Calibre la campagne en bêta 3 : chaque niveau joué N fois par un « humain » automatique (joueur moyen ou bon joueur, en alternance).
// node outils/campagne-b3.js [parties=40] [niveau]
const R = require("../serveur/jeu/deroule");
const B = require("../serveur/jeu/bots");
const M = require("../serveur/jeu/moteur");
const BOTS3 = require("../serveur/jeu/beta3/bots");
const CAMP = require("../serveur/jeu/campagne");
const N = +process.argv[2] || 40, SEUL = +process.argv[3] || 0;
const STRATS = (process.env.STRATS || "normal,bon").split(",");

function jouer(niv, graine, i) {
  const strat = STRATS[i % STRATS.length];
  let now = 1e12;
  const parts = [{ id: "0", nom: "Moi" }].concat(niv.bots.map((_, k) => ({ id: String(k + 1), nom: "Bot" + k, bot: true })));
  const etat = R.demarrer(graine, parts, { campagne: niv.n }, now);
  const moi = etat.joueurs["0"];
  for (let k = 0; k < 8000 && etat.deroule.phase !== "fin"; k++) {
    const reveil = R.avancer(etat, now);
    const v = R.vue(etat, "0", now), ph = v.phase;
    try {
      if (ph === "secteur" && !v.moi.secteur) R.agir(etat, "0", "secteur", { secteur: v.secteurs[i % v.secteurs.length].id }, now);
      else if (ph === "local" && v.monChoix === undefined) {
        const id = etat.reve != null && etat.locaux[etat.reve] && M.compatible(etat.locaux[etat.reve], moi.secteur) ? etat.reve : B.choisirLocal(etat, moi, etat.locaux);
        R.agir(etat, "0", "local", { local: id }, now);
      } else if (ph === "enchere" && v.enchere.actifs.includes("0") && v.enchere.leader !== "0") {
        const lim = B.limiteEnchere(etat, moi, etat.locaux[v.enchere.local]) * (etat.reve === v.enchere.local ? 1.4 : 1);
        R.agir(etat, "0", v.enchere.prix + v.enchere.pas <= Math.min(lim, v.enchere.plafond) ? "monter" : "lacher", {}, now);
      } else if (ph === "repli" && !v.moi.local) {
        const libres = etat.locaux.filter((l) => !v.locaux[l.id].pris);
        R.agir(etat, "0", "repli", { local: B.choisirLocal(etat, moi, libres) }, now);
      } else if ((ph === "revelation" || ph === "bilan") && !v.joueurs[0].pret) R.agir(etat, "0", "pret", {}, now);
      else if (ph === "annee" && !(v.mesDecisions && v.mesDecisions.valide)) {
        const j = etat.b3.joueurs.find((x) => x.id === "0");
        const d = BOTS3.decider(etat.b3, j, strat);
        if (etat.b3.gammeImposee && d.gamme !== etat.b3.gammeImposee) { const s = require("../serveur/jeu/donnees").SECTEURS[j.secteur].bandes[etat.b3.gammeImposee]; d.gamme = etat.b3.gammeImposee; d.prix = (s[0] + s[1]) / 2; }
        R.agir(etat, "0", "decisions", { ...d, valide: true }, now);
      } else now = Math.max(now + 200, Math.min(reveil || now + 1000, now + 5000));
    } catch (e) { if (!(e instanceof R.ErreurAction)) throw e; now += 500; }
  }
  return { ...CAMP.etoilesDe(etat, "0"), rang: etat.historique.at(-1).classement.indexOf("0") + 1, strat };
}
const pc = (x) => String(Math.round(100 * x / N)).padStart(3) + "%";
for (const niv of CAMP.NIVEAUX) {
  if (SEUL && niv.n !== SEUL) continue;
  const tot = [0, 0, 0], mes = [], rangs = [], parStrat = {};
  for (let i = 0; i < N; i++) {
    const r = jouer(niv, "c3-" + niv.n + "-" + i, i);
    r.faites.forEach((x, k) => (tot[k] += x));
    (parStrat[r.strat] = parStrat[r.strat] || []).push(r.faites[0] ? 1 : 0);
    if (r.mesure != null) mes.push(r.mesure);
    rangs.push(r.rang);
  }
  mes.sort((a, b) => a - b);
  const q = (p) => mes.length ? Math.round(mes[Math.floor(p * (mes.length - 1))]) : "-";
  console.log(`N${niv.n} ${niv.titre.padEnd(22)} ★1 ${pc(tot[0])} ★2 ${pc(tot[1])} ★3 ${pc(tot[2])} | ★1 par joueur ${Object.entries(parStrat).map(([k, v]) => k + " " + Math.round(100 * v.reduce((a, b) => a + b) / v.length) + "%").join(" ")} | rang ${(rangs.reduce((a, b) => a + b, 0) / N).toFixed(1)} | mesure p15 ${q(.15)} p30 ${q(.3)} p50 ${q(.5)} p70 ${q(.7)} p85 ${q(.85)} p92 ${q(.92)}`);
}
