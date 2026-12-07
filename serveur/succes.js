// Succès : des badges, sans effet sur le jeu. Calculés à partir des parties terminées (leur résumé), du profil,
// des amis et de la campagne. Un succès obtenu est enregistré avec sa date et ne se perd plus.
"use strict";
const express = require("express");
const { q } = require("./db");
const { exigerConnexion } = require("./comptes");

const BASE = ["restaurant", "boulangerie", "bar", "coiffeur", "vetements", "sport"];
const LIGUES = [["argent", "Argent", 1100], ["or", "Or", 1250], ["platine", "Platine", 1400], ["diamant", "Diamant", 1550]];
const nb = (liste, f) => liste.filter(f).length;
const somme = (liste, f) => liste.reduce((a, x) => a + (f(x) || 0), 0);

// valeur(c) : où en est le joueur ; cible : à atteindre. famille : debut, gestion, coups, classe, campagne.
const SUCCES = [
  { id: "premiere", famille: "debut", nom: "Premier comptoir", desc: "Finir ta première partie", cible: 1, valeur: (c) => c.r.length },
  { id: "victoire", famille: "debut", nom: "Le goût de la victoire", desc: "Gagner une partie", cible: 1, valeur: (c) => nb(c.r, (x) => x.rang === 1) },
  { id: "touche", famille: "debut", nom: "Touche-à-tout", desc: "Jouer les 6 secteurs de base : resto, boulangerie, bar, coiffeur, vêtements, salle de sport", cible: 6, valeur: (c) => new Set(c.r.map((x) => x.secteur).filter((s) => BASE.includes(s))).size },
  { id: "habitue1", famille: "debut", nom: "Habitué", palier: 1, desc: "Terminer 10 parties", cible: 10, valeur: (c) => c.r.length },
  { id: "habitue2", famille: "debut", nom: "Pilier du quartier", palier: 2, desc: "Terminer 50 parties", cible: 50, valeur: (c) => c.r.length },
  { id: "habitue3", famille: "debut", nom: "Légende du quartier", palier: 3, desc: "Terminer 100 parties", cible: 100, valeur: (c) => c.r.length },

  { id: "millionnaire", famille: "gestion", nom: "Grosse boîte", desc: "Finir une partie avec une boîte qui vaut 200 000 €", cible: 1, valeur: (c) => nb(c.r, (x) => x.valeur >= 200000 || x.tresoNette >= 1e6) },
  { id: "zerodette", famille: "gestion", nom: "Zéro dette", desc: "Gagner une partie sans aucune dette à la fin", cible: 1, valeur: (c) => nb(c.r, (x) => x.rang === 1 && x.dette === 0) },
  { id: "clientroi", famille: "gestion", nom: "Client roi", desc: "Finir une partie avec une note des clients de 4,5 ou plus", cible: 1, valeur: (c) => nb(c.r, (x) => x.note >= 4.5) },
  { id: "priseur", famille: "gestion", nom: "Homme d'affaires", desc: "Remporter 5 affaires du quartier", cible: 5, valeur: (c) => somme(c.r, (x) => (x.affaires || 0) + (x.encheres || 0)) },
  { id: "phenix", famille: "gestion", nom: "Phénix", desc: "Faire faillite et finir quand même sur le podium", cible: 1, valeur: (c) => nb(c.r, (x) => x.faillites > 0 && x.rang <= 3 && x.nb >= 3) },
  { id: "visionnaire", famille: "gestion", nom: "Visionnaire", desc: "Finir une partie avec le marketing, la salle et la carte au niveau 2", cible: 1, valeur: (c) => nb(c.r, (x) => x.amelio2 || x.innovations >= 3) },
  { id: "empire", famille: "gestion", nom: "Deux adresses", desc: "Ouvrir une 2e boutique et gagner la partie", cible: 1, valeur: (c) => nb(c.r, (x) => x.b2 && x.rang === 1) },

  { id: "pasvu", famille: "coups", nom: "Pas vu, pas pris", desc: "Réussir 3 coups en douce sans te faire prendre", cible: 3, valeur: (c) => somme(c.r, (x) => x.coupsReussis) },
  { id: "incorruptible", famille: "coups", nom: "Incorruptible", desc: "Gagner une partie avec coups bas sans en faire un seul", cible: 1, valeur: (c) => nb(c.r, (x) => x.coups && x.rang === 1 && x.coupsTentes === 0) },

  { id: "arene", famille: "classe", nom: "Dans l'arène", desc: "Jouer ta première partie classée", cible: 1, valeur: (c) => c.classees },
  ...LIGUES.map(([id, nom, elo], k) => ({ id: "ligue_" + id, famille: "classe", palier: k + 1, nom: "Ligue " + nom, desc: "Atteindre " + elo + " elo", cible: elo, depart: 1000, valeur: (c) => c.eloMax })),
  { id: "serie", famille: "classe", nom: "En série", desc: "Gagner 3 parties classées d'affilée", cible: 3, valeur: (c) => c.serie },
  { id: "bande", famille: "classe", nom: "La bande", desc: "Avoir 5 amis", cible: 5, valeur: (c) => c.amis },
  { id: "potes", famille: "classe", nom: "Entre potes", desc: "Terminer 10 parties avec des amis", cible: 10, valeur: (c) => c.avecAmis },

  { id: "marais", famille: "campagne", nom: "Le Marais", desc: "Réussir les 10 niveaux du chapitre 1", cible: 10, valeur: (c) => c.niveaux },
  { id: "perfection", famille: "campagne", nom: "Perfectionniste", desc: "30 étoiles sur 30 au chapitre 1", cible: 30, valeur: (c) => c.etoiles },
  { id: "vieuxport", famille: "campagne", nom: "Le Vieux-Port", desc: "Réussir les 10 niveaux du chapitre 2", cible: 10, valeur: (c) => c.niveaux2 || 0 },
  { id: "perfection2", famille: "campagne", nom: "Roi du Vieux-Port", desc: "30 étoiles sur 30 au chapitre 2", cible: 30, valeur: (c) => c.etoiles2 || 0 },
];

async function contexte(moi) {
  // parties terminées (pas celles arrêtées avant la 3e année), de la plus ancienne à la plus récente
  const r = (await q(`select pa.resume from participants pa join parties p on p.id = pa.partie_id
    where pa.joueur_id = $1 and p.etat = 'terminee' and pa.resume is not null and pa.dernier_an >= 3 order by p.maj_le`, [moi])).rows.map((x) => x.resume).filter((x) => !x.forfait);
  const j = (await q("select classees, elo_max from joueurs where id = $1", [moi])).rows[0];
  let serie = 0, cours = 0;
  for (const x of r) if (x.classe) { cours = x.rang === 1 ? cours + 1 : 0; serie = Math.max(serie, cours); }
  const amis = Number((await q("select count(*) n from amis where (de = $1 or a = $1) and statut = 'ami'", [moi])).rows[0].n);
  const avecAmis = Number((await q(`select count(distinct pa.partie_id) n from participants pa join parties p on p.id = pa.partie_id and p.etat = 'terminee'
    join participants pb on pb.partie_id = pa.partie_id and pb.joueur_id is not null and pb.joueur_id <> $1
    join amis x on x.statut = 'ami' and ((x.de = $1 and x.a = pb.joueur_id) or (x.a = $1 and x.de = pb.joueur_id))
    where pa.joueur_id = $1 and pa.dernier_an >= 3`, [moi])).rows[0].n);
  const camp = (await q("select count(*) filter (where etoiles > 0 and niveau between 1 and 10) niveaux, coalesce(sum(etoiles) filter (where niveau between 1 and 10), 0) etoiles, count(*) filter (where etoiles > 0 and niveau between 11 and 20) niveaux2, coalesce(sum(etoiles) filter (where niveau between 11 and 20), 0) etoiles2 from campagne where joueur_id = $1", [moi])).rows[0];
  return { r, classees: j.classees, eloMax: j.elo_max, serie, amis, avecAmis, niveaux: Number(camp.niveaux), etoiles: Number(camp.etoiles), niveaux2: Number(camp.niveaux2), etoiles2: Number(camp.etoiles2) };
}

// Calcule tous les succès, enregistre ceux qui viennent d'être obtenus et les renvoie à part.
async function verifier(moi) {
  const c = await contexte(moi);
  const deja = new Map((await q("select id, obtenu_le from succes where joueur_id = $1", [moi])).rows.map((x) => [x.id, x.obtenu_le]));
  const nouveaux = [];
  const liste = SUCCES.map((s) => {
    const v = Math.max(0, s.valeur(c) || 0);
    let date = deja.get(s.id) || null;
    if (!date && v >= s.cible) { date = new Date(); nouveaux.push(s); }
    const base = s.depart || 0;
    return { id: s.id, famille: s.famille, nom: s.nom, desc: s.desc, palier: s.palier || null, obtenu: !!date, le: date,
      valeur: Math.min(v, s.cible), cible: s.cible, progres: date ? 1 : Math.max(0, Math.min(1, (v - base) / (s.cible - base))) };
  });
  for (const s of nouveaux) await q("insert into succes (joueur_id, id) values ($1, $2) on conflict do nothing", [moi, s.id]);
  return { liste, nouveaux: nouveaux.map((s) => ({ id: s.id, famille: s.famille, nom: s.nom, desc: s.desc })) };
}

function routes() {
  const r = express.Router();
  r.get("/moi/succes", exigerConnexion, async (req, res, next) => {
    try { const x = await verifier(req.joueur.id); res.json({ succes: x.liste, nouveaux: x.nouveaux }); } catch (e) { next(e); }
  });
  return r;
}

module.exports = { SUCCES, verifier, routes };
