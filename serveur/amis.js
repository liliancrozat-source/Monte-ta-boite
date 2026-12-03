// Amis et classements : demandes d'amis, liste, et les trois classements (mondial, amis, campagne).
"use strict";
const express = require("express");
const { q } = require("./db");
const { exigerConnexion } = require("./comptes");

class ErreurAmis extends Error { constructor(statut, message) { super(message); this.statut = statut; } }
const action = (fn) => async (req, res, next) => {
  try { await fn(req, res); }
  catch (e) { if (e instanceof ErreurAmis) return res.status(e.statut).json({ erreur: e.message }); next(e); }
};
const joueurPublic = (j) => ({ id: String(j.id), pseudo: j.pseudo, couleur: j.couleur, elo: j.elo, classees: j.classees, delta: j.dernier_delta, vuLe: j.vu_le, photoV: j.photo_v || 0 });
// mes amis (statut ami, dans un sens ou dans l'autre)
const AMIS = `select j.id, j.pseudo, j.couleur, j.elo, j.classees, j.dernier_delta, j.vu_le, j.photo_v from amis x
  join joueurs j on j.id = case when x.de = $1 then x.a else x.de end where (x.de = $1 or x.a = $1) and x.statut = 'ami'`;

async function ajouter(moi, pseudo) {
  const cible = (await q("select id, pseudo from joueurs where lower(pseudo) = lower($1)", [String(pseudo || "").trim().slice(0, 40)])).rows[0];
  if (!cible) throw new ErreurAmis(404, "Aucun joueur avec ce pseudo.");
  if (String(cible.id) === String(moi)) throw new ErreurAmis(400, "Tu ne peux pas t'ajouter toi-même.");
  const deja = (await q("select de, a, statut from amis where (de = $1 and a = $2) or (de = $2 and a = $1)", [moi, cible.id])).rows[0];
  if (deja && deja.statut === "ami") return { statut: "ami", pseudo: cible.pseudo };
  // il m'avait déjà demandé : on devient amis tout de suite
  if (deja && String(deja.de) === String(cible.id)) { await q("update amis set statut = 'ami' where de = $1 and a = $2", [cible.id, moi]); return { statut: "ami", pseudo: cible.pseudo }; }
  if (!deja) {
    await q("insert into amis (de, a) values ($1, $2) on conflict do nothing", [moi, cible.id]);
    const p = (await q("select pseudo from joueurs where id = $1", [moi])).rows[0].pseudo;
    require("./notifs").envoyer(cible.id, { titre: "Nouvelle demande d'ami", texte: p + " veut t'ajouter en ami sur Monte ta boîte.", lien: "/#/classement", tag: "ami-" + moi }).catch(() => {});
  }
  return { statut: "demande", pseudo: cible.pseudo };
}

function routes() {
  const r = express.Router();
  r.use(["/amis", "/classement"], exigerConnexion);

  r.get("/amis", action(async (req, res) => {
    const moi = req.joueur.id;
    const amis = (await q(AMIS + " order by j.vu_le desc nulls last", [moi])).rows.map(joueurPublic);
    const recues = (await q("select j.id, j.pseudo, j.couleur, j.elo, j.classees, j.dernier_delta, j.vu_le, j.photo_v from amis x join joueurs j on j.id = x.de where x.a = $1 and x.statut = 'demande' order by x.cree_le desc", [moi])).rows.map(joueurPublic);
    const envoyees = (await q("select j.id, j.pseudo, j.couleur, j.elo, j.classees, j.dernier_delta, j.vu_le, j.photo_v from amis x join joueurs j on j.id = x.a where x.de = $1 and x.statut = 'demande' order by x.cree_le desc", [moi])).rows.map(joueurPublic);
    res.json({ amis, recues, envoyees });
  }));
  r.post("/amis", action(async (req, res) => res.json(await ajouter(req.joueur.id, (req.body || {}).pseudo))));
  r.post("/amis/:id/accepter", action(async (req, res) => {
    const n = (await q("update amis set statut = 'ami' where de = $1 and a = $2 and statut = 'demande'", [req.params.id, req.joueur.id])).rowCount;
    if (!n) throw new ErreurAmis(404, "Cette demande n'existe plus.");
    res.json({ ok: true });
  }));
  r.post("/amis/:id/refuser", action(async (req, res) => {
    await q("delete from amis where de = $1 and a = $2 and statut = 'demande'", [req.params.id, req.joueur.id]);
    res.json({ ok: true });
  }));
  r.delete("/amis/:id", action(async (req, res) => {
    await q("delete from amis where (de = $1 and a = $2) or (de = $2 and a = $1)", [req.params.id, req.joueur.id]);
    res.json({ ok: true });
  }));

  r.get("/classement", action(async (req, res) => {
    const moi = req.joueur.id;
    const m = (await q("select id, pseudo, couleur, elo, classees, dernier_delta, vu_le, photo_v from joueurs where id = $1", [moi])).rows[0];
    // mondial : les joueurs qui ont au moins une partie classée
    const mondial = (await q("select id, pseudo, couleur, elo, classees, dernier_delta, vu_le, photo_v from joueurs where classees > 0 order by elo desc, id limit 50")).rows.map(joueurPublic);
    const rangMondial = m.classees > 0 ? Number((await q("select count(*) n from joueurs where classees > 0 and (elo > $1 or (elo = $1 and id < $2))", [m.elo, moi])).rows[0].n) + 1 : null;
    const amisLignes = (await q(AMIS, [moi])).rows.concat([m]);
    const amis = amisLignes.map(joueurPublic).sort((a, b) => b.elo - a.elo);
    const ids = amisLignes.map((x) => x.id);
    const camp = (await q("select joueur_id, max(niveau) filter (where etoiles > 0) niveau, coalesce(sum(etoiles), 0) etoiles from campagne where joueur_id = any($1::bigint[]) group by joueur_id", [ids])).rows;
    const parJ = Object.fromEntries(camp.map((c) => [String(c.joueur_id), c]));
    const campagne = amisLignes.map((x) => { const c = parJ[String(x.id)] || {}; return { ...joueurPublic(x), niveau: (Number(c.niveau) || 0) + 1, etoiles: Number(c.etoiles) || 0 }; })
      .sort((a, b) => b.niveau - a.niveau || b.etoiles - a.etoiles);
    res.json({ moi: { ...joueurPublic(m), rangMondial, rangAmis: amis.findIndex((x) => x.id === String(moi)) + 1 }, mondial, amis, campagne });
  }));
  return r;
}

module.exports = { routes, ajouter };
