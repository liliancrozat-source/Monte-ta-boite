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

const sontAmis = async (a, b) => (await q("select 1 from amis where statut = 'ami' and ((de = $1 and a = $2) or (de = $2 and a = $1))", [a, b])).rows.length > 0;

// Statistiques d'un joueur, à partir de ses parties terminées
async function statsDe(id) {
  const j = (await q("select elo, classees, victoires_classees from joueurs where id = $1", [id])).rows[0];
  const rangMondial = j.classees > 0 ? Number((await q("select count(*) n from joueurs where classees > 0 and (elo > $1 or (elo = $1 and id < $2))", [j.elo, id])).rows[0].n) + 1 : null;
  const resumes = (await q(`select pa.resume, p.code, p.maj_le from participants pa join parties p on p.id = pa.partie_id
    where pa.joueur_id = $1 and p.etat = 'terminee' and pa.resume is not null and pa.dernier_an >= 3 order by p.maj_le desc limit 200`, [id])).rows;
  const parties = Number((await q(`select count(*) n from participants pa join parties p on p.id = pa.partie_id
    where pa.joueur_id = $1 and p.etat = 'terminee' and pa.dernier_an >= 3`, [id])).rows[0].n);
  const parSecteur = {};
  for (const x of resumes) if (x.resume.secteur) parSecteur[x.resume.secteur] = (parSecteur[x.resume.secteur] || 0) + 1;
  const fetiche = Object.entries(parSecteur).sort((a, b) => b[1] - a[1])[0];
  const meilleure = resumes.map((x) => x.resume).filter((x) => x.tresoNette != null).sort((a, b) => b.tresoNette - a.tresoNette)[0];
  // la courbe d'elo : en partant de l'elo actuel, on remonte les gains et pertes des dernières parties classées
  const deltas = resumes.map((x) => x.resume).filter((x) => x.classe && typeof x.elo === "number").slice(0, 12);
  const courbe = [j.elo]; for (const x of deltas) courbe.unshift(courbe[0] - x.elo);
  const etoiles = Number((await q("select coalesce(sum(etoiles), 0) n from campagne where joueur_id = $1", [id])).rows[0].n);
  return {
    elo: j.elo, classees: j.classees, victoiresClassees: j.victoires_classees, rangMondial, parties, etoiles,
    courbe: courbe.length > 1 ? courbe : null,
    fetiche: fetiche ? { secteur: fetiche[0], n: fetiche[1] } : null,
    meilleure: meilleure ? { tresoNette: meilleure.tresoNette, enseigne: meilleure.enseigne, lieu: meilleure.lieu } : null,
    dernieres: resumes.slice(0, 3).map((x) => ({ code: x.code, finiLe: x.maj_le, ...x.resume })),
  };
}

// Vos parties ensemble (allées au bout) : qui a fini devant l'autre
async function duels(moi, lui) {
  const l = (await q(`select p.code, p.maj_le, p.jeu->'historique'->-1->'classement' cl, p.jeu->>'duree' duree, (p.reglages->>'classe')::boolean classe, a.place pa, b.place pb, a.resume ra, b.resume rb
    from parties p join participants a on a.partie_id = p.id and a.joueur_id = $1 join participants b on b.partie_id = p.id and b.joueur_id = $2
    where p.etat = 'terminee' and not coalesce(p.jeu->'deroule' ? 'arretee', false) and p.jeu->'historique'->-1 is not null
    order by p.maj_le desc limit 100`, [moi, lui])).rows;
  // le résumé de fin de partie s'il existe, sinon le classement final de la partie
  const rangDe = (x, r, place) => r && r.rang ? r.rang : (x.cl || []).indexOf(String(place)) + 1;
  let moiDevant = 0, luiDevant = 0;
  const parties = l.map((x) => ({ ...x, rm: rangDe(x, x.ra, x.pa), rl: rangDe(x, x.rb, x.pb) })).filter((x) => x.rm > 0 && x.rl > 0);
  for (const x of parties) { if (x.rm < x.rl) moiDevant++; else if (x.rl < x.rm) luiDevant++; }
  return { total: parties.length, moi: moiDevant, lui: luiDevant,
    dernieres: parties.slice(0, 3).map((x) => ({ code: x.code, finiLe: x.maj_le, lieu: (x.ra && x.ra.lieu) || "", duree: Number((x.ra && x.ra.duree) || x.duree), classe: !!x.classe,
      moi: { rang: x.rm }, lui: { rang: x.rl } })) };
}

function routes() {
  const r = express.Router();
  r.use(["/moi/photo", "/moi/couleur", "/moi/pseudo", "/moi/profil", "/photo", "/joueurs"], exigerConnexion);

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

  r.get("/moi/profil", action(async (req, res) => res.json(await statsDe(req.joueur.id))));

  // Profil d'un ami (ou le sien) : ses stats, ses succès, et vos duels
  r.get("/joueurs/:id/profil", action(async (req, res) => {
    const moi = String(req.joueur.id), lui = String(req.params.id).replace(/\D/g, "");
    if (!lui) throw erreur(404, "Joueur introuvable.");
    if (lui !== moi && !(await sontAmis(moi, lui))) throw erreur(403, "Tu ne peux voir que le profil de tes amis.");
    const j = (await q("select id, pseudo, couleur, cree_le, photo_v, vu_le from joueurs where id = $1", [lui])).rows[0];
    if (!j) throw erreur(404, "Joueur introuvable.");
    const succes = (await require("./succes").verifier(lui)).liste;
    res.json({ joueur: { id: String(j.id), pseudo: j.pseudo, couleur: j.couleur, creeLe: j.cree_le, photoV: j.photo_v || 0, vuLe: j.vu_le },
      ...(await statsDe(lui)), succes, duels: lui === moi ? null : await duels(moi, lui) });
  }));
  // Aperçu d'un joueur qui n'est pas (encore) ton ami : de quoi décider de l'ajouter
  r.get("/joueurs/:id/apercu", action(async (req, res) => {
    const moi = String(req.joueur.id), lui = String(req.params.id).replace(/\D/g, "");
    const j = (await q("select id, pseudo, couleur, elo, classees from joueurs where id = $1", [lui || 0])).rows[0];
    if (!j) throw erreur(404, "Joueur introuvable.");
    const x = (await q("select de, statut from amis where (de = $1 and a = $2) or (de = $2 and a = $1)", [moi, lui])).rows[0];
    const statut = !x ? null : x.statut === "ami" ? "ami" : String(x.de) === moi ? "envoyee" : "recue";
    res.json({ id: String(j.id), pseudo: j.pseudo, couleur: j.couleur, elo: j.elo, classees: j.classees, statut });
  }));
  return r;
}

module.exports = { routes, routePhoto };
