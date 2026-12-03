// Notifications sur le téléphone (Web Push), seulement pour deux cas :
// une demande d'ami reçue, et une partie qui commence quand tu n'as pas l'appli ouverte sous les yeux.
// Les clés VAPID sont créées au premier démarrage et gardées dans la base : rien à configurer sur l'hébergeur.
"use strict";
const express = require("express");
const webpush = require("web-push");
const { q } = require("./db");
const { exigerConnexion } = require("./comptes");

let clePublique = null;
const visibles = new Map(); // joueurId → nombre d'écrans de l'appli ouverts et visibles

async function demarrer() {
  const lire = async (k) => ((await q("select valeur from config where cle = $1", [k])).rows[0] || {}).valeur;
  let pub = await lire("vapid_publique"), priv = await lire("vapid_privee");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await q("insert into config (cle, valeur) values ('vapid_publique', $1), ('vapid_privee', $2) on conflict (cle) do nothing", [k.publicKey, k.privateKey]);
    pub = await lire("vapid_publique"); priv = await lire("vapid_privee");
  }
  webpush.setVapidDetails("https://monte-ta-boite.onrender.com", pub, priv);
  clePublique = pub;
}

// Présence : l'appli signale quand elle passe au premier plan ou en arrière-plan
function visible(joueurId, delta) {
  const n = Math.max(0, (visibles.get(String(joueurId)) || 0) + delta);
  if (n) visibles.set(String(joueurId), n); else visibles.delete(String(joueurId));
}
const estVisible = (joueurId) => visibles.has(String(joueurId));

// Envoie une notification à tous les téléphones abonnés d'un joueur ; oublie les abonnements expirés.
async function envoyer(joueurId, { titre, texte, lien = "/", tag }) {
  if (!clePublique) return;
  const abos = (await q("select endpoint, abo from push_abos where joueur_id = $1", [joueurId])).rows;
  for (const a of abos) {
    try { await webpush.sendNotification(a.abo, JSON.stringify({ titre, texte, lien, tag }), { TTL: 3600 }); }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await q("delete from push_abos where endpoint = $1", [a.endpoint]); else console.error("notif", e.statusCode || e.message); }
  }
}
// Pour les cas « seulement si tu n'es pas sur l'appli »
const prevenirSiAbsent = (joueurId, msg) => { if (!estVisible(joueurId)) envoyer(joueurId, msg).catch((e) => console.error("notif", e.message)); };

function routes() {
  const r = express.Router();
  r.use("/push", exigerConnexion);
  r.get("/push/cle", (req, res) => res.json({ cle: clePublique }));
  r.post("/push/abonner", async (req, res, next) => {
    try {
      const abo = (req.body || {}).abo;
      if (!abo || typeof abo.endpoint !== "string" || !/^https:\/\//.test(abo.endpoint) || !abo.keys) return res.status(400).json({ erreur: "Abonnement invalide." });
      await q(`insert into push_abos (endpoint, joueur_id, abo) values ($1, $2, $3)
        on conflict (endpoint) do update set joueur_id = $2, abo = $3`, [abo.endpoint, req.joueur.id, abo]);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  r.post("/push/desabonner", async (req, res, next) => {
    try { await q("delete from push_abos where endpoint = $1 and joueur_id = $2", [String((req.body || {}).endpoint || ""), req.joueur.id]); res.json({ ok: true }); }
    catch (e) { next(e); }
  });
  return r;
}

module.exports = { demarrer, routes, envoyer, prevenirSiAbsent, visible };
