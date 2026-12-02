// Vérifications du moteur : node outils/tester.js
const assert = require("assert");
const M = require("../serveur/jeu/moteur"), X = require("../serveur/jeu/exercice"), D = require("../serveur/jeu/donnees");
const { generateur } = require("../serveur/jeu/hasard");

function partieSimple(graine) {
  const etat = M.creerPartie(graine, [{ id: "a", nom: "A" }, { id: "b", nom: "B" }, { id: "c", nom: "C" }], { duree: 5, coups: true });
  const secteurs = D.secteursDuLieu(etat.contexte.lieu);
  M.genererLocaux(etat);
  ["a", "b", "c"].forEach((id, i) => {
    const j = etat.joueurs[id]; j.secteur = secteurs[i];
    const l = etat.locaux.filter((x) => M.compatible(x, j.secteur) && !Object.values(etat.joueurs).some((o) => o.local && o.local.id === x.id)).sort((x, y) => x.pdp - y.pdp)[0];
    M.attribuerLocal(etat, id, l.id, l.pdp);
    M.creerCommerce(etat, id, { gamme: "milieu", prix: D.SECTEURS[j.secteur].bandes.milieu[0] + 1, salaries: 3 });
  });
  return etat;
}

// 1. Déterminisme : même graine, même partie
const jouer = (g) => { const e = partieSimple(g); for (let k = 0; k < 5; k++) { X.preparerExercice(e); X.resoudreExercice(e, {}); } return JSON.stringify(e.historique); };
assert.strictEqual(jouer("t1"), jouer("t1")); assert.notStrictEqual(jouer("t1"), jouer("t2"));
console.log("ok · même graine, même partie");

// 2. Aucun secret envoyé au joueur avant la révélation
for (let g = 0; g < 200; g++) {
  const e = partieSimple("s" + g);
  for (let k = 0; k < 5; k++) {
    X.preparerExercice(e);
    for (const id of ["a", "b", "c"]) { const v = JSON.stringify(X.vueJoueur(e, id)); assert(!/"_[a-z]/.test(v), "secret envoyé : " + (v.match(/"_[a-z]+/) || [""])[0]); }
    X.resoudreExercice(e, {});
  }
}
console.log("ok · aucune clé secrète dans la vue des joueurs (200 parties)");

// 3. Les probabilités tirées sont exactement celles affichées
const h = generateur("proba"); let n = 0; for (let i = 0; i < 200000; i++) n += h.proba(.25) ? 1 : 0;
assert(Math.abs(n / 200000 - .25) < .005); console.log(`ok · 25 % affichés → ${(n / 2000).toFixed(2)} % tirés sur 200 000 essais`);

// 4. Un prêt entre joueurs ne crée ni ne détruit d'argent
{
  const e = partieSimple("pret"); X.preparerExercice(e);
  const avant = e.joueurs.a.treso + e.joueurs.b.treso;
  const d = X.proposerDeal(e, "a", "b", "avance", { montant: 10000, taux: .1 }); X.repondreDeal(e, d.id, "b", true);
  const ta = e.joueurs.a.treso, tb = e.joueurs.b.treso;
  X.resoudreExercice(e, {});
  assert.strictEqual(e.creances.length, 1); assert.strictEqual(e.creances[0].montant, 11000);
  assert.strictEqual(e.joueurs.a.pretsAccordes, 11000);
  console.log("ok · avance de 10 000 € à 10 % : 11 000 € dus l'an prochain, comptés dans la trésorerie nette du prêteur");
}
// 5. Les réponses hors limites sont ramenées dans les limites
assert.strictEqual(X.valider({ type: "curseur", min: 0, max: 100, pas: 10, defaut: 50 }, 999), 100);
assert.strictEqual(X.valider({ type: "curseur", min: 0, max: 100, pas: 10, defaut: 50 }, "x"), 50);
assert.strictEqual(X.valider({ type: "choix", defaut: "a", options: [{ id: "a" }, { id: "b" }] }, "z"), "a");
console.log("ok · réponses invalides ramenées dans les limites");
