// Les actions de l'année : « Ne rien faire » plus 3 actions tirées chaque année.
// Une propre au secteur, une selon la situation (sinon commune), une commune. Jamais la même deux ans de suite.
// appliquer(h, x) : x = { j, s, lieu, dernier, regle, profil } ; renvoie { mods, verdict } ;
// les effets durables sont écrits sur le joueur (renov, bonusClients, fixeMult, loyerMult, capaciteMult, differe, decor).
const D = require("./donnees");

const pc = (x) => Math.round(x * 100) + " %";
// le marketing suit la règle du quartier et le profil, comme avant
const pub = (x, gain) => 1 + gain * (x.regle.marketing || 1) * (x.profil.marketing || 1);
const masse = (x) => x.j.salaries * x.s.salaire; // salaires annuels
const plus = (j, k, f) => { j[k] = (j[k] || 1) * f; };
const decor = (j, d) => { j.decor = Array.from(new Set((j.decor || []).concat(d))); };
const differe = (j, an, eff) => { j.differe = (j.differe || []).concat({ an, ...eff }); };

const ACTIONS = {
  // ---------- communes ----------
  insta: { effet: (x) => ({ clients: pub(x, .1) }), type: "commun", nom: "Campagne Instagram", cout: () => 3000, txt: () => "+10 % de clients cette année",
    appliquer: (h, x) => ({ mods: { marketing: pub(x, .1) } }) },
  formation: { type: "commun", nom: "Former l'équipe", cout: () => 3000, txt: () => "Note +0,1, l'effet dure",
    appliquer: () => ({ mods: { note: .1 } }) },
  renov: { type: "commun", nom: "Rénover la salle", cout: () => 15000, txt: () => "+4 % de clients pour toute la partie",
    appliquer: (h, x) => { x.j.renov += 1; return { mods: {} }; } },
  flyers: { effet: (x) => ({ clients: pub(x, x.lieu.affluence >= 1.2 ? .1 : .05) }), type: "commun", nom: "Flyers dans le quartier", cout: () => 1000,
    txt: (x) => x.lieu.affluence >= 1.2 ? "+10 % de clients cette année (quartier très passant)" : "+5 % de clients cette année",
    appliquer: (h, x) => ({ mods: { marketing: pub(x, x.lieu.affluence >= 1.2 ? .1 : .05) } }) },
  influenceur: { effet: (x) => ({ clients: pub(x, x.lieu.touristes >= 1.3 ? .18 : .04) }), type: "commun", nom: "Influenceur local", cout: () => 6000,
    txt: (x) => x.lieu.touristes >= 1.3 ? "+18 % de clients cette année (beaucoup de touristes)" : "+4 % de clients seulement : peu de touristes ici",
    appliquer: (h, x) => ({ mods: { marketing: pub(x, x.lieu.touristes >= 1.3 ? .18 : .04) } }) },
  dimanche: { effet: () => ({ clients: 1.12 }), type: "commun", nom: "Ouvrir le dimanche", cout: () => 0, txt: (x) => `+12 % de clients, salaires +5 % et 15 % de risque qu'un salarié parte`,
    appliquer: (h, x) => {
      const mods = { clients: 1.12, cout: Math.round(masse(x) * .05) };
      if (x.j.salaries > 1 && h.proba(.15)) { mods.capacite = .93; mods.cout += 3000; return { mods, verdict: { ok: false, titre: "Ouvrir le dimanche", texte: "Un salarié est parti : remplacement et un peu de désorganisation." } }; }
      return { mods, verdict: { ok: true, titre: "Ouvrir le dimanche", texte: "L'équipe a tenu le rythme." } };
    } },
  fidelite: { type: "commun", nom: "Carte de fidélité", cout: () => 2000, txt: () => "Chiffre d'affaires −3 % cette année, puis +5 % de clients pour la suite",
    appliquer: (h, x) => { differe(x.j, x.an + 1, { bonusClients: 1.05 }); return { mods: { ca: .97 } }; } },
  fournisseurs: { type: "commun", nom: "Serrer les fournisseurs", cout: () => 0, txt: () => "Achats −6 %, mais 30 % de risque de rupture (−10 % de clients)",
    appliquer: (h, x) => h.proba(.3)
      ? { mods: { achats: .94, clients: .9 }, verdict: { ok: false, titre: "Serrer les fournisseurs", texte: "Rupture de stock : des clients sont repartis les mains vides." } }
      : { mods: { achats: .94 }, verdict: { ok: true, titre: "Serrer les fournisseurs", texte: "Achats moins chers, sans rupture." } } },
  loyer: { type: "commun", nom: "Renégocier le loyer", cout: () => 1000, txt: () => "Une chance sur deux : loyer −10 % pour toute la partie", unique: true,
    appliquer: (h, x) => { if (h.proba(.5)) { plus(x.j, "loyerMult", .9); return { mods: {}, verdict: { ok: true, titre: "Renégocier le loyer", texte: "Le propriétaire accepte : loyer −10 %." } }; }
      return { mods: {}, verdict: { ok: false, titre: "Renégocier le loyer", texte: "Le propriétaire refuse." } }; } },
  anniversaire: { effet: () => ({ clients: 1.06 }), type: "commun", nom: "Fêter l'anniversaire du commerce", cout: () => 5000, txt: () => "Note +0,1 et +6 % de clients cette année",
    appliquer: () => ({ mods: { note: .1, clients: 1.06 } }) },
  prime: { effet: () => ({ capacite: 1.08 }), type: "commun", nom: "Prime à l'équipe", cout: (x) => 1000 * Math.max(1, x.j.salaries), txt: () => "1 000 € par salarié : capacité +8 % cette année",
    appliquer: () => ({ mods: { capacite: 1.08 } }) },
  logiciel: { type: "commun", nom: "Logiciel de gestion", cout: () => 5000, txt: () => "Frais fixes −12 % pour toute la partie", unique: true,
    appliquer: (h, x) => { plus(x.j, "fixeMult", .88); return { mods: {} }; } },
  enseigne: { type: "commun", nom: "Nouvelle enseigne lumineuse", cout: () => 9000, txt: () => "+5 % de clients pour toute la partie", unique: true,
    appliquer: (h, x) => { plus(x.j, "bonusClients", 1.05); decor(x.j, "neon"); return { mods: {} }; } },
  avis: { type: "commun", nom: "Relancer les avis Google", cout: () => 500, txt: (x) => x.j.note < 4 ? "Note +0,1" : "Note +0,03 seulement : ta note est déjà haute",
    appliquer: (h, x) => ({ mods: { note: x.j.note < 4 ? .1 : .03 } }) },

  // ---------- selon la situation ----------
  stocks: { effet: () => ({ clients: .94 }), type: "situation", nom: "Vider les stocks", si: (x) => x.j.treso < 20000, cout: () => 0, txt: () => "+12 000 € tout de suite, mais −6 % de clients",
    appliquer: () => ({ mods: { extra: 12000, clients: .94 } }) },
  terrasse: { effet: () => ({ capacite: 1.1 }), type: "situation", nom: "Agrandir la terrasse", si: (x) => x.dernier && x.dernier.remplissage >= .97, cout: () => 20000, txt: () => "Capacité +10 % pour toute la partie", unique: true,
    appliquer: (h, x) => { plus(x.j, "capaciteMult", 1.1); decor(x.j, "terrasse"); return { mods: {} }; } },
  extra: { effet: () => ({ capacite: 1.1 }), type: "situation", nom: "Prendre un extra pour le rush", si: (x) => x.dernier && x.dernier.refuses > 0, cout: () => 4000, txt: () => "Capacité +10 % cette année",
    appliquer: () => ({ mods: { capacite: 1.1 } }) },
  reconquete: { type: "situation", nom: "Opération reconquête", si: (x) => x.j.note < 3.5, cout: () => 6000, txt: () => "Note +0,3",
    appliquer: () => ({ mods: { note: .3 } }) },
  placer: { type: "situation", nom: "Placer la trésorerie", si: (x) => x.j.treso > 150000, cout: () => 0, txt: () => "85 % de chances : +5 % de ta trésorerie. Sinon, la bourse baisse : −8 %",
    appliquer: (h, x) => h.proba(.85) ? { mods: { extra: Math.round(x.j.treso * .05) }, verdict: { ok: true, titre: "Placer la trésorerie", texte: "Le placement a rapporté 5 %." } }
      : { mods: { extra: -Math.round(x.j.treso * .08) }, verdict: { ok: false, titre: "Placer la trésorerie", texte: "Mauvaise année en bourse : −8 %." } } },

  // ---------- une par secteur ----------
  happyhour: { effet: () => ({ clients: 1.2 }), type: "secteur", pour: ["bar"], nom: "Happy hour", cout: () => 0, txt: () => "+20 % de clients, mais prix moyen −5 %",
    appliquer: () => ({ mods: { clients: 1.2, ca: .95 } }) },
  menumidi: { effet: () => ({ clients: 1.15 }), type: "secteur", pour: ["restaurant"], nom: "Menu du midi", cout: () => 2000, txt: () => "+15 % de clients, mais marge −3 %",
    appliquer: () => ({ mods: { clients: 1.15, achats: 1.03 } }) },
  sixheures: { effet: () => ({ clients: 1.12 }), type: "secteur", pour: ["boulangerie"], nom: "Ouvrir à 6 h", cout: () => 0, txt: () => "+12 % de clients, mais salaires +6 %",
    appliquer: (h, x) => ({ mods: { clients: 1.12, cout: Math.round(masse(x) * .06) } }) },
  apprenti: { type: "secteur", pour: ["coiffeur"], nom: "Prendre un apprenti", cout: () => 0, txt: () => "Salaires −12 %, mais note −0,15",
    appliquer: (h, x) => ({ mods: { cout: -Math.round(masse(x) * .12), note: -.15 } }) },
  venteprivee: { type: "secteur", pour: ["vetements"], nom: "Vente privée", cout: () => 2000, txt: (x) => x.j.gamme === "premium" ? "Chiffre d'affaires +6 %, mais note −0,1 (ça abîme ton image chic)" : "Chiffre d'affaires +6 % cette année",
    appliquer: (h, x) => ({ mods: { ca: 1.06, note: x.j.gamme === "premium" ? -.1 : 0 } }) },
  essai: { type: "secteur", pour: ["sport"], nom: "Semaine d'essai gratuite", cout: () => 2500, txt: () => "+15 % d'abonnés l'année prochaine",
    appliquer: (h, x) => { differe(x.j, x.an + 1, { clients: 1.15 }); return { mods: {} }; } },
  soiree: { type: "secteur", pour: ["boite"], nom: "Soirée à thème", cout: () => 5000, txt: () => "60 % de chances : +20 % de clients. Sinon, flop",
    appliquer: (h) => h.proba(.6) ? { mods: { clients: 1.2 }, verdict: { ok: true, titre: "Soirée à thème", texte: "Carton plein, on en parle dans tout le quartier." } }
      : { mods: {}, verdict: { ok: false, titre: "Soirée à thème", texte: "Le thème n'a pas pris, salle à moitié vide." } } },
  coucher: { effet: (x) => ({ clients: x.lieu.touristes >= 1.3 ? 1.13 : 1.08 }), type: "secteur", pour: ["bateaux"], nom: "Sorties au coucher du soleil", cout: () => 2000, txt: (x) => x.lieu.touristes >= 1.3 ? "+13 % de clients (beaucoup de touristes)" : "+8 % de clients",
    appliquer: (h, x) => ({ mods: { clients: x.lieu.touristes >= 1.3 ? 1.13 : 1.08 } }) },
  tournoi: { effet: () => ({ clients: 1.15 }), type: "secteur", pour: ["casino"], nom: "Tournoi de poker", cout: () => 10000, txt: () => "+15 % de clients et note +0,1",
    appliquer: () => ({ mods: { clients: 1.15, note: .1 } }) },
  nuit: { effet: () => ({ clients: 1.1 }), type: "secteur", pour: ["tacos"], nom: "Livraison de nuit", cout: () => 0, txt: () => "+10 % de clients, mais salaires +6 %",
    appliquer: (h, x) => { decor(x.j, "scooter"); return { mods: { clients: 1.1, cout: Math.round(masse(x) * .06) } }; } },
  biere: { type: "secteur", pour: ["brasserie"], nom: "Bière éphémère", cout: () => 3000, txt: () => "Une chance sur deux : +12 % de clients",
    appliquer: (h) => h.proba(.5) ? { mods: { clients: 1.12 }, verdict: { ok: true, titre: "Bière éphémère", texte: "Rupture en trois semaines, tout le monde la réclame." } }
      : { mods: {}, verdict: { ok: false, titre: "Bière éphémère", texte: "Trop originale : peu de monde a accroché." } } },
};
const RIEN = { nom: "Ne rien faire", txt: "Tu gardes ton argent", cout: 0 };

// Le contexte d'une action pour un joueur
function contexte(etat, j, an, dernier) {
  const regle = (D.REGLES.find((r) => r.id === etat.contexte.regle) || {}).effets || {};
  const profil = (D.PROFILS.find((p) => p.id === j.profil) || {}).effets || {};
  return { j, s: D.SECTEURS[j.secteur], lieu: D.LIEUX[etat.contexte.lieu], dernier, regle, profil, an };
}

// Tirage des 3 actions de l'année
function tirer(h, x) {
  const j = x.j, avant = j.actionsProposees || [], faites = j.actionsFaites || [];
  const ok = (id) => { const a = ACTIONS[id]; return !avant.includes(id) && !(a.unique && faites.includes(id)) && (!a.pour || a.pour.includes(j.secteur)) && (!a.si || a.si(x)); };
  const de = (type) => Object.keys(ACTIONS).filter((id) => ACTIONS[id].type === type && ok(id));
  const choix = [];
  const sect = de("secteur"); if (sect.length) choix.push(h.choisir(sect));
  const sit = de("situation"); if (sit.length) choix.push(h.choisir(sit));
  let com = h.melanger(de("commun"));
  while (choix.length < 3 && com.length) choix.push(com.shift());
  j.actionsProposees = choix;
  return choix;
}

// effet visible sur la jauge de la salle (clients et capacité de cette année, hors hasard)
function effet(id, x) {
  const a = ACTIONS[id]; if (!a.effet) return null;
  const e = a.effet(x); return { clients: e.clients || 1, capacite: e.capacite || 1 };
}
const vue = (id, x) => { const a = ACTIONS[id]; return { id, nom: a.nom, txt: a.txt(x), cout: a.cout(x), effet: effet(id, x) }; };

module.exports = { ACTIONS, RIEN, contexte, tirer, vue, effet };
