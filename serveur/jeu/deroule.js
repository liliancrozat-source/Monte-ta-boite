// Déroulé d'une partie en ligne : les phases, les minuteries, les actions des joueurs et des bots.
// Tout est calculé à partir de l'état et de l'heure « now » : aucune minuterie cachée en mémoire,
// donc une partie reprend exactement où elle en était après un redémarrage du serveur.

const { flux } = require("./hasard");
const D = require("./donnees");
const M = require("./moteur");
const X = require("./exercice");
const B2 = require("./beta2");
const Q = require("./quartier");
const C = require("./contenu");
const B = require("./bots");
const CAMP = require("./campagne");
const D3 = require("./deroule3");
const D4 = require("./deroule4");

const DUREES = { ouverture4: 150000, offre4: 40000, repli4: 45000, annee4: 180000, annee4Premiere: 240000, annee3: 150000, annee3Premiere: 210000, lancement: 155000, enchere: 6000, enchereBots: 2500, repli: 30000, revelation: 15000, creation: 90000, annee: 120000, bilan: 90000 };
const DESC_SECTEURS = {
  restaurant: "Gros volume, marges serrées", boulangerie: "Clients chaque matin, petits tickets", bar: "Grosse marge, tout se joue le soir",
  coiffeur: "Peu de stock, clientèle fidèle", vetements: "Du stock à financer, la mode tourne", sport: "Abonnements, il faut de la place",
  boite: "Quelques nuits par semaine, gros tickets", bateaux: "Une flotte, une météo qui décide de tout", casino: "La maison gagne… presque toujours",
  tacos: "Petits prix, énorme volume, ouvert tard", brasserie: "Tu brasses ta bière, grosse marge",
};
class ErreurAction extends Error {}
const refuser = (msg) => { throw new ErreurAction(msg); };
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

const ids = (etat) => Object.keys(etat.joueurs);
const SANS_CHRONO_SOLO = new Set(["secteur", "local", "repli", "ouverture4", "offre4", "repli4", "revelation", "creation", "annee", "bilan"]);
const humains = (etat) => ids(etat).filter((id) => !etat.joueurs[id].bot);
const bots = (etat) => ids(etat).filter((id) => etat.joueurs[id].bot);

// ======================= Démarrage =======================
// participants : [{ id, nom, bot }] ; reglages : { exercices, coups, region, difficulte }
function demarrer(graine, participants, reglages, now) {
  const niv = reglages.campagne ? CAMP.niveau(reglages.campagne) : null;
  const humain = participants.find((p) => !p.bot);
  const options = niv ? { ...CAMP.optionsMoteur(niv), profils: niv.profil && humain ? { [humain.id]: niv.profil } : undefined }
    : { duree: reglages.exercices || 5, coups: !!reglages.coups, region: reglages.region || "paris", classe: !!reglages.classe };
  const etat = M.creerPartie(graine, participants, options);
  etat.difficulte = niv ? niv.difficulte : reglages.difficulte || "normal";
  // toutes les parties, campagne comprise, se jouent en bêta 4 (la trésorerie au cœur)
  if (reglages.version !== 2) etat.version = reglages.version === 3 ? 3 : 4;
  if (niv && niv.gamme && etat.version !== 4) etat.gammeImposee = niv.gamme;
  etat.deroule = { phase: "secteur", fin: now + DUREES.lancement, prets: {}, choix: {}, attribution: {}, file: [], perdants: [], creations: {}, decisions: {}, tour: 0 };
  if (niv) {
    etat.campagne = niv.n;
    // les bots du niveau, dans l'ordre : secteur et style imposés s'il y en a
    bots(etat).forEach((id, k) => {
      const spec = niv.bots[k] || {}, j = etat.joueurs[id];
      if (spec.style) j.perso = { style: spec.style, second: spec.style, intensite: spec.intensite || 1 };
      if (spec.secteur) j.secteur = spec.secteur;
    });
  }
  for (const id of bots(etat)) if (!etat.joueurs[id].secteur) etat.joueurs[id].secteur = B.choisirSecteur(etat, etat.joueurs[id]);
  if (etat.version === 4) D4.init(etat);
  return etat;
}
const niveauDe = (etat) => etat.campagne ? CAMP.niveau(etat.campagne) : null;
// secteurs proposés à un humain (tous ceux du quartier, ou ceux du niveau de campagne)
function secteursPermis(etat) {
  const n = niveauDe(etat), tous = D.secteursDuLieu(etat.contexte.lieu);
  return n && n.secteurs ? tous.filter((s) => n.secteurs.includes(s)) : tous;
}

// ======================= Actions des joueurs =======================
function agir(etat, id, type, data = {}, now) {
  const d = etat.deroule, j = etat.joueurs[id];
  if (!j) refuser("Tu ne joues pas dans cette partie.");
  switch (type) {
    case "secteur": {
      if (d.phase !== "secteur") refuser("Le choix du secteur est terminé.");
      if (!secteursPermis(etat).includes(data.secteur)) refuser("Ce secteur n'est pas proposé ici.");
      j.secteur = data.secteur; return;
    }
    case "local": {
      if (d.phase !== "local") refuser("Le choix des locaux est terminé.");
      const l = etat.locaux[data.local];
      if (!l || !M.compatible(l, j.secteur)) refuser("Ce local ne convient pas à ton secteur.");
      d.choix[id] = l.id; return;
    }
    case "monter": case "lacher": {
      const e = d.enchere;
      if (!["enchere", "enchereLocal"].includes(d.phase) || !e || !e.actifs.includes(id)) refuser("Tu ne participes pas à cette enchère.");
      if (type === "lacher") return lacher(etat, id);
      if (e.leader === id) refuser("Tu mènes déjà.");
      if ((e.leader === null ? e.prix : e.prix + e.pas) > j.treso + j.pretMax) refuser("Tu as atteint ton plafond (trésorerie et prêt de la banque).");
      return monter(etat, id, now);
    }
    case "repli": {
      if (d.phase !== "repli" || !d.perdants.includes(id) || j.local) refuser("Tu as déjà un local.");
      const l = etat.locaux[data.local];
      if (!l || localPris(etat, l.id)) refuser("Ce local vient d'être pris.");
      M.attribuerLocal(etat, id, l.id, Math.min(l.pdp, j.treso + j.pretMax)); d.attribution[l.id] = id; return;
    }
    case "pret": {
      if (!["revelation", "bilan"].includes(d.phase)) refuser("Rien à valider.");
      d.prets[id] = true; return;
    }
    case "creation": {
      if (d.phase !== "creation") refuser("La création est terminée.");
      const s = D.SECTEURS[j.secteur];
      if (!s.bandes[data.gamme]) refuser("Gamme inconnue.");
      if (niveauDe(etat) && niveauDe(etat).gamme && data.gamme !== niveauDe(etat).gamme) refuser("Dans ce niveau, la gamme est imposée.");
      d.creations[id] = { enseigne: String(data.enseigne || "").trim().slice(0, 30) || s.nom, gamme: data.gamme, prix: +data.prix, salaries: +data.salaries, emprunt: Math.max(0, +data.emprunt || 0) };
      return;
    }
    case "offre": {
      if (etat.version !== 4 || d.phase !== "offre4") refuser("Les offres sont terminées.");
      try { d.offres[id] = D4.nettoyerOffre(etat, id, data); } catch (e) { refuser(e.message); }
      return;
    }
    case "ouverture": {
      if (etat.version !== 4 || !["ouverture4", "repli4"].includes(d.phase)) refuser("L'ouverture est terminée.");
      try {
        if (d.phase === "ouverture4") d.choix[id] = D4.nettoyerOuverture(etat, id, data);
        else { if (!(d.perdants || []).includes(id)) refuser("Tu as déjà ton local."); d.replis = d.replis || {}; d.replis[id] = D4.nettoyerOuverture(etat, id, data, true); }
      } catch (e) { if (e instanceof ErreurAction) throw e; refuser(e.message); }
      return;
    }
    case "decisions": {
      if (d.phase !== "annee") refuser("L'année est terminée.");
      if (etat.version === 4) { d.decisions[id] = D4.nettoyer(etat, id, data); return; }
      if (etat.version === 3) { d.decisions[id] = D3.nettoyer(etat, id, data); return; }
      d.decisions[id] = nettoyerDecisions(etat, id, data); return;
    }
    case "deal": {
      if (d.phase !== "annee") refuser("Les deals se proposent pendant l'année.");
      try {
        const deal = X.proposerDeal(etat, id, String(data.a), data.type, data);
        if (etat.joueurs[deal.a].bot) X.repondreDeal(etat, deal.id, deal.a, B.repondreDeal(etat, etat.joueurs[deal.a], deal));
      } catch (e) { refuser(e.message); }
      return;
    }
    case "repondre": {
      if (d.phase !== "annee") refuser("Trop tard pour répondre.");
      try { X.repondreDeal(etat, String(data.deal), id, !!data.accepte); } catch (e) { refuser(e.message); }
      return;
    }
    // Arrêter la partie : tout de suite si on est le seul humain, sinon tous les autres humains doivent accepter.
    case "arreter": {
      if (d.phase === "fin") refuser("La partie est déjà terminée.");
      if (humains(etat).length === 1) return terminer(etat, id);
      if (d.arret) refuser("Une proposition d'arrêt est déjà en cours.");
      if ((d.arretsProposes || []).includes(id + ":" + etat.annee)) refuser("Tu as déjà proposé d'arrêter cette année.");
      d.arretsProposes = (d.arretsProposes || []).concat(id + ":" + etat.annee);
      d.arret = { par: id, oui: [id] }; d.arretRefuse = null;
      return;
    }
    case "voteArret": {
      if (!d.arret || d.phase === "fin") refuser("Aucune proposition d'arrêt en cours.");
      if (!data.accepte) { d.arretRefuse = { par: d.arret.par, refusePar: id }; d.arret = null; return; }
      if (!d.arret.oui.includes(id)) d.arret.oui.push(id);
      if (humains(etat).every((h) => d.arret.oui.includes(h))) terminer(etat, d.arret.par);
      return;
    }
  }
  refuser("Action inconnue.");
}

function nettoyerDecisions(etat, id, x) {
  const j = etat.joueurs[id], prep = etat.preparation.joueurs[id];
  const r = { prix: +x.prix, salaries: Math.round(+x.salaries), action: typeof x.action === "string" ? x.action : "rien", moment: x.moment, affaire: x.affaire };
  if (!isFinite(r.prix)) delete r.prix;
  if (!isFinite(r.salaries)) delete r.salaries;
  if (D.SECTEURS[j.secteur].bandes[x.gamme] && !(niveauDe(etat) && niveauDe(etat).gamme)) r.gamme = x.gamme;
  if (+x.emprunt > 0) r.emprunt = Math.min(+x.emprunt, j.pretMax);
  if (isFinite(+x.tauxDemande) && x.tauxDemande !== null && x.tauxDemande !== undefined) r.tauxDemande = +x.tauxDemande;
  if (Number.isInteger(x.demenage) && prep.offres[x.demenage]) r.demenage = x.demenage;
  // bêta 2 : jusqu'à 2 décisions parmi action, amélioration et local
  const ams = [].concat(x.ameliorations || [], x.amelioration || []).filter((a, i, l) => typeof a === "string" && l.indexOf(a) === i && (prep.ameliorations || []).some((o) => o.id === a));
  if (ams.length) r.ameliorations = ams.slice(0, 2);
  if (x.local && Number.isInteger(x.local.local) && ["agrandir", "boutique"].includes(x.local.usage)) r.local = { local: x.local.local, usage: x.local.usage, max: Math.max(0, +x.local.max || 0) };
  if (etat.version >= 2) {
    // au-delà de 2, on retire d'abord l'action, puis les améliorations en trop
    if ((r.action !== "rien" ? 1 : 0) + (r.ameliorations || []).length + (r.local ? 1 : 0) > 2) r.action = "rien";
    if (r.ameliorations && r.ameliorations.length + (r.local ? 1 : 0) > 2) r.ameliorations = r.ameliorations.slice(0, 2 - (r.local ? 1 : 0));
  }
  if (x.innovation && prep.innovations.some((i) => i.id === x.innovation)) r.innovation = x.innovation;
  if (etat.options.coups && x.coup && C.COUPS[x.coup.type] && etat.joueurs[x.coup.cible] && x.coup.cible !== id) r.coup = { type: x.coup.type, cible: x.coup.cible };
  if (etat.options.coups && x.avocat) r.avocat = true;
  r.valide = true;
  return r;
}

// Fin anticipée : celui qui abandonne (ou déclare forfait) est classé dernier,
// les autres gardent l'ordre du dernier bilan.
function terminer(etat, par) {
  const d = etat.deroule;
  etat.joueurs[par].forfait = true;
  const h = etat.historique.at(-1);
  if (h) h.classement = h.classement.filter((x) => x !== par).concat(par);
  d.arretee = { par, annee: etat.annee, phase: d.phase }; d.phase = "fin"; d.fin = null; d.arret = null; d.enchere = null;
  etat.preparation = null;
  d.titres = etat.historique.length ? titres(etat) : {};
}

// ---------- Enchères ----------
function ouvrirEnchere(etat, localId, now) {
  const d = etat.deroule, l = etat.locaux[localId];
  const part = ids(etat).filter((id) => d.choix[id] === localId && !etat.joueurs[id].local);
  const pas = Math.max(1000, Math.round(l.pdp * .08 / 1000) * 1000);
  d.enchere = { local: localId, part, actifs: part.slice(), prix: l.pdp, pas, leader: null, journal: [], fin: 0, bots: {}, coups: 0 };
  relancerEnchere(etat, now);
}
function relancerEnchere(etat, now) {
  const e = etat.deroule.enchere, avecHumain = e.actifs.some((id) => !etat.joueurs[id].bot);
  e.fin = now + (avecHumain ? DUREES.enchere : DUREES.enchereBots);
  e.coups += 1; e.bots = {};
  for (const id of e.actifs) if (etat.joueurs[id].bot && id !== e.leader) {
    const h = flux(etat.graine, "bot-reflexion", e.local, e.coups, id);
    e.bots[id] = now + (avecHumain ? h.entre(900, 3200) : h.entre(300, 1100));
  }
}
function monter(etat, id, now) {
  const e = etat.deroule.enchere;
  e.prix = e.leader === null ? e.prix : e.prix + e.pas;
  e.leader = id; e.journal.push({ id, t: "monte", prix: e.prix });
  relancerEnchere(etat, now);
}
function lacher(etat, id) {
  const e = etat.deroule.enchere;
  e.actifs = e.actifs.filter((x) => x !== id); delete e.bots[id];
  e.journal.push({ id, t: "lache" });
}
const localPris = (etat, lid) => Object.values(etat.joueurs).some((j) => j.local && j.local.id === lid);

// ======================= Avancer le temps =======================
// Fait avancer la partie jusqu'à « now » et renvoie l'heure du prochain réveil nécessaire (ou null).
function avancer(etat, now) {
  for (let garde = 0; garde < 200; garde++) {
    const d = etat.deroule;
    const prochain = etape(etat, now);
    if (prochain === "encore") continue;
    return prochain;
  }
  return now + 1000;
}

function etape(etat, now) {
  const d = etat.deroule, tous = ids(etat), hum = humains(etat);
  // seul humain (solo, campagne) : pas de chrono sur les phases où on attend sa décision, il prend son temps
  if (etat.version >= 3 && hum.length === 1 && SANS_CHRONO_SOLO.has(d.phase) && d.fin) d.fin = null;
  const expire = d.fin && now >= d.fin;
  switch (d.phase) {
    case "secteur": {
      if (tous.every((id) => etat.joueurs[id].secteur) || expire) {
        for (const id of tous) if (!etat.joueurs[id].secteur) { const ps = secteursPermis(etat); etat.joueurs[id].secteur = flux(etat.graine, "auto-secteur", id).choisir(ps.length > 1 ? ps.filter((s) => s !== "boite") : ps); }
        if (etat.version === 4) { for (const x of etat.b4.joueurs) x.secteur = etat.joueurs[x.ref].secteur; d.phase = "ouverture4"; d.fin = now + DUREES.ouverture4; d.choix = {}; return "encore"; }
        M.genererLocaux(etat);
        if (niveauDe(etat) && niveauDe(etat).reve) localDeReve(etat);
        for (const id of bots(etat)) d.choix[id] = B.choisirLocal(etat, etat.joueurs[id], etat.locaux);
        d.phase = "local"; return "encore";
      }
      return d.fin;
    }
    case "local": {
      if (!(tous.every((id) => d.choix[id] !== undefined) || expire)) return d.fin;
      for (const id of tous) if (d.choix[id] === undefined) {
        const ok = etat.locaux.filter((l) => M.compatible(l, etat.joueurs[id].secteur)).sort((a, b) => a.pdp - b.pdp);
        d.choix[id] = (ok[0] || etat.locaux[0]).id; d.auto = (d.auto || []).concat(id);
      }
      for (const l of etat.locaux) {
        const qui = tous.filter((id) => d.choix[id] === l.id);
        if (qui.length === 1) { const j = etat.joueurs[qui[0]]; M.attribuerLocal(etat, qui[0], l.id, Math.min(l.pdp, j.treso + j.pretMax)); d.attribution[l.id] = qui[0]; }
        else if (qui.length > 1) d.file.push(l.id);
      }
      // ton enchère d'abord : les enchères avec des humains passent devant
      d.file.sort((a, b) => tous.filter((id) => d.choix[id] === b && !etat.joueurs[id].bot).length - tous.filter((id) => d.choix[id] === a && !etat.joueurs[id].bot).length);
      d.phase = "attribution"; d.fin = now + 4000; return "encore";
    }
    case "attribution": {
      if (now < d.fin) return d.fin;
      if (d.file.length) { d.phase = "enchere"; ouvrirEnchere(etat, d.file.shift(), now); return "encore"; }
      return versRepli(etat, now);
    }
    case "enchere": {
      const e = d.enchere;
      // réflexion des bots arrivée à échéance
      const dus = Object.entries(e.bots).filter(([, t]) => t <= now).sort((a, b) => a[1] - b[1]);
      if (dus.length) {
        const [id] = dus[0]; delete e.bots[id];
        const j = etat.joueurs[id];
        if (e.leader !== id && e.actifs.includes(id)) {
          const prochain = e.leader === null ? e.prix : e.prix + e.pas;
          if (prochain <= B.limiteEnchere(etat, j, etat.locaux[e.local]) && prochain <= j.treso + j.pretMax) monter(etat, id, now); else lacher(etat, id);
        }
        return "encore";
      }
      const fini = e.actifs.length === 0 || (e.actifs.length === 1 && e.leader !== null) || now >= e.fin;
      if (!fini) return Math.min(e.fin, ...Object.values(e.bots));
      // fin du temps : ceux qui ne mènent pas ont lâché
      if (e.leader === null) e.leader = e.actifs[0] || e.part[0];
      const j = etat.joueurs[e.leader];
      M.attribuerLocal(etat, e.leader, e.local, Math.min(e.prix, j.treso + j.pretMax));
      d.attribution[e.local] = e.leader;
      if (e.part.length > 1) j.encheres = (j.encheres || 0) + 1; // enchère disputée remportée (pour les succès)
      e.part.filter((id) => id !== e.leader).forEach((id) => d.perdants.push(id));
      e.journal.push({ id: e.leader, t: "gagne", prix: e.prix });
      d.derniereEnchere = e; d.enchere = null;
      d.phase = "attribution"; d.fin = now + 3500; return "encore";
    }
    case "repli": {
      const restants = d.perdants.filter((id) => !etat.joueurs[id].local);
      if (restants.length && !expire) return d.fin;
      for (const id of restants) {
        const j = etat.joueurs[id];
        const libres = etat.locaux.filter((l) => !localPris(etat, l.id));
        const ok = libres.filter((l) => M.compatible(l, j.secteur)).sort((a, b) => a.pdp - b.pdp);
        const l = ok[0] || libres.sort((a, b) => a.pdp - b.pdp)[0];
        if (!M.compatible(l, j.secteur)) j.secteur = D.secteursDuLieu(etat.contexte.lieu).find((s) => M.compatible(l, s)) || j.secteur;
        M.attribuerLocal(etat, id, l.id, Math.min(l.pdp, j.treso + j.pretMax)); d.attribution[l.id] = id;
      }
      d.phase = "revelation"; d.fin = now + DUREES.revelation; d.prets = {}; return "encore";
    }
    case "ouverture4": {
      if (!(hum.every((id) => d.choix[id]) || expire)) return d.fin;
      const humainsEnDispute = D4.resoudreOuverture(etat, d.choix);
      if (humainsEnDispute) { d.phase = "offre4"; d.fin = now + DUREES.offre4; return "encore"; }
      d.phase = "offre4"; d.fin = now; return "encore";
    }
    case "offre4": {
      const attendus = (d.conflits || []).flatMap((c) => c.ids).filter((id) => !etat.joueurs[id].bot);
      if (!(attendus.every((id) => d.offres[id] !== undefined) || expire)) return d.fin;
      d.perdants = D4.resoudreOffres(etat);
      if (d.perdants.length) { d.phase = "repli4"; d.fin = now + DUREES.repli4; d.replis = {}; return "encore"; }
      D4.finirOuverture(etat); d.phase = "revelation"; d.fin = now + DUREES.revelation + 10000; d.prets = {}; return "encore";
    }
    case "repli4": {
      if (!(d.perdants.every((id) => (d.replis || {})[id] || etat.joueurs[id].bot) || expire)) return d.fin;
      D4.finirOuverture(etat, d.replis || {}); d.phase = "revelation"; d.fin = now + DUREES.revelation + 10000; d.prets = {}; return "encore";
    }
    case "revelation": {
      if (!(hum.every((id) => d.prets[id]) || expire)) return d.fin;
      if (etat.version === 4) return debuterAnnee4(etat, now);
      if (etat.version === 3) { D3.init(etat); return debuterAnnee3(etat, now); }
      for (const id of bots(etat)) d.creations[id] = B.creation(etat, etat.joueurs[id]);
      d.phase = "creation"; d.fin = now + DUREES.creation; return "encore";
    }
    case "creation": {
      if (!(tous.every((id) => d.creations[id]) || expire)) return d.fin;
      for (const id of tous) {
        const j = etat.joueurs[id];
        let c = d.creations[id];
        if (!c) { const s = D.SECTEURS[j.secteur], g = (niveauDe(etat) && niveauDe(etat).gamme) || "milieu"; j.gamme = g; j.prix = s.bandes[g][0]; j.salaries = 1; c = { enseigne: s.nom, gamme: g, ...regler(etat, j) }; }
        M.creerCommerce(etat, id, c);
      }
      return debuterAnnee(etat, now);
    }
    case "annee": {
      if (!(hum.every((id) => d.decisions[id] && d.decisions[id].valide) || expire)) return d.fin;
      if (etat.version === 4) {
        D4.resoudre(etat, d.decisions);
        d.phase = "bilan"; d.fin = now + DUREES.bilan; d.prets = {}; d.decisions = {};
        return "encore";
      }
      if (etat.version === 3) {
        D3.resoudre(etat, d.decisions);
        d.phase = "bilan"; d.fin = now + DUREES.bilan; d.prets = {}; d.decisions = {};
        return "encore";
      }
      // bêta 2 : un local voulu par plusieurs joueurs, dont au moins un humain, se joue en enchère en direct
      if (etat.version >= 2 && !d.encheresFaites) {
        d.encheresFaites = true;
        d.fileLocaux = encheresDisputees(etat, d.decisions);
        if (d.fileLocaux.length) { d.phase = "enchereLocal"; ouvrirEnchereLocal(etat, d.fileLocaux.shift(), now); return "encore"; }
      }
      d.encheresFaites = false;
      const res = X.resoudreExercice(etat, d.decisions);
      const entree = etat.historique.at(-1);
      entree.scores = Object.fromEntries(tous.map((id) => [id, M.score(etat, etat.joueurs[id])]));
      d.phase = "bilan"; d.fin = now + DUREES.bilan; d.prets = {}; d.decisions = {};
      return "encore";
    }
    case "bilan": {
      if (!(hum.every((id) => d.prets[id]) || expire)) return d.fin;
      if (etat.annee >= etat.duree) { d.phase = "fin"; d.fin = null; d.titres = titres(etat); return null; }
      return etat.version === 4 ? debuterAnnee4(etat, now) : etat.version === 3 ? debuterAnnee3(etat, now) : debuterAnnee(etat, now);
    }
    case "enchereLocal": {
      const e = d.enchere;
      const dus = Object.entries(e.bots).filter(([, t]) => t <= now).sort((a, b) => a[1] - b[1]);
      if (dus.length) {
        const [id] = dus[0]; delete e.bots[id];
        const j = etat.joueurs[id];
        if (e.leader !== id && e.actifs.includes(id)) {
          const prochain = e.leader === null ? e.prix : e.prix + e.pas;
          if (prochain <= (e.limites[id] || 0) && prochain <= j.treso + j.pretMax) monter(etat, id, now); else lacher(etat, id);
        }
        return "encore";
      }
      const fini = e.actifs.length === 0 || (e.actifs.length === 1 && e.leader !== null) || now >= e.fin;
      if (!fini) return Math.min(e.fin, ...Object.values(e.bots));
      if (e.leader === null) e.leader = e.actifs[0] || e.part[0];
      // le gagnant paie le prix atteint ; les autres retirent leur candidature
      for (const id of e.part) {
        const dec = d.decisions[id]; if (!dec || !dec.local) continue;
        if (id === e.leader) dec.local.prix = e.prix; else delete dec.local;
      }
      e.journal.push({ id: e.leader, t: "gagne", prix: e.prix });
      d.derniereEnchere = e; d.enchere = null;
      if (d.fileLocaux.length) { ouvrirEnchereLocal(etat, d.fileLocaux.shift(), now); return "encore"; }
      d.phase = "annee"; d.fin = now; return "encore";
    }
    case "fin": return null;
  }
  return null;
}
// Les locaux voulus par au moins deux joueurs, dont un humain (entre bots, on tranche avec les mises maximales).
function encheresDisputees(etat, decisions) {
  const offres = B2.offresLocaux(etat), par = {};
  for (const [id, dec] of Object.entries(decisions)) {
    const c = dec && dec.local; if (!c) continue;
    const o = offres.find((x) => x.id === c.local), j = etat.joueurs[id];
    if (!o || !B2.usagesPossibles(etat, j, o).includes(c.usage) || j.treso + j.pretMax < o.pdp) continue;
    (par[o.id] = par[o.id] || []).push(id);
  }
  return Object.entries(par).filter(([, l]) => l.length > 1 && l.some((id) => !etat.joueurs[id].bot)).map(([k]) => +k);
}
function ouvrirEnchereLocal(etat, caseId, now) {
  const d = etat.deroule, o = B2.offresLocaux(etat).find((x) => x.id === caseId);
  const part = ids(etat).filter((id) => d.decisions[id] && d.decisions[id].local && d.decisions[id].local.local === caseId);
  const pas = Math.max(1000, Math.round(o.pdp * .08 / 1000) * 1000);
  const limites = Object.fromEntries(part.map((id) => [id, Math.max(o.pdp, d.decisions[id].local.max || o.pdp)]));
  d.enchere = { annee: true, local: caseId, fiche: { rue: o.rue, m2: o.m2, passage: o.passage, loyerMois: o.loyerMois, pdp: o.pdp }, part, actifs: part.slice(), prix: o.pdp, pas, leader: null, journal: [], fin: 0, bots: {}, coups: 0, limites };
  relancerEnchere(etat, now);
}
// Niveau « local de rêve » : le meilleur local devient un 140 m² d'angle, sans défaut, le plus cher de la liste.
function localDeReve(etat) {
  const l = etat.locaux.slice().sort((a, b) => b.score - a.score)[0];
  const max = Math.max(...etat.locaux.map((x) => x.pdp));
  const lieu = D.LIEUX[etat.contexte.lieu];
  Object.assign(l, { m2: 140, passage: 3, atout: "angle", defaut: null, loyerMois: Math.round(140 * lieu.loyer * 1.3 / 50) * 50, pdp: max + Math.round(etat.contexte.budget * .1 / 1000) * 1000 });
  l.rue = l.rue.split(" ")[0] + " rue des Francs-Bourgeois";
  etat.reve = l.id;
}
function versRepli(etat, now) {
  const d = etat.deroule;
  if (d.perdants.some((id) => !etat.joueurs[id].local)) {
    // les bots se replient tout de suite, sur le local libre le moins cher qui leur convient
    for (const id of d.perdants.filter((x) => etat.joueurs[x].bot && !etat.joueurs[x].local)) {
      const j = etat.joueurs[id], libres = etat.locaux.filter((l) => !localPris(etat, l.id));
      const l = libres.find((x) => x.id === B.choisirLocal(etat, j, libres)) || libres[0];
      M.attribuerLocal(etat, id, l.id, Math.min(l.pdp, j.treso + j.pretMax)); d.attribution[l.id] = id;
    }
    if (d.perdants.some((id) => !etat.joueurs[id].local)) { d.phase = "repli"; d.fin = now + DUREES.repli; return "encore"; }
  }
  d.phase = "revelation"; d.fin = now + DUREES.revelation; d.prets = {}; return "encore";
}
function regler(etat, j) {
  // réglage par défaut d'un joueur qui n'a pas répondu : celui d'un bot de niveau normal
  const sauf = etat.difficulte; etat.difficulte = "normal";
  const c = B.creation(etat, j); etat.difficulte = sauf;
  return { prix: c.prix, salaries: c.salaries };
}
// Bêta 2 : les bots proposent eux aussi des partenariats (secteurs complémentaires) et des prêts à ceux qui manquent d'argent
function propositionsBots(etat) {
  const an = etat.preparation.an;
  for (const id of bots(etat)) {
    const j = etat.joueurs[id], h = flux(etat.graine, "bot-propose", an, id);
    const autres = ids(etat).filter((k) => k !== id && etat.joueurs[k].local);
    const tente = (k, type, params) => {
      try { const deal = X.proposerDeal(etat, id, k, type, params); if (etat.joueurs[k].bot) X.repondreDeal(etat, deal.id, k, B.repondreDeal(etat, etat.joueurs[k], deal)); return true; } catch (e) { return false; }
    };
    const partenaires = h.melanger(autres.filter((k) => C.partenariat(j.secteur, etat.joueurs[k].secteur)));
    if (partenaires.length && h.proba(.45)) tente(partenaires[0], "partenariat");
    const fauches = autres.filter((k) => etat.joueurs[k].treso < 15000);
    if (fauches.length && j.treso > 120000 && h.proba(.3)) tente(h.choisir(fauches), "pret", { montant: 20000, taux: .07 });
  }
}
function debuterAnnee(etat, now) {
  const d = etat.deroule;
  X.preparerExercice(etat);
  d.decisions = {};
  for (const id of bots(etat)) d.decisions[id] = { ...B.decisionsAnnee(etat, etat.joueurs[id]), valide: true };
  if (etat.version >= 2) propositionsBots(etat);
  d.phase = "annee"; d.fin = now + DUREES.annee;
  return "encore";
}

function debuterAnnee4(etat, now) {
  const d = etat.deroule;
  D4.debuterAnnee(etat);
  d.decisions = {};
  d.phase = "annee"; d.fin = now + (etat.annee === 0 ? DUREES.annee4Premiere : DUREES.annee4);
  return "encore";
}
function debuterAnnee3(etat, now) {
  const d = etat.deroule;
  d.decisions = {};
  d.phase = "annee"; d.fin = now + (etat.annee === 0 ? DUREES.annee3Premiere : DUREES.annee3);
  return "encore";
}

// ======================= Titres de fin =======================
const TITRES = [
  ["stratege", "Le stratège", (j) => j.affaires && j.affaires.length ? j.affaires.reduce((a, b) => a + b, 0) / j.affaires.length : null],
  ["ombre", "L'homme de l'ombre", (j) => j.coupsReussis || null],
  ["maladroit", "Le maladroit", (j) => j.demasque || null],
  ["banquier", "Le banquier du quartier", (j, etat) => etat.creances.filter((c) => c.de === j.id).reduce((a, c) => a + c.montant, 0) || null],
  ["decouvert", "Le roi du découvert", (j, etat) => etat.historique.filter((h) => h.bilans[j.id].treso < 0).length || null],
  ["recruteur", "Le recruteur fou", (j) => j.salaries],
  ["innovateur", "L'innovateur", (j) => j.innovations.length || null],
  ["chouchou", "Le chouchou des clients", (j) => j.note],
  ["cash", "La machine à cash", (j) => Math.max(...j.resultats)],
  ["phenix", "Le phénix", (j, etat) => { const rangs = etat.historique.map((h) => h.classement.indexOf(j.id)); return Math.max(...rangs) - rangs.at(-1) || null; }],
];
function titres(etat) {
  // pour chaque titre, l'écart entre le meilleur et le suivant : un titre va à celui qui se démarque le plus
  const cand = [];
  for (const [id, nom, f] of TITRES) {
    const v = Object.values(etat.joueurs).map((j) => ({ j: j.id, v: f(j, etat) })).filter((x) => x.v !== null && isFinite(x.v)).sort((a, b) => b.v - a.v);
    if (!v.length) continue;
    const ecart = v.length > 1 ? (v[0].v - v[1].v) / (Math.abs(v[0].v) + 1e-9) : 1;
    v.forEach((x, k) => cand.push({ titre: id, nom, j: x.j, force: k === 0 ? 1 + ecart : (x.v - v.at(-1).v) / (Math.abs(v[0].v - v.at(-1).v) + 1e-9) }));
  }
  cand.sort((a, b) => b.force - a.force);
  const res = {}, pris = new Set();
  for (const c of cand) if (!res[c.j] && !pris.has(c.titre)) { res[c.j] = c.nom; pris.add(c.titre); }
  for (const id of ids(etat)) if (!res[id]) res[id] = "L'entrepreneur";
  return res;
}

// ======================= Ce que voit chaque joueur =======================
function vue(etat, id, now) {
  const d = etat.deroule, j = etat.joueurs[id], ctx = etat.contexte;
  const lieu = D.LIEUX[ctx.lieu], regle = D.REGLES.find((r) => r.id === ctx.regle), climat = D.CLIMATS.find((c) => c.id === ctx.climat);
  const banque = D.BANQUES.find((b) => b.id === ctx.banque), budget = D.BUDGETS.find((b) => b.montant === ctx.budget);
  const revele = !["secteur", "local", "attribution", "enchere", "repli"].includes(d.phase);
  const p = M.profilDe(j);
  const v = {
    phase: d.phase, fin: d.fin, maintenant: now, annee: etat.annee, duree: etat.duree, beta2: etat.version >= 2,
    nuit: flux(etat.graine, "ambiance").proba(.5),
    seulHumain: humains(etat).length === 1, arret: d.arret ? { par: d.arret.par, oui: d.arret.oui, attendus: humains(etat).filter((h) => !d.arret.oui.includes(h)) } : null,
    arretRefuse: d.arretRefuse, peutProposerArret: !(d.arretsProposes || []).includes(id + ":" + etat.annee),
    contexte: {
      lieu: { nom: lieu.nom, desc: lieu.desc, ville: lieu.ville, jauges: jaugesLieu(lieu) }, regle: { ic: regle.ic, nom: regle.nom, desc: regle.desc },
      climat: { ic: climat.ic, nom: climat.nom, desc: climat.desc }, banque: { nom: banque.nom, taux: banque.taux },
      budget: { montant: budget.montant, nom: budget.nom }, victoire: { id: ctx.victoire, ...D.VICTOIRES[ctx.victoire] }, coups: etat.options.coups,
    },
    moi: { id, profil: { nom: p.nom, force: p.force, faiblesse: p.faiblesse }, treso: Math.round(j.treso), pretMax: Math.round(j.pretMax), dette: Math.round(j.dette),
      secteur: j.secteur, local: j.local, enseigne: j.enseigne, gamme: j.gamme, prix: j.prix, salaries: j.salaries, note: Math.round(j.note * 10) / 10, equipe: j.equipe, taux: M.tauxDe(etat, j),
      innovations: (j.innovations || []).filter((i) => i.reussie).map((i) => i.id).concat(j.decor || []), renov: j.renov || 0 },
    joueurs: ids(etat).map((k) => { const o = etat.joueurs[k]; return {
      id: k, nom: o.nom, bot: o.bot,
      pret: d.phase === "secteur" ? !!o.secteur : d.phase === "local" ? d.choix[k] !== undefined : ["revelation", "bilan"].includes(d.phase) ? !!d.prets[k] || o.bot : d.phase === "creation" ? !!d.creations[k] : d.phase === "annee" ? !!(d.decisions[k] && d.decisions[k].valide) : true,
      local: o.local ? { id: o.local.id, rue: o.local.rue, m2: o.local.m2, case: o.local.case } : null, niveau: B2.niveauDe(o), boutiques: (o.boutiques || []).length,
      ...(revele || k === id ? { secteur: o.secteur, profil: M.profilDe(o).nom, paye: o.paye } : {}),
      ...(etat.annee > 0 || d.phase === "annee" ? { enseigne: o.enseigne, gamme: o.gamme, note: Math.round(o.note * 10) / 10, salaries: o.salaries } : {}),
    }; }),
  };
  if (etat.campagne) { const n = niveauDe(etat); v.campagne = { niveau: n.n, titre: n.titre, mission: n.mission, etoiles: CAMP.publicNiveau(n).etoiles, tuto: !!n.tuto, gamme: n.gamme || null, secteurs: n.secteurs, reve: etat.reve ?? null }; }
  if (d.phase === "secteur") v.secteurs = secteursPermis(etat).map((s) => ({ id: s, nom: D.SECTEURS[s].nom, ic: D.SECTEURS[s].ic, desc: DESC_SECTEURS[s], min: D.SECTEURS[s].min, clientele: etat.version === 4 ? clienteleDe(s) : null }));
  if (etat.version === 4 && etat.b4) return vue4(etat, id, v);
  if (["local", "attribution", "enchere", "repli"].includes(d.phase)) {
    v.locaux = etat.locaux.map((l) => ({ id: l.id, case: l.case, pres: l.pres, rue: l.rue, m2: l.m2, passage: l.passage, loyerMois: l.loyerMois, pdp: l.pdp,
      atout: l.atout && M.ATOUTS.find((a) => a.id === l.atout).nom, defaut: l.defaut && M.DEFAUTS.find((x) => x.id === l.defaut).nom,
      compatible: j.secteur ? M.compatible(l, j.secteur) : true, pris: localPris(etat, l.id),
      choisiPar: ["attribution", "enchere", "repli"].includes(d.phase) ? ids(etat).filter((k) => d.choix[k] === l.id) : undefined,
      attribueA: d.attribution[l.id], reve: etat.reve === l.id || undefined }));
    v.monChoix = d.choix[id];
    v.secteurMin = j.secteur ? D.SECTEURS[j.secteur].min : null;
    v.file = d.file; v.perdants = d.perdants; v.auto = (d.auto || []).includes(id);
    if (etat.version === 3) { v.zones = D3.zonesVue(etat); for (const l of v.locaux) l.zone = D3.zoneDeCase(etat, l.case); }
  }
  if (d.enchere || d.derniereEnchere) { const e = d.enchere || d.derniereEnchere; v.enchere = { annee: !!e.annee, fiche: e.fiche || null, local: e.local, part: e.part, actifs: e.actifs, prix: e.prix, pas: e.pas, leader: e.leader, fin: e.fin, journal: e.journal.slice(-6), finie: !d.enchere, plafond: Math.round(j.treso + j.pretMax), treso: Math.round(j.treso) }; }
  if (etat.quartier && d.phase !== "secteur") {
    v.quartier = Q.vueQuartier(etat);
    // avant la révélation, le plan ne dit pas quel commerce ouvrent les rivaux
    if (!revele) for (const k of v.quartier.cases) if (k.joueur !== undefined && k.joueur !== id) k.secteur = null;
    v.bonusNiveau = B2.B2.bonusNiveau;
    if (etat.version === 3) { v.zones = D3.zonesVue(etat); for (const o of v.joueurs) if (o.local) o.zone = D3.zoneDeCase(etat, o.local.case); }
  }
  if (etat.version >= 2) { v.moi.niveau = B2.niveauDe(j); v.moi.nbAmeliorations = j.nbAmeliorations || 0; v.moi.ameliorations = j.ameliorations || []; v.moi.valeur = etat.version === 3 && etat.b3 ? Math.round(require("./beta3/marche").valeur(etat.b3.joueurs.find((x) => x.id === id))) : B2.valeurEntreprise(j); }
  if (etat.version === 3 && etat.b3) {
    v.b3 = true;
    v.zones = D3.zonesVue(etat);
    for (const o of v.joueurs) { const x = etat.b3.joueurs.find((y) => y.id === o.id); if (x) { o.niveau = x.niveau; o.zone = x.zone; } }
    v.moi.niveau = (etat.b3.joueurs.find((y) => y.id === id) || {}).niveau || 1;
    if (d.phase === "annee") { v.annee3 = D3.vueAnnee(etat, id); v.mesDecisions = d.decisions[id] || null; }
    if (d.phase === "bilan" || d.phase === "fin") { v.bilan3 = D3.vueBilan(etat, id); v.bilan = vueBilan(etat, id); }
    if (d.phase === "fin") { v.fin = vueFin(etat, id); if (etat.elo) v.fin.elo = etat.elo[id] || null; if (etat.campagneRes) v.fin.campagne = etat.campagneRes; if (etat.succesNouveaux && etat.succesNouveaux[id]) v.fin.succes = etat.succesNouveaux[id]; }
    return v;
  }
  if (d.phase === "creation" || d.phase === "annee") v.estimations = estimations(etat, j);
  if (d.phase === "creation") v.maCreation = d.creations[id] || null;
  if (d.phase === "annee") { const dh = etat.historique.at(-1); v.dernierBilan = dh ? dh.bilans[id] : null; v.exercice = X.vueJoueur(etat, id); v.mesDecisions = d.decisions[id] || null; if (etat.version >= 2) v.changements = changementsQuartier(etat, id); }
  if (d.phase === "bilan" || d.phase === "fin") v.bilan = vueBilan(etat, id);
  if (d.phase === "fin") { v.fin = vueFin(etat, id); if (etat.elo) v.fin.elo = etat.elo[id] || null; if (etat.campagneRes) v.fin.campagne = etat.campagneRes; if (etat.succesNouveaux && etat.succesNouveaux[id]) v.fin.succes = etat.succesNouveaux[id]; }
  return v;
}

// Bêta 2 : ce qui a changé dans le quartier depuis l'an dernier (pour l'écran « Le quartier a bougé »)
const NOMS_NIVEAUX = { 2: "une Bonne adresse", 3: "une Institution" };
function changementsQuartier(etat, id) {
  const l = [], h = etat.historique.at(-1), p = etat.historique.at(-2), nom = (k) => k === id ? "Tu" : etat.joueurs[k].nom;
  if (h) for (const r of (h.revelations || {}).publiques || []) if (r.type === "local")
    l.push({ case: r.local, titre: r.gagnant === id ? (r.usage === "agrandir" ? "Tu t'agrandis" : "Tu ouvres une boutique") : `${nom(r.gagnant)} ${r.usage === "agrandir" ? "s'agrandit" : "ouvre une 2e boutique"}`, detail: `${r.rue} · payé ${Math.round(r.prix / 1000)} k€${r.dispute ? " après une enchère" : ""}` });
  if (h && p) for (const k of Object.keys(etat.joueurs)) {
    const n = h.bilans[k] && h.bilans[k].niveau, n0 = p.bilans[k] && p.bilans[k].niveau;
    const c = etat.joueurs[k].local && etat.joueurs[k].local.case;
    if (n && n0 && n > n0 && c !== undefined) l.push({ case: c, titre: `${nom(k)} ${k === id ? "deviens" : "devient"} ${NOMS_NIVEAUX[n]}`, detail: "+" + Math.round((B2.B2.bonusNiveau[n] - 1) * 100) + " % de passage" });
  }
  // le marché bouge dans le quartier : concurrent venu chez le 1er, commerce qui change d'activité
  const an = etat.annee + 1, NS = (x) => (D.SECTEURS[x] || { nom: x }).nom.toLowerCase();
  for (const c of (etat.concurrents || []).filter((c) => c.an === an))
    l.push({ case: c.case, titre: c.cible === id ? "Un concurrent s'installe à côté de toi" : `Un concurrent s'installe à côté de ${nom(c.cible)}`, detail: `Le succès attire la concurrence : ${NS(etat.joueurs[c.cible].secteur)}, −10 % de clients pour ${c.cible === id ? "toi" : "lui"}` });
  if (etat.changeCommerce && etat.changeCommerce.an === an) { const c = etat.changeCommerce; l.push({ case: c.case, titre: "Un commerce change d'activité", detail: `${NS(c.avant)} → ${NS(c.apres)}` }); }
  const prep = etat.preparation;
  if (prep && prep.libere !== null && prep.libere !== undefined) { const k = etat.quartier.cases[prep.libere]; l.push({ case: k.id, titre: "Un local est à vendre", detail: `${k.rue} · ouvert à tous, cette année seulement` }); }
  if (etat.annonce) l.push({ case: etat.annonce.case, titre: "L'an prochain, ce local sera à vendre", detail: `${etat.annonce.rue} · prépare-toi` });
  return l;
}

// Caractéristiques du lieu en notes de 1 à 5
const note5 = (x, seuils) => 1 + seuils.filter((s) => x >= s).length;
function jaugesLieu(l) {
  const j = [["Loyers", note5(l.loyer, [48, 52, 70, 100])], ["Affluence", note5(l.affluence, [.93, 1, 1.08, 1.25])], ["Pouvoir d'achat", note5(l.pouvoir, [.8, .93, 1.05, 1.2])], ["Touristes", note5(l.touristes, [.75, .95, 1.15, 1.35])]];
  if (l.saison) j.push(["Saisonnalité", 5]);
  return j;
}
// Grille d'estimation pour le client : demande sans limite, capacité par salarié, capacité du local, par gamme et par prix.
function estimations(etat, j) {
  const s = D.SECTEURS[j.secteur], res = {};
  const precis = M.profilDe(j).effets.etudePrecise, connu = etat.annee >= 1;
  const imposee = niveauDe(etat) && niveauDe(etat).gamme;
  for (const g of Object.keys(s.bandes)) {
    if (imposee && g !== imposee) continue;
    const b = s.bandes[g], points = [];
    const pas = b[1] - b[0] > 40 ? 5 : b[1] - b[0] > 10 ? 1 : .5;
    // Étude de marché imprécise : une fourchette, décalée d'une erreur secrète (son milieu ne donne pas la vraie demande).
    // Plus précise une fois qu'on a vécu une année dans le quartier, et pour l'enfant du quartier.
    const largeur = precis ? .08 : connu ? .18 : .25, erreur = flux(etat.graine, "etude", etat.annee, j.id, g).entre(-1, 1) * largeur * .6;
    // une fois ouvert, on peut monter jusqu'à 20 % au-dessus de la gamme (la note en pâtit)
    const haut = etat.annee >= 1 ? M.prixHaut(etat, s, g) : b[1];
    for (let prix = b[0]; prix <= haut + 1e-9; prix += pas) {
      const d = M.estimer(etat, j, { gamme: g, prix, salaries: 999 }).demande * (1 + erreur);
      points.push({ prix: Math.round(prix * 100) / 100, min: Math.round(d * (1 - largeur)), max: Math.round(d * (1 + largeur)) });
    }
    const parSalarie = M.estimer(etat, j, { gamme: g, salaries: 1 }).capacite;
    const local = M.estimer(etat, j, { gamme: g, salaries: 999 }).capacite;
    res[g] = { bande: b, haut, pas, points, parSalarie: Math.round(parSalarie * 10) / 10, capaciteLocal: Math.round(local) };
  }
  return { gammes: res, charges: etat.version >= 2 ? M.chargesEstimees(etat, j) : null, saison: etat.version >= 2 ? M.saisonDe(D.LIEUX[etat.contexte.lieu]) : 0, serre: etat.version >= 2 ? M.SERRE : 0, maxSalaries: M.maxSalaries(j), salaire: s.salaire, achats: s.achats, jours: s.mensuel ? 12 : s.jours, mensuel: !!s.mensuel, unite: s.unite, clients: s.mensuel ? "abonnés" : "clients/jour", precision: precis ? "précise" : connu ? "affinée" : "approximative" };
}

// clientèle favorisée et délaissée d'un commerce (bêta 4)
const NOMS_K = { A: "aisés", E: "étudiants", F: "familles", T: "touristes" };
function clienteleDe(s) { const c = require("./beta4/moteur").COMMERCE[s]; return c ? { plus: NOMS_K[c[0]], moins: NOMS_K[c[1]] } : null; }
function vue4(etat, id, v) {
  const d = etat.deroule, M4 = require("./beta4/moteur"), j4 = etat.b4.joueurs[etat.b4.ordre.indexOf(id)];
  v.b4 = true; v.sansEmprunt = !!etat.b4.sansEmprunt;
  const pr = D4.vueProfil(etat, id);
  v.moi.profil = { nom: pr.nom, force: pr.atout, faiblesse: "", ic: pr.ic, apport: pr.apport };
  v.contexte.budget = { montant: pr.apport, nom: "Ton apport" };
  if (!j4.local) v.moi.treso = Math.round(j4.caisse); // avant l'ouverture : l'apport (celui du niveau en campagne)
  { const c = D4.vueClimat(etat); v.contexte.climat = { ic: c.climat.ic, nom: c.climat.nom, desc: c.climat.desc, tags: c.climat.tags }; v.contexte.regle = { ic: c.regle.ic, nom: c.regle.nom, desc: c.regle.desc, tags: c.regle.tags }; }
  v.moi.valeur = Math.round(M4.valeur(j4));
  // le commerce de chacun, montré une fois les locaux attribués (et toujours le sien)
  for (const o of v.joueurs) { const x = etat.b4.joueurs.find((y) => y.ref === o.id), s = etat.joueurs[o.id].secteur;
    if (s && D.SECTEURS[s] && (o.id === id || (x && x.local))) o.commerce = { ic: D.SECTEURS[s].ic, nom: D.SECTEURS[s].nom, clientele: clienteleDe(s), partage: x && x.local ? etat.b4.joueurs.filter((y) => y.secteur === s).length : 1 }; }
  { const s = etat.joueurs[id].secteur; if (s && D.SECTEURS[s]) v.moi.commerce = { ic: D.SECTEURS[s].ic, nom: D.SECTEURS[s].nom, clientele: clienteleDe(s) }; }
  for (const o of v.joueurs) {
    if (d.phase === "ouverture4") o.pret = !!d.choix[o.id] || o.bot;
    if (d.phase === "offre4") o.pret = !(d.conflits || []).some((c) => c.ids.includes(o.id)) || (d.offres || {})[o.id] !== undefined || o.bot;
    if (d.phase === "repli4") o.pret = !(d.perdants || []).includes(o.id) || !!(d.replis || {})[o.id] || o.bot;
  }
  if (["ouverture4", "offre4", "repli4", "revelation"].includes(d.phase)) v.ouverture4 = D4.vueOuverture(etat, id);
  if (d.phase !== "secteur") v.quartier4 = D4.vueQuartier(etat, id);
  if (d.phase === "annee") { v.annee4 = D4.vueAnnee(etat, id); v.mesDecisions = d.decisions[id] || null; }
  if (d.phase === "bilan" || d.phase === "fin") { v.bilan4 = D4.vueBilan(etat, id); v.bilan = vueBilan(etat, id); }
  if (d.phase === "fin") { v.fin = vueFin(etat, id); if (etat.elo) v.fin.elo = etat.elo[id] || null; if (etat.campagneRes) v.fin.campagne = etat.campagneRes; if (etat.succesNouveaux && etat.succesNouveaux[id]) v.fin.succes = etat.succesNouveaux[id]; }
  if (etat.defi) { v.defi = vueDefi(etat, id); if (v.fin) v.fin.defi = etat.defiRes || null; }
  return v;
}
// Défi du jour : de quoi dessiner la situation de départ (le passé joué par les bots, où tu en es) et le bandeau
function vueDefi(etat, id) {
  const M4 = require("./beta4/moteur"), e = etat.b4, x = etat.defi, j = e.joueurs[e.ordre.indexOf(id)], d = etat.deroule;
  const nom = (ref) => etat.joueurs[ref].nom, sect = (ref) => { const s = D.SECTEURS[etat.joueurs[ref].secteur]; return s ? s.nom : null; };
  return {
    jour: x.jour, titre: x.titre, accroche: x.accroche, mesure: x.mesure, total: x.total, depart: x.depart, choixLocal: !!x.choixLocal,
    // année jouée dans le défi : 1 à 3
    an: Math.min(3, Math.max(1, etat.annee - x.depart + (d.phase === "annee" ? 2 : 1))),
    regles: { emprunt: !e.sansEmprunt, affaires: !e.sansAffaires, coups: !e.sansCoups },
    passe: (x.passe || []).map((h) => ({ annee: h.annee, scores: h.scores })),
    boutiques: e.joueurs.map((b) => ({ id: b.ref, nom: nom(b.ref), commerce: sect(b.ref), moi: b.ref === id, valeur: b.local ? Math.round(M4.valeur(b)) : null }))
      .sort((a, b) => (b.valeur ?? 0) - (a.valeur ?? 0)),
    moi: j && j.local ? { caisse: Math.round(j.caisse), dette: Math.round(M4.dette(j)), staff: j.staff, rep: Math.round(j.rep * 10) / 10, surface: Math.round(M4.surfTot(j)),
      niv: { ...j.niv }, b2: !!j.b2, valeur: Math.round(M4.valeur(j)) } : { caisse: Math.round(j.caisse) },
  };
}
function vueBilan(etat, id) {
  const h = etat.historique.at(-1), prec = etat.historique.at(-2);
  if (!h) return null;
  const rangPrec = prec ? prec.classement : null;
  return {
    annee: h.annee, victoire: etat.contexte.victoire,
    classement: h.classement.map((k, i) => { const o = etat.joueurs[k], b = h.bilans[k]; return {
      id: k, nom: o.nom, enseigne: o.enseigne, secteur: o.secteur, score: h.scores ? h.scores[k] : null,
      mouvement: rangPrec ? rangPrec.indexOf(k) - i : 0, faillites: o.faillites, forfait: !!o.forfait, ca: b.ca, resultat: b.resultat, treso: b.treso, dette: b.dette, clients: b.clients, note: b.note, faillite: b.faillite, niveau: b.niveau, boutiques: (b.boutiques || []).length }; }),
    moi: h.bilans[id],
    // ton parcours depuis l'ouverture (clients servis, chiffre d'affaires), pour voir ta boîte grandir
    parcours: etat.historique.map((x) => x.bilans[id] && { an: x.annee, clients: x.bilans[id].clients, ca: x.bilans[id].ca, salaries: x.bilans[id].salaries }).filter(Boolean),
    ameliorations: (etat.joueurs[id] || {}).ameliorations || [],
    revelations: { publiques: (h.revelations || {}).publiques || [], miennes: ((h.revelations || {}).prive || {})[id] || [] },
  };
}
function vueFin(etat, id) {
  if (!etat.historique.length) return { titres: {}, courbes: [], classement: [], arretee: etat.deroule.arretee, vide: true };
  return {
    arretee: etat.deroule.arretee,
    titres: etat.deroule.titres,
    courbes: ids(etat).map((k) => ({ id: k, nom: etat.joueurs[k].nom, points: etat.historique.map((h) => h.scores ? h.scores[k] : null) })),
    classement: etat.historique.at(-1).classement,
  };
}

// Résumé d'une partie pour l'accueil : où on en est, et s'il faut que je joue
function resume(etat, place, now) {
  const v = vue(etat, place, now), m = v.moi || {};
  const attendu = { secteur: !m.secteur, local: v.monChoix === undefined || v.monChoix === null, repli: (v.perdants || []).includes(place) && !m.local,
    creation: !v.maCreation, annee: !v.mesDecisions, ouverture4: !(etat.deroule.choix || {})[place], offre4: (etat.deroule.conflits || []).some((c) => c.ids.includes(place)) && (etat.deroule.offres || {})[place] === undefined, repli4: (etat.deroule.perdants || []).includes(place) && !(etat.deroule.replis || {})[place], enchere: v.enchere && v.enchere.actifs && v.enchere.actifs.includes(place) }[v.phase] || false;
  const h = etat.historique.at(-1);
  return { phase: v.phase, annee: v.annee, duree: v.duree, fin: etat.pauseDepuis ? null : v.fin, aJouer: !!attendu, pause: !!etat.pauseDepuis, campagne: etat.campagne || null,
    rang: h ? h.classement.indexOf(place) + 1 : null, nb: Object.keys(etat.joueurs).length,
    autres: Object.values(etat.joueurs).filter((j) => j.id !== place).map((j) => j.nom),
    vitrine: m.secteur ? { secteur: m.secteur, enseigne: m.enseigne || null, gamme: m.gamme || "milieu" } : null };
}
// Pause d'une partie solo : quand elle reprend, toutes les échéances sont décalées du temps passé en pause.
function decaler(etat, ms) {
  const d = etat.deroule;
  if (d.fin) d.fin += ms;
  if (d.enchere) { if (d.enchere.fin) d.enchere.fin += ms; for (const k of Object.keys(d.enchere.bots || {})) d.enchere.bots[k] += ms; }
}
module.exports = { resume, demarrer, agir, avancer, etape, vue, decaler, ErreurAction, DUREES };
