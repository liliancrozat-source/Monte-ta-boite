// Profil : photo, couleur, pseudo, et les statistiques tirées des parties terminées.
"use strict";
const express = require("express");
const cookieParser = require("cookie-parser");
const { q } = require("./db");
const { identifier, exigerConnexion, verifierPseudo } = require("./comptes");

const action = (fn) => async (req, res, next) => {
  try { await fn(req, res); }
  catch (e) { if (e.statut) return res.status(e.statut).json({ erreur: e.message }); next(e); }
};
const erreur = (statut, message) => Object.assign(new Error(message), { statut });

// La photo arrive déjà recadrée et réduite par l'appli (256 × 256 en JPEG) : on vérifie seulement que c'en est une.
function routePhoto(app) {
  app.post("/api/moi/photo", cookieParser(), express.json({ limit: "300kb" }), identifier, exigerConnexion, action(async (req, res) => {
    const data = String((req.body || {}).data || "").replace(/^data:image\/jpeg;base64,/, "");
    const octets = Buffer.from(data, "base64");
    if (octets.length < 200 || octets.length > 200 * 1024 || octets[0] !== 0xff || octets[1] !== 0xd8) throw erreur(400, "Cette image n'est pas valable. Essaie avec une autre photo.");
    const r = await q("update joueurs set photo = $2, photo_v = photo_v + 1 where id = $1 returning photo_v", [req.joueur.id, octets]);
    res.json({ photoV: r.rows[0].photo_v });
  }));
}

function routes() {
  const r = express.Router();
  r.use(["/moi/photo", "/moi/couleur", "/moi/pseudo", "/moi/profil", "/photo"], exigerConnexion);

  r.delete("/moi/photo", action(async (req, res) => {
    await q("update joueurs set photo = null, photo_v = 0 where id = $1", [req.joueur.id]);
    res.json({ photoV: 0 });
  }));
  // Les photos ne sont visibles qu'aux joueurs connectés ; la version dans l'adresse permet de les garder en cache
  r.get("/photo/:id", action(async (req, res) => {
    const p = (await q("select photo from joueurs where id = $1", [String(req.params.id).replace(/\D/g, "") || 0])).rows[0];
    if (!p || !p.photo) throw erreur(404, "Pas de photo.");
    res.set("Content-Type", "image/jpeg");
    res.set("Cache-Control", "private, max-age=31536000, immutable");
    res.send(p.photo);
  }));
  r.post("/moi/couleur", action(async (req, res) => {
    const c = parseInt((req.body || {}).couleur, 10);
    if (!(c >= 0 && c < 8)) throw erreur(400, "Couleur inconnue.");
    await q("update joueurs set couleur = $2 where id = $1", [req.joueur.id, c]);
    res.json({ couleur: c });
  }));
  r.post("/moi/pseudo", action(async (req, res) => {
    const p = String((req.body || {}).pseudo || "").trim();
    const pb = verifierPseudo(p);
    if (pb) throw erreur(400, pb);
    try { await q("update joueurs set pseudo = $2 where id = $1", [req.joueur.id, p]); }
    catch (e) { if (e.code === "23505") throw erreur(409, "Ce pseudo est déjà pris."); throw e; }
    res.json({ pseudo: p });
  }));

  r.get("/moi/profil", action(async (req, res) => {
    const moi = req.joueur.id;
    const j = (await q("select elo, classees, victoires_classees from joueurs where id = $1", [moi])).rows[0];
    const rangMondial = j.classees > 0 ? Number((await q("select count(*) n from joueurs where classees > 0 and (elo > $1 or (elo = $1 and id < $2))", [j.elo, moi])).rows[0].n) + 1 : null;
    const resumes = (await q(`select pa.resume, p.code, p.maj_le from participants pa join parties p on p.id = pa.partie_id
      where pa.joueur_id = $1 and p.etat = 'terminee' and pa.resume is not null and pa.dernier_an >= 3 order by p.maj_le desc limit 200`, [moi])).rows;
    const parties = Number((await q(`select count(*) n from participants pa join parties p on p.id = pa.partie_id
      where pa.joueur_id = $1 and p.etat = 'terminee' and pa.dernier_an >= 3`, [moi])).rows[0].n);
    const parSecteur = {};
    for (const x of resumes) if (x.resume.secteur) parSecteur[x.resume.secteur] = (parSecteur[x.resume.secteur] || 0) + 1;
    const fetiche = Object.entries(parSecteur).sort((a, b) => b[1] - a[1])[0];
    const meilleure = resumes.map((x) => x.resume).filter((x) => x.tresoNette != null).sort((a, b) => b.tresoNette - a.tresoNette)[0];
    const etoiles = Number((await q("select coalesce(sum(etoiles), 0) n from campagne where joueur_id = $1", [moi])).rows[0].n);
    res.json({
      elo: j.elo, classees: j.classees, victoiresClassees: j.victoires_classees, rangMondial, parties, etoiles,
      fetiche: fetiche ? { secteur: fetiche[0], n: fetiche[1] } : null,
      meilleure: meilleure ? { tresoNette: meilleure.tresoNette, enseigne: meilleure.enseigne, lieu: meilleure.lieu } : null,
      dernieres: resumes.slice(0, 3).map((x) => ({ code: x.code, finiLe: x.maj_le, ...x.resume })),
    });
  }));
  return r;
}

module.exports = { routes, routePhoto };
