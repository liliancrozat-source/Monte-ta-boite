// Tableau de bord de l'admin : activité, joueurs, décrochage (campagne, parties), équilibrage.
// Le temps passé est compté quand l'appli est ouverte ET visible (signalé par le téléphone via le direct).
"use strict";
const express = require("express");
const { q } = require("./db");
const { exigerConnexion } = require("./comptes");
const { estAdmin } = require("./avis");
const CAMP = require("./jeu/campagne");
const D = require("./jeu/donnees");
const A = require("./jeu/actions");

// ---------- temps passé ----------
// Chaque morceau de temps visible est rangé « en partie » si l'écran d'une partie est ouvert, sinon « dans les menus ».
const MAX_MORCEAU = 30 * 60; // au-delà, l'appli est sûrement restée ouverte sans personne devant
async function ajouterTemps(joueurId, secondes, menu) {
  const s = Math.max(0, Math.min(MAX_MORCEAU, Math.round(secondes))), m = menu ? s : 0;
  await q(`insert into activite (joueur_id, jour, secondes, secondes_menu) values ($1, (now() at time zone 'Europe/Paris')::date, $2, $3)
    on conflict (joueur_id, jour) do update set secondes = activite.secondes + $2, secondes_menu = activite.secondes_menu + $3`, [joueurId, s, m]);
}
// Enregistre le temps écoulé depuis le dernier point, et repart de maintenant.
function compter(socket) {
  if (!socket.data.depuis) return;
  const s = (Date.now() - socket.data.depuis) / 1000; socket.data.depuis = Date.now();
  ajouterTemps(socket.data.joueurId, s, !socket.data.partie).catch(() => {});
}
// À brancher sur chaque connexion directe : début quand l'appli devient visible, fin quand elle se cache ou se coupe.
function suivreSocket(socket) {
  return (visible) => {
    if (visible && !socket.data.depuis) { socket.data.depuis = Date.now(); ajouterTemps(socket.data.joueurId, 0, false).catch(() => {}); }
    else if (!visible && socket.data.depuis) { compter(socket); socket.data.depuis = null; }
  };
}
// Toutes les 5 minutes, on enregistre le temps des sessions en cours (rien n'est perdu si le serveur redémarre)
function vidangePeriodique(io) {
  setInterval(async () => {
    try { for (const s of await io.fetchSockets()) compter(s); } catch (e) { console.error("stats", e.message); }
  }, 5 * 60 * 1000).unref();
}

// ---------- bandeau de pub : estimation ----------
// Scénario central : eCPM d'une bannière mobile ≈ 1 $ (0,85 €) pour 1 000 affichages, bannière renouvelée toutes les 30 s,
// 90 % des emplacements remplis. Soit 0,85 / 1000 × 2 × 0,9 ≈ 0,00153 € par minute passée dans les menus.
const PUB = { ecpm: 0.85, parMinute: 2, remplissage: 0.9 };
const EUROS_PAR_MINUTE = PUB.ecpm / 1000 * PUB.parMinute * PUB.remplissage;

// ---------- le tableau ----------
const AVANT = ["secteur", "local", "attribution", "enchere", "repli", "revelation"];
function etape(arretee) {
  if (!arretee) return null;
  if (arretee.phase && AVANT.includes(arretee.phase)) return "Avant l'ouverture";
  if (arretee.phase === "creation") return "Création du commerce";
  return "Année " + Math.min(8, (arretee.annee || 0) + (arretee.phase === "bilan" ? 0 : 1));
}
const mediane = (l) => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// admin : ses parties de test sont exclues des stats (parties, abandons, campagne, équilibrage) ;
// une partie où il joue avec d'autres vrais joueurs compte, mais pas ses propres résultats.
async function tableau(admin) {
  // activité (le compte admin compte ici, sauf dans l'estimation des revenus)
  const jourParis = `(now() at time zone 'Europe/Paris')::date`;
  const jours = (await q(`select to_char(jour, 'YYYY-MM-DD') jour, count(*) filter (where secondes > 0) joueurs, sum(secondes) secondes from activite where jour > ${jourParis} - 14 group by activite.jour order by activite.jour`)).rows;
  const per = (await q(`select
      count(*) filter (where jour = ${jourParis} and secondes > 0) j1, coalesce(sum(secondes) filter (where jour = ${jourParis}), 0) s1,
      count(distinct joueur_id) filter (where jour > ${jourParis} - 7 and secondes > 0) j7, coalesce(sum(secondes) filter (where jour > ${jourParis} - 7), 0) s7,
      coalesce(sum(secondes), 0) stout
    from activite`)).rows[0];
  const deja = (await q(`select count(*) n from joueurs j where exists (select 1 from activite a where a.joueur_id = j.id and a.secondes > 0)
    or exists (select 1 from participants pa where pa.joueur_id = j.id)`)).rows[0].n;

  // bandeau de pub : temps dans les menus, sans l'admin. Avant le début de la mesure, on l'estime avec la part de menus observée depuis.
  const depuis = ((await q("select valeur from meta where cle = 'menu-depuis'")).rows[0] || {}).valeur || null;
  const m = (await q(`select
      coalesce(sum(secondes_menu) filter (where jour = ${jourParis}), 0) m1,
      coalesce(sum(secondes_menu) filter (where jour = ${jourParis} - 1), 0) mhier,
      coalesce(sum(secondes) filter (where jour = ${jourParis} - 1 and jour < $2::date), 0) thier_avant,
      coalesce(sum(secondes_menu) filter (where jour > ${jourParis} - 7), 0) m7,
      coalesce(sum(secondes) filter (where jour > ${jourParis} - 7 and jour < $2::date), 0) t7_avant,
      coalesce(sum(secondes_menu), 0) mtout,
      coalesce(sum(secondes) filter (where jour < $2::date), 0) ttout_avant,
      coalesce(sum(secondes) filter (where jour >= $2::date), 0) tmesure
    from activite where joueur_id <> $1`, [admin, depuis || "1970-01-01"])).rows[0];
  for (const k in m) m[k] = Number(m[k]);
  const part = m.tmesure > 600 ? m.mtout / m.tmesure : null; // part du temps passée dans les menus, une fois assez de recul
  const rev = (menuMesure, avant) => { const est = part === null ? 0 : avant * part; return { minutes: (menuMesure + est) / 60, euros: (menuMesure + est) / 60 * EUROS_PAR_MINUTE, estime: avant > 0 }; };
  const revenus = { depuis, part, hypotheses: PUB, aujourdhui: rev(m.m1, 0), hier: rev(m.mhier, m.thier_avant), sept: rev(m.m7, m.t7_avant), tout: rev(m.mtout, m.ttout_avant) };

  // parties des 60 derniers jours, avec le nombre d'humains
  const parties = (await q(`select p.id, p.code, p.etat, p.reglages, p.lance_le, p.maj_le, p.jeu,
      (select count(*) from participants x where x.partie_id = p.id and x.joueur_id is not null) humains
    from parties p where p.lance_le > now() - interval '60 days'
      and not (exists (select 1 from participants x where x.partie_id = p.id and x.joueur_id = $1)
        and (select count(*) from participants x where x.partie_id = p.id and x.joueur_id is not null) = 1)
    order by p.id desc limit 600`, [admin])).rows;
  for (const p of parties) p.humains = Number(p.humains);

  // où l'on décroche : parties arrêtées ou laissées en plan
  const abandons = {};
  const enPlan = (await q(`select p.id, pa.dernier_an from parties p join participants pa on pa.partie_id = p.id
    where p.etat = 'en_cours' and pa.joueur_id is not null and pa.joueur_id <> $1 and coalesce(pa.derniere_action, p.lance_le) < now() - interval '2 days'`, [admin])).rows;
  for (const p of parties) { const e = p.etat === "terminee" && etape(p.jeu.deroule && p.jeu.deroule.arretee); if (e) abandons[e] = (abandons[e] || 0) + 1; }
  for (const x of enPlan) { const e = "Laissée en plan, année " + ((x.dernier_an || 0) + 1); abandons[e] = (abandons[e] || 0) + 1; }
  const durees = {};
  for (const p of parties) if (p.etat === "terminee" && p.lance_le && !(p.jeu.deroule && p.jeu.deroule.arretee)) {
    const k = p.jeu.duree; (durees[k] = durees[k] || []).push((new Date(p.maj_le) - new Date(p.lance_le)) / 60000);
  }

  // campagne : essais et réussites (★1) par niveau
  const campagne = CAMP.NIVEAUX.map((x) => ({ n: x.n, titre: x.titre, essais: 0, reussites: 0, joueurs: new Set() }));
  for (const x of (await q(`select niveau, count(*) filter (where etoiles > 0) reussi, count(*) n from campagne where joueur_id <> $1 group by niveau`, [admin])).rows) {
    const c = campagne[x.niveau - 1]; if (c) { c.joueursReussi = Number(x.reussi); }
  }
  for (const p of parties) if (p.reglages.campagne && p.etat === "terminee") {
    const c = campagne[p.reglages.campagne - 1]; if (!c) continue;
    c.essais++; if (p.jeu.campagneRes && p.jeu.campagneRes.faites && p.jeu.campagneRes.faites[0]) c.reussites++;
  }

  // équilibrage bêta 4 : les humains des parties allées au bout
  const places = (await q(`select pa.partie_id, pa.place, pa.resume from participants pa join parties p on p.id = pa.partie_id
    where p.etat = 'terminee' and pa.joueur_id is not null and pa.joueur_id <> $1 and pa.dernier_an >= 3 and p.lance_le > now() - interval '60 days'`, [admin])).rows;
  const parId = new Map(parties.map((p) => [p.id, p]));
  const gammes = {}, eq = { joueurs: 0, emprunt: 0, b2: 0, renov: 0, coups: 0, demasques: 0, parties: 0, leaderGagne: 0 };
  const vusParties = new Set();
  for (const x of places) {
    const p = parId.get(x.partie_id), e4 = p && p.jeu.b4;
    if (!e4 || (p.jeu.deroule && p.jeu.deroule.arretee)) continue;
    const j = e4.joueurs[e4.ordre.indexOf(x.place)]; if (!j) continue;
    const g = gammes[j.gamme] = gammes[j.gamme] || { joueurs: 0, victoires: 0 };
    g.joueurs++; if (x.resume && x.resume.rang === 1 && x.resume.nb > 1) g.victoires++;
    eq.joueurs++; if (j.emprunte > 0) eq.emprunt++; if (j.b2) eq.b2++; if (j.renov) eq.renov++;
    for (const h of p.jeu.historique || []) for (const c of (h.rapport && h.rapport.coups) || []) if (c.auteurSecret === x.place) { eq.coups++; if (c.de) eq.demasques++; }
    // le 1er après l'année 2 finit-il par gagner ?
    const hist = p.jeu.historique || [];
    if (!vusParties.has(p.id) && hist.length >= 3 && hist[1].classement && hist.at(-1).classement) { vusParties.add(p.id); eq.parties++; if (hist[1].classement[0] === hist.at(-1).classement[0]) eq.leaderGagne++; }
  }

  // joueurs
  const joueurs = (await q(`select j.id, j.pseudo, coalesce(j.vu_le, j.cree_le) vu_le, j.cree_le,
      coalesce((select sum(secondes) from activite a where a.joueur_id = j.id), 0) secondes,
      (select count(distinct jour) from activite a where a.joueur_id = j.id) jours,
      exists (select 1 from activite a where a.joueur_id = j.id and a.jour > (j.cree_le at time zone 'Europe/Paris')::date and a.jour <= (j.cree_le at time zone 'Europe/Paris')::date + 7) revenu,
      (select count(*) from participants pa where pa.joueur_id = j.id) lancees,
      (select coalesce(max(niveau), 0) from campagne c where c.joueur_id = j.id and c.etoiles > 0) niveau_max,
      exists (select 1 from campagne c where c.joueur_id = j.id and c.niveau = 1 and c.etoiles > 0) tuto,
      (select count(*) from participants pa join parties p on p.id = pa.partie_id where pa.joueur_id = j.id and p.etat = 'terminee' and pa.dernier_an >= 3 and not coalesce((pa.resume->>'forfait')::boolean, false)) terminees,
      (select count(*) from participants pa join parties p on p.id = pa.partie_id where pa.joueur_id = j.id and (
        (p.etat = 'terminee' and (p.jeu->'deroule'->'arretee'->>'par') = pa.place::text)
        or (p.etat = 'en_cours' and coalesce(pa.derniere_action, p.lance_le) < now() - interval '2 days'))) abandonnees,
      (select count(*) filter (where etoiles > 0) from campagne c where c.joueur_id = j.id) niveaux,
      (select coalesce(sum(etoiles), 0) from campagne c where c.joueur_id = j.id) etoiles
    from joueurs j order by coalesce(j.vu_le, j.cree_le) desc limit 2000`)).rows.map((x) => ({
      pseudo: x.pseudo, vuLe: x.vu_le, creeLe: x.cree_le, minutes: Math.round(Number(x.secondes) / 60), jours: Number(x.jours), revenu: !!x.revenu,
      lancees: Number(x.lancees), tuto: !!x.tuto, niveauMax: Number(x.niveau_max), admin: String(x.id) === String(admin),
      ...(String(x.id) === String(admin) ? {} : { terminees: Number(x.terminees), abandonnees: Number(x.abandonnees), niveau: Number(x.niveaux), etoiles: Number(x.etoiles) }) }));

  const avis = (await q(`select count(*) n, count(*) filter (where cree_le > now() - interval '7 days') recents from avis`)).rows[0];
  return {
    activite: { aujourdhui: Number(per.j1), sept: Number(per.j7), deja: Number(deja),
      minutes: { aujourdhui: Math.round(per.s1 / 60), sept: Math.round(per.s7 / 60), tout: Math.round(per.stout / 60) },
      jours: jours.map((x) => ({ jour: x.jour, joueurs: Number(x.joueurs), minutes: Math.round(Number(x.secondes) / 60) })) },
    revenus, joueurs,
    decrochage: { campagne: campagne.map(({ joueurs, ...c }) => c), abandons: Object.entries(abandons).map(([etape, n]) => ({ etape, n })),
      durees: Object.entries(durees).map(([annees, l]) => ({ annees: Number(annees), parties: l.length, minutes: Math.round(mediane(l)) })) },
    equilibrage: { gammes, ...eq },
    avis: { total: Number(avis.n), recents: Number(avis.recents) },
  };
}

function routes() {
  const r = express.Router();
  r.get("/stats", exigerConnexion, async (req, res, next) => {
    try {
      if (!(await estAdmin(req.joueur.id))) return res.status(403).json({ erreur: "Réservé à l'admin." });
      res.json(await tableau(String(req.joueur.id)));
    } catch (e) { next(e); }
  });
  return r;
}

module.exports = { routes, suivreSocket, vidangePeriodique, compter };
