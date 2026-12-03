// Calibre les niveaux de campagne : joue chaque niveau N fois, le joueur étant remplacé par la logique d'un bot
// (style donné en argument), et affiche le taux de réussite de chaque étoile.
// node outils/campagne.js [parties=40] [style=opportuniste] [niveau]
const R = require("../serveur/jeu/deroule");
const B = require("../serveur/jeu/bots");
const M = require("../serveur/jeu/moteur");
const D = require("../serveur/jeu/donnees");
const CAMP = require("../serveur/jeu/campagne");

const N = +process.argv[2] || 40, MODE = process.argv[3] || "mix", SEUL = +process.argv[4] || 0;
// mix : chaque partie jouée par un style différent (soigneux, opportuniste, ambitieux), pour imiter des joueurs variés
let QUALITE = MODE === "qualite", STYLE = QUALITE ? "prudent" : MODE;
const MIX = [["qualite", "prudent"], ["opportuniste", "opportuniste"], ["ambitieux", "ambitieux"]];

function jouer(niv, graine, i) {
  if (MODE === "mix") { QUALITE = MIX[i % 3][0] === "qualite"; STYLE = MIX[i % 3][1]; }
  let now = 1e12;
  const parts = [{ id: "0", nom: "Moi" }].concat(niv.bots.map((_, k) => ({ id: String(k + 1), nom: "Bot" + k, bot: true })));
  const etat = R.demarrer(graine, parts, { campagne: niv.n }, now);
  const moi = etat.joueurs["0"];
  moi.perso = { style: STYLE, second: STYLE, intensite: .6 };
  for (let k = 0; k < 8000 && etat.deroule.phase !== "fin"; k++) {
    const reveil = R.avancer(etat, now);
    const v = R.vue(etat, "0", now), ph = v.phase;
    try {
      if (ph === "secteur" && !v.moi.secteur) {
        const s = v.secteurs.map((x) => x.id).sort((a, b) => (etat.contexte.gouts[b] || 1) - (etat.contexte.gouts[a] || 1))[0];
        R.agir(etat, "0", "secteur", { secteur: s }, now);
      } else if (ph === "local" && v.monChoix === undefined) {
        const id = etat.reve != null && etat.locaux[etat.reve] && M.compatible(etat.locaux[etat.reve], moi.secteur) ? etat.reve : B.choisirLocal(etat, moi, etat.locaux);
        R.agir(etat, "0", "local", { local: id }, now);
      } else if (ph === "enchere" && v.enchere.actifs.includes("0") && v.enchere.leader !== "0") {
        const lim = B.limiteEnchere(etat, moi, etat.locaux[v.enchere.local]) * (etat.reve === v.enchere.local ? 1.4 : 1);
        R.agir(etat, "0", v.enchere.prix + v.enchere.pas <= Math.min(lim, v.enchere.plafond) ? "monter" : "lacher", {}, now);
      } else if (ph === "repli" && !v.moi.local) {
        const libres = etat.locaux.filter((l) => !v.locaux[l.id].pris);
        R.agir(etat, "0", "repli", { local: B.choisirLocal(etat, moi, libres) }, now);
      } else if ((ph === "revelation" || ph === "bilan") && !v.joueurs[0].pret) R.agir(etat, "0", "pret", {}, now);
      else if (ph === "creation" && !v.maCreation) {
        const c = B.creation(etat, moi);
        if (niv.gamme && c.gamme !== niv.gamme) { moi.gamme = niv.gamme; moi.prix = D.SECTEURS[moi.secteur].bandes[niv.gamme][0]; Object.assign(c, B.creation(etat, Object.assign(moi, {})), { gamme: niv.gamme }); }
        R.agir(etat, "0", "creation", c, now);
      } else if (ph === "annee" && !(v.mesDecisions && v.mesDecisions.valide)) {
        const d = B.decisionsAnnee(etat, moi);
        if (QUALITE) {
          // joueur qui soigne ses clients : assez de monde pour ne refuser personne, actions qui montent la note
          const max = M.maxSalaries(moi);
          for (let n = 1; n <= max; n++) { const e = M.estimer(etat, moi, { prix: d.prix, salaries: n }); d.salaries = n; if (e.capacite >= e.demande * 1.15) break; }
          const bonnes = v.exercice.actions.filter((a) => ["formation", "anniversaire", "avis", "reconquete"].includes(a.id) && a.cout <= moi.treso);
          if (bonnes.length) d.action = bonnes[0].id;
        }
        if (niv.n === 8 && v.contexte.coups && !d.coup && etat.annee >= 1 && Math.random() < .5) d.coup = { type: "avis", cible: "1" };
        R.agir(etat, "0", "decisions", d, now);
      } else now = Math.max(now + 200, Math.min(reveil || now + 1000, now + 5000));
    } catch (e) { if (!(e instanceof R.ErreurAction)) throw e; now += 500; }
  }
  return { ...CAMP.etoilesDe(etat, "0"), rang: etat.historique.at(-1).classement.indexOf("0") + 1, faill: moi.faillites, secteur: moi.secteur, treso: moi.treso, note: moi.note };
}

for (const niv of CAMP.NIVEAUX) {
  if (SEUL && niv.n !== SEUL) continue;
  const tot = [0, 0, 0], mes = [], rangs = []; let trois = 0;
  for (let i = 0; i < N; i++) {
    const r = jouer(niv, "cal-" + niv.n + "-" + i, i);
    r.faites.forEach((x, k) => (tot[k] += x)); if (r.faites.every(Boolean)) trois++;
    if (r.mesure != null) mes.push(r.mesure);
    rangs.push(r.rang);
  }
  mes.sort((a, b) => a - b);
  const q = (p) => mes.length ? +mes[Math.floor(p * (mes.length - 1))].toFixed(2) : "-";
  if (mes.length) console.log("   mesure : p15 " + q(.15) + " p30 " + q(.3) + " p40 " + q(.4) + " p50 " + q(.5) + " p60 " + q(.6) + " p70 " + q(.7) + " p85 " + q(.85) + " p92 " + q(.92));
  console.log(`N${niv.n} ${niv.titre.padEnd(24)} ★1 ${pc(tot[0])} ★2 ${pc(tot[1])} ★3 ${pc(tot[2])} | 3★ d'un coup ${pc(trois)} | rang moy ${(rangs.reduce((a, b) => a + b, 0) / N).toFixed(1)} | mesure ★3 p25 ${q(.25)} p50 ${q(.5)} p75 ${q(.75)} p90 ${q(.9)}`);
}
function pc(x) { return String(Math.round(100 * x / N)).padStart(3) + "%"; }
