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
const MAX_MORCEAU = 30 * 60; // au-delà, l'appli est sûrement restée ouverte sans personne devant
async function ajouterTemps(joueurId, secondes) {
  const s = Math.max(0, Math.min(MAX_MORCEAU, Math.round(secondes)));
  await q(`insert into activite (joueur_id, jour, secondes) values ($1, (now() at time zone 'Europe/Paris')::date, $2)
    on conflict (joueur_id, jour) do update set secondes = activite.secondes + $2`, [joueurId, s]);
}
// À brancher sur chaque connexion directe : début quand l'appli devient visible, fin quand elle se cache ou se coupe.
function suivreSocket(socket) {
  const id = socket.data.joueurId;
  return (visible) => {
    if (visible && !socket.data.depuis) { socket.data.depuis = Date.now(); ajouterTemps(id, 0).catch(() => {}); }
    else if (!visible && socket.data.depuis) { const s = (Date.now() - socket.data.depuis) / 1000; socket.data.depuis = null; ajouterTemps(id, s).catch(() => {}); }
  };
}
// Toutes les 5 minutes, on enregistre le temps des sessions en cours (rien n'est perdu si le serveur redémarre)
function vidangePeriodique(io) {
  setInterval(async () => {
    try {
      for (const s of await io.fetchSockets()) if (s.data.depuis) {
        const sec = (Date.now() - s.data.depuis) / 1000; s.data.depuis = Date.now();
        await ajouterTemps(s.data.joueurId, sec);
      }
    } catch (e) { console.error("stats", e.message); }
  }, 5 * 60 * 1000).unref();
}

// ---------- le tableau ----------
const mode = (p) => p.reglages.campagne ? "campagne" : p.reglages.classe ? "classe" : p.humains > 1 ? "potes" : "solo";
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
  // activité
  const comptes = (await q(`select count(*) n, count(*) filter (where cree_le > now() - interval '7 days') nouveaux from joueurs`)).rows[0];
  const jours = (await q(`select to_char(jour, 'YYYY-MM-DD') jour, count(*) joueurs, sum(secondes) secondes from activite where jour > (now() at time zone 'Europe/Paris')::date - 14 group by activite.jour order by activite.jour`)).rows;
  const aujourd = (await q(`select count(*) n from activite where jour = (now() at time zone 'Europe/Paris')::date`)).rows[0].n;
  const sept = (await q(`select count(distinct joueur_id) n, coalesce(sum(secondes), 0) s from activite where jour > (now() at time zone 'Europe/Paris')::date - 7`)).rows[0];

  // parties des 60 derniers jours, avec le nombre d'humains
  const parties = (await q(`select p.id, p.code, p.etat, p.reglages, p.lance_le, p.maj_le, p.jeu,
      (select count(*) from participants x where x.partie_id = p.id and x.joueur_id is not null) humains
    from parties p where p.lance_le > now() - interval '60 days'
      and not (exists (select 1 from participants x where x.partie_id = p.id and x.joueur_id = $1)
        and (select count(*) from participants x where x.partie_id = p.id and x.joueur_id is not null) = 1)
    order by p.id desc limit 600`, [admin])).rows;
  for (const p of parties) p.humains = Number(p.humains);
  const modes = { solo: { lancees: 0, terminees: 0 }, potes: { lancees: 0, terminees: 0 }, classe: { lancees: 0, terminees: 0 }, campagne: { lancees: 0, terminees: 0 } };
  const ilYa7 = Date.now() - 7 * 864e5;
  for (const p of parties) if (new Date(p.lance_le) > ilYa7) {
    const m = modes[mode(p)]; m.lancees++;
    if (p.etat === "terminee" && !(p.jeu.deroule && p.jeu.deroule.arretee)) m.terminees++;
  }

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
  // l'entonnoir : de l'inscription au retour, pour tous et pour les inscrits de la semaine
  const entonnoir = (liste) => ({ inscrits: liste.length, lance: liste.filter((j) => j.lancees > 0).length, tuto: liste.filter((j) => j.tuto).length,
    termine: liste.filter((j) => j.terminees > 0).length, revenu: liste.filter((j) => j.jours >= 2).length, semaine: liste.filter((j) => j.revenu).length });
  const vrais = joueurs.filter((j) => !j.admin);
  const funnel = { tous: entonnoir(vrais), semaine: entonnoir(vrais.filter((j) => new Date(j.creeLe) > new Date(Date.now() - 7 * 864e5))) };

  const avis = (await q(`select count(*) n, count(*) filter (where cree_le > now() - interval '7 days') recents from avis`)).rows[0];
  return {
    activite: { comptes: Number(comptes.n), nouveaux: Number(comptes.nouveaux), aujourdhui: Number(aujourd), sept: Number(sept.n), minutesSept: Math.round(Number(sept.s) / 60),
      jours: jours.map((x) => ({ jour: x.jour, joueurs: Number(x.joueurs), minutes: Math.round(Number(x.secondes) / 60) })), modes },
    joueurs, funnel,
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

module.exports = { routes, suivreSocket, vidangePeriodique };
