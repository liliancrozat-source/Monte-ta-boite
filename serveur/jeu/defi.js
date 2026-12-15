"use strict";
// Défi du jour : une partie bêta 4 préparée à l'avance, que tous les joueurs du jour reprennent à l'identique
// et jouent sur 3 ans. Le passé (ouverture et années précédentes) est joué par des bots, puis le joueur prend
// une des boutiques et le scénario règle sa situation (caisse, dette, équipe, améliorations...).
// L'état fabriqué est un vrai état de partie en ligne (deroule.js) : le serveur le reprend tel quel.
// Rien ici ne dépend du serveur : tout part d'une graine, donc le même défi se refabrique à l'identique.

const R = require("./deroule");
const D4 = require("./deroule4");
const M4 = require("./beta4/moteur");
const SCENARIOS = require("./defi-scenarios");

const NOMS = ["Gérard", "Josiane", "Nadia", "Marcel", "Inès", "Fabrice"];
const SECTEURS = ["bar", "boulangerie", "restaurant", "coiffeur", "vetements"];
const ANS_JOUES = 3;
const clone = (x) => JSON.parse(JSON.stringify(x));
const jb = (etat, ref) => etat.b4.joueurs[etat.b4.ordre.indexOf(ref)];

// ---------- fabrication ----------
function fabriquer(sc, graine) {
  const total = sc.total || ANS_JOUES, depart = total - ANS_JOUES + 1; // année où le joueur prend la main
  const n = sc.joueurs || 4, h = M4.rng(graine + ":defi");
  const tirer = (t) => t[Math.floor(h() * t.length)];
  const secteurs = (sc.secteurs || []).slice(); while (secteurs.length < n) secteurs.push(tirer(SECTEURS));
  const participants = Array.from({ length: n }, (_, i) => ({ id: String(i), nom: NOMS[i], bot: true }));
  const etat = R.demarrer(graine, participants, { exercices: total, coups: !sc.sansCoups, region: "paris", difficulte: "normal" }, 0);
  const e = etat.b4;
  // pas de climat ni de profil tiré : le scénario fixe le quartier et l'imprévu
  e.climat = "calme"; e.regle = sc.regle || "normal";
  e.imprevu = sc.imprevu ? { type: sc.imprevu.type, an: depart - 1 + sc.imprevu.an } : null;
  for (const l of e.q.locaux) l.foule = M4.foule(e, l.zone, 1);
  for (const k of ["sansEmprunt", "sansAffaires", "sansCoups", "sansHandicaps"]) if (sc[k]) e[k] = true;
  e.joueurs.forEach((j, i) => { etat.joueurs[j.ref].secteur = secteurs[i];
    j.strat = i === 0 ? sc.passe || "bon" : (sc.bots || [])[i - 1] || "bon";
    if (sc.apport) j.caisse = j.apport = i === 0 ? sc.apport : sc.apportBots || sc.apport; });
  const meta = { id: sc.id, titre: sc.titre, accroche: sc.accroche, famille: sc.famille, mesure: sc.mesure || "valeur", total, depart, choixLocal: !!sc.choixLocal };

  // le joueur choisit son local : il prend la place 0 dès le début, la partie s'arrête à l'ouverture
  if (sc.choixLocal) {
    prendre(etat, "0", sc);
    R.avancer(etat, 0);
    etat.defi = { ...meta, passe: [], place: "0" };
    return { ...meta, graine, place: "0", etat: clone(etat) };
  }
  // sinon les bots jouent le passé, étape par étape, jusqu'au bilan de l'année qui précède la reprise
  // (ou la révélation des locaux si la partie commence à l'année 1)
  let now = 0;
  for (let garde = 0; garde < 5000; garde++) {
    const d = etat.deroule;
    if (depart === 1 ? d.phase === "revelation" : d.phase === "bilan" && etat.annee === depart - 1) break;
    if (d.phase === "fin") throw new Error("défi : la partie s'est finie avant la reprise");
    if (R.etape(etat, now) !== "encore") now += 3600e3;
  }
  // la boutique reprise, selon son rang au moment de la reprise
  const cl = M4.classement(e).map((i) => e.joueurs[i].ref);
  const place = depart === 1 ? "0" : sc.place === "premier" ? cl[0] : sc.place === "dernier" ? cl.at(-1) : sc.place === "deuxieme" ? cl[1] : "0";
  // le passé tel que les bots l'ont joué, pour l'écran « situation de départ »
  meta.passe = etat.historique.map((x) => ({ annee: x.annee, scores: x.scores }));
  if (sc.moi) appliquer(e, jb(etat, place), sc.moi);
  if (sc.eux) for (const j of e.joueurs) if (j.ref !== place) appliquer(e, j, sc.eux);
  prendre(etat, place, sc);
  D4.synchroniser(etat);
  // le joueur est prêt au bilan : l'année de la reprise commence tout de suite (situation déjà réglée)
  etat.deroule.prets[place] = true;
  R.etape(etat, now);
  etat.defi = { ...meta, place };
  return { ...meta, graine, place, etat: clone(etat) };
}
// la place devient celle d'un humain (son nom sera celui du joueur en ligne)
function prendre(etat, place, sc) {
  etat.joueurs[place].bot = false;
  delete jb(etat, place).strat;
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
// fait jouer le défi au joueur avec une stratégie de bot (pour tester le défi)
function jouer(defi, strat) {
  const etat = clone(defi.etat);
  etat.joueurs[defi.place].bot = true; jb(etat, defi.place).strat = strat;
  let now = 0;
  for (let garde = 0; garde < 5000 && etat.deroule.phase !== "fin"; garde++) if (R.etape(etat, now) !== "encore") now += 3600e3;
  return { score: mesurer(etat), etat };
}
// le score du joueur à la fin d'une partie de défi
function mesurer(etat) {
  const e = etat.b4, j = jb(etat, etat.defi.place), valeur = Math.round(M4.valeur(j)), cl = M4.classement(e);
  switch (etat.defi.mesure) {
    case "tresorerie": return Math.round(j.caisse);
    case "clients": return Math.round((j.hist.at(-1) || {}).servi || 0);
    case "nette": return Math.round(valeur - M4.dette(j));
    case "rang": return (e.joueurs.length - cl.indexOf(j.id)) * 1e7 + valeur; // le rang d'abord, la valeur départage
    case "ecart3": return Math.round(valeur - M4.valeur(e.joueurs[cl[2]]));
    default: return valeur;
  }
}
// ce qu'on affiche du score (le rang compte en premier dans la mesure « rang »)
function lireScore(mesure, score, nb = 4) {
  if (mesure === "rang") { const r = nb + 1 - Math.floor(score / 1e7); return { rang: r, valeur: score % 1e7 }; }
  return { valeur: score };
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
  let dernier = null;
  for (let k = 0; k < essais; k++) {
    let d; try { d = fabriquer(sc, "defi:" + date + ":" + k); } catch (err) { console.error("défi " + sc.id, err.message); continue; }
    // (un défi où l'on choisit son local se contrôle avec une ouverture jouée par le bot)
    const ev = evaluer(d);
    dernier = { ...d, date, controle: ev };
    if (ev.ok) break;
  }
  return dernier;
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

module.exports = { fabriquer, jouer, mesurer, lireScore, evaluer, duJour, scenarioDuJour, SCENARIOS };
