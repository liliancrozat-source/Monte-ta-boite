// Bêta 2 : niveaux d'enseigne et améliorations, locaux qui se libèrent, candidatures et enchères
// de fin d'année, agrandissement, 2es boutiques tenues par un gérant, valeur de l'entreprise.
// Les chiffres sont des points de départ : les simulations les ajusteront.

const { flux } = require("./hasard");
const D = require("./donnees");

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const arrondi = (x, pas) => Math.round(x / pas) * pas;

// ---------- Réglages de la bêta 2 ----------
const B2 = {
  ameliorationsParNiveau: 2,
  bonusNiveau: { 1: 1, 2: 1.10, 3: 1.20 },     // passage
  prixNiveau3: 1.05,                             // prix acceptés par les clients au niveau 3
  montee: .5,                                    // une boutique neuve tourne à 50 % la 1re année
  structure: 14000,                              // frais de structure par boutique en plus (gérant à part)
  gerant: 1.5,                                   // salaire du gérant = 1,5 salaire du secteur
  maxBoutiques: (duree) => duree >= 8 ? 3 : 2,   // boutique principale comprise
  liberation: .7,                                // chance qu'un commerce du quartier ferme, chaque année dès l'an 2
  multipleValeur: 3,
};

// ---------- Améliorations ----------
// cout : en euros pour un commerce qui fait 500 000 € de chiffre d'affaires, ajusté à sa taille.
const AMELIORATIONS = {
  enseigne: { nom: "Une enseigne lumineuse", txt: "plus de passants te remarquent", cout: 8000, effet: { bonusClients: 1.05 } },
  renovation: { nom: "Rénover la salle", txt: "plus belle, clients plus contents", cout: 16000, effet: { note: .15, renov: 1 } },
  terrasse: { nom: "Une terrasse sur le trottoir", txt: "des places en plus aux beaux jours", cout: 12000, effet: { capaciteMult: 1.07, bonusClients: 1.02 } },
  equipement: { nom: "Du matériel pro", txt: "ton équipe sert plus vite", cout: 20000, effet: { prodMult: 1.1 } },
  architecte: { nom: "Un vrai décor d'architecte", txt: "une adresse dont on parle", cout: 40000, effet: { note: .2, prixMult: 1.04 } },
  carte: { nom: "Une offre signature", txt: "le produit qu'on vient chercher chez toi", cout: 25000, effet: { bonusClients: 1.04, prixMult: 1.02 } },
};
const niveauDe = (j) => Math.min(3, 1 + Math.floor((j.nbAmeliorations || 0) / B2.ameliorationsParNiveau));
const echelle = (etat, j) => { const h = etat.historique.at(-1), ca = h && h.bilans[j.id] ? h.bilans[j.id].ca : 300000; return borne(ca / 500000, .4, 3); };
const coutAmelioration = (etat, j, id) => arrondi(AMELIORATIONS[id].cout * echelle(etat, j) * (niveauDe(j) >= 2 ? 1.6 : 1), 500);

// Deux améliorations proposées par an, parmi celles pas encore faites
function ameliorationsProposees(etat, j, an) {
  if (niveauDe(j) >= 3 && (j.nbAmeliorations || 0) >= 2 * B2.ameliorationsParNiveau) return [];
  const h = flux(etat.graine, "ameliorations", an, j.id);
  const faites = j.ameliorations || [];
  return h.melanger(Object.keys(AMELIORATIONS).filter((id) => !faites.includes(id))).slice(0, 2)
    .map((id) => ({ id, nom: AMELIORATIONS[id].nom, txt: AMELIORATIONS[id].txt, cout: coutAmelioration(etat, j, id) }));
}
function appliquerAmelioration(j, id) {
  const e = AMELIORATIONS[id].effet;
  if (e.bonusClients) j.bonusClients = (j.bonusClients || 1) * e.bonusClients;
  if (e.capaciteMult) j.capaciteMult = (j.capaciteMult || 1) * e.capaciteMult;
  if (e.prodMult) j.prodMult = (j.prodMult || 1) * e.prodMult;
  if (e.prixMult) j.prixMult = (j.prixMult || 1) * e.prixMult;
  if (e.note) j.note = Math.min(5, j.note + e.note);
  if (e.renov) j.renov += e.renov;
  monterAmelioration(j, id);
}
function monterAmelioration(j, id) {
  const avant = niveauDe(j);
  j.ameliorations = (j.ameliorations || []).concat(id);
  j.nbAmeliorations = (j.nbAmeliorations || 0) + 1;
  return niveauDe(j) > avant;
}

// ---------- Locaux ----------
// Fiche d'un local libre qui apparaît en cours de partie : stable (une graine par case).
function ficheLocal(etat, k) {
  const h = flux(etat.graine, "local-libere", k.id);
  const lieu = D.LIEUX[etat.contexte.lieu], regle = D.REGLES.find((r) => r.id === etat.contexte.regle);
  const m2 = h.choisir([45, 60, 70, 80, 100, 120, 140]);
  const loyerMois = arrondi(m2 * lieu.loyer * (regle.effets.loyer || 1) * (0.8 + (k.passageMult - 0.83) * 1.5), 50);
  // le pas-de-porte suit le marché : environ un an de loyer, un peu plus chaque année
  const pdp = arrondi(loyerMois * 12 * (1 + .06 * etat.annee) * h.entre(.85, 1.15), 1000);
  return { case: k.id, rue: k.rue, m2, passage: k.passage, passageMult: k.passageMult, pres: k.pres, atout: null, defaut: null, loyerMois, pdp };
}
// Début d'année : un commerce du quartier ferme parfois (et forcément en année 2 d'une partie de 3 ans).
function libererLocaux(etat, an) {
  const q = etat.quartier; if (!q || an < 2) return null;
  const h = flux(etat.graine, "liberation", an);
  const force = etat.duree <= 3 && an === 2;
  if (!force && !h.proba(B2.liberation)) return null;
  const commerces = q.cases.filter((k) => k.etat === "commerce");
  if (!commerces.length) return null;
  const k = h.choisir(commerces);
  k.etat = "libre"; k.secteur = null; k.libereEn = an;
  return k.id;
}
// Tous les locaux à vendre cette année (libres, pas encore à un joueur)
function offresLocaux(etat) {
  const q = etat.quartier; if (!q) return [];
  const pris = new Set(); for (const j of Object.values(etat.joueurs)) for (const b of require("./quartier").boutiquesDe(j)) pris.add(b.case);
  return q.cases.filter((k) => k.etat === "libre" && !pris.has(k.id)).map((k) => {
    const depart = (etat.locaux || []).find((l) => l.case === k.id);
    // en cours de partie, le prix suit le marché (environ un an de loyer, +6 % par an), jamais moins que le prix de départ
    const marche = depart ? arrondi(depart.loyerMois * 12 * (1 + .06 * etat.annee), 1000) : 0;
    const f = depart ? { ...depart, pdp: Math.max(depart.pdp, marche) } : ficheLocal(etat, k);
    return { ...f, id: k.id, case: k.id, voisins: k.voisins, nouveau: k.libereEn === etat.annee + 1 };
  });
}
// Ce que tel joueur peut faire de tel local : s'agrandir (s'il est collé à l'une de ses cases), ouvrir une boutique
function usagesPossibles(etat, j, offre) {
  const Q = require("./quartier");
  const miennes = Q.boutiquesDe(j).filter((b) => b.principale || b.extension).map((b) => b.case);
  const colle = offre.voisins.some((v) => miennes.includes(v));
  const nb = 1 + (j.boutiques || []).length;
  const u = [];
  if (colle && (j.agrandissements || []).length < 2) u.push("agrandir");
  if (nb < B2.maxBoutiques(etat.duree) && j.secteur && offre.m2 >= D.SECTEURS[j.secteur].min) u.push("boutique");
  return u;
}

// Fin d'année : chaque local voulu va au plus offrant (enchère au 2e prix + un palier) ;
// à égalité, au moins bien classé. Retourne les révélations.
function resoudreCandidatures(etat, decisions, an) {
  const offres = offresLocaux(etat), rev = [];
  const classement = (etat.historique.at(-1) || {}).classement || Object.keys(etat.joueurs);
  const parLocal = {};
  for (const [id, d] of Object.entries(decisions)) {
    const c = d.local; if (!c) continue;
    const o = offres.find((x) => x.id === c.local); if (!o) continue;
    const j = etat.joueurs[id];
    if (!usagesPossibles(etat, j, o).includes(c.usage)) continue;
    // prix déjà fixé par une enchère en direct : ce candidat est seul et paie ce prix
    const max = c.prix ? Math.min(c.prix, j.treso + j.pretMax) : Math.min(Math.max(o.pdp, Math.round(+c.max || o.pdp)), j.treso + j.pretMax);
    if (max < o.pdp) continue;
    (parLocal[o.id] = parLocal[o.id] || { o, offres: [] }).offres.push({ joueur: id, max, usage: c.usage });
  }
  for (const { o, offres: liste } of Object.values(parLocal)) {
    const pas = Math.max(1000, arrondi(o.pdp * .08, 1000));
    liste.sort((a, b) => b.max - a.max || classement.indexOf(b.joueur) - classement.indexOf(a.joueur));
    const g = liste[0];
    const prix = liste.length === 1 && decisions[g.joueur].local.prix ? g.max : liste.length > 1 ? Math.min(g.max, Math.max(o.pdp, liste[1].max + (liste[1].max === g.max ? 0 : pas))) : o.pdp;
    acquerir(etat, g.joueur, o, g.usage, prix, an);
    rev.push({ type: "local", local: o.id, rue: o.rue, gagnant: g.joueur, prix, usage: g.usage, candidats: liste.map((x) => x.joueur), dispute: liste.length > 1 });
  }
  return rev;
}
function acquerir(etat, id, o, usage, prix, an) {
  const j = etat.joueurs[id];
  const manque = Math.max(0, prix - j.treso);
  j.treso -= prix - manque; j.dette += manque; j.pretMax = Math.max(0, j.pretMax - manque);
  const k = etat.quartier.cases[o.case]; k.etat = "joueur";
  const local = { case: o.case, rue: o.rue, m2: o.m2, passage: o.passage, passageMult: o.passageMult, loyerMois: o.loyerMois, paye: prix };
  if (usage === "agrandir") {
    j.agrandissements = (j.agrandissements || []).concat(o.case);
    j.local = { ...j.local, m2: j.local.m2 + o.m2, loyerMois: j.local.loyerMois + o.loyerMois };
    j.payeAgrandissements = (j.payeAgrandissements || 0) + prix;
    monterAmelioration(j, "agrandissement");
  } else {
    j.boutiques = (j.boutiques || []).concat({ case: o.case, local, age: 0, depuis: an });
  }
}

// ---------- Les 2es boutiques dans l'année ----------
// Le gérant prend juste assez de monde pour servir la demande. Mêmes prix que la boutique principale.
function jouerBoutiques(etat, j, mods, an) {
  const M = require("./moteur");
  const s = D.SECTEURS[j.secteur], res = [];
  let total = { ca: 0, achats: 0, salaires: 0, loyer: 0, fixe: 0 };
  (j.boutiques || []).forEach((b, k) => {
    const pseudo = { ...j, local: { ...b.local }, boutiques: [], agrandissements: [] };
    const m = { ...mods, clients: (mods.clients || 1) * (b.age === 0 ? B2.montee : 1) };
    const max = M.maxSalaries(pseudo);
    let n = 1;
    for (; n < max; n++) { const e = M.estimer(etat, pseudo, { salaries: n }, m); if (e.capacite >= e.demande * .95) break; }
    const e = M.estimer(etat, pseudo, { salaries: n }, m);
    const achats = e.ca * s.achats, salaires = n * s.salaire + s.salaire * B2.gerant;
    const loyer = b.local.loyerMois * 12, fixe = s.fixe * .8 + B2.structure * (k + 1);
    const resultat = e.ca - achats - salaires - loyer - fixe;
    b.age += 1; b.salaries = n; b.dernier = { ca: Math.round(e.ca), resultat: Math.round(resultat), remplissage: e.remplissage, clients: Math.round(e.clients) };
    total.ca += e.ca; total.achats += achats; total.salaires += salaires; total.loyer += loyer; total.fixe += fixe;
    res.push({ case: b.case, rue: b.local.rue, ...b.dernier, salaries: n });
  });
  return { total, detail: res };
}

// ---------- Valeur de l'entreprise ----------
// Trésorerie nette + 3 × le résultat de la dernière année + ce que valent les boutiques
// (au prix payé, à moitié si elles perdent de l'argent).
function valeurEntreprise(j) {
  const tresoNette = j.treso - j.dette + (j.pretsAccordes || 0);
  const res = j.resultats.length ? j.resultats.at(-1) : 0;
  let murs = (j.paye || 0) + (j.payeAgrandissements || 0);
  for (const b of j.boutiques || []) murs += (b.local.paye || 0) * (b.dernier && b.dernier.resultat < 0 ? .5 : 1);
  return Math.round(tresoNette + B2.multipleValeur * res + murs);
}

module.exports = { B2, AMELIORATIONS, niveauDe, ameliorationsProposees, appliquerAmelioration, coutAmelioration, libererLocaux, offresLocaux,
  usagesPossibles, resoudreCandidatures, jouerBoutiques, valeurEntreprise, ficheLocal };
