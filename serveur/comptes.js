// Comptes joueurs : inscription, connexion, déconnexion, profil.
// Le mot de passe n'est jamais stocké : seulement son empreinte (bcrypt).
// La session est un jeton aléatoire gardé dans un cookie ; la base n'en garde que l'empreinte.
"use strict";
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const express = require("express");
const { q } = require("./db");

const COOKIE = "mtb_session";
const DUREE_SESSION_J = 180;
const NB_COULEURS = 8;

const empreinte = (jeton) => crypto.createHash("sha256").update(jeton).digest("hex");

// Pseudo : 3 à 16 caractères, lettres (accents compris), chiffres, tiret, tiret bas, point.
function verifierPseudo(p) {
  if (typeof p !== "string") return "Choisis un pseudo.";
  p = p.trim();
  if (p.length < 3) return "Ton pseudo doit faire au moins 3 caractères.";
  if (p.length > 16) return "Ton pseudo doit faire 16 caractères au maximum.";
  if (!/^[\p{L}\p{N}_.-]+$/u.test(p)) return "Lettres, chiffres, tiret, point ou tiret bas uniquement, sans espace.";
  return null;
}
function verifierMdp(m) {
  if (typeof m !== "string" || m.length < 6) return "Ton mot de passe doit faire au moins 6 caractères.";
  if (m.length > 100) return "Ton mot de passe est trop long.";
  return null;
}

// Freine les essais de mot de passe à la chaîne : 10 échecs en 15 minutes par adresse et par pseudo.
const essais = new Map();
function trop(cle) {
  const maintenant = Date.now(), e = essais.get(cle);
  if (!e || maintenant - e.debut > 15 * 60e3) return false;
  return e.n >= 10;
}
function echec(cle) {
  const maintenant = Date.now(), e = essais.get(cle);
  if (!e || maintenant - e.debut > 15 * 60e3) essais.set(cle, { debut: maintenant, n: 1 }); else e.n++;
}
setInterval(() => { const t = Date.now(); for (const [k, e] of essais) if (t - e.debut > 15 * 60e3) essais.delete(k); }, 60e3).unref();

async function ouvrirSession(res, joueurId, prod) {
  const jeton = crypto.randomBytes(32).toString("base64url");
  await q("insert into sessions (jeton_hash, joueur_id) values ($1, $2)", [empreinte(jeton), joueurId]);
  res.cookie(COOKIE, jeton, { httpOnly: true, sameSite: "lax", secure: prod, maxAge: DUREE_SESSION_J * 864e5, path: "/" });
}

function publicJoueur(j) {
  return { id: String(j.id), pseudo: j.pseudo, couleur: j.couleur, creeLe: j.cree_le, photoV: j.photo_v || 0 };
}

// Middleware : retrouve le joueur connecté (req.joueur) à partir du cookie.
async function identifier(req, res, next) {
  const jeton = req.cookies && req.cookies[COOKIE];
  if (!jeton || typeof jeton !== "string" || jeton.length > 100) return next();
  try {
    const r = await q(
      `update sessions set vu_le = now() where jeton_hash = $1 and vu_le > now() - interval '${DUREE_SESSION_J} days'
       returning joueur_id`, [empreinte(jeton)]);
    if (r.rows.length) {
      const j = await q("select id, pseudo, couleur, cree_le, photo_v from joueurs where id = $1", [r.rows[0].joueur_id]);
      if (j.rows.length) {
        req.joueur = j.rows[0];
        // « vu il y a… » pour les amis : au plus une écriture par minute
        q("update joueurs set vu_le = now() where id = $1 and (vu_le is null or vu_le < now() - interval '1 minute')", [req.joueur.id]).catch(() => {});
      }
    }
  } catch (e) { return next(e); }
  next();
}
function exigerConnexion(req, res, next) {
  if (!req.joueur) return res.status(401).json({ erreur: "Connecte-toi pour continuer." });
  next();
}

function routes(prod) {
  const r = express.Router();

  r.post("/inscription", async (req, res, next) => {
    try {
      const { pseudo, mdp } = req.body || {};
      const err = verifierPseudo(pseudo) || verifierMdp(mdp);
      if (err) return res.status(400).json({ erreur: err });
      const cle = "ins:" + req.ip;
      if (trop(cle)) return res.status(429).json({ erreur: "Trop d'essais. Réessaie dans quelques minutes." });
      const hash = await bcrypt.hash(mdp, 10);
      let j;
      try {
        j = await q("insert into joueurs (pseudo, hash, couleur) values ($1, $2, $3) returning id, pseudo, couleur, cree_le",
          [pseudo.trim(), hash, crypto.randomInt(NB_COULEURS)]);
      } catch (e) {
        if (e.code === "23505") { echec(cle); return res.status(409).json({ erreur: "Ce pseudo est déjà pris." }); }
        throw e;
      }
      await ouvrirSession(res, j.rows[0].id, prod);
      res.json({ joueur: publicJoueur(j.rows[0]) });
    } catch (e) { next(e); }
  });

  r.post("/connexion", async (req, res, next) => {
    try {
      const { pseudo, mdp } = req.body || {};
      if (typeof pseudo !== "string" || typeof mdp !== "string" || !pseudo.trim() || !mdp)
        return res.status(400).json({ erreur: "Entre ton pseudo et ton mot de passe." });
      const cle = "cnx:" + req.ip + ":" + pseudo.trim().toLowerCase();
      if (trop(cle)) return res.status(429).json({ erreur: "Trop d'essais. Réessaie dans quelques minutes." });
      const j = await q("select id, pseudo, hash, couleur, cree_le, photo_v from joueurs where lower(pseudo) = lower($1)", [pseudo.trim()]);
      const ok = j.rows.length && await bcrypt.compare(mdp, j.rows[0].hash);
      if (!ok) { echec(cle); return res.status(401).json({ erreur: "Pseudo ou mot de passe incorrect." }); }
      await ouvrirSession(res, j.rows[0].id, prod);
      res.json({ joueur: publicJoueur(j.rows[0]) });
    } catch (e) { next(e); }
  });

  r.post("/deconnexion", async (req, res, next) => {
    try {
      const jeton = req.cookies && req.cookies[COOKIE];
      if (jeton) await q("delete from sessions where jeton_hash = $1", [empreinte(jeton)]);
      res.clearCookie(COOKIE, { path: "/" });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.get("/moi", exigerConnexion, async (req, res) => {
    // les statistiques viendront avec les parties (étape 2)
    res.json({ joueur: publicJoueur(req.joueur), stats: { parties: 0, victoires: 0, meilleurScore: null, secteurPrefere: null } });
  });

  return r;
}

module.exports = { routes, identifier, exigerConnexion, verifierPseudo, verifierMdp };
