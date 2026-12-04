// Un exercice complet : préparation (ce que chaque joueur voit et décide), puis résolution
// (moments forts, affaire du quartier, coups, deals, innovations, calcul de l'année, défis, révélations).

const { flux } = require("./hasard");
const D = require("./donnees");
const M = require("./moteur");
const C = require("./contenu");
const A = require("./actions");
const B2 = require("./beta2");

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const arrondi = (x, pas) => Math.round(x / pas) * pas;
const euros = C.euros;
const premierDe = (etat) => { const h = etat.historique.at(-1); return h && h.classement ? h.classement[0] : null; };
const contexteJoueur = (etat, j, an) => ({ etat, j, s: D.SECTEURS[j.secteur], an, dernier: dernierBilan(etat, j.id), premier: premierDe(etat) === j.id });
const dernierBilan = (etat, id) => { const h = etat.historique.at(-1); return h ? h.bilans[id] : null; };
// les clés qui commencent par « _ » sont secrètes : jamais envoyées au joueur avant la révélation
const public_ = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith("_")));

// Valeur reçue du joueur, ramenée dans ce que le contrôle autorise (sinon la valeur par défaut, la plus prudente).
function valider(controle, v) {
  if (controle.type === "choix") return controle.options.some((o) => o.id === v) ? v : controle.defaut;
  if (typeof v !== "number" || !isFinite(v)) return controle.defaut;
  return borne(Math.round((v - controle.min) / controle.pas) * controle.pas + controle.min, controle.min, controle.max);
}
// Toutes les réponses possibles d'un contrôle
const valeursDe = (c) => { if (c.type === "choix") return c.options.map((o) => o.id); const l = []; for (let x = c.min; x <= c.max + 1e-9; x += c.pas) l.push(x); return l; };
// Pour les curseurs, le texte d'aide de chaque valeur est calculé d'avance : le client n'a qu'à le lire.
function table(m, p) {
  const c = p.controle;
  if (c.type !== "curseur" || !m.info) return null;
  const t = {};
  for (let v = c.min; v <= c.max; v += c.pas) t[v] = m.info(p, v);
  return t;
}

// ======================= Préparation =======================

// Bêta 2 : un événement environ une année sur deux, jamais deux fois le même type d'affilée.
// moment = imprévu ou pari (curseur), innovation = un projet à lancer, affaire = tout le quartier joue.
function evenementDe(etat, an) {
  if (etat.version < 2) return "tout";
  if (an === etat.duree && an >= 3) return "moment";   // dernière année : le repreneur
  if (an < 2) return null;
  const h = flux(etat.graine, "evenement", an);
  const passes = etat.historique.map((x) => x.evenement || null);
  const dernier = passes.at(-1) || null;
  const finCourte = etat.duree <= 3 && an === etat.duree && !passes.some(Boolean); // au moins un en partie de 3 ans
  if (!finCourte && !h.proba(dernier ? .6 : .85)) return null;   // environ 2 années sur 3
  const types = ["moment", "moment", "innovation", "affaire", "affaire"].filter((t) => t !== dernier && (t !== "affaire" || Object.keys(etat.joueurs).length >= 2));
  return h.choisir(types);
}

function preparerExercice(etat) {
  const an = etat.annee + 1;
  const evenement = evenementDe(etat, an);
  // bêta 2 : le défi de l'année aussi n'arrive qu'environ une année sur deux, indépendamment de l'événement
  const avecDefi = etat.version < 2 || flux(etat.graine, "defi-annee", an).proba(.5);
  // bêta 2 : le marché bouge chaque année, et on l'annonce avant les décisions : celui qui s'adapte gagne
  const marche = {};
  // en partie de 3 ans, dès l'année 1 (sinon il ne bouge que deux fois) ; jamais plus de ±25 % d'une année sur l'autre
  if (etat.version >= 2 && (an >= 2 || etat.duree <= 3)) {
    const hm = flux(etat.graine, "marche", an);
    for (const s of Object.keys(etat.tendances)) { const avant = etat.tendances[s]; etat.tendances[s] = borne(avant * (1 + borne(hm.normal(0, .16), -.25, .25)), .6, 1.6); marche[s] = etat.tendances[s] / avant; }
  }
  const prep = { an, joueurs: {}, affaire: null, deals: [], evenement, avecDefi, marche, libere: B2.libererLocaux(etat, an) };
  for (const j of Object.values(etat.joueurs)) {
    const h = flux(etat.graine, "prep", an, j.id);
    const ctx = contexteJoueur(etat, j, an);
    // moment fort : selon le contexte, jamais deux fois le même, sauf le retour de bâton de la clim (40 %)
    let pool = Object.entries(C.MOMENTS).filter(([id, m]) =>
      !j.momentsVus.includes(id) && (!m.secteurs || m.secteurs.includes(j.secteur)) && (!m.si || m.si(ctx)));
    if (j.climFragile) { if (h.proba(.4)) pool = [["clim", C.MOMENTS.clim]]; else j.climFragile = false; }
    if (etat.version >= 2 && an === etat.duree && an >= 3) pool = [["repreneur", C.MOMENTS.repreneur]];
    if (!pool.length) pool = [["tournage", C.MOMENTS.tournage], ["commande", C.MOMENTS.commande]];
    // le 1er attire les contrôles : la rumeur URSSAF tombe plus souvent sur lui
    const poids = (e) => (e[1].poids ?? 1) * (e[0] === "urssaf" && ctx.premier && etat.version >= 2 ? 3 : 1);
    const total = pool.reduce((a, e) => a + poids(e), 0);
    let x = h.nombre() * total, choisi = pool[0];
    for (const e of pool) { x -= poids(e); if (x < 0) { choisi = e; break; } }
    const [mid, m] = choisi;
    const p = m.preparer(h, ctx);
    const hd = flux(etat.graine, "defi", an, j.id);
    const defi = hd.choisir(C.DEFIS.filter((x) => (!x.si || x.si(ctx)) && x.id !== j.dernierDefi));
    if (avecDefi) j.dernierDefi = defi.id;
    const cibleDefi = defi.cible(ctx, hd);
    const avecMoment = evenement === "tout" || evenement === "moment";
    const avecInno = evenement === "tout" || evenement === "innovation";
    prep.joueurs[j.id] = {
      moment: avecMoment ? { id: mid, p, table: table(m, p) } : null,
      defi: avecDefi ? { id: defi.id, cible: cibleDefi, nom: defi.nom ? defi.nom(ctx, cibleDefi) : undefined } : null,
      offres: etat.version >= 2 ? [] : offresLocaux(etat, j, h),
      // bêta 2 : on écarte les actions qui font doublon avec les améliorations
      actions: A.tirer(flux(etat.graine, "actions", an, j.id), A.contexte(etat, j, an, ctx.dernier)).filter((k) => etat.version < 2 || !["formation", "renov", "fidelite", "enseigne", "terrasse"].includes(k) && !(an === etat.duree && k === "apprenti")).slice(0, etat.version >= 2 ? 1 : 9),
      ameliorations: etat.version >= 2 ? B2.ameliorationsProposees(etat, j, an) : [],
      innovations: j.innovationEnCours || !avecInno ? [] : (C.INNOVATIONS[j.secteur] || []).filter((i) => !j.innovations.some((x) => x.id === i[0])).map((i) => ({ id: i[0], nom: i[1], cout: i[2], effet: i[3], risque: i[4] })),
    };
    j.actionsVues = { ...(j.actionsVues || {}), [an]: prep.joueurs[j.id].actions }; // pour les stats : actions proposées, prises ou non
  }
  // une affaire du quartier environ une année sur deux, jamais deux ans de suite, jamais deux fois la même
  const ha = flux(etat.graine, "affaire", an);
  const derniere = etat.historique.at(-1);
  const deja = etat.historique.map((x) => x.affaire && x.affaire.id).filter(Boolean);
  const possibles = Object.keys(C.AFFAIRES).filter((id) => !deja.includes(id));
  const affaireOk = evenement === "tout" ? an >= 2 && !(derniere && derniere.affaire) && ha.proba(.7) : evenement === "affaire";
  if (possibles.length && affaireOk) {
    const id = ha.choisir(possibles), ordre = Object.keys(etat.joueurs);
    const ctxs = ordre.map((k) => contexteJoueur(etat, etat.joueurs[k], an));
    prep.affaire = { id, ordre, p: C.AFFAIRES[id].preparer(ha, ctxs) };
  }
  etat.preparation = prep;
  return prep;
}

// Deux offres de local par an : plus grand dans la même rue, ou plus petit et moins cher.
function offresLocaux(etat, j, h) {
  const l = j.local, lieu = D.LIEUX[etat.contexte.lieu];
  const grand = arrondi(l.m2 * h.entre(1.4, 1.8), 5), petit = Math.max(D.SECTEURS[j.secteur].min, arrondi(l.m2 * h.entre(.6, .8), 5));
  return [
    { m2: grand, passage: l.passage, loyerMois: arrondi(grand * lieu.loyer * [.8, 1, 1.3][l.passage - 1] * 1.05, 50), frais: arrondi(grand * 120, 1000), desc: "Plus grand, même rue" },
    { m2: petit, passage: Math.max(1, l.passage - 1), loyerMois: arrondi(petit * lieu.loyer * [.8, 1, 1.3][Math.max(1, l.passage - 1) - 1], 50), frais: arrondi(petit * 80, 1000), desc: "Plus petit, rue moins passante" },
  ].filter((o) => o.m2 !== l.m2);
}

// Ce qu'un joueur a le droit de voir pendant l'année.
function vueJoueur(etat, id) {
  const prep = etat.preparation, pj = prep.joueurs[id], j = etat.joueurs[id];
  const defi = pj.defi && C.DEFIS.find((d) => d.id === pj.defi.id);
  let affaire = null;
  if (prep.affaire) {
    const A = C.AFFAIRES[prep.affaire.id], i = prep.affaire.ordre.indexOf(id);
    affaire = { id: prep.affaire.id, nom: A.nom, texte: prep.affaire.p.texte, controle: prep.affaire.p.controles[i] };
  }
  return {
    an: prep.an,
    moment: pj.moment ? { id: pj.moment.id, ...public_(pj.moment.p), table: pj.moment.table } : null,
    evenement: prep.evenement === "tout" ? null : prep.evenement,
    ameliorations: pj.ameliorations || [],
    niveau: B2.niveauDe(j), progresNiveau: B2.conditionsNiveau(j, dernierBilan(etat, id)),
    aVendre: etat.version >= 2 && prep.an >= 2 && prep.an < etat.duree ? B2.offresLocaux(etat).length : 0,
    locaux: etat.version >= 2 && prep.an >= 2 ? B2.offresLocaux(etat).map((o) => ({ ...o, usages: B2.usagesPossibles(etat, j, o) })).filter((o) => o.usages.length) : [],
    boutiques: (j.boutiques || []).map((b) => ({ case: b.case, rue: b.local.rue, m2: b.local.m2, age: b.age, dernier: b.dernier || null })),
    libere: prep.libere,
    annonce: etat.annonce ? { case: etat.annonce.case, rue: etat.annonce.rue } : null,
    defi: defi ? { texte: D.SECTEURS[j.secteur].mensuel ? defi.texte(pj.defi).replace("clients par jour", "abonnés") : defi.texte(pj.defi), bonus: C.BONUS_DEFI } : null,
    actions: [{ id: "rien", ...A.RIEN }].concat(pj.actions.map((k) => A.vue(k, A.contexte(etat, j, prep.an, dernierBilan(etat, id))))),
    offres: pj.offres, innovations: pj.innovations, innovationEnCours: j.innovationEnCours ? j.innovationEnCours.nom : null,
    affaire,
    deals: prep.deals.filter((d) => d.de === id || d.a === id),
    partenaires: Object.keys(etat.joueurs).filter((k) => k !== id && C.partenariat(j.secteur, etat.joueurs[k].secteur)),
    tauxBanque: M.tauxBanque(etat, j),
    marche: prep.marche && prep.marche[j.secteur] ? Math.round((prep.marche[j.secteur] - 1) * 100) : null,
    concurrents: (etat.concurrents || []).filter((c) => c.an === prep.an && c.cible === id).length,
    coups: etat.options.coups ? Object.entries(C.COUPS).map(([k, c]) => ({ id: k, nom: c.nom, prix: c.prix, risque: Math.min(.95, c.risque + C.RECIDIVE * j.coupsTentes), effet: c.effet })) : null,
  };
}

// ======================= Deals =======================

function proposerDeal(etat, de, a, type, params = {}) {
  const prep = etat.preparation, A = etat.joueurs[de], B = etat.joueurs[a];
  if (!prep || !A || !B || de === a) throw new Error("Deal impossible");
  if (prep.deals.some((d) => d.de === de && d.a === a && d.statut === "propose")) throw new Error("Tu as déjà une proposition en cours avec ce joueur");
  let deal;
  if (type === "avance" || type === "pret") {
    const montant = arrondi(borne(+params.montant || 0, 1000, 200000), 1000), taux = borne(+params.taux || 0, 0, .15);
    // « de » propose de prêter à « a » ; ou demande à emprunter si params.sens === "emprunter"
    const preteur = params.sens === "emprunter" ? B : A;
    if (preteur.treso < montant) throw new Error("Pas assez de trésorerie pour prêter ce montant");
    deal = { type, montant, taux, annees: type === "pret" ? 3 : 1, preteur: preteur.id, emprunteur: preteur.id === de ? a : de };
  } else if (type === "partenariat") {
    const p = C.partenariat(A.secteur, B.secteur);
    if (!p) throw new Error("Vos secteurs ne sont pas complémentaires");
    if (etat.partenariats.some((x) => [x.a, x.b].includes(de) && [x.a, x.b].includes(a) && x.fin >= prep.an)) throw new Error("Vous êtes déjà partenaires");
    // +8 % de clients chacun, +3 % de plus si vos boutiques sont voisines
    const voisins = etat.version >= 2 && A.local && B.local && require("./quartier").proches(etat, A.local.case, B.local.case);
    deal = { type, nom: p[2], bonus: etat.version >= 2 ? (voisins ? 1.11 : 1.08) : 1.06, voisins: !!voisins, annees: 3 };
  } else throw new Error("Type de deal inconnu");
  const d = { id: `${prep.an}-${prep.deals.length + 1}`, de, a, statut: "propose", ...deal };
  prep.deals.push(d);
  return d;
}
function repondreDeal(etat, dealId, joueurId, accepte) {
  const d = etat.preparation.deals.find((x) => x.id === dealId);
  if (!d || d.a !== joueurId || d.statut !== "propose") throw new Error("Proposition introuvable");
  if (accepte && (d.type === "avance" || d.type === "pret") && etat.joueurs[d.preteur].treso < d.montant) { d.statut = "refuse"; return d; }
  d.statut = accepte ? "accepte" : "refuse";
  return d;
}

// ======================= Résolution =======================

// decisions[id] = { prix, salaries, gamme, action, emprunt, moment, affaire, demenage, innovation, coup: { type, cible }, avocat }
function resoudreExercice(etat, decisions = {}) {
  const prep = etat.preparation, an = prep.an;
  const ids = Object.keys(etat.joueurs);
  const mods = Object.fromEntries(ids.map((id) => [id, {}]));
  const ajouter = (id, m) => { const o = mods[id]; for (const [k, v] of Object.entries(m || {})) o[k] = ["clients", "capacite", "ca", "achats", "marketing"].includes(k) ? (o[k] || 1) * v : (o[k] || 0) + v; };
  const rev = { publiques: [], prive: Object.fromEntries(ids.map((id) => [id, []])) };
  const coreDec = {};

  for (const id of ids) {
    const j = etat.joueurs[id], d = decisions[id] || {};
    // retour de bâton du contrat fournisseur de l'an dernier
    if (j.achatsReport) { ajouter(id, { achats: j.achatsReport }); j.achatsReport = null; }
    // moment fort
    const pm = prep.joueurs[id].moment;
    if (pm) {
      const m = C.MOMENTS[pm.id], v = valider(pm.p.controle, d.moment);
      const r = m.resoudre(flux(etat.graine, "moment", an, id), contexteJoueur(etat, j, an), pm.p, v);
      ajouter(id, r.mods);
      if (pm.id !== "clim" || !pm.p.retour) j.momentsVus.push(pm.id);
      rev.prive[id].push({ type: "moment", titre: pm.p.titre, choix: v, verdict: r.titre, ok: r.ok, texte: r.texte });
    }
    // amélioration (bêta 2) : payée et appliquée tout de suite, elle compte pour le niveau
    for (const aid of d.ameliorations || []) {
      const am = (prep.joueurs[id].ameliorations || []).find((x) => x.id === aid);
      if (!am) continue;
      B2.investir(j, am.cout, an, am.nom); ajouter(id, B2.appliquerAmelioration(j, am.id, an));
      rev.prive[id].push({ type: "amelioration", titre: am.nom, ok: true, texte: am.txt });
    }
    if (j.achatsSuivant) { j.achatsReport = j.achatsSuivant; j.achatsSuivant = null; }
    // innovation : verdict de celle lancée l'an dernier, puis lancement éventuel
    if (j.innovationEnCours) {
      const i = j.innovationEnCours, reussie = flux(etat.graine, "innovation", an, id).proba(1 - i.risque);
      if (reussie) j.innovations.push({ id: i.id, nom: i.nom, reussie: true, ...i.effet });
      rev.prive[id].push({ type: "innovation", titre: i.nom, verdict: reussie ? `${i.nom} décolle !` : `${i.nom} ne prend pas.`, ok: reussie });
      j.innovationEnCours = null;
    }
    const inno = d.innovation && prep.joueurs[id].innovations.find((x) => x.id === d.innovation);
    if (inno) { ajouter(id, { cout: inno.cout }); j.innovationEnCours = inno; }
    // effets reportés des actions passées (carte de fidélité, semaine d'essai…)
    for (const e of (j.differe || []).filter((x) => x.an === an)) { if (e.bonusClients) j.bonusClients = (j.bonusClients || 1) * e.bonusClients; if (e.clients) ajouter(id, { clients: e.clients }); }
    j.differe = (j.differe || []).filter((x) => x.an > an);
    // action de l'année
    if (d.action && prep.joueurs[id].actions.includes(d.action)) {
      const a = A.ACTIONS[d.action], xa = A.contexte(etat, j, an, dernierBilan(etat, id));
      ajouter(id, { cout: a.cout(xa) });
      const ra = a.appliquer(flux(etat.graine, "action", an, id), xa);
      ajouter(id, ra.mods);
      j.actionsFaites = (j.actionsFaites || []).concat(d.action);
      rev.prive[id].push({ type: "action", titre: a.nom, ok: ra.verdict ? ra.verdict.ok : true, verdict: ra.verdict ? ra.verdict.texte : null });
    }
    // avocat contre les coups en douce
    if (d.avocat && etat.options.coups) { ajouter(id, { cout: C.AVOCAT.prix }); j.avocat = true; } else j.avocat = false;
    const off = Number.isInteger(d.demenage) ? prep.joueurs[id].offres[d.demenage] : null;
    // du neuf cette année ? (amélioration, action, innovation, local) : sinon les clients se lassent un peu
    const neuf = (d.ameliorations || []).length > 0 || (d.action && d.action !== "rien" && prep.joueurs[id].actions.includes(d.action)) || !!inno || !!d.local;
    coreDec[id] = { neuf, prix: d.prix, salaries: d.salaries, gamme: d.gamme, action: "rien", emprunt: d.emprunt, tauxDemande: d.tauxDemande,
      demenagement: off ? { frais: off.frais, local: { ...j.local, m2: off.m2, passage: off.passage, loyerMois: off.loyerMois, atout: null, defaut: null } } : null };
  }

  // affaire du quartier
  let affaire = null;
  if (prep.affaire) {
    const A = C.AFFAIRES[prep.affaire.id], p = prep.affaire.p, ordre = prep.affaire.ordre;
    const v = ordre.map((id, i) => valider(p.controles[i], (decisions[id] || {}).affaire));
    const gains = ordre.map((_, i) => A.gain(p, v, i));
    const detail = A.detail(p, v);
    ordre.forEach((id, i) => {
      // meilleur choix possible, les choix des autres étant connus
      const c = p.controles[i]; let mieux = { v: v[i], g: gains[i] };
      for (const x of valeursDe(c)) { const w = v.slice(); w[i] = x; const g = A.gain(p, w, i); if (g > mieux.g + 1e-6) mieux = { v: x, g }; }
      const part = mieux.g > 0 ? borne(gains[i] / mieux.g, -1, 1) : gains[i] >= mieux.g - 1e-6 ? 1 : 0;
      ajouter(id, { extra: gains[i] });
      rev.prive[id].push({ type: "affaire", titre: A.nom, gain: Math.round(gains[i]), meilleur: mieux.v, meilleurGain: Math.round(mieux.g), part });
      const j = etat.joueurs[id]; j.affaires = (j.affaires || []).concat(part);
    });
    affaire = { id: prep.affaire.id, nom: A.nom, choix: Object.fromEntries(ordre.map((id, i) => [id, detail[i]])) };
    rev.publiques.push({ type: "affaire", ...affaire });
  }

  // coups en douce : un par joueur et par an, risque affiché tiré exactement une fois, résultat connu dès ce bilan
  if (etat.options.coups) {
    for (const id of ids) {
      const c = (decisions[id] || {}).coup, j = etat.joueurs[id];
      if (!c || !C.COUPS[c.type] || !etat.joueurs[c.cible] || c.cible === id) continue;
      const K = C.COUPS[c.type], cible = etat.joueurs[c.cible];
      const risque = Math.min(.95, K.risque + C.RECIDIVE * j.coupsTentes + (cible.avocat ? C.AVOCAT.bonus : 0));
      j.coupsTentes += 1;
      ajouter(id, { cout: K.prix });
      const pris = flux(etat.graine, "coup", an, id).proba(risque);
      if (pris) {
        ajouter(id, { cout: K.prix, note: -.1 });
        j.demasque = (j.demasque || 0) + 1;
        rev.publiques.push({ type: "coup", coup: K.nom, cible: c.cible, auteur: id, demasque: true, risque });
        continue;
      }
      j.coupsReussis = (j.coupsReussis || 0) + 1;
      // bêta 2 : un coup contre le 1er frappe 1,5 fois plus fort (frein au leader qui s'envole)
      const fort = etat.version >= 2 && premierDe(etat) === c.cible ? 1.5 : 1;
      let degats = "";
      if (c.type === "avis") { ajouter(c.cible, { note: -.25 * fort, clients: 1 - .05 * fort }); degats = `sa note −${String(.25 * fort).replace(".", ",")} et ${Math.round(5 * fort)} % de clients en moins`; }
      if (c.type === "signalement") { const amende = arrondi(12000 * fort * Math.max(.5, ((dernierBilan(etat, c.cible) || {}).ca || 400000) / 500000), 1000); ajouter(c.cible, { cout: amende, ca: 1 - .04 * fort }); degats = `${euros(amende)} d'amende et ${Math.round(4 * fort)} % de ventes en moins`; }
      if (c.type === "debauchage" && cible.equipe.length > 1) {
        const parti = cible.equipe.pop(); cible.salaries = Math.max(0, cible.salaries - 1);
        ajouter(c.cible, { capacite: 1 - .05 * fort, cout: 4000 }); degats = `un salarié en moins et ${Math.round(5 * fort)} % de capacité perdue`;
        if (j.salaries < M.maxSalaries(j)) { j.salaries += 1; j.equipe.push({ ...parti, neuf: true }); }
        const dc = coreDec[c.cible]; if (dc.salaries !== undefined) dc.salaries = Math.min(dc.salaries, cible.salaries);
      }
      rev.publiques.push({ type: "coup", coup: K.nom, cible: c.cible, auteur: null, demasque: false, risque, degats, fort: fort > 1 });
      rev.prive[id].push({ type: "coup", titre: K.nom, verdict: "Pas démasqué", ok: true, texte: degats ? `Effet : ${degats}${fort > 1 ? " (renforcé : c'était le 1er)" : ""}.` : "Il n'avait qu'un salarié : rien à débaucher." });
    }
  }

  // deals : ceux restés sans réponse sont refusés
  for (const d of prep.deals) {
    if (d.statut === "propose") d.statut = "refuse";
    if (d.statut !== "accepte") { [d.de, d.a].forEach((id) => rev.prive[id].push({ type: "deal", deal: d, verdict: "refusé" })); continue; }
    if (d.type === "partenariat") {
      etat.partenariats.push({ a: d.de, b: d.a, nom: d.nom, bonus: d.bonus, debut: an + 1, fin: an + d.annees });
      rev.publiques.push({ type: "partenariat", a: d.de, b: d.a, nom: d.nom });
    } else {
      const P = etat.joueurs[d.preteur], E = etat.joueurs[d.emprunteur];
      P.treso -= d.montant; E.treso += d.montant;
      const total = d.montant * Math.pow(1 + d.taux, d.annees);
      for (let k = 1; k <= d.annees; k++) etat.creances.push({ de: d.preteur, a: d.emprunteur, annee: an + k, montant: Math.round(total / d.annees) });
    }
    [d.de, d.a].forEach((id) => rev.prive[id].push({ type: "deal", deal: d, verdict: "accepté" }));
  }
  // partenariats actifs et échéances dues cette année
  for (const p of etat.partenariats) if (an >= p.debut && an <= p.fin) { ajouter(p.a, { clients: p.bonus }); ajouter(p.b, { clients: p.bonus }); }
  for (const c of etat.creances.filter((x) => x.annee === an && !x.annulee)) {
    etat.joueurs[c.a].treso -= c.montant; etat.joueurs[c.de].treso += c.montant; c.payee = true;
  }

  // calcul de l'année
  for (const id of ids) coreDec[id].mods = mods[id];
  const { bilans } = M.jouerExercice(etat, coreDec);
  const entree = etat.historique.at(-1);

  // après l'année : faillites (créances perdues), défis, équipes, argent prêté encore dû
  for (const id of ids) {
    const j = etat.joueurs[id], b = bilans[id];
    if (b.emprunt && b.emprunt.negocie) rev.prive[id].push({ type: "emprunt", titre: `Ton emprunt de ${euros(b.emprunt.montant)} à ${String(Math.round(b.emprunt.taux * 1000) / 10).replace(".", ",")} %`, ok: b.emprunt.accepte,
      verdict: b.emprunt.accepte ? "La banque accepte" : "La banque refuse", texte: b.emprunt.accepte ? "Tu as obtenu un meilleur taux." : `Il y avait ${Math.round(b.emprunt.chance * 100)} % de chances. Pas d'emprunt cette année.` });
    if (b.faillite) etat.creances.filter((c) => c.a === id && !c.payee).forEach((c) => (c.annulee = true));
    const pd = prep.joueurs[id].defi, defi = pd && C.DEFIS.find((x) => x.id === pd.id);
    if (defi) {
      const reussi = defi.test(b, pd, { bilans, classement: entree.classement, id });
      if (reussi) { j.treso += C.BONUS_DEFI; b.treso = Math.round(j.treso); }
      rev.prive[id].push({ type: "defi", titre: defi.texte(pd), ok: reussi });
    }
    C.ajusterEquipe(flux(etat.graine, "equipe", an, id), j);
    j.pretsAccordes = etat.creances.filter((c) => c.de === id && !c.payee && !c.annulee).reduce((a, c) => a + c.montant, 0);
  }
  if (etat.version >= 2) {
    // le niveau se mérite : il monte (ou descend) selon le bilan de l'année
    for (const id of ids) {
      const j = etat.joueurs[id], sens = B2.majNiveau(j, bilans[id]);
      if (sens) rev.publiques.push({ type: "niveau", joueur: id, niveau: B2.niveauDe(j), sens });
    }
    for (const id of ids) if (bilans[id].faillite) {
      const j = etat.joueurs[id];
      for (const b of j.boutiques || []) etat.quartier.cases[b.case].etat = "libre";
      for (const c of j.agrandissements || []) etat.quartier.cases[c].etat = "libre";
      j.boutiques = []; j.agrandissements = []; j.payeAgrandissements = 0;
    }
    const locaux = B2.resoudreCandidatures(etat, decisions, an);
    for (const r of locaux) rev.publiques.push(r);
    for (const id of ids) bilans[id].niveau = B2.niveauDe(etat.joueurs[id]); // niveau après les achats de fin d'année
  }
  entree.classement = M.classer(etat);
  entree.evenement = prep.evenement === "tout" ? undefined : prep.evenement;
  entree.defi = !!prep.avecDefi;
  entree.affaire = affaire;
  entree.revelations = rev;
  etat.preparation = null;
  return { bilans, classement: entree.classement, revelations: rev };
}

module.exports = { valeursDe, preparerExercice, vueJoueur, proposerDeal, repondreDeal, resoudreExercice, valider };
