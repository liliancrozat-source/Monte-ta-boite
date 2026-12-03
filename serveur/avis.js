// Avis et bugs envoyés depuis l'appli pendant la bêta. Seul le compte admin peut les lire dans l'appli.
"use strict";
const express = require("express");
const { q } = require("./db");
const { exigerConnexion } = require("./comptes");

// L'admin : le compte « lilian_crzt », retenu par son numéro interne la première fois qu'on le trouve
// (il reste admin même s'il change de pseudo ensuite).
const PSEUDO_ADMIN = "lilian_crzt";
async function estAdmin(id) {
  let a = (await q("select valeur from config where cle = 'admin_id'")).rows[0];
  if (!a) {
    const j = (await q("select id from joueurs where lower(pseudo) = lower($1)", [PSEUDO_ADMIN])).rows[0];
    if (!j) return false;
    await q("insert into config (cle, valeur) values ('admin_id', $1) on conflict (cle) do nothing", [String(j.id)]);
    a = (await q("select valeur from config where cle = 'admin_id'")).rows[0];
  }
  return a.valeur === String(id);
}

function routes() {
  const r = express.Router();
  r.use("/avis", exigerConnexion);
  r.post("/avis", async (req, res, next) => {
    try {
      const b = req.body || {};
      const texte = String(b.texte || "").trim().slice(0, 2000);
      if (texte.length < 3) return res.status(400).json({ erreur: "Écris quelques mots." });
      const type = ["bug", "idee", "avis"].includes(b.type) ? b.type : "avis";
      const recents = Number((await q("select count(*) n from avis where joueur_id = $1 and cree_le > now() - interval '1 hour'", [req.joueur.id])).rows[0].n);
      if (recents >= 10) return res.status(429).json({ erreur: "Tu as déjà envoyé beaucoup de messages. Réessaie un peu plus tard." });
      await q("insert into avis (joueur_id, type, texte, page, appareil) values ($1, $2, $3, $4, $5)",
        [req.joueur.id, type, texte, String(b.page || "").slice(0, 80), String(req.headers["user-agent"] || "").slice(0, 200)]);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  r.get("/avis", async (req, res, next) => {
    try {
      if (!(await estAdmin(req.joueur.id))) return res.json({ admin: false });
      const l = (await q(`select a.id, a.type, a.texte, a.page, a.appareil, a.cree_le, j.pseudo from avis a join joueurs j on j.id = a.joueur_id order by a.id desc limit 200`)).rows;
      res.json({ admin: true, avis: l });
    } catch (e) { next(e); }
  });
  return r;
}

module.exports = { routes, estAdmin };
