// Parties : création, entrée par code ou lien, salle d'attente, bots, lancement.
// Toute modification passe par une transaction qui verrouille la partie : deux joueurs qui
// rejoignent au même instant ne peuvent pas prendre la même place.
"use strict";
const crypto = require("crypto");
const express = require("express");
const { q, transaction } = require("./db");
const { exigerConnexion } = require("./comptes");
const direct = require("./direct");

const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans I, L, O, 0, 1 : impossibles à confondre
const DUREES = { rapide: 3, normale: 5, longue: 8 };
const MIN_JOUEURS = 2, MAX_JOUEURS = 6;
const MAX_PARTIES_ACTIVES = 10; // par joueur, pour éviter les abus
const NOMS_BOTS = ["Gérard", "Josiane", "Kevin", "Mireille", "Bernard", "Nadia", "Yvon", "Sabrina", "Marcel", "Inès", "Fabrice", "Chantal"];

// Une partie lâchée : commencée, mais le joueur n'a pas atteint la 3e année et n'y touche plus depuis 30 min.
// Elle continue sans lui (pilote automatique) mais disparaît de ses listes et ne compte pas.
// (une partie solo en pause n'est pas lâchée : son joueur la reprendra plus tard)
const LACHEE = `(p.etat in ('en_cours','terminee') and pa.dernier_an < 3 and coalesce(pa.derniere_action, p.lance_le, p.cree_le) < now() - interval '30 minutes' and not (p.etat = 'en_cours' and p.jeu ? 'pauseDepuis'))`;
// Inviter des joueurs, à condition qu'ils soient amis avec celui qui invite
const INVITER = `insert into invitations (partie_id, joueur_id, de_id)
  select $1, j.id, $2 from joueurs j where j.id = any($3::bigint[])
    and exists (select 1 from amis x where x.statut = 'ami' and ((x.de = $2 and x.a = j.id) or (x.a = $2 and x.de = j.id)))
  on conflict do nothing`;
// Ménage régulier : une salle d'attente jamais lancée au bout de 24 h est abandonnée.
async function menage() {
  try {
    await q("update parties set etat = 'abandonnee', maj_le = now() where etat = 'attente' and maj_le < now() - interval '24 hours'");
    // parties « en cours » sans état de jeu lisible (très anciennes versions, ou lancement interrompu) : impossibles à reprendre
    await q("update parties set etat = 'abandonnee', maj_le = now() where etat = 'en_cours' and (jeu is null or not (jeu ? 'deroule')) and coalesce(lance_le, cree_le) < now() - interval '10 minutes'");
    // parties « en cours » d'anciennes règles (bêta 2 ou 3) : le jeu ne sait plus les reprendre
    await q("update parties set etat = 'abandonnee', maj_le = now() where etat = 'en_cours' and jeu ? 'deroule' and (jeu->>'version') is distinct from '4'");
    // parties « en cours » sans aucun mouvement depuis 7 jours (pause oubliée, partie bloquée)
    await q("update parties set etat = 'abandonnee', maj_le = now() where etat = 'en_cours' and maj_le < now() - interval '7 days'");
  }
  catch (e) { console.error("ménage", e.message); }
}
setTimeout(menage, 5000); setInterval(menage, 3600 * 1000).unref();

// Fonction appelée après chaque changement, pour prévenir les téléphones en direct (temps-reel.js).
let prevenir = () => {};
function brancherPrevenir(fn) { prevenir = fn; }
// Prévenir un joueur précis (hors partie) : sert aux invitations, branché par le temps réel
let prevenirJoueur = () => {};
function brancherPrevenirJoueur(fn) { prevenirJoueur = fn; }
// Après une invitation : l'ami la voit tout de suite s'il a l'appli ouverte, sinon il reçoit une notification
async function signalerInvitations(partieId, de, ids) {
  try {
    const p = (await q("select code from parties where id = $1", [partieId])).rows[0]; if (!p) return;
    const invites = (await q("select joueur_id from invitations where partie_id = $1 and joueur_id = any($2::bigint[])", [partieId, ids])).rows;
    for (const x of invites) {
      prevenirJoueur(x.joueur_id, "invitation");
      require("./notifs").prevenirSiAbsent(x.joueur_id, { titre: de.pseudo + " t'invite", texte: "Une partie de Monte ta boîte t'attend. Ouvre l'appli pour la rejoindre.", lien: "/#/accueil", tag: "invit-" + p.code });
    }
  } catch (e) { console.error("invitation", e.message); }
}

const nettoyerCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
function nouveauCode() { let c = ""; for (let i = 0; i < 4; i++) c += LETTRES[crypto.randomInt(LETTRES.length)]; return c; }
// Première partie : proposée d'office à un compte qui n'a jamais fini de partie (jamais en classée)
const DEBUTANT = `not exists (select 1 from participants x join parties y on y.id = x.partie_id where x.joueur_id = $J and y.etat = 'terminee')`;
async function estDebutant(sql, joueurId) { return (await sql(`select ${DEBUTANT.replace("$J", "$1")} as d`, [joueurId])).rows[0].d; }
class ErreurJeu extends Error { constructor(statut, msg) { super(msg); this.statut = statut; } }

// Ce que voit un joueur d'une partie.
async function vue(code, joueurId, sql = q) {
  const p = (await sql("select id, code, hote_id, etat, reglages, cree_le, lance_le from parties where code = $1 and etat in ('attente','en_cours') order by id desc limit 1", [code])).rows[0]
    || (await sql("select id, code, hote_id, etat, reglages, cree_le, lance_le from parties where code = $1 order by id desc limit 1", [code])).rows[0];
  if (!p) return null;
  const parts = (await sql(
    `select pa.place, pa.joueur_id, pa.bot_nom, pa.premiere, j.pseudo, j.couleur from participants pa
     left join joueurs j on j.id = pa.joueur_id where pa.partie_id = $1 order by pa.place`, [p.id])).rows;
  const moi = joueurId != null ? String(joueurId) : null;
  const jeu = p.etat === "en_cours" || p.etat === "terminee" ? await direct.vueJeu(p.code, moi).catch((e) => { console.error(e); return null; }) : null;
  return {
    jeu,
    code: p.code, etat: p.etat, reglages: p.reglages, creeLe: p.cree_le, lanceLe: p.lance_le,
    hote: p.hote_id != null ? String(p.hote_id) : null,
    jeSuisDedans: parts.some((x) => x.joueur_id != null && String(x.joueur_id) === moi),
    participants: parts.map((x) => x.bot_nom
      ? { place: x.place, bot: true, pseudo: x.bot_nom, couleur: x.place }
      : { place: x.place, bot: false, joueurId: String(x.joueur_id), pseudo: x.pseudo, couleur: x.couleur, moi: String(x.joueur_id) === moi, premiere: !p.reglages.classe && !!x.premiere })
  };
}

// Verrouille la partie (attente ou en cours) pour la durée de la transaction.
async function verrouiller(sql, code) {
  const p = (await sql("select * from parties where code = $1 and etat in ('attente','en_cours') for update", [code])).rows[0];
  if (!p) throw new ErreurJeu(404, "Aucune partie en cours avec le code " + code + ".");
  const parts = (await sql("select place, joueur_id, bot_nom from participants where partie_id = $1 order by place", [p.id])).rows;
  return { p, parts };
}
const placeLibre = (parts) => { const prises = new Set(parts.map((x) => x.place)); let i = 0; while (prises.has(i)) i++; return i; };

// Partie solo lancée tout de suite, sans salle d'attente (campagne) : le joueur, ses bots, et c'est parti.
async function creerEtLancer(joueurId, reglages, nbBots) {
  let code = null;
  for (let essai = 0; essai < 20 && !code; essai++) {
    const c = nouveauCode();
    try {
      await transaction(async (sql) => {
        const p = (await sql("insert into parties (code, hote_id, reglages) values ($1, $2, $3) returning *", [c, joueurId, reglages])).rows[0];
        await sql("insert into participants (partie_id, place, joueur_id) values ($1, 0, $2)", [p.id, joueurId]);
        const noms = NOMS_BOTS.slice().sort(() => crypto.randomInt(3) - 1).slice(0, nbBots);
        for (const [k, nom] of noms.entries()) await sql("insert into participants (partie_id, place, bot_nom) values ($1, $2, $3)", [p.id, k + 1, nom]);
        const complets = (await sql(`select pa.place, pa.bot_nom, pa.premiere, j.pseudo from participants pa left join joueurs j on j.id = pa.joueur_id where pa.partie_id = $1 order by pa.place`, [p.id])).rows;
        await direct.lancer(sql, p, complets);
        await sql("update parties set etat = 'en_cours', lance_le = now(), maj_le = now() where id = $1", [p.id]);
      });
      code = c;
    } catch (e) { if (e.code !== "23505") throw e; }
  }
  if (!code) throw new ErreurJeu(503, "Réessaie dans un instant.");
  await direct.apresLancement(code);
  return code;
}

// Défi du jour : la partie préparée (déjà lancée, parfois en cours de route) reprise par le joueur, sans salle d'attente.
// L'essai du jour est réservé dans la même transaction : un double clic ne lance pas deux parties.
async function creerDefi(joueurId, pseudo, jour) {
  const d = (await q("select etat, meta from defis where jour = $1", [jour])).rows[0];
  if (!d) throw new ErreurJeu(404, "Pas de défi aujourd'hui.");
  const etat = d.etat, place = etat.defi.place;
  etat.defi.jour = jour;
  etat.joueurs[place].nom = pseudo;
  const j4 = etat.b4.joueurs[etat.b4.ordre.indexOf(place)]; if (j4) j4.nom = pseudo;
  const DUREE = { 3: "rapide", 5: "normale", 8: "longue" };
  const reglages = { duree: DUREE[etat.duree] || "rapide", exercices: etat.duree, maxJoueurs: Object.keys(etat.joueurs).length, coups: !etat.b4.sansCoups, region: "paris", difficulte: "normal", defi: jour };
  let code = null;
  for (let essai = 0; essai < 20 && !code; essai++) {
    const c = nouveauCode();
    try {
      await transaction(async (sql) => {
        const p = (await sql("insert into parties (code, hote_id, reglages) values ($1, $2, $3) returning *", [c, joueurId, reglages])).rows[0];
        const pris = await sql("insert into defi_resultats (jour, joueur_id, partie_id) values ($1, $2, $3) on conflict do nothing returning jour", [jour, joueurId, p.id]);
        if (!pris.rows.length) throw new ErreurJeu(409, "Tu as déjà joué le défi d'aujourd'hui.");
        for (const id of Object.keys(etat.joueurs)) {
          if (id === place) await sql("insert into participants (partie_id, place, joueur_id, dernier_an) values ($1, $2, $3, $4)", [p.id, +id, joueurId, etat.annee + 1]);
          else await sql("insert into participants (partie_id, place, bot_nom) values ($1, $2, $3)", [p.id, +id, etat.joueurs[id].nom]);
        }
        await sql("update parties set jeu = $2, etat = 'en_cours', lance_le = now(), maj_le = now() where id = $1", [p.id, etat]);
      });
      code = c;
    } catch (e) { if (e.code !== "23505") throw e; }
  }
  if (!code) throw new ErreurJeu(503, "Réessaie dans un instant.");
  await direct.apresLancement(code);
  return code;
}

function routes() {
  const r = express.Router();
  r.use(exigerConnexion);
  const action = (fn) => async (req, res, next) => {
    try { await fn(req, res); }
    catch (e) { if (e instanceof ErreurJeu) return res.status(e.statut).json({ erreur: e.message }); next(e); }
  };

  // Mes parties : en attente et en cours d'abord, puis les dernières terminées.
  r.get("/", action(async (req, res) => {
    const rows = (await q(
      `select p.code, p.etat, p.reglages, p.cree_le, p.lance_le, p.hote_id,
              (select count(*) from participants x where x.partie_id = p.id) as nb
       from parties p join participants pa on pa.partie_id = p.id and pa.joueur_id = $1
       where p.etat <> 'abandonnee' and not ${LACHEE}
       order by (p.etat = 'terminee'), p.maj_le desc limit 30`, [req.joueur.id])).rows;
    // toutes les parties actives (10 au plus), et les 10 dernières terminées
    let fin = 0; const gardees = rows.filter((x) => x.etat !== "terminee" || ++fin <= 10);
    const parties = gardees.map((x) => ({ code: x.code, etat: x.etat, reglages: x.reglages, nb: Number(x.nb), hote: String(x.hote_id) === String(req.joueur.id), creeLe: x.cree_le }));
    // résumé des parties en cours, et de la dernière terminée (pour dessiner ta vitrine à l'accueil)
    const aResumer = parties.filter((x) => x.etat === "en_cours").concat(parties.filter((x) => x.etat === "terminee").slice(0, 1));
    await Promise.all(aResumer.map(async (x) => { x.resume = await direct.resumeJeu(x.code, req.joueur.id).catch(() => null); }));
    // une partie « en cours » dont le jeu ne sait rien te montrer (illisible, ou tu n'y as plus de place) ne s'affiche plus
    const lancees = new Map(gardees.map((x) => [x.code, x.lance_le || x.cree_le]));
    const visibles = parties.filter((x) => x.etat !== "en_cours" || x.resume || Date.now() - new Date(lancees.get(x.code)) < 15 * 60 * 1000);
    res.json({ parties: visibles });
  }));

  r.post("/", action(async (req, res) => {
    const b = req.body || {};
    const duree = DUREES[b.duree] ? b.duree : "normale";
    const maxJoueurs = Math.max(MIN_JOUEURS, Math.min(MAX_JOUEURS, parseInt(b.maxJoueurs, 10) || 4));
    const classe = !!b.classe;
    // partie classée : règles fixes (toute la France, coups en douce), entre vrais joueurs seulement
    const reglages = { duree, exercices: DUREES[duree], maxJoueurs, coups: classe ? true : !!b.coups, region: classe || b.region === "france" ? "france" : "paris", difficulte: ["facile", "normal", "difficile"].includes(b.difficulte) ? b.difficulte : "normal", classe };
    const invites = Array.isArray(b.invites) ? b.invites.map(String).filter((x) => /^\d+$/.test(x)).slice(0, 5) : [];
    const actives = (await q(
      `select count(*) n from participants pa join parties p on p.id = pa.partie_id
       where pa.joueur_id = $1 and p.etat in ('attente','en_cours') and not ${LACHEE}`, [req.joueur.id])).rows[0].n;
    if (Number(actives) >= MAX_PARTIES_ACTIVES) throw new ErreurJeu(429, "Tu as déjà " + MAX_PARTIES_ACTIVES + " parties en cours. Termine ou quitte-en une avant d'en créer une autre.");
    let code = null, partieId = null;
    for (let essai = 0; essai < 20 && !code; essai++) {
      const c = nouveauCode();
      try {
        await transaction(async (sql) => {
          const p = (await sql("insert into parties (code, hote_id, reglages) values ($1, $2, $3) returning id", [c, req.joueur.id, reglages])).rows[0];
          await sql("insert into participants (partie_id, place, joueur_id, premiere) values ($1, 0, $2, $3)", [p.id, req.joueur.id, !classe && await estDebutant(sql, req.joueur.id)]);
          // invitations : seulement à de vrais amis
          if (invites.length) await sql(INVITER, [p.id, req.joueur.id, invites]);
          partieId = p.id;
        });
        code = c;
      } catch (e) { if (e.code !== "23505") throw e; } // code déjà pris : on en tire un autre
    }
    if (!code) throw new ErreurJeu(503, "Réessaie dans un instant.");
    if (invites.length) signalerInvitations(partieId, req.joueur, invites);
    res.json({ partie: await vue(code, req.joueur.id) });
  }));

  r.get("/invitations", action(async (req, res) => {
    const rows = (await q(`select p.code, p.reglages, j.pseudo de, j.couleur, (select count(*) from participants x where x.partie_id = p.id) nb
      from invitations i join parties p on p.id = i.partie_id left join joueurs j on j.id = i.de_id
      where i.joueur_id = $1 and p.etat = 'attente' order by i.cree_le desc limit 10`, [req.joueur.id])).rows;
    res.json({ invitations: rows.map((x) => ({ code: x.code, de: x.de, couleur: x.couleur, reglages: x.reglages, nb: Number(x.nb) })) });
  }));
  r.post("/:code/decliner", action(async (req, res) => {
    await q("delete from invitations where joueur_id = $1 and partie_id in (select id from parties where code = $2)", [req.joueur.id, nettoyerCode(req.params.code)]);
    res.json({ ok: true });
  }));
  r.post("/:code/inviter", action(async (req, res) => {
    const code = nettoyerCode(req.params.code), ids = (Array.isArray((req.body || {}).invites) ? req.body.invites : []).map(String).filter((x) => /^\d+$/.test(x)).slice(0, 5);
    const p = (await q("select id from parties where code = $1 and etat = 'attente' order by id desc limit 1", [code])).rows[0];
    if (!p) throw new ErreurJeu(404, "Cette partie n'attend plus de joueurs.");
    const dedans = (await q("select 1 from participants where partie_id = $1 and joueur_id = $2", [p.id, req.joueur.id])).rows.length;
    if (!dedans) throw new ErreurJeu(403, "Tu ne joues pas dans cette partie.");
    await q(INVITER, [p.id, req.joueur.id, ids]);
    signalerInvitations(p.id, req.joueur, ids);
    res.json({ ok: true });
  }));

  r.get("/:code", action(async (req, res) => {
    const v = await vue(nettoyerCode(req.params.code), req.joueur.id);
    if (!v) throw new ErreurJeu(404, "Aucune partie avec ce code.");
    res.json({ partie: v });
  }));

  r.post("/:code/rejoindre", action(async (req, res) => {
    const code = nettoyerCode(req.params.code);
    if (code.length !== 4) throw new ErreurJeu(400, "Le code fait 4 caractères.");
    await transaction(async (sql) => {
      const { p, parts } = await verrouiller(sql, code);
      if (parts.some((x) => String(x.joueur_id) === String(req.joueur.id))) return; // déjà dedans
      if (p.etat !== "attente") throw new ErreurJeu(409, "Cette partie a déjà commencé.");
      if (parts.length >= p.reglages.maxJoueurs) throw new ErreurJeu(409, "La partie est complète.");
      await sql("insert into participants (partie_id, place, joueur_id, premiere) values ($1, $2, $3, $4)", [p.id, placeLibre(parts), req.joueur.id, !p.reglages.classe && await estDebutant(sql, req.joueur.id)]);
      await sql("delete from invitations where partie_id = $1 and joueur_id = $2", [p.id, req.joueur.id]);
      await sql("update parties set maj_le = now() where id = $1", [p.id]);
    });
    prevenir(code);
    res.json({ partie: await vue(code, req.joueur.id) });
  }));

  r.post("/:code/quitter", action(async (req, res) => {
    const code = nettoyerCode(req.params.code);
    await transaction(async (sql) => {
      const { p, parts } = await verrouiller(sql, code);
      if (p.etat !== "attente") throw new ErreurJeu(409, "La partie a commencé : on ne peut plus la quitter.");
      await sql("delete from participants where partie_id = $1 and joueur_id = $2", [p.id, req.joueur.id]);
      const humains = parts.filter((x) => x.joueur_id != null && String(x.joueur_id) !== String(req.joueur.id));
      if (!humains.length) { await sql("update parties set etat = 'abandonnee', maj_le = now() where id = $1", [p.id]); return; }
      // l'hôte s'en va : le joueur arrivé juste après lui prend la main
      if (String(p.hote_id) === String(req.joueur.id)) await sql("update parties set hote_id = $2 where id = $1", [p.id, humains[0].joueur_id]);
      await sql("update parties set maj_le = now() where id = $1", [p.id]);
    });
    prevenir(code);
    res.json({ ok: true });
  }));

  // Première partie : chacun la règle pour lui, l'hôte peut la régler pour un joueur. Jamais en classée.
  r.post("/:code/premiere", action(async (req, res) => {
    const code = nettoyerCode(req.params.code), b = req.body || {};
    await transaction(async (sql) => {
      const { p, parts } = await verrouiller(sql, code);
      if (p.etat !== "attente") throw new ErreurJeu(409, "La partie a déjà commencé.");
      if (p.reglages.classe) throw new ErreurJeu(409, "Pas d'aide en partie classée.");
      const cible = b.place == null ? parts.find((x) => String(x.joueur_id) === String(req.joueur.id)) : parts.find((x) => x.place === parseInt(b.place, 10));
      if (!cible || cible.joueur_id == null) throw new ErreurJeu(404, "Ce joueur n'est plus là.");
      if (String(cible.joueur_id) !== String(req.joueur.id) && String(p.hote_id) !== String(req.joueur.id)) throw new ErreurJeu(403, "Seul l'hôte peut régler l'aide d'un autre joueur.");
      await sql("update participants set premiere = $3 where partie_id = $1 and place = $2", [p.id, cible.place, !!b.active]);
      await sql("update parties set maj_le = now() where id = $1", [p.id]);
    });
    prevenir(code);
    res.json({ partie: await vue(code, req.joueur.id) });
  }));

  // Bots : seul l'hôte en ajoute ou en retire, avant le lancement.
  r.post("/:code/bots", action(async (req, res) => {
    const code = nettoyerCode(req.params.code);
    await transaction(async (sql) => {
      const { p, parts } = await verrouiller(sql, code);
      if (String(p.hote_id) !== String(req.joueur.id)) throw new ErreurJeu(403, "Seul l'hôte peut ajouter des bots.");
      if (p.etat !== "attente") throw new ErreurJeu(409, "La partie a déjà commencé.");
      if (p.reglages.classe) throw new ErreurJeu(409, "Pas de bots en partie classée : seuls de vrais joueurs comptent.");
      if (parts.length >= p.reglages.maxJoueurs) throw new ErreurJeu(409, "La partie est complète.");
      const pris = new Set(parts.map((x) => x.bot_nom).filter(Boolean));
      const libres = NOMS_BOTS.filter((n) => !pris.has(n));
      await sql("insert into participants (partie_id, place, bot_nom) values ($1, $2, $3)", [p.id, placeLibre(parts), libres[crypto.randomInt(libres.length)]]);
      await sql("update parties set maj_le = now() where id = $1", [p.id]);
    });
    prevenir(code);
    res.json({ partie: await vue(code, req.joueur.id) });
  }));
  r.post("/:code/bots/retirer", action(async (req, res) => {
    const code = nettoyerCode(req.params.code), place = parseInt((req.body || {}).place, 10);
    await transaction(async (sql) => {
      const { p, parts } = await verrouiller(sql, code);
      if (String(p.hote_id) !== String(req.joueur.id)) throw new ErreurJeu(403, "Seul l'hôte peut retirer des bots.");
      if (p.etat !== "attente") throw new ErreurJeu(409, "La partie a déjà commencé.");
      if (!parts.some((x) => x.place === place && x.bot_nom)) throw new ErreurJeu(404, "Ce bot n'est plus là.");
      await sql("delete from participants where partie_id = $1 and place = $2", [p.id, place]);
      await sql("update parties set maj_le = now() where id = $1", [p.id]);
    });
    prevenir(code);
    res.json({ partie: await vue(code, req.joueur.id) });
  }));

  r.post("/:code/lancer", action(async (req, res) => {
    const code = nettoyerCode(req.params.code);
    await transaction(async (sql) => {
      const { p, parts } = await verrouiller(sql, code);
      if (String(p.hote_id) !== String(req.joueur.id)) throw new ErreurJeu(403, "Seul l'hôte peut lancer la partie.");
      if (p.etat !== "attente") throw new ErreurJeu(409, "La partie a déjà commencé.");
      if (parts.length < MIN_JOUEURS) throw new ErreurJeu(409, "Il faut au moins 2 joueurs (ou un joueur et un bot).");
      if (p.reglages.classe && parts.filter((x) => x.joueur_id != null).length < 2) throw new ErreurJeu(409, "Une partie classée se joue à au moins 2 vrais joueurs.");
      const complets = (await sql(`select pa.place, pa.bot_nom, pa.premiere, j.pseudo from participants pa left join joueurs j on j.id = pa.joueur_id where pa.partie_id = $1 order by pa.place`, [p.id])).rows;
      await direct.lancer(sql, p, complets);
      await sql("update parties set etat = 'en_cours', lance_le = now(), maj_le = now() where id = $1", [p.id]);
    });
    await direct.apresLancement(code);
    prevenir(code);
    // les autres joueurs qui n'ont pas l'appli sous les yeux reçoivent une notification
    const autres = (await q(`select pa.joueur_id from participants pa join parties p on p.id = pa.partie_id where p.code = $1 and pa.joueur_id is not null and pa.joueur_id <> $2`, [code, req.joueur.id])).rows;
    for (const a of autres) require("./notifs").prevenirSiAbsent(a.joueur_id, { titre: "La partie commence !", texte: req.joueur.pseudo + " a lancé la partie " + code + ". Ouvre l'appli pour choisir ton commerce.", lien: "/#/partie/" + code, tag: "partie-" + code });
    res.json({ partie: await vue(code, req.joueur.id) });
  }));

  return r;
}

module.exports = { routes, vue, brancherPrevenir, brancherPrevenirJoueur, nettoyerCode, creerEtLancer, creerDefi, ErreurJeu, LACHEE };
