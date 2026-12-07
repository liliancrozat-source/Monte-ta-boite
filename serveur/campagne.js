// Campagne solo : progression du joueur et lancement d'un niveau.
"use strict";
const express = require("express");
const { q } = require("./db");
const { exigerConnexion } = require("./comptes");
const CAMP = require("./jeu/campagne");

const action = (fn) => async (req, res, next) => {
  try { await fn(req, res); }
  catch (e) { if (e.statut) return res.status(e.statut).json({ erreur: e.message }); next(e); }
};
const erreur = (statut, message) => Object.assign(new Error(message), { statut });

// Un niveau s'ouvre quand le précédent est fini sans faillite (au moins 1 étoile)
// un niveau s'ouvre quand le précédent a au moins 1 étoile ; le chapitre 2 demande en plus 15 étoiles au chapitre 1
const etoilesChap1 = (progres) => Object.entries(progres).filter(([n]) => +n <= 10).reduce((s, [, p]) => s + p.etoiles, 0);
const ouvert = (n, progres) => n === 1 || ((progres[n - 1] && progres[n - 1].etoiles > 0) && (n !== 11 || etoilesChap1(progres) >= CAMP.SEUIL_CHAPITRE_2));

async function progresDe(joueurId) {
  const rows = (await q("select niveau, etoiles, detail from campagne where joueur_id = $1", [joueurId])).rows;
  return Object.fromEntries(rows.map((x) => [x.niveau, { etoiles: x.etoiles, faites: (x.detail || {}).faites || [x.etoiles > 0, x.etoiles > 1, x.etoiles > 2], record: (x.detail || {}).record ?? null }]));
}
// Parties de campagne encore en cours, par niveau
async function enCours(joueurId) {
  const rows = (await q(`select p.code, (p.reglages->>'campagne')::int niveau from parties p join participants pa on pa.partie_id = p.id and pa.joueur_id = $1
    where p.etat = 'en_cours' and p.reglages ? 'campagne' order by p.id desc`, [joueurId])).rows;
  const r = {}; for (const x of rows) if (!r[x.niveau]) r[x.niveau] = x.code;
  return r;
}

function routes() {
  const r = express.Router();
  r.use("/campagne", exigerConnexion);

  r.get("/campagne", action(async (req, res) => {
    const progres = await progresDe(req.joueur.id);
    const admin = await require("./avis").estAdmin(req.joueur.id).catch(() => false);
    res.json({ niveaux: CAMP.NIVEAUX.map(CAMP.publicNiveau), progres, enCours: await enCours(req.joueur.id), seuilChapitre2: CAMP.SEUIL_CHAPITRE_2, admin });
  }));

  // Jouer un niveau : reprend la partie en cours de ce niveau s'il y en a une, sinon en lance une nouvelle.
  // nouvelle=1 : abandonne la partie en cours de ce niveau pour recommencer.
  r.post("/campagne/:n/jouer", action(async (req, res) => {
    const n = parseInt(req.params.n, 10), niv = CAMP.niveau(n);
    if (!niv) throw erreur(404, "Ce niveau n'existe pas.");
    const progres = await progresDe(req.joueur.id);
    // l'admin peut tester n'importe quel niveau
    if (!ouvert(n, progres) && !(await require("./avis").estAdmin(req.joueur.id).catch(() => false))) throw erreur(403, n === 11 && progres[10] && progres[10].etoiles > 0 ? "Il te faut " + CAMP.SEUIL_CHAPITRE_2 + " étoiles au chapitre 1 pour ouvrir le Vieux-Port." : "Finis d'abord le niveau " + (n - 1) + ".");
    const encours = (await enCours(req.joueur.id))[n];
    if (encours && !(req.body || {}).nouvelle) return res.json({ code: encours, reprise: true });
    if (encours) await require("./direct").agir(encours, req.joueur.id, "arreter", {}).catch(() => {});
    const P = require("./parties");
    const reglages = { duree: niv.duree === 3 ? "rapide" : "normale", exercices: niv.duree, maxJoueurs: niv.bots.length + 1, coups: !!niv.coups, region: "paris", difficulte: niv.difficulte, campagne: n };
    const code = await P.creerEtLancer(req.joueur.id, reglages, niv.bots.length);
    res.json({ code });
  }));
  return r;
}

module.exports = { routes };
