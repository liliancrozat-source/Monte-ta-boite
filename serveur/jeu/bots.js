// Bots : ils jouent avec les mêmes informations qu'un humain, jamais plus.
// Chaque bot a une personnalité (plus ou moins marquée selon la partie) et un niveau qui règle
// la qualité de sa lecture : un bot facile estime mal, un bot difficile vise juste.

const { flux } = require("./hasard");
const D = require("./donnees");
const M = require("./moteur");
const C = require("./contenu");
const X = require("./exercice");

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const BRUIT = { facile: .3, normal: .15, difficile: .05 };
const PERSOS = ["prudent", "ambitieux", "opportuniste", "fourbe"];

// Personnalité tirée une fois par partie : un style principal, un second, et une intensité.
function personnalite(etat, j) {
  if (!j.perso) {
    const h = flux(etat.graine, "perso", j.id);
    j.perso = { style: h.choisir(PERSOS), second: h.choisir(PERSOS), intensite: h.entre(.4, 1) };
  }
  // changement de stratégie en cours de route
  const p = { ...j.perso };
  if (p.style === "ambitieux" && j.treso < 0) p.style = "prudent";
  if (p.style === "prudent" && etat.annee >= etat.duree - 1 && M.classer(etat).indexOf(j.id) >= 2) p.style = "ambitieux";
  return p;
}
const bruit = (etat) => BRUIT[etat.difficulte || "normal"];
const goutPerso = (p, style) => (p.style === style ? p.intensite : 0) + (p.second === style ? p.intensite * .4 : 0);

// ---------- Lancement ----------
function choisirSecteur(etat, j) {
  const h = flux(etat.graine, "bot-secteur", j.id);
  const secteurs = D.secteursDuLieu(etat.contexte.lieu);
  // les goûts du quartier attirent, avec une erreur de lecture selon le niveau
  const notes = secteurs.map((s) => ({ s, n: (etat.contexte.gouts[s] || 1) * (1 + h.normal(0, bruit(etat) * 2)) * h.entre(.7, 1.3) }));
  return notes.sort((a, b) => b.n - a.n)[0].s;
}
function choisirLocal(etat, j, libres) {
  const p = personnalite(etat, j);
  const budget = j.treso + j.pretMax * (p.style === "prudent" ? .2 : p.style === "ambitieux" ? .8 : .5);
  const ok = libres.filter((l) => M.compatible(l, j.secteur));
  // campagne, local de rêve : les ambitieux le visent s'ils peuvent se le payer
  const reve = etat.reve != null && p.style === "ambitieux" && ok.find((l) => l.id === etat.reve && l.pdp <= j.treso + j.pretMax);
  if (reve) return reve.id;
  const abordables = ok.filter((l) => l.pdp <= budget).sort((a, b) => b.score - a.score);
  return (abordables[0] || ok.sort((a, b) => a.pdp - b.pdp)[0] || libres[0]).id;
}
function limiteEnchere(etat, j, local) {
  const p = personnalite(etat, j), h = flux(etat.graine, "bot-limite", j.id, local.id);
  const envie = 1.15 + goutPerso(p, "ambitieux") * .8 + goutPerso(p, "opportuniste") * .3 - goutPerso(p, "prudent") * .1;
  return Math.min(j.treso + j.pretMax, Math.round(local.pdp * envie * h.entre(.9, 1.15)));
}

// ---------- Réglages ----------
// Meilleurs prix et salariés selon le modèle, avec une erreur selon le niveau.
function regler(etat, j, h) {
  const s = D.SECTEURS[j.secteur], b = s.bandes[j.gamme], max = M.maxSalaries(j);
  let mieux = null;
  const haut = etat.annee >= 1 ? M.prixHaut(etat, s, j.gamme) : b[1];
  for (let k = 0; k <= 10; k++) {
    const prix = k <= 8 ? b[0] + (b[1] - b[0]) * k / 8 : b[1] + (haut - b[1]) * (k - 8) / 2;
    if (k > 8 && haut <= b[1]) break;
    for (let n = 1; n <= max; n++) {
      const e = M.estimer(etat, j, { prix, salaries: n });
      let marge = e.ca * (1 - s.achats) - n * s.salaire;
      // bêta 2 : un bot normal ou difficile évite la salle bondée (la note baisse) et vise le niveau suivant
      if (etat.version >= 2 && etat.difficulte !== "facile" && e.occPic !== undefined) {
        const poids = etat.difficulte === "difficile" ? 1 : .6;
        marge -= poids * Math.max(0, e.occPic - M.SERRE) * .8 * e.ca * .5;
        if ((j.niveau || 1) < 3 && e.remplissage >= .8) marge += poids * .04 * e.ca;
        if (prix > b[1]) marge -= poids * (prix / b[1] - 1) * 1.5 * e.ca;   // au-dessus de la gamme, la note baisse
      }
      if (!mieux || marge > mieux.marge) mieux = { prix, salaries: n, marge };
    }
  }
  const e = bruit(etat);
  return { prix: borne(Math.round(mieux.prix * (1 + h.normal(0, e * .5))), b[0], haut), salaries: borne(Math.round(mieux.salaries * (1 + h.normal(0, e))), 1, max) };
}
function creation(etat, j) {
  const h = flux(etat.graine, "bot-creation", j.id), p = personnalite(etat, j);
  const lieu = D.LIEUX[etat.contexte.lieu];
  j.gamme = p.style === "ambitieux" && lieu.pouvoir > 1 ? "premium" : lieu.pouvoir < .9 && h.proba(.6) ? "entree" : h.choisir(["entree", "milieu", "milieu", "premium"]);
  j.prix = D.SECTEURS[j.secteur].bandes[j.gamme][0]; j.salaries = 1;
  const r = regler(etat, j, h);
  return { enseigne: h.choisir(ENSEIGNES[j.secteur] || ["Chez " + j.nom]), gamme: j.gamme, prix: r.prix, salaries: r.salaries, emprunt: p.style === "ambitieux" ? Math.round(j.pretMax * .3 / 1000) * 1000 : 0 };
}

// ---------- Une année ----------
function decisionsAnnee(etat, j) {
  const an = etat.preparation.an, h = flux(etat.graine, "bot-annee", an, j.id), p = personnalite(etat, j);
  const v = X.vueJoueur(etat, j.id);
  const r = regler(etat, j, h);
  // action : une des proposées qu'il peut se payer ; le prudent passe plus souvent son tour
  const abordables = v.actions.filter((a) => a.id !== "rien" && a.cout <= Math.max(0, j.treso - 10000));
  const d = { prix: r.prix, salaries: r.salaries, action: abordables.length && !h.proba(p.style === "prudent" ? .45 : .15) ? h.choisir(abordables).id : "rien" };
  // bêta 2 : s'étendre (local), s'améliorer, puis l'action ; 2 décisions au plus
  if (etat.version >= 2) {
    const n = expansion(etat, j, v, h, p, d);
    if (n >= 2) d.action = "rien";
  }
  // moment fort : le prudent prend la valeur par défaut, les autres tentent leur chance
  const c = v.moment && v.moment.controle;
  if (v.moment && v.moment.id === "repreneur") d.moment = p.style === "prudent" ? "vendre" : p.style === "ambitieux" ? "negocier" : h.choisir(["vendre", "negocier", "garder"]);
  else if (!c) {} else if (c.type === "choix") d.moment = p.style === "prudent" ? c.defaut : h.choisir(c.options).id;
  else d.moment = p.style === "prudent" ? c.defaut : borne(Math.round((c.defaut + (c.max - c.defaut) * h.entre(0, goutPerso(p, "ambitieux") + .3)) / c.pas) * c.pas, c.min, c.max);
  // affaire : meilleure réponse en supposant que les autres jouent la valeur par défaut, avec erreur
  if (v.affaire) d.affaire = meilleureReponse(etat, j, h);
  // affaires où il faut se mettre d'accord : sauf le fourbe, le bot joue souvent le jeu collectif
  const af = etat.preparation.affaire;
  if (af && ["groupe", "cagnotte"].includes(af.id) && p.style !== "fourbe" && h.proba(.65)) {
    const i = af.ordre.indexOf(j.id), c = af.p.controles[i];
    const vise = af.id === "groupe" ? af.p.besoins[i] : af.p.seuil / af.ordre.length * h.entre(.8, 1.3);
    d.affaire = Math.min(c.max, Math.max(c.min, Math.round(vise / c.pas) * c.pas));
  }
  if (v.innovations.length && j.treso > 30000 && h.proba(.35 + goutPerso(p, "ambitieux") * .3)) d.innovation = h.choisir(v.innovations).id;
  if (v.coups && p.style === "fourbe" && h.proba(.35 * p.intensite) && j.treso > 20000) {
    const cible = M.classer(etat).find((id) => id !== j.id);
    if (cible) d.coup = { type: h.choisir(Object.keys(C.COUPS)), cible };
  }
  if (v.coups && p.style === "prudent" && h.proba(.15)) d.avocat = true;
  return d;
}
// Expansion et améliorations des bots : un bot facile s'étend au hasard, un difficile seulement quand sa recette marche.
const ENVIE = { facile: .3, normal: .5, difficile: .75 };
function expansion(etat, j, v, h, p, d) {
  const niveau = etat.difficulte || "normal", der = etat.historique.at(-1), b = der && der.bilans[j.id];
  if (!b) {   // année 1 : pas encore de bilan, une amélioration de temps en temps
    const am = v.ameliorations.filter((a) => a.cout * 3 < j.treso);
    if (am.length && h.proba(.3)) { d.ameliorations = [h.choisir(am).id]; return 1; }
    return 0;
  }
  let n = 0;
  const refus = b.refuses / Math.max(1, b.clients + b.refuses), marche = b.resultat > 0 && b.remplissage > .85;
  const budget = j.treso + j.pretMax * (p.style === "prudent" ? .3 : p.style === "ambitieux" ? .8 : .55);
  const ag = v.locaux.filter((o) => o.usages.includes("agrandir") && o.pdp * 1.1 <= budget);
  const bo = v.locaux.filter((o) => o.usages.includes("boutique") && o.pdp * 1.2 <= budget).sort((a, c) => c.passageMult / c.pdp - a.passageMult / a.pdp);
  const reflechi = niveau !== "facile";
  let choix = null;
  if (ag.length && (refus > .08 || !reflechi) && h.proba(ENVIE[niveau] + .2)) choix = { o: ag[0], usage: "agrandir" };
  else if (bo.length && (marche || !reflechi) && h.proba(ENVIE[niveau] * (.6 + goutPerso(p, "ambitieux")))) choix = { o: niveau === "facile" ? h.choisir(bo) : bo[0], usage: "boutique" };
  if (choix) {
    const envie = 1.05 + goutPerso(p, "ambitieux") * .35 + goutPerso(p, "opportuniste") * .15 + h.normal(0, bruit(etat));
    d.local = { local: choix.o.id, usage: choix.usage, max: Math.round(Math.min(budget, choix.o.pdp * Math.max(1, envie)) / 1000) * 1000 };
    n++;
  }
  const am = v.ameliorations.filter((a) => a.cout * 2.5 < j.treso);
  if (am.length && h.proba(p.style === "prudent" ? .35 : .6)) {
    // l'amélioration qui répond à leur problème est marquée « cible » par le serveur
    const utile = am.find((a) => a.cible);
    const premiere = reflechi && utile ? utile : h.choisir(am);
    d.ameliorations = [premiere.id]; n++;
    const autre = am.find((a) => a.id !== premiere.id);
    if (n < 2 && autre && (premiere.cout + autre.cout) * 2.5 < j.treso && h.proba(p.style === "ambitieux" ? .4 : .15)) { d.ameliorations.push(autre.id); n++; }
  }
  return n;
}
function meilleureReponse(etat, j, h) {
  const a = etat.preparation.affaire, A = C.AFFAIRES[a.id], i = a.ordre.indexOf(j.id);
  const base = a.p.controles.map((c) => c.defaut), c = a.p.controles[i];
  let mieux = { v: c.defaut, g: -Infinity };
  for (const x of X.valeursDe(c)) { const w = base.slice(); w[i] = x; const g = A.gain(a.p, w, i) * (1 + h.normal(0, bruit(etat))); if (g > mieux.g) mieux = { v: x, g }; }
  return mieux.v;
}
// Réponse à un deal proposé par un autre joueur
function repondreDeal(etat, j, d) {
  const h = flux(etat.graine, "bot-deal", d.id), p = personnalite(etat, j);
  if (d.type === "partenariat") return h.proba(.8);
  const jeSuisPreteur = d.preteur === j.id;
  if (jeSuisPreteur) return j.treso > d.montant * 3 && d.taux >= .04 && h.proba(p.style === "prudent" ? .3 : .6);
  return j.treso < d.montant && d.taux <= .1;
}

const ENSEIGNES = {
  restaurant: ["Le Petit Gueuleton", "Chez Nous Deux", "La Fourchette d'Or", "Bistrot du Coin"],
  boulangerie: ["Au Pain Doré", "La Mie Câline", "Croissant de Lune", "Le Fournil"],
  bar: ["Le Comptoir", "Happy Hour", "Chez Momo", "Le Dernier Verre"],
  coiffeur: ["Tif'Annie", "Hair Force One", "Le Barbier Parisien", "Coupe du Monde"],
  vetements: ["Fil Rouge", "Le Dressing", "Sape Comme Jamais", "Maison Bordel"],
  sport: ["Muscle Factory", "Le Club Forme", "Fit & Furious", "Body Atelier"],
  boite: ["Le Nuage", "Club Insomnie", "La Boule à Facettes", "Le Sous-Sol"],
  bateaux: ["Cap Évasion", "Les Pieds dans l'Eau", "Marin d'Eau Douce"],
  casino: ["Le Grand Jeu", "Le Tapis Vert", "La Roue de la Fortune"],
  tacos: ["Tacos Factory", "Le Roi du Tacos", "Gratiné Gang"],
  brasserie: ["La Mousse du Nord", "Brasserie du Beffroi", "Houblon & Ch'ti"],
};

module.exports = { choisirSecteur, choisirLocal, limiteEnchere, creation, decisionsAnnee, repondreDeal, personnalite, ENSEIGNES };
