"use strict";
// Défi du jour : une partie bêta 4 préparée à l'avance, que tous les joueurs du jour reprennent à l'identique
// et jouent sur 3 ans. Le passé (ouverture et années précédentes) est joué par des bots, puis le joueur prend
// une des boutiques et le scénario règle sa situation (caisse, dette, équipe, améliorations...).
// Rien ici ne dépend du serveur : tout part d'une graine, donc le même défi se refabrique à l'identique.

const D4 = require("./deroule4");
const M4 = require("./beta4/moteur");
const SCENARIOS = require("./defi-scenarios");

const NOMS = ["Le Comptoir", "Chez Mona", "Le Zinc", "Les Halles", "Le Coin", "La Fabrique"];
const SECTEURS = ["bar", "boulangerie", "restaurant", "coiffeur", "vetements"];
const ANS_JOUES = 3;
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- fabrication ----------
function fabriquer(sc, graine) {
  const total = sc.total || ANS_JOUES, depart = total - ANS_JOUES + 1; // année où le joueur prend la main
  const n = sc.joueurs || 4, h = M4.rng(graine + ":defi");
  const tirer = (t) => t[Math.floor(h() * t.length)];
  const secteurs = (sc.secteurs || []).slice(); while (secteurs.length < n) secteurs.push(tirer(SECTEURS));
  const etat = { graine, duree: total, difficulte: "normal", version: 4, contexte: {}, deroule: {}, historique: [], joueurs: {} };
  for (let i = 0; i < n; i++) etat.joueurs["p" + i] = { nom: NOMS[i], bot: true, secteur: secteurs[i] };
  D4.init(etat);
  const e = etat.b4;
  // pas de climat ni de profil tiré : le scénario fixe le quartier et l'imprévu
  e.climat = "calme"; e.regle = sc.regle || "normal";
  e.imprevu = sc.imprevu ? { type: sc.imprevu.type, an: depart - 1 + sc.imprevu.an } : null;
  for (const l of e.q.locaux) l.foule = M4.foule(e, l.zone, 1);
  e.joueurs.forEach((j, i) => { j.secteur = secteurs[i]; j.strat = i === 0 ? sc.passe || "bon" : (sc.bots || [])[i - 1] || "bon";
    if (sc.apport) j.caisse = j.apport = i === 0 ? sc.apport : sc.apportBots || sc.apport; });
  // choix du local par le joueur : on garde l'état juste avant l'ouverture, pour le jeu en ligne
  // (pour le contrôle du défi, l'ouverture est jouée par un bot)
  const avantOuverture = sc.choixLocal ? clone(etat) : null;
  // ouverture et années passées, jouées par les bots
  D4.resoudreOuverture(etat, {}); D4.resoudreOffres(etat); etat.deroule.perdants = []; D4.finirOuverture(etat, {});
  for (let an = 1; an < depart; an++) { D4.debuterAnnee(etat); D4.resoudre(etat, {}); }
  // la boutique du joueur : selon son rang au moment de la reprise
  const cl = M4.classement(e);
  const place = depart === 1 ? 0 : sc.place === "premier" ? cl[0] : sc.place === "dernier" ? cl[cl.length - 1] : sc.place === "deuxieme" ? cl[1] : 0;
  const moi = e.joueurs[place];
  if (sc.moi) appliquer(e, moi, sc.moi);
  if (sc.eux) for (const j of e.joueurs) if (j !== moi) appliquer(e, j, sc.eux);
  for (const k of ["sansEmprunt", "sansAffaires", "sansCoups", "sansHandicaps"]) if (sc[k]) e[k] = true;
  delete moi.strat;
  etat.joueurs[moi.ref].bot = false; etat.joueurs[moi.ref].nom = moi.nom = NOMS[0];
  return { id: sc.id, titre: sc.titre, accroche: sc.accroche, mesure: sc.mesure || "valeur", graine, total, depart, place, choixLocal: !!sc.choixLocal, etat: clone(etat), avantOuverture };
}

// réglages du scénario sur une boutique : valeurs absolues, ou relatives avec "+"/"-" ou "x"
function regler(v, r) { if (typeof r === "number") return r; const m = /^([+x-])([\d.]+)$/.exec(String(r)); if (!m) return v;
  return m[1] === "+" ? v + +m[2] : m[1] === "-" ? v - +m[2] : v * +m[2]; }
function appliquer(e, j, m) {
  if (m.caisse !== undefined) j.caisse = Math.round(regler(j.caisse, m.caisse));
  if (m.dette) j.dettes.push({ capital: m.dette, reste: m.dette });
  if (m.sansDette) j.dettes = [];
  if (m.rep !== undefined) j.rep = Math.min(5, Math.max(1, regler(j.rep, m.rep)));
  if (m.staff !== undefined) j.staff = Math.max(1, Math.round(regler(j.staff, m.staff)));
  if (m.surface !== undefined) j.surface = Math.max(20, Math.round(regler(j.surface, m.surface)));
  if (m.niv) for (const [f, v] of Object.entries(m.niv)) { const a = j.niv[f] || 0; j.niv[f] = Math.min(4, Math.max(0, Math.round(regler(a, v)))); if (j.niv[f] > a) j.investi += (j.niv[f] - a) * M4.P.AMELIO[0]; }
  if (m.prix !== undefined) j.prix = regler(j.prix, m.prix);
  if (m.loyer) j.h = { ...(j.h || {}), loyer: m.loyer };
}

// ---------- jouer le défi ----------
// fait jouer les 3 ans au joueur avec une stratégie de bot (pour tester le défi), ou avec des décisions données
function jouer(defi, strat, decisions) {
  const etat = clone(defi.etat), e = etat.b4, moi = e.joueurs[defi.place];
  if (strat) { moi.strat = strat; etat.joueurs[moi.ref].bot = true; }
  for (let an = defi.depart; an <= defi.total; an++) {
    D4.debuterAnnee(etat);
    D4.resoudre(etat, decisions ? { [moi.ref]: decisions[an - defi.depart] } : {});
  }
  return { score: mesurer(defi, e, moi), etat };
}
function mesurer(defi, e, j) {
  const valeur = Math.round(M4.valeur(j)), cl = M4.classement(e);
  switch (defi.mesure) {
    case "tresorerie": return Math.round(j.caisse);
    case "clients": return Math.round(j.hist.at(-1).servi);
    case "nette": return Math.round(valeur - M4.dette(j));
    case "rang": return (e.joueurs.length - cl.indexOf(j.id)) * 1e7 + valeur; // le rang d'abord, la valeur départage
    case "ecart3": return Math.round(valeur - M4.valeur(e.joueurs[cl[2]]));
    default: return valeur;
  }
}

// ---------- contrôle : le défi récompense-t-il la réflexion ? ----------
// compare ce que font un joueur qui ne touche à rien, un joueur moyen et un très bon joueur
function evaluer(defi) {
  const r = {};
  for (const s of ["passif", "normal", "bon", "expert"]) r[s] = jouer(defi, s).score;
  // le bon joueur doit nettement battre celui qui ne touche à rien, sinon le défi ne récompense pas la réflexion
  const haut = Math.max(r.bon, r.expert), bas = r.passif;
  const echelle = Math.max(1, Math.abs(haut), Math.abs(bas));
  return { ...r, ecart: (haut - bas) / echelle, ok: haut > bas && (haut - bas) / echelle >= .12 };
}

// défi d'un jour donné : le scénario suit la rotation, la graine dépend de la date
function duJour(date, essais = 6) {
  const sc = scenarioDuJour(date);
  for (let k = 0; k < essais; k++) { const d = fabriquer(sc, "defi:" + date + ":" + k); const ev = evaluer(d); if (ev.ok || k === essais - 1) return { ...d, controle: ev }; }
}
// rotation : un scénario ne revient pas avant d'avoir passé tous les autres, et jamais deux jours de suite la même famille
function scenarioDuJour(date) {
  const jour = Math.floor(Date.parse(date + "T12:00:00Z") / 864e5);
  const tour = Math.floor(jour / SCENARIOS.length), h = M4.rng("rotation:" + tour);
  const ordre = SCENARIOS.map((s, i) => ({ i, t: h() })).sort((a, b) => a.t - b.t).map((x) => x.i);
  for (let k = 1; k < ordre.length; k++) if (SCENARIOS[ordre[k]].famille === SCENARIOS[ordre[k - 1]].famille) {
    const m = ordre.findIndex((x, y) => y > k && SCENARIOS[x].famille !== SCENARIOS[ordre[k - 1]].famille && (y + 1 >= ordre.length || SCENARIOS[ordre[y + 1]].famille !== SCENARIOS[ordre[k]].famille));
    if (m > 0) [ordre[k], ordre[m]] = [ordre[m], ordre[k]];
  }
  return SCENARIOS[ordre[jour % SCENARIOS.length]];
}

module.exports = { fabriquer, jouer, mesurer, evaluer, duJour, scenarioDuJour, SCENARIOS };
