// Joue une partie complète en accéléré : 1 humain (réponses automatiques) et 3 bots.
const R = require("../serveur/jeu/deroule");
const graine = process.argv[2] || "essai";
let now = 1e12;
const etat = R.demarrer(graine, [{ id: "0", nom: "Lilian" }, { id: "1", nom: "Gérard", bot: true }, { id: "2", nom: "Josiane", bot: true }, { id: "3", nom: "Kevin", bot: true }], { exercices: 5, coups: true }, now);
const vu = new Set(); let encheres = 0;
for (let k = 0; k < 5000 && etat.deroule.phase !== "fin"; k++) {
  const reveil = R.avancer(etat, now);
  const v = R.vue(etat, "0", now), ph = v.phase;
  if (!vu.has(ph + v.annee)) { vu.add(ph + v.annee); }
  try {
    if (ph === "secteur" && !v.moi.secteur) R.agir(etat, "0", "secteur", { secteur: "bar" }, now);
    else if (ph === "local" && v.monChoix === undefined) { const l = v.locaux.filter((x) => x.compatible).sort((a, b) => b.pdp - a.pdp)[0]; R.agir(etat, "0", "local", { local: l.id }, now); }
    else if (ph === "enchere" && v.enchere.actifs.includes("0") && v.enchere.leader !== "0") { encheres++; R.agir(etat, "0", v.enchere.prix + v.enchere.pas < v.enchere.plafond * .5 ? "monter" : "lacher", {}, now); }
    else if (ph === "repli" && !v.moi.local) { const l = v.locaux.find((x) => !x.pris && x.compatible) || v.locaux.find((x) => !x.pris); R.agir(etat, "0", "repli", { local: l.id }, now); }
    else if ((ph === "revelation" || ph === "bilan") && !v.joueurs[0].pret) R.agir(etat, "0", "pret", {}, now);
    else if (ph === "creation" && !v.maCreation) { const g = v.estimations.gammes.milieu; R.agir(etat, "0", "creation", { enseigne: "Le Comptoir", gamme: "milieu", prix: g.bande[0] + 2, salaries: 4 }, now); }
    else if (ph === "annee" && !(v.mesDecisions && v.mesDecisions.valide)) {
      if (v.annee === 1) R.agir(etat, "0", "deal", { a: "1", type: "avance", montant: 5000, taux: .05 }, now);
      R.agir(etat, "0", "decisions", { prix: v.moi.prix, salaries: v.moi.salaries, action: v.exercice.actions[1].id, moment: v.exercice.moment.controle.defaut, affaire: v.exercice.affaire ? v.exercice.affaire.controle.defaut : undefined }, now);
    }
    else now = Math.max(now + 200, Math.min(reveil || now + 1000, now + 5000));
  } catch (e) { if (!(e instanceof R.ErreurAction)) throw e; console.log("refus :", e.message); now += 500; }
}
const v = R.vue(etat, "0", now);
console.log("phase finale :", v.phase, "· années :", v.annee, "· enchères jouées :", encheres);
console.log("classement :", v.bilan.classement.map((c) => `${c.nom} (${c.enseigne}, ${c.secteur}) ${Math.round(c.score)}`).join(" | "));
console.log("titres :", JSON.stringify(v.fin.titres));
console.log("taille de l'état sauvegardé :", (JSON.stringify(etat).length / 1024).toFixed(1), "Ko");
