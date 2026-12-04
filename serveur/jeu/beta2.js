// Bêta 2 : niveaux d'enseigne et améliorations, locaux qui se libèrent, candidatures et enchères
// de fin d'année, agrandissement, 2es boutiques tenues par un gérant, valeur de l'entreprise.
// Les chiffres sont des points de départ : les simulations les ajusteront.

const { flux } = require("./hasard");
const D = require("./donnees");

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const arrondi = (x, pas) => Math.round(x / pas) * pas;

// ---------- Réglages de la bêta 2 ----------
const B2 = {
  bonusNiveau: { 1: 1, 2: 1.06, 3: 1.12 },     // passage
  prixNiveau3: 1.05,                             // prix acceptés par les clients au niveau 3
  montee: .5,                                    // une boutique neuve tourne à 50 % la 1re année
  structure: 20000,                              // frais de structure par boutique en plus (gérant à part)
  gerant: 1.5,                                   // salaire du gérant = 1,5 salaire du secteur
  maxBoutiques: (niveau) => niveau >= 3 ? 3 : 2,   // boutique principale comprise
  fraisNiveau1: .3,                              // s'étendre avant d'être une Bonne adresse coûte 30 % de plus
  concurrentLeader: true,                        // le succès attire la concurrence
  liberation: .7,                                // chance qu'un commerce du quartier ferme, chaque année dès l'an 2
  multipleValeur: 3,
  noteDepart: 3.5,                               // on démarre sous le seuil de Bonne adresse : le niveau 2 se mérite
  amortissement: 5,                              // une amélioration s'amortit sur 5 ans
  prixAuDela: 1.2,                               // on peut afficher jusqu'à 20 % au-dessus de la gamme (la note en pâtit)
};

// ---------- Niveaux : ils se méritent par la gestion ----------
// Bonne adresse : une année avec note ≥ 3,8, salle remplie à 80 % ou plus, et un bénéfice.
// Institution : ces conditions deux années de suite, avec une note ≥ 4,0.
// On redescend d'un niveau après deux années de suite sous 3,4.
// Les clients refusés ne bloquent plus le niveau : ils pèsent sur la note (file d'attente), qu'on corrige en montant ses prix.
const SEUILS = { note2: 3.7, remplissage: .8, note3: 4.0, chute: 3.4 };
const tauxRefus = (b) => b.refuses / Math.max(1, b.clients + b.refuses);
const niveauDe = (j) => j.niveau || 1;
function conditionsNiveau(j, b) {
  if (!b) return null;
  const n = niveauDe(j);
  if (n >= 3) return null;
  const l = [
    { id: "note", txt: "note d'au moins " + String(n === 1 ? SEUILS.note2 : SEUILS.note3).replace(".", ","), ok: b.note >= (n === 1 ? SEUILS.note2 : SEUILS.note3), val: String(b.note).replace(".", ",") },
    { id: "salle", txt: "salle remplie à 80 % ou plus", ok: b.remplissage >= SEUILS.remplissage, val: Math.round(b.remplissage * 100) + " %" },
    { id: "benefice", txt: "un bénéfice", ok: b.resultat > 0, val: Math.round(b.resultat / 1000) + " k€" },
  ];
  if (n === 2) l.push({ id: "suite", txt: "deux années de suite", ok: (j.anneesBonnes || 0) >= 1, val: (j.anneesBonnes || 0) + " sur 2" });
  return { vers: n + 1, conditions: l };
}
// Fin d'année : le niveau monte ou descend selon le bilan. Renvoie +1, -1 ou 0.
function majNiveau(j, b) {
  const n = niveauDe(j);
  const bonne = b.note >= SEUILS.note2 && b.remplissage >= SEUILS.remplissage && b.resultat > 0;
  const avant = j.anneesBonnes || 0;
  j.anneesBonnes = bonne ? avant + 1 : 0;
  j.notesBasses = b.note < SEUILS.chute ? (j.notesBasses || 0) + 1 : 0;
  if (j.notesBasses >= 2 && n > 1) { j.niveau = n - 1; j.notesBasses = 0; j.anneesBonnes = 0; return -1; }
  if (n === 1 && bonne) { j.niveau = 2; return 1; }
  if (n === 2 && bonne && avant >= 1 && b.note >= SEUILS.note3) { j.niveau = 3; return 1; }
  return 0;
}

// ---------- Améliorations : des leviers variés, chacun avec sa contrepartie ----------
// cout : pour un commerce qui fait 500 000 € de chiffre d'affaires, ajusté à sa taille.
const AMELIORATIONS = {
  salle: { nom: "Agrandir la salle", txt: "+15 % de places, mais le loyer prend +15 %", cout: 18000, effet: { capaciteMult: 1.15, loyerMult: 1.15 } },
  materiel: { nom: "Du matériel pro", txt: "ton équipe sert 12 % plus vite, mais l'entretien coûte chaque année", cout: 20000, effet: { prodMult: 1.12, fixeMult: 1.08 } },
  renovation: { nom: "Rénover", txt: "note +0,25 pour de bon, mais un mois fermé : −8 % de ventes cette année", cout: 16000, effet: { note: .25, renov: 1, caAnnee: .92 } },
  formation: { nom: "Former et mieux payer l'équipe", txt: "clients prêts à payer 5 % de plus, note +0,1, mais salaires +5 %", cout: 6000, effet: { prixMult: 1.05, note: .1, salairesMult: 1.05 } },
  communication: { nom: "Une campagne de pub", txt: "+10 % de clients cette année et l'an prochain, puis l'effet retombe", cout: 9000, effet: { comm: 2 }, repetable: true },
  fidelite: { nom: "Une carte de fidélité", txt: "+6 % de clients fidèles, mais tes prix réels baissent de 2 %", cout: 4000, effet: { bonusClients: 1.06, prixReel: .98 } },
  terrasse: { nom: "Une terrasse", txt: "+8 % de places, et 3 000 € d'autorisation par an", cout: 10000, effet: { capaciteMult: 1.08, fixeEnPlus: 3000 } },
};
// Face au square, la terrasse vaut plus : plus de places, et les clients adorent
const TERRASSE_SQUARE = { txt: "Face au square : +12 % de places et note +0,1, mais 3 000 € d'autorisation par an", effet: { capaciteMult: 1.12, fixeEnPlus: 3000, note: .1 } };
const surSquare = (j) => !!(j.local && (j.local.pres || []).includes("square"));
const effetDe = (j, id) => id === "terrasse" && surSquare(j) ? TERRASSE_SQUARE.effet : AMELIORATIONS[id].effet;
const texteDe = (j, id) => id === "terrasse" && surSquare(j) ? TERRASSE_SQUARE.txt : AMELIORATIONS[id].txt;
const echelle = (etat, j) => { const h = etat.historique.at(-1), ca = h && h.bilans[j.id] ? h.bilans[j.id].ca : 300000; return borne(ca / 500000, .4, 3); };
// les deux derniers du classement (à 4 joueurs ou plus ; le dernier à 3) ont −30 % sur les améliorations
function enRetard(etat, j) {
  const h = etat.historique.at(-1); if (!h || !h.classement || etat.version < 2) return false;
  const n = h.classement.length; if (n < 3) return false;
  return h.classement.indexOf(j.id) >= n - (n >= 4 ? 2 : 1);
}
const coutAmelioration = (etat, j, id) => arrondi(AMELIORATIONS[id].cout * echelle(etat, j) * (enRetard(etat, j) ? .7 : 1), 500);
// Ce qui freine le joueur d'après son dernier bilan : la salle, l'équipe, le manque de clients ou la note
function problemeDe(etat, j) {
  const h = etat.historique.at(-1), b = h && h.bilans[j.id];
  if (!b) return null;
  if (b.remplissage >= .93 || b.refuses > 0) {
    const e = require("./moteur").estimer(etat, j);
    return e.capLocal && e.capacite >= e.capLocal * .95 ? "salle" : "equipe";
  }
  if (b.remplissage < .7) return "clients";
  if (b.note < 3.6) return "note";
  return null;
}
const REMEDES = { salle: ["salle", "terrasse"], equipe: ["materiel", "salle"], clients: ["communication", "fidelite"], note: ["formation", "renovation"] };
// Deux améliorations proposées par an : l'une répond au problème de l'an dernier, l'autre est tirée au hasard
function ameliorationsProposees(etat, j, an) {
  const h = flux(etat.graine, "ameliorations", an, j.id);
  const faites = j.ameliorations || [];
  const dispo = Object.keys(AMELIORATIONS).filter((id) => AMELIORATIONS[id].repetable || !faites.includes(id));
  const pb = problemeDe(etat, j), cible = pb ? REMEDES[pb].filter((id) => dispo.includes(id)) : [];
  const choix = [];
  if (cible.length) choix.push(h.choisir(cible));
  for (const id of h.melanger(dispo)) if (choix.length < 2 && !choix.includes(id)) choix.push(id);
  return choix.map((id) => ({ id, nom: AMELIORATIONS[id].nom, txt: texteDe(j, id), cout: coutAmelioration(etat, j, id), cible: pb && REMEDES[pb].includes(id) ? pb : undefined, coupDePouce: enRetard(etat, j) || undefined }));
}
// Appliquée en début d'année ; renvoie les effets de l'année (mods)
function appliquerAmelioration(j, id, an) {
  const e = effetDe(j, id), mods = {};
  if (e.bonusClients) j.bonusClients = (j.bonusClients || 1) * e.bonusClients;
  if (e.capaciteMult) j.capaciteMult = (j.capaciteMult || 1) * e.capaciteMult;
  if (e.prodMult) j.prodMult = (j.prodMult || 1) * e.prodMult;
  if (e.prixMult) j.prixMult = (j.prixMult || 1) * e.prixMult;
  if (e.loyerMult) j.loyerMult = (j.loyerMult || 1) * e.loyerMult;
  if (e.fixeMult) j.fixeMult = (j.fixeMult || 1) * e.fixeMult;
  if (e.salairesMult) j.salairesMult = (j.salairesMult || 1) * e.salairesMult;
  if (e.prixReel) j.prixReel = (j.prixReel || 1) * e.prixReel;
  if (e.fixeEnPlus) j.fixeEnPlus = (j.fixeEnPlus || 0) + e.fixeEnPlus;
  if (e.note) { j.note = Math.min(5, j.note + e.note); j.noteAmeliorations = (j.noteAmeliorations || 0) + e.note; }
  if (e.renov) j.renov += e.renov;
  if (e.comm) j.commJusqua = an + e.comm - 1;
  if (e.caAnnee) mods.ca = e.caAnnee;
  j.ameliorations = (j.ameliorations || []).concat(id);
  return mods;
}

// Une amélioration est un investissement : payée tout de suite, elle s'amortit sur 5 ans (1/5 par an dans le résultat)
// et ce qui n'est pas encore amorti compte dans la valeur de l'entreprise.
function investir(j, cout, an, nom) { j.treso -= cout; j.immos = (j.immos || []).concat({ cout, an, nom }); }
const amortissementDe = (j, an) => (j.immos || []).filter((i) => an >= i.an && an < i.an + B2.amortissement).reduce((a, i) => a + i.cout / B2.amortissement, 0);
const resteAAmortir = (j, an) => (j.immos || []).reduce((a, i) => a + i.cout * Math.max(0, 1 - (an - i.an + 1) / B2.amortissement), 0);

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
  const q = etat.quartier; if (!q) return null;
  // les locaux restés libres sont repris par des commerces du quartier : un local ne reste à vendre qu'un an
  const pris = new Set(); for (const j of Object.values(etat.joueurs)) for (const b of require("./quartier").boutiquesDe(j)) pris.add(b.case);
  const hr = flux(etat.graine, "reprise", an), secteurs = D.secteursDuLieu(etat.contexte.lieu);
  for (const k of q.cases) if (k.etat === "libre" && !pris.has(k.id)) { k.etat = "commerce"; k.secteur = hr.choisir(secteurs); }
  // le marché bouge : un commerce du quartier change d'activité chaque année,
  // et le 1er du classement attire un concurrent de son secteur juste à côté (une fois par an au plus, deux par partie)
  if (an >= 2) {
    const hc = flux(etat.graine, "concurrence", an), Q = require("./quartier");
    etat.concurrents = etat.concurrents || [];
    const h = etat.historique.at(-1), lead = h && h.classement && etat.joueurs[h.classement[0]];
    if (B2.concurrentLeader && lead && lead.local && lead.local.case !== undefined && etat.concurrents.filter((c) => c.cible === lead.id).length < 2) {
      const k0 = q.cases[lead.local.case];
      const proches = q.cases.filter((k) => k.etat === "commerce" && k.secteur !== lead.secteur && !pris.has(k.id) && (!etat.annonce || etat.annonce.case !== k.id))
        .map((k) => ({ k, d: Math.hypot(k.x + k.w / 2 - k0.x - k0.w / 2, k.y - k.h / 2 - (k0.y - k0.h / 2)) })).filter((x) => x.d < 80).sort((a, b) => a.d - b.d);
      if (proches.length) { const k = proches[0].k; k.secteur = lead.secteur; k.concurrent = lead.id; etat.concurrents.push({ an, cible: lead.id, case: k.id }); }
    }
    const ordinaires = q.cases.filter((k) => k.etat === "commerce" && !k.concurrent && (!etat.annonce || etat.annonce.case !== k.id));
    if (ordinaires.length) { const k = hc.choisir(ordinaires); const avant = k.secteur; k.secteur = hc.choisir(secteurs.filter((x) => x !== avant)); etat.changeCommerce = { an, case: k.id, avant, apres: k.secteur }; }
  }
  // le local annoncé l'an dernier est à vendre cette année
  let libere = null;
  const a = etat.annonce;
  if (a && a.an === an) { const k = q.cases[a.case]; if (k.etat === "commerce") { k.etat = "libre"; k.secteur = null; k.libereEn = an; libere = k.id; } etat.annonce = null; }
  // et on annonce celui de l'an prochain : un bel emplacement (parmi les plus passants), pas toujours
  const suivant = an + 1, h = flux(etat.graine, "liberation", suivant);
  if (suivant >= 2 && suivant < etat.duree && (etat.duree <= 3 && suivant === 2 || h.proba(B2.liberation))) {
    const commerces = q.cases.filter((k) => k.etat === "commerce").sort((x, y) => y.passageMult - x.passageMult);
    const beaux = commerces.slice(0, Math.max(1, Math.ceil(commerces.length * .4)));
    if (beaux.length) { const k = h.choisir(beaux); etat.annonce = { case: k.id, an: suivant, rue: k.rue }; }
  }
  return libere;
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
  // dès le niveau 1, mais avec 30 % de frais en plus tant qu'on n'est pas une Bonne adresse (voir acquerir)
  // un local acheté sert à partir de l'année suivante : rien la dernière année,
  // et pas de 2e boutique en partie de 3 ans (elle n'aurait pas le temps de rapporter)
  const an = etat.preparation ? etat.preparation.an : etat.annee + 1;
  if (an >= etat.duree) return u;
  const boutiqueOk = etat.duree > 3;
  if (colle && (j.agrandissements || []).length < 2) u.push("agrandir");
  if (boutiqueOk && nb < B2.maxBoutiques(niveauDe(j)) && j.secteur && offre.m2 >= D.SECTEURS[j.secteur].min) u.push("boutique");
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
  if (niveauDe(j) < 2) prix = arrondi(prix * (1 + B2.fraisNiveau1), 1000);   // la banque et le bailleur se méfient
  const manque = Math.max(0, prix - j.treso);
  j.treso -= prix - manque; j.dette += manque; j.pretMax = Math.max(0, j.pretMax - manque);
  const k = etat.quartier.cases[o.case]; k.etat = "joueur";
  const local = { case: o.case, rue: o.rue, m2: o.m2, passage: o.passage, passageMult: o.passageMult, loyerMois: o.loyerMois, paye: prix };
  if (usage === "agrandir") {
    j.agrandissements = (j.agrandissements || []).concat(o.case);
    j.local = { ...j.local, m2: j.local.m2 + o.m2, loyerMois: j.local.loyerMois + o.loyerMois };
    j.payeAgrandissements = (j.payeAgrandissements || 0) + prix;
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
    // sans toi derrière le comptoir, la boutique attire moins (−15 %), et la 1re année elle se fait connaître
    const m = { ...mods, clients: (mods.clients || 1) * .85 * (b.age === 0 ? B2.montee : 1) };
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
// Ce que vaut l'entreprise hors trésorerie (sert aussi à l'offre du repreneur)
function valeurHorsTreso(j) {
  const res = j.resultats.length ? j.resultats.at(-1) : 0;
  let murs = (j.paye || 0) + (j.payeAgrandissements || 0) + resteAAmortir(j, j.resultats.length);
  for (const b of j.boutiques || []) murs += (b.local.paye || 0) * (b.dernier && b.dernier.resultat < 0 ? .5 : 1);
  // un fonds de commerce ne vaut jamais moins que rien : une boîte qui perd de l'argent vaut ses murs, pas une valeur négative
  return Math.round(Math.max(0, B2.multipleValeur * res) + murs);
}
function valeurEntreprise(j) {
  const tresoNette = j.treso - j.dette + (j.pretsAccordes || 0);
  if (j.vente) return Math.round(tresoNette + j.vente);   // vendu au repreneur la dernière année
  // un redressement judiciaire retient 20 % de la valeur finale (par redressement)
  const v = tresoNette + valeurHorsTreso(j);
  return Math.round(v * (v > 0 ? Math.pow(.8, j.redressements || 0) : 1));
}

module.exports = { B2, SEUILS, AMELIORATIONS, niveauDe, conditionsNiveau, majNiveau, ameliorationsProposees, appliquerAmelioration, coutAmelioration, libererLocaux, offresLocaux,
  usagesPossibles, resoudreCandidatures, jouerBoutiques, valeurEntreprise, valeurHorsTreso, ficheLocal, investir, amortissementDe, resteAAmortir, problemeDe, surSquare };
