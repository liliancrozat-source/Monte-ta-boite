// Défi du jour : fabrication une fois par jour, lancement de la partie, résultat et classements.
"use strict";
const express = require("express");
const { q, transaction } = require("./db");
const { exigerConnexion } = require("./comptes");
const DEFI = require("./jeu/defi");
const D = require("./jeu/donnees");

const action = (fn) => async (req, res, next) => {
  try { await fn(req, res); }
  catch (e) { if (e.statut) return res.status(e.statut).json({ erreur: e.message }); next(e); }
};
const erreur = (statut, message) => Object.assign(new Error(message), { statut });

// le jour du défi est celui de Paris : il change à minuit, heure française
const jourParis = (d = new Date()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(d);
const decaler = (jour, n) => new Date(Date.parse(jour + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function avantMinuit() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, +x.value]));
  return ((23 - p.hour) * 3600 + (59 - p.minute) * 60 + (60 - p.second)) * 1000;
}

// ---------- le défi d'un jour : fabriqué une seule fois (même si plusieurs joueurs arrivent en même temps) ----------
const enFabrication = new Map();
async function defiDu(jour) {
  const lu = (await q("select jour, scenario, meta from defis where jour = $1", [jour])).rows[0];
  if (lu) return lu;
  if (!enFabrication.has(jour)) enFabrication.set(jour, (async () => {
    const d = DEFI.duJour(jour);
    if (!d) throw erreur(503, "Le défi du jour n'a pas pu être préparé. Réessaie dans un instant.");
    const etat = d.etat;
    const meta = { titre: d.titre, accroche: d.accroche, famille: d.famille, mesure: d.mesure, total: d.total, depart: d.depart, choixLocal: d.choixLocal,
      secteur: etat.joueurs[d.place].secteur, controle: d.controle };
    await q("insert into defis (jour, scenario, meta, etat) values ($1, $2, $3, $4) on conflict (jour) do nothing", [jour, d.id, meta, etat]);
  })().finally(() => setTimeout(() => enFabrication.delete(jour), 1000)));
  await enFabrication.get(jour);
  return (await q("select jour, scenario, meta from defis where jour = $1", [jour])).rows[0];
}
// préparer le défi du lendemain à l'avance (le premier joueur n'attend pas)
setInterval(() => { if (avantMinuit() < 3600e3) defiDu(decaler(jourParis(), 1)).catch((e) => console.error("défi de demain", e.message)); }, 600e3).unref();

// ---------- le score en clair ----------
const euros = (n) => (n < 0 ? "−" : "") + Math.abs(Math.round(n)).toLocaleString("fr-FR").replace(/ | /g, " ") + " €";
function texteScore(mesure, score) {
  if (score == null) return null;
  const s = DEFI.lireScore(mesure, Number(score));
  if (mesure === "rang") return (s.rang === 1 ? "1er" : s.rang + "e") + " de la partie, " + euros(s.valeur);
  if (mesure === "clients") return s.valeur + " clients par jour";
  if (mesure === "ecart3") return (s.valeur >= 0 ? "+" : "") + euros(s.valeur) + " sur le 3e";
  return euros(s.valeur);
}
const MESURES = { valeur: "la valeur finale de ta boîte", tresorerie: "ta trésorerie finale", clients: "les clients servis par jour la dernière année",
  nette: "la valeur de ta boîte moins ta dette", rang: "ta place dans la partie, puis ta valeur", ecart3: "ton avance sur le 3e de la partie" };

// ---------- résultat, appelé par direct.js à la fin d'une partie de défi ----------
async function enregistrer(P) {
  const etat = P.etat, [joueurId] = Object.entries(P.places).find(([, pl]) => pl === etat.defi.place) || [];
  const score = DEFI.mesurer(etat);
  etat.defiRes = { jour: etat.defi.jour, score, texte: texteScore(etat.defi.mesure, score) };
  if (joueurId === undefined) return;
  await q("update defi_resultats set score = $3, detail = $4, fini_le = now() where jour = $1 and joueur_id = $2 and score is null",
    [etat.defi.jour, joueurId, score, { texte: etat.defiRes.texte, forfait: !!etat.deroule.arretee }]);
}

// rang d'un score parmi les joueurs du jour (ex aequo : le premier arrivé passe devant)
const CLASSES = `select r.joueur_id, r.score, r.fini_le, j.pseudo, j.couleur, row_number() over (order by r.score desc, r.fini_le) rang
  from defi_resultats r join joueurs j on j.id = r.joueur_id where r.jour = $1 and r.score is not null`;
const AMIS = `select case when x.de = $1 then x.a else x.de end from amis x where x.statut = 'ami' and (x.de = $1 or x.a = $1)`;

async function serie(joueurId) {
  const jours = new Set((await q("select to_char(jour, 'YYYY-MM-DD') j from defi_resultats where joueur_id = $1 and score is not null and jour > now() - interval '400 days'", [joueurId])).rows.map((x) => x.j));
  const auj = jourParis();
  let k = jours.has(auj) ? 0 : 1, n = 0; // la série tient encore si on n'a pas joué aujourd'hui mais hier
  while (jours.has(decaler(auj, -k - n))) n++;
  return { jours: n, semaine: Array.from({ length: 7 }, (_, i) => { const j = decaler(auj, i - 6); return { jour: j, fait: jours.has(j) }; }) };
}

function routes() {
  const r = express.Router();
  r.use("/defi", exigerConnexion);

  // le défi du jour, où en est le joueur, sa série
  r.get("/defi", action(async (req, res) => {
    const jour = jourParis(), d = await defiDu(jour), m = d.meta, moi = req.joueur.id;
    const stats = (await q(`select count(*) filter (where score is not null) nb,
      count(*) filter (where score is not null and joueur_id in (${AMIS})) amis from defi_resultats where jour = $2`, [moi, jour])).rows[0];
    const mien = (await q("select r.score, p.code, p.etat from defi_resultats r left join parties p on p.id = r.partie_id where r.jour = $1 and r.joueur_id = $2", [jour, moi])).rows[0];
    let etat = "a_jouer", rang = null;
    if (mien && mien.score != null) { etat = "fini"; rang = (await q(`select rang from (${CLASSES}) c where joueur_id = $2`, [jour, moi])).rows[0]; }
    else if (mien && mien.etat === "en_cours") etat = "en_cours";
    else if (mien) etat = "fini"; // partie perdue en route (abandonnée) : l'essai du jour est passé
    res.json({ jour, titre: m.titre, accroche: m.accroche, mesure: m.mesure, mesureTexte: MESURES[m.mesure] || MESURES.valeur, total: m.total, depart: m.depart,
      choixLocal: !!m.choixLocal, secteur: m.secteur ? { id: m.secteur, nom: (D.SECTEURS[m.secteur] || {}).nom || m.secteur } : null,
      nb: Number(stats.nb), amis: Number(stats.amis), etat, code: mien && mien.code, rang: rang ? Number(rang.rang) : null,
      score: mien && mien.score != null ? texteScore(m.mesure, mien.score) : null, serie: await serie(moi), prochainDans: avantMinuit() });
  }));

  // jouer le défi : un seul essai par jour ; reprend la partie si elle est en cours
  r.post("/defi/jouer", action(async (req, res) => {
    const jour = jourParis(), moi = req.joueur.id;
    await defiDu(jour);
    const mien = (await q("select r.score, p.code, p.etat from defi_resultats r left join parties p on p.id = r.partie_id where r.jour = $1 and r.joueur_id = $2", [jour, moi])).rows[0];
    if (mien && mien.etat === "en_cours") return res.json({ code: mien.code, reprise: true });
    if (mien) throw erreur(409, "Tu as déjà joué le défi d'aujourd'hui. Le prochain arrive à minuit.");
    const P = require("./parties");
    const code = await P.creerDefi(moi, req.joueur.pseudo, jour);
    res.json({ code });
  }));

  // classement du jour : le haut de la liste, ta place et tes voisins, et tes amis
  r.get("/defi/classement", action(async (req, res) => {
    const jour = /^\d{4}-\d{2}-\d{2}$/.test(req.query.jour || "") ? req.query.jour : jourParis(), moi = String(req.joueur.id);
    const d = (await q("select meta from defis where jour = $1", [jour])).rows[0];
    if (!d) throw erreur(404, "Pas de défi ce jour-là.");
    const tous = (await q(CLASSES + " order by rang", [jour])).rows;
    const ligne = (x) => ({ rang: Number(x.rang), pseudo: x.pseudo, couleur: x.couleur, moi: String(x.joueur_id) === moi, score: texteScore(d.meta.mesure, x.score) });
    const k = tous.findIndex((x) => String(x.joueur_id) === moi);
    const garder = new Set([0, 1, 2]); if (k >= 0) [k - 1, k, k + 1].forEach((i) => i >= 0 && i < tous.length && garder.add(i));
    const ids = new Set((await q(AMIS, [moi])).rows.map((x) => String(Object.values(x)[0]))); ids.add(moi);
    res.json({ jour, titre: d.meta.titre, nb: tous.length, rang: k >= 0 ? k + 1 : null, serie: await serie(moi),
      tous: [...garder].filter((i) => i < tous.length).sort((a, b) => a - b).map((i) => ligne(tous[i])), amis: tous.filter((x) => ids.has(String(x.joueur_id))).map(ligne) });
  }));
  return r;
}

module.exports = { routes, enregistrer, defiDu, jourParis, texteScore };
