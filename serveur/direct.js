// Parties en cours : état en mémoire, actions une par une, réveils programmés, sauvegarde en base.
// L'état complet est rangé dans parties.jeu après chaque changement : si le serveur redémarre,
// la partie reprend exactement où elle en était (les échéances sont des heures absolues).
"use strict";
const crypto = require("crypto");
const { q } = require("./db");
const R = require("./jeu/deroule");
const M = require("./jeu/moteur");
const D = require("./jeu/donnees");
const CAMP = require("./jeu/campagne");
const SUCCES = require("./succes");

const parties = new Map(); // code → { id, etat, places: { joueurId: place }, minuteur, file }
let prevenir = () => {};
function brancherPrevenir(fn) { prevenir = fn; }

async function charger(code) {
  if (parties.has(code)) return parties.get(code);
  const p = (await q("select id, jeu from parties where code = $1 and etat = 'en_cours' order by id desc limit 1", [code])).rows[0];
  if (!p || !p.jeu || !p.jeu.deroule) return null;
  const parts = (await q("select place, joueur_id from participants where partie_id = $1", [p.id])).rows;
  const P = { id: p.id, code, etat: p.jeu, places: Object.fromEntries(parts.filter((x) => x.joueur_id != null).map((x) => [String(x.joueur_id), String(x.place)])), minuteur: null, file: Promise.resolve() };
  parties.set(code, P);
  if (!P.etat.pauseDepuis) planifier(P, R.avancer(P.etat, Date.now())); // une partie en pause attend son joueur
  return P;
}

// ---------- Pause des parties solo ----------
// Une partie avec un seul vrai joueur (solo, campagne) se fige dès qu'il n'a plus l'écran de la partie sous les yeux
// (retour au menu, autre appli, téléphone éteint), et repart quand il revient, avec le temps qu'il lui restait.
const soloSeul = (P) => Object.keys(P.places).length === 1 && P.etat.deroule.phase !== "fin";
const attentes = new Map();
async function presence(code, joueurId, present, immediat = false) {
  const P = parties.get(code) || await charger(code).catch(() => null);
  if (!P || !soloSeul(P) || P.places[String(joueurId)] === undefined) return;
  clearTimeout(attentes.get(code)); attentes.delete(code);
  if (present && P.etat.pauseDepuis) {
    await enchainer(P, async () => {
      if (!P.etat.pauseDepuis) return;
      const now = Date.now();
      R.decaler(P.etat, now - P.etat.pauseDepuis);
      delete P.etat.pauseDepuis;
      planifier(P, R.avancer(P.etat, now));
      await sauver(P); prevenir(code);
    });
  } else if (!present && !P.etat.pauseDepuis && immediat) {
    // il a quitté l'écran de la partie (retour au menu) : pause tout de suite, l'accueil l'affichera déjà en pause
    P.etat.pauseDepuis = Date.now(); clearTimeout(P.minuteur);
    enchainer(P, () => sauver(P)).catch((e) => console.error("pause", e.message));
  } else if (!present && !P.etat.pauseDepuis) {
    // petit délai : un passage éclair hors de l'écran (notification, changement d'appli) ne met pas en pause
    attentes.set(code, setTimeout(() => { attentes.delete(code); enchainer(P, async () => {
      if (P.etat.pauseDepuis || !soloSeul(P)) return;
      P.etat.pauseDepuis = Date.now(); clearTimeout(P.minuteur);
      await sauver(P);
    }).catch((e) => console.error("pause", e.message)); }, 5000));
  }
}

// Les actions d'une même partie passent une par une, dans l'ordre d'arrivée.
function enchainer(P, fn) {
  const suite = P.file.then(fn, fn);
  P.file = suite.catch(() => {});
  return suite;
}

async function sauver(P) {
  const fini = P.etat.deroule.phase === "fin";
  if (fini && P.etat.classe && !P.etat.elo) await calculerElo(P).catch((e) => console.error("elo", e.message));
  if (fini && P.etat.campagne && !P.etat.campagneRes) await etoilesCampagne(P).catch((e) => console.error("campagne", e.message));
  if (fini && P.etat.defi && !P.etat.defiRes) await require("./defi").enregistrer(P).catch((e) => console.error("défi", e.message));
  if (fini && !P.etat.resumeFait) await resumer(P).catch((e) => console.error("résumé", e.message));
  await q(`update parties set jeu = $2, maj_le = now()${fini ? ", etat = 'terminee'" : ""} where id = $1`, [P.id, P.etat]);
  // succès débloqués par cette partie (une fois la partie enregistrée comme terminée), montrés sur l'écran de fin
  if (fini && !P.etat.succesNouveaux) {
    P.etat.succesNouveaux = {};
    for (const [joueurId, place] of Object.entries(P.places)) {
      try { const r = await SUCCES.verifier(joueurId); if (r.nouveaux.length) P.etat.succesNouveaux[place] = r.nouveaux; }
      catch (e) { console.error("succès", e.message); }
    }
    await q("update parties set jeu = $2 where id = $1", [P.id, P.etat]);
  }
  if (fini) { clearTimeout(P.minuteur); setTimeout(() => parties.delete(P.code), 10 * 60 * 1000); }
}

// À la fin : le résumé de la partie pour le profil de chaque joueur (place, commerce, trésorerie nette, elo)
async function resumer(P) {
  P.etat.resumeFait = true;
  const h = P.etat.historique.at(-1);
  if (!h) return;
  const lieu = (D.LIEUX[P.etat.contexte.lieu] || {}).nom || "";
  for (const [joueurId, place] of Object.entries(P.places)) {
    const j = P.etat.joueurs[place]; if (!j) continue;
    const r = { rang: h.classement.indexOf(place) + 1, nb: h.classement.length, enseigne: j.enseigne || null, secteur: j.secteur || null, lieu,
      duree: P.etat.duree, classe: !!P.etat.classe, tresoNette: Math.round(M.tresoNette(j)),
      // pour les succès
      note: j.note, dette: Math.round(j.dette), faillites: j.faillites, encheres: j.encheres || 0, coups: !!P.etat.options.coups,
      coupsReussis: j.coupsReussis || 0, coupsTentes: j.coupsTentes || 0, innovations: (j.innovations || []).filter((i) => i.reussie).length,
      // bêta 4 : valeur de la boîte, affaires gagnées, améliorations
      ...(P.etat.b4 ? (() => { const e4 = P.etat.b4, j4 = e4.joueurs[e4.ordre.indexOf(place)]; const M4 = require("./jeu/beta4/moteur");
        return j4 ? { valeur: Math.round(M4.valeur(j4)), affaires: P.etat.historique.reduce((s, x) => s + ((x.rapport && x.rapport.affaires) || []).filter((a) => (a.gagnants || []).includes(place)).length, 0),
          amelio2: Object.values(j4.niv).every((v) => v >= 2), b2: !!j4.b2 } : {}; })() : {}), elo: P.etat.elo && P.etat.elo[place] ? P.etat.elo[place].delta : null,
      forfait: P.etat.deroule.arretee && P.etat.deroule.arretee.par === place ? true : undefined };
    await q("update participants set resume = $3 where partie_id = $1 and joueur_id = $2", [P.id, joueurId, r]);
  }
}

// Campagne : les étoiles de cette partie s'ajoutent à celles déjà gagnées sur le niveau (on garde chaque étoile faite une fois),
// et le record de l'objectif chiffré.
async function etoilesCampagne(P) {
  const [joueurId, place] = Object.entries(P.places)[0] || [];
  const n = P.etat.campagne;
  if (joueurId === undefined) { P.etat.campagneRes = { niveau: n, faites: [false, false, false] }; return; }
  const r = CAMP.etoilesDe(P.etat, place);
  const avant = (await q("select etoiles, detail from campagne where joueur_id = $1 and niveau = $2", [joueurId, n])).rows[0];
  const d0 = (avant && avant.detail) || { faites: [false, false, false], record: null };
  const faites = d0.faites.map((x, k) => x || r.faites[k]);
  const record = r.mesure == null ? d0.record : d0.record == null ? r.mesure : Math.max(d0.record, r.mesure);
  const total = faites.filter(Boolean).length;
  await q(`insert into campagne (joueur_id, niveau, etoiles, detail, maj_le) values ($1, $2, $3, $4, now())
    on conflict (joueur_id, niveau) do update set etoiles = $3, detail = $4, maj_le = now()`, [joueurId, n, total, { faites, record }]);
  const niv = CAMP.niveau(n);
  P.etat.campagneRes = { niveau: n, titre: niv.titre, textes: CAMP.publicNiveau(niv).etoiles, faites: r.faites, avant: d0.faites, total, mesure: r.mesure, brute: r.brute, condRatee: r.condRatee, record, unite: niv.mesure ? niv.unite : null, mission: niv.mission, faillite: P.etat.joueurs[place].faillites > 0,
    nouvelles: r.faites.filter((x, k) => x && !d0.faites[k]).length, suivant: CAMP.niveau(n + 1) ? n + 1 : null, debloque: total > 0 };
}

// Elo d'une partie classée : chaque joueur est comparé à chacun des autres vrais joueurs (les bots ne comptent pas).
// Partie rapide ×0,5, normale ×1, longue ×1,25 ; les 5 premières parties classées comptent 1,5 fois plus.
const POIDS_DUREE = { 3: .5, 5: 1, 8: 1.25 };
async function calculerElo(P) {
  const h = P.etat.historique.at(-1);
  const parPlace = Object.fromEntries(Object.entries(P.places).map(([joueurId, place]) => [place, joueurId]));
  const ordre = h ? h.classement.filter((place) => parPlace[place] !== undefined) : []; // humains, du 1er au dernier
  if (ordre.length < 2) { P.etat.elo = {}; return; }
  const ok = (await q("update parties set elo_fait = true where id = $1 and not elo_fait returning id", [P.id])).rows.length;
  if (!ok) { P.etat.elo = {}; return; }
  const js = (await q("select id, elo, classees from joueurs where id = any($1::bigint[])", [ordre.map((pl) => parPlace[pl])])).rows;
  const info = Object.fromEntries(js.map((j) => [String(j.id), j]));
  const poids = POIDS_DUREE[P.etat.duree] || 1, n = ordre.length, deltas = {};
  ordre.forEach((pl, i) => {
    const moi = info[parPlace[pl]]; let somme = 0;
    ordre.forEach((pl2, k) => { if (k === i) return; const lui = info[parPlace[pl2]]; somme += (i < k ? 1 : 0) - 1 / (1 + Math.pow(10, (lui.elo - moi.elo) / 400)); });
    deltas[pl] = Math.round(32 * poids * (moi.classees < 5 ? 1.5 : 1) * somme / (n - 1));
  });
  for (const [i, pl] of ordre.entries()) await q("update joueurs set elo = greatest(0, elo + $2), elo_max = greatest(elo_max, elo + $2), classees = classees + 1, dernier_delta = $2, victoires_classees = victoires_classees + $3 where id = $1", [parPlace[pl], deltas[pl], i === 0 ? 1 : 0]);
  P.etat.elo = Object.fromEntries(ordre.map((pl) => { const a = info[parPlace[pl]].elo; return [pl, { delta: deltas[pl], avant: a, apres: Math.max(0, a + deltas[pl]) }]; }));
}

function planifier(P, reveil) {
  clearTimeout(P.minuteur);
  if (!reveil) return;
  const delai = Math.max(50, Math.min(reveil - Date.now() + 30, 2 ** 31 - 1));
  P.minuteur = setTimeout(() => enchainer(P, async () => {
    const avant = JSON.stringify(P.etat.deroule);
    const r = R.avancer(P.etat, Date.now());
    if (JSON.stringify(P.etat.deroule) !== avant) { await sauver(P); prevenir(P.code); }
    planifier(P, r);
  }).catch((e) => console.error("Partie " + P.code + " :", e)), delai);
}

// Lancement : crée l'état du jeu à partir des participants de la salle d'attente.
async function lancer(sql, partie, parts) {
  const participants = parts.map((x) => ({ id: String(x.place), nom: x.bot_nom || x.pseudo, bot: !!x.bot_nom }));
  const etat = R.demarrer(crypto.randomBytes(8).toString("hex"), participants, partie.reglages, Date.now());
  // Première partie : les joueurs aidés (jamais en classée)
  if (!partie.reglages.classe) etat.premiere = parts.filter((x) => x.premiere && !x.bot_nom).map((x) => String(x.place));
  R.avancer(etat, Date.now());
  await sql("update parties set jeu = $2 where id = $1", [partie.id, etat]);
  parties.delete(partie.code);
  return etat;
}
// À appeler après la transaction du lancement, pour programmer les réveils.
async function apresLancement(code) { await charger(code); }

async function agir(code, joueurId, type, data) {
  const P = await charger(code);
  if (!P) throw new R.ErreurAction("Cette partie n'est pas en cours.");
  const place = P.places[String(joueurId)];
  if (place === undefined) throw new R.ErreurAction("Tu ne joues pas dans cette partie.");
  if (P.etat.pauseDepuis) await presence(code, joueurId, true); // jouer, c'est être là
  return enchainer(P, async () => {
    const now = Date.now();
    R.agir(P.etat, place, type, data, now);
    // jusqu'où ce joueur a joué (année en cours de décision, 0 pendant le lancement)
    const an = P.etat.deroule.phase === "annee" ? P.etat.annee + 1 : P.etat.annee;
    q("update participants set dernier_an = greatest(dernier_an, $3), derniere_action = now() where joueur_id = $2 and partie_id = (select id from parties where code = $1 order by id desc limit 1)", [code, joueurId, an]).catch((e) => console.error(e));
    planifier(P, R.avancer(P.etat, now));
    await sauver(P);
    prevenir(code);
    return true;
  });
}

// Vue d'un joueur sur la partie en cours (null si la partie n'a pas encore d'état de jeu).
async function vueJeu(code, joueurId) {
  let P = parties.get(code);
  if (!P) {
    P = await charger(code);
    if (!P) {
      // partie terminée : on relit l'état final
      const t = (await q("select p.id, p.jeu from parties p where p.code = $1 and p.etat = 'terminee' order by id desc limit 1", [code])).rows[0];
      if (!t || !t.jeu || !t.jeu.deroule) return null;
      const pl = (await q("select place from participants where partie_id = $1 and joueur_id = $2", [t.id, joueurId])).rows[0];
      return pl ? R.vue(t.jeu, String(pl.place), Date.now()) : null;
    }
  }
  const place = P.places[String(joueurId)];
  return place === undefined ? null : R.vue(P.etat, place, Date.now());
}

// Résumé pour l'accueil (parties en cours en mémoire, ou terminées relues en base)
async function resumeJeu(code, joueurId) {
  let P = parties.get(code) || await charger(code).catch(() => null);
  if (P) { const place = P.places[String(joueurId)]; return place === undefined ? null : R.resume(P.etat, place, Date.now()); }
  const t = (await q("select p.id, p.jeu from parties p where p.code = $1 and p.etat = 'terminee' order by id desc limit 1", [code])).rows[0];
  if (!t || !t.jeu || !t.jeu.deroule) return null;
  const pl = (await q("select place from participants where partie_id = $1 and joueur_id = $2", [t.id, joueurId])).rows[0];
  return pl ? R.resume(t.jeu, String(pl.place), Date.now()) : null;
}

// Au démarrage du serveur : reprendre les parties en cours.
async function reprendre() {
  const r = await q("select code from parties where etat = 'en_cours' and jeu ? 'deroule'");
  for (const { code } of r.rows) await charger(code).catch((e) => console.error("Reprise " + code + " :", e.message));
  if (r.rows.length) console.log(r.rows.length + " partie(s) reprise(s)");
}

module.exports = { presence, resumeJeu, lancer, apresLancement, agir, vueJeu, reprendre, brancherPrevenir, ErreurAction: R.ErreurAction };
