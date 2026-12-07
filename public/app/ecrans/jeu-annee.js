// Une année de jeu, son bilan, et la fin de partie.
import { useState, useEffect } from "preact/hooks";
import { html, toast } from "../composants.js";
import { api } from "../api.js";
import { Entete, Attente, Pastille, useAgir, euros, icSecteur, estimer, Jauge, Scene, ambianceSalle, objectif, nomLieu, NOMS_SECTEURS, couleurJoueur, resultatEstime, ResultatEstime } from "./jeu.js";
import { Plan, LegendeNiveaux, NIVEAUX } from "./plan.js";
import { Vitrine, RueJoueurs, useCompteur } from "./vitrine.js";
import { jouer } from "../son.js";
import { BandeauSucces } from "./succes.js";
import { dejaVu, marquerVu } from "../vus.js";

// ce que l'action choisie ajoute tout de suite sur la vitrine
const DECOR_ACTION = { enseigne: ["neon"], terrasse: ["terrasse"], nuit: ["scooter"], fidelite: ["ardoise"], menumidi: ["ardoise"], happyhour: ["ardoise"], anniversaire: ["fanions"], soiree: ["neon"], tournoi: ["neon"] };
const NOMS_GAMMES = { entree: "Petit prix", milieu: "Classique", premium: "Chic" };
const nomDe = (jeu, id) => (jeu.joueurs.find((j) => j.id === id) || {}).nom || "?";
const jr = (jeu, id) => jeu.joueurs.find((j) => j.id === id) || { id, nom: "?" };
export const formatScore = (v, s) => s === null || s === undefined ? "—" : v === "reputation" ? String(Math.round(s * 10) / 10).replace(".", ",") + " ★" : euros(s);

// Un réglage repliable
function Reglage({ id, titre, resume, modif, ouvert, ouvrir, children }) {
  return html`<div class="j-reglage"><button type="button" aria-expanded=${ouvert === id} onClick=${() => ouvrir(ouvert === id ? null : id)}><b>${titre}</b><span class=${modif ? "modif" : ""}>${resume} ${ouvert === id ? "▴" : "▾"}</span></button>
    ${ouvert === id && html`<div class="corps">${children}</div>`}</div>`;
}
// Le réglage d'un moment fort ou d'une affaire : curseur avec son aide, ou liste de choix
function Controle({ c, valeur, changer, table }) {
  if (c.type === "choix") return html`<div class="j-options">${c.options.map((o) => html`<button type="button" class=${"j-opt" + (valeur === o.id ? " sel" : "")} aria-pressed=${valeur === o.id} onClick=${() => changer(o.id)}><span><b>${o.nom}</b><small>${o.detail}</small></span></button>`)}</div>`;
  const info = table && table[valeur];
  return html`<div class="j-curseur"><div class="val"><b>${c.unite === "€" || /€/.test(c.unite) ? euros(valeur) + (c.unite !== "€" ? " " + c.unite.replace("€ ", "") : "") : c.unite === "heure" ? (valeur % 24) + " h" : valeur + " " + c.unite}</b></div>
    <input type="range" min=${c.min} max=${c.max} step=${c.pas} value=${valeur} onInput=${(e) => changer(+e.target.value)} />
    ${(info || c.aide) && html`<div class="j-risque">${info || c.aide}</div>`}</div>`;
}

export function EcranAnnee({ code, jeu }) {
  const ex = jeu.exercice, m = jeu.moi, est = jeu.estimations;
  const [d, setD] = useState(() => ({ prix: m.prix, salaries: m.salaries, gamme: m.gamme, action: "rien", ameliorations: [], local: null, moment: ex.moment ? ex.moment.controle.defaut : undefined, affaire: ex.affaire ? ex.affaire.controle.defaut : undefined, demenage: null, innovation: null, emprunt: 0, coup: null, avocat: false }));
  const [ouvert, ouvrir] = useState(null);
  const [deal, setDeal] = useState(null);
  const [plan, voirPlan] = useState(null);
  const [autres_, voirAutres] = useState(false);       // null, ou { selection } : le plan par-dessus l'écran
  const [bouge, setBouge] = useState(() => !!(jeu.beta2 && jeu.changements && jeu.changements.length && !dejaVu("plan:" + code + ":" + ex.an)));
  const nbDecisions = (d.action && d.action !== "rien" ? 1 : 0) + d.ameliorations.length + (d.local ? 1 : 0);
  const plein = jeu.beta2 && nbDecisions >= 2;
  const [agir, occupe] = useAgir(code);
  const maj = (k, v) => setD((o) => ({ ...o, [k]: v }));
  const valide = jeu.mesDecisions && jeu.mesDecisions.valide;
  const recus = ex.deals.filter((x) => x.a === m.id && x.statut === "propose");
  useEffect(() => { if (recus.length) jouer("notification"); }, [recus.length]);
  const blocDeals = recus.length > 0 && html`<section class="j-bloc"><h2>Propositions reçues</h2>${recus.map((x) => html`<div class="carte j-deal">
    <div><b>${nomDe(jeu, x.de)}</b> te propose ${texteDeal(jeu, x, m.id)}</div>
    <div class="j-deux"><button class="btn btn-contour" type="button" disabled=${occupe} onClick=${() => agir("repondre", { deal: x.id, accepte: false })}>Refuser</button>
      <button class="btn btn-plein" type="button" disabled=${occupe} onClick=${() => agir("repondre", { deal: x.id, accepte: true })}>Accepter</button></div></div>`)}</section>`;
  if (bouge && !valide) return html`<${QuartierBouge} jeu=${jeu} suite=${() => { marquerVu("plan:" + code + ":" + ex.an); setBouge(false); }} />`;
  if (plan) return html`<${PlanOuvert} jeu=${jeu} selection=${plan.selection} fermer=${() => voirPlan(null)} />`;
  if (valide) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre=${"Exercice " + ex.an + " sur " + jeu.duree} titre="Année validée" />
    <main class="contenu j-contenu">${blocDeals}</main><${Attente} jeu=${jeu} /></div>`;

  const g = est.gammes[d.gamme] || est.gammes[m.gamme];
  const haut = g.haut || g.bande[1];
  const prix = Math.min(Math.max(d.prix, g.bande[0]), haut);
  const e = estimer(est, d.gamme, prix, d.salaries);
  const autres = jeu.joueurs.filter((j) => j.id !== m.id);
  const envoyes = ex.deals.filter((x) => x.de === m.id);
  // La vitrine suit tes réglages en direct : gamme, équipe, salle, file dehors, local, rénovation
  // l'action choisie se voit tout de suite sur la jauge : plus de clients, ou plus de capacité
  const ef = (ex.actions.find((a) => a.id === d.action) || {}).effet;
  const salle = ambianceSalle(ef ? { min: e.min * ef.clients, max: e.max * ef.clients, capacite: e.capacite * ef.capacite } : e, g.capaciteLocal * (ef ? ef.capacite : 1));
  const db = jeu.dernierBilan;
  const m2 = d.demenage !== null && ex.offres[d.demenage] ? ex.offres[d.demenage].m2 : m.local.m2;
  const pctSalle = Math.round(Math.min(1, salle.remplissage) * 100);
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} nuit=${jeu.nuit} pilules=${html`<span class="pil">Année ${ex.an} sur ${jeu.duree}</span><span class="pil clair">${euros(m.treso)}</span>`}
      apres=${jeu.beta2 && html`<div class="niveau-plan"><span class="pil clair">Niveau ${m.niveau} · ${NIVEAUX[m.niveau][0]}</span>${jeu.quartier && html`<button type="button" class="pil btn-plan" onClick=${() => voirPlan({ selection: null })}>🗺 Plan</button>`}</div>`}>
      <${Vitrine} secteur=${m.secteur} gamme=${d.gamme} enseigne=${m.enseigne} salaries=${d.salaries} m2=${m2} nuit=${jeu.nuit} remplissage=${salle.remplissage} file=${salle.file}
        humeur=${db && db.resultat < 0 ? "mal" : "bien"} innovations=${(m.innovations || []).concat(DECOR_ACTION[d.action] || [])} renov=${(m.renov || 0) + (d.action === "renov" ? 1 : 0)} hauteur=${290} /></${Scene}>
    <main class="panneau">
      <div class="salle-cette-annee"><span>Avec tes réglages : <b>${pctSalle >= 97 ? "salle pleine" : "salle remplie à " + pctSalle + " %"}</b></span><${Jauge} x=${salle.remplissage} />
        ${salle.file > 0 && html`<span class="queue">${pctSalle >= 85 ? "Salle pleine : des clients repartiront" : "Ton équipe ne suit pas : des clients repartiront, même avec de la place"}</span>`}</div>
      ${jeu.beta2 && html`<${ResultatEstime} r=${resultatEstime(est, d.gamme, prix, d.salaries)} />`}
      ${jeu.beta2 && ex.marche !== null && ex.marche !== undefined && Math.abs(ex.marche) >= 2 && html`<div class=${"j-auto marche " + (ex.marche > 0 ? "hausse" : "baisse")}>${ex.marche > 0 ? "📈" : "📉"} Ton marché cette année : la demande ${ex.marche > 0 ? "monte" : "baisse"} de <b>${Math.abs(ex.marche)} %</b>. ${ex.marche > 0 ? "Pense à ton équipe et à tes prix." : "Allège ton équipe ou baisse un peu tes prix."}</div>`}
    ${db && html`<div class="j-passe" style="margin:0"><div class="h"><span class="surtitre">L'an dernier</span><span>${db.clients} ${est.clients}</span><${Jauge} x=${db.remplissage} /><span>${Math.round(db.remplissage * 100)} %</span></div>
      <div class="chiffres"><span>CA <b>${euros(db.ca)}</b></span><span>Résultat <b class=${db.resultat >= 0 ? "pos" : "neg"}>${euros(db.resultat)}</b></span><span>Note <b>${String(m.note).replace(".", ",")} ★</b></span>${db.refuses > 0 && html`<span class="neg">${db.refuses} refusés/jour</span>`}</div>
      ${pourquoi(db)[0] && html`<div class="cause">${pourquoi(db)[0][2]}</div>`}</div>`}
      ${ex.defi && html`<div class="j-defi"><span>🎯</span><span>Ton défi de l'année : ${ex.defi.texte}. Bonus : <b>${euros(ex.defi.bonus)}</b></span></div>`}
      ${blocDeals}
      ${ex.moment && html`<div class="carte-moment entre"><div><div class="bandeau-carte"><span>${!jeu.beta2 ? "MOMENT FORT" : ex.moment.id === "repreneur" ? "🤝 DERNIÈRE ANNÉE" : "⚡ ÉVÉNEMENT"}</span><span>${jeu.beta2 ? (ex.moment.id === "repreneur" ? "TA BOÎTE A UN PRIX" : "À RÉGLER CETTE ANNÉE") : "ANNÉE " + ex.an}</span></div>
        <div class="corps"><h3>${ex.moment.titre}</h3><p>${ex.moment.texte}</p>
          <${Controle} c=${ex.moment.controle} valeur=${d.moment} changer=${(v) => maj("moment", v)} table=${ex.moment.table} /></div></div></div>`}
      ${ex.affaire && html`<div class="carte-moment affaire entre"><div><div class="bandeau-carte"><span>AFFAIRE DU QUARTIER</span><span>TOUT LE MONDE JOUE</span></div>
        <div class="corps"><h3>${ex.affaire.nom}</h3><p>${ex.affaire.texte}</p>
          <${Controle} c=${ex.affaire.controle} valeur=${d.affaire} changer=${(v) => maj("affaire", v)} /></div></div></div>`}
      ${jeu.beta2 && (ex.innovations.length > 0 || ex.innovationEnCours) && html`<div class="carte-moment innovation entre"><div><div class="bandeau-carte"><span>💡 INNOVATION</span><span>${ex.innovationEnCours ? "EN COURS" : "TENTER SA CHANCE"}</span></div>
        <div class="corps">${ex.innovationEnCours ? html`<p>${ex.innovationEnCours} est en cours : verdict à la fin de l'année.</p>` : html`<p>Cette année, tu peux lancer une nouveauté. Elle ne compte pas dans tes 2 décisions.</p>
          <div class="j-options">${ex.innovations.map((i) => html`<button type="button" class=${"j-opt" + (d.innovation === i.id ? " sel" : "")} aria-pressed=${d.innovation === i.id} onClick=${() => maj("innovation", d.innovation === i.id ? null : i.id)}><span><b>${i.nom}</b><small>${i.effet.clients ? "+" + Math.round((i.effet.clients - 1) * 100) + " % de clients" : "+" + Math.round((i.effet.ca - 1) * 100) + " % de chiffre d'affaires"} dès l'an prochain · ${Math.round(i.risque * 100)} % de risque d'échec</small></span><span class="prix">${euros(i.cout)}</span></button>`)}</div>`}</div></div></div>`}
      ${jeu.beta2 ? html`<${Decisions} jeu=${jeu} d=${d} maj=${maj} plein=${plein} voirPlan=${voirPlan} nb=${nbDecisions} />`
      : html`<section class="j-bloc"><h2><i>1</i>Ton action de l'année</h2>
        <div class="j-options">${ex.actions.map((a) => html`<button type="button" class=${"j-opt" + (d.action === a.id ? " sel" : "")} aria-pressed=${d.action === a.id} disabled=${a.cout > m.treso + 15000 && a.id !== "rien"} onClick=${() => maj("action", a.id)}><span><b>${a.nom}</b><small>${a.txt}</small></span><span class="prix">${a.cout ? euros(a.cout) : "gratuit"}</span></button>`)}</div></section>`}
      <section class="j-bloc"><h2><i>2</i>Tes réglages · touche seulement si tu veux</h2>
        <${Reglage} id="prix" titre="Prix" resume=${euros(prix) + " " + est.unite} modif=${prix !== m.prix} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="j-curseur"><div class="val"><b>${euros(prix)}</b><small>${e.saison ? `haute saison ${e.haute[0]} à ${e.haute[1]}, basse saison ${e.basse[0]} à ${e.basse[1]}` : `entre ${e.min} et ${e.max}`} ${est.clients} intéressés · étude ${est.precision}</small></div>
            <input type="range" min=${g.bande[0]} max=${haut} step=${g.pas} value=${prix} onInput=${(ev) => maj("prix", +ev.target.value)} aria-label="Prix" />
            ${haut > g.bande[1] && html`<div class=${"j-risque" + (prix > g.bande[1] ? " fort" : "")}>${prix > g.bande[1] ? `Au-dessus de ta gamme (${euros(g.bande[1])} max) : moins de clients et ta note baisse.` : `Si ta salle déborde, tu peux monter jusqu'à ${euros(haut)}, au prix d'une baisse de note.`}</div>`}</div></${Reglage}>
        <${Reglage} id="equipe" titre="Équipe" resume=${d.salaries + " salariés"} modif=${d.salaries !== m.salaries} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="compteur"><button type="button" class="moins" disabled=${d.salaries <= 0} onClick=${() => maj("salaries", d.salaries - 1)}>−</button>
            <div style="text-align:center"><div class="nombre">${d.salaries}</div><div class="aide-petite">max ${est.maxSalaries} · ton équipe sert ≈ ${e.capacite} ${est.clients}${e.serre ? html`<br />salle serrée au-delà de ${e.serre} : service plus lent, clients moins contents` : ""}</div></div>
            <button type="button" class="plus" disabled=${d.salaries >= est.maxSalaries} onClick=${() => maj("salaries", d.salaries + 1)}>+</button></div>
          <div class="j-equipe">${(m.equipe || []).map((p) => html`<span class=${p.neuf ? "neuf" : ""}>${p.nom}, ${p.trait}</span>`)}</div>
          <p class="aide-petite">Embauche : ${euros(est.salaire)}/an. Licenciement : 3 000 € d'indemnités.</p></${Reglage}>
        <${Reglage} id="gamme" titre="Gamme" resume=${NOMS_GAMMES[d.gamme]} modif=${d.gamme !== m.gamme} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="j-options">${Object.keys(est.gammes).map((gm) => html`<button type="button" class=${"j-opt" + (d.gamme === gm ? " sel" : "")} onClick=${() => setD((o) => ({ ...o, gamme: gm, prix: Math.round((est.gammes[gm].bande[0] + est.gammes[gm].bande[1]) / 2) }))}><span><b>${NOMS_GAMMES[gm]}</b><small>${euros(est.gammes[gm].bande[0])} à ${euros(est.gammes[gm].bande[1])}</small></span><span class="prix">${gm === m.gamme ? "actuelle" : "8 000 €"}</span></button>`)}</div></${Reglage}>
        ${!jeu.beta2 && html`
        <${Reglage} id="local" titre="Local" resume=${d.demenage !== null ? "déménagement" : m.local.m2 + " m²"} modif=${d.demenage !== null} ouvert=${ouvert} ouvrir=${ouvrir}>
          <p class="aide-petite">Actuel : ${m.local.m2} m², loyer ${euros(m.local.loyerMois)}/mois. Offres du moment :</p>
          <div class="j-options">${ex.offres.map((o, i) => html`<button type="button" class=${"j-opt" + (d.demenage === i ? " sel" : "")} onClick=${() => maj("demenage", i)}><span><b>${o.m2} m² · ${euros(o.loyerMois)}/mois</b><small>${o.desc}, 2 semaines fermé</small></span><span class="prix">${euros(o.frais)}</span></button>`)}
            <button type="button" class=${"j-opt" + (d.demenage === null ? " sel" : "")} onClick=${() => maj("demenage", null)}><span><b>Rester ici</b></span></button></div></${Reglage}>`}
        ${!jeu.beta2 && html`<${Reglage} id="innov" titre="Innovation" resume=${ex.innovationEnCours ? "en cours" : d.innovation ? "lancée" : "aucune"} modif=${!!d.innovation} ouvert=${ouvert} ouvrir=${ouvrir}>
          ${ex.innovationEnCours ? html`<p class="aide-petite">${ex.innovationEnCours} est en cours : verdict à la fin de l'année.</p>` : html`<div class="j-options">${ex.innovations.map((i) => html`<button type="button" class=${"j-opt" + (d.innovation === i.id ? " sel" : "")} onClick=${() => maj("innovation", d.innovation === i.id ? null : i.id)}><span><b>${i.nom}</b><small>${i.effet.clients ? "+" + Math.round((i.effet.clients - 1) * 100) + " % de clients" : "+" + Math.round((i.effet.ca - 1) * 100) + " % de chiffre d'affaires"} dès l'an prochain · ${Math.round(i.risque * 100)} % de risque d'échec</small></span><span class="prix">${euros(i.cout)}</span></button>`)}${!ex.innovations.length && html`<p class="aide-petite">Tu as déjà tout lancé.</p>`}</div>`}</${Reglage}>`}
        <${Reglage} id="banque" titre="Emprunt" resume=${d.emprunt ? "+" + euros(d.emprunt) : "rien de plus"} modif=${!!d.emprunt} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="j-curseur"><div class="val"><b>${euros(d.emprunt)}</b><small>sur ${euros(m.pretMax)} possibles</small></div>
            <input type="range" min="0" max=${Math.floor(m.pretMax / 5000) * 5000} step="5000" value=${d.emprunt} onInput=${(ev) => maj("emprunt", +ev.target.value)} /></div>
          ${jeu.beta2 && d.emprunt > 0 && ex.tauxBanque && html`<${NegoTaux} base=${ex.tauxBanque} valeur=${d.tauxDemande ?? ex.tauxBanque} changer=${(v) => maj("tauxDemande", v)} />`}</${Reglage}>
      </section>
      <section class="j-bloc"><h2><i>3</i>Les autres joueurs</h2>
        ${jeu.beta2 && !autres_ && html`<button type="button" class="j-replie" onClick=${() => voirAutres(true)}>Deals${ex.coups ? ", coups en douce" : ""}, partenariats ▾${recus.length ? html` <b class="badge">${recus.length}</b>` : ""}</button>`}
        ${(!jeu.beta2 || autres_) && html`<div class="j-autres">
        ${autres.map((j) => html`<div class="carte j-autre"><${Pastille} j=${j} /><div style="flex:1;min-width:0"><b>${j.nom}</b><small>${NOMS_SECTEURS[j.secteur] || ""} · ${j.enseigne || ""}</small></div>
          <button type="button" class=${"j-petit" + (deal && deal.a === j.id ? " on" : "")} onClick=${() => setDeal(deal && deal.a === j.id ? null : { a: j.id, type: "avance", montant: 10000, taux: .05 })}>Deal</button>
          ${ex.coups && html`<button type="button" class=${"j-petit coup" + (d.coup && d.coup.cible === j.id ? " on" : "")} onClick=${() => maj("coup", d.coup && d.coup.cible === j.id ? null : { type: "avis", cible: j.id })}>🕶 Coup en douce</button>`}</div>
          ${d.coup && d.coup.cible === j.id && html`<div class="j-options coups">${ex.coups.map((c) => html`<button type="button" class=${"j-opt coup-opt" + (d.coup.type === c.id ? " sel" : "")} onClick=${() => maj("coup", { type: c.id, cible: j.id })}><span><b>${c.nom}</b><small>${c.effet} Risque d'être démasqué : ${Math.round(c.risque * 100)} %. Si tu l'es : ${euros(c.prix)} d'amende en plus du prix, et ta réputation en prend un coup.${jeu.beta2 ? " Contre le 1er du classement, l'effet est 1,5 fois plus fort." : ""}</small></span><span class="prix">${euros(c.prix)}</span></button>`)}</div>`}`)}
        ${ex.coups && html`<label class="j-case"><input type="checkbox" checked=${d.avocat} onChange=${(ev) => maj("avocat", ev.target.checked)} /> Payer un avocat cette année (4 000 €) : tout coup tenté contre toi a beaucoup plus de chances d'être démasqué.</label>`}
        ${envoyes.map((x) => html`<div class="aide-petite">Proposition à ${nomDe(jeu, x.a)} : ${x.statut === "propose" ? "en attente" : x.statut === "accepte" ? "acceptée ✅" : "refusée"}</div>`)}
        ${deal && html`<${FormDeal} jeu=${jeu} deal=${deal} setDeal=${setDeal} envoyer=${async () => { await agir("deal", deal); setDeal(null); }} occupe=${occupe} />`}
        </div>`}
      </section>
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${occupe} onClick=${() => agir("decisions", { ...d, prix })}>Valider mon année</button></div>
  </div>`;
}

// ---------------- Bêta 2 : décisions, plan, quartier qui a bougé ----------------
// Jusqu'à 2 décisions : une amélioration, un local, une action. Une fois 2 cochées, les autres se grisent.
const PROBLEMES = { salle: "ta salle est pleine", equipe: "ton équipe ne suit pas", clients: "ta salle est trop vide", note: "ta note est basse" };
function Decisions({ jeu, d, maj, plein, voirPlan, nb }) {
  const ex = jeu.exercice, m = jeu.moi;
  const pn = ex.progresNiveau;
  const [voirNiv, setVoirNiv] = useState(false);
  const faits = pn ? pn.conditions.filter((c) => c.ok).length : 0;
  const bloque = (actif) => plein && !actif;
  const localChoisi = d.local;
  const [tous, voirTous] = useState(false);
  const rang = (o) => (localChoisi && localChoisi.local === o.id ? -100 : 0) + (o.usages.includes("agrandir") ? -50 : 0) + (o.nouveau ? -20 : 0) - o.passage * 3 + o.pdp / 1e6;
  const tries = ex.locaux.slice().sort((a, b) => rang(a) - rang(b)), montres = tous ? tries : tries.slice(0, 2);
  return html`${pn && !voirNiv && html`<button type="button" class="carte niveau-ligne" onClick=${() => setVoirNiv(true)}><span class="etiq">VERS ${pn.vers === 3 ? "INSTITUTION" : "BONNE ADRESSE"}</span><span class="points-niv">${pn.conditions.map((c) => html`<i class=${c.ok ? "ok" : ""}></i>`)}</span><b>${faits} sur ${pn.conditions.length}</b><span>▾</span></button>`}
    ${pn && voirNiv && html`<div class="carte niveau-progres" onClick=${() => setVoirNiv(false)}><div class="etiq">POUR DEVENIR ${NIVEAUX[pn.vers][0] === "Institution" ? "UNE INSTITUTION" : "UNE BONNE ADRESSE"} · <span>${pn.vers === 2 ? "+6 % de passage, et tu t'étends sans frais en plus" : "+12 % de passage, une 3e boutique, prix mieux acceptés"}</span></div>
      ${pn.conditions.map((c) => html`<div class=${"cond" + (c.ok ? " ok" : "")}><span>${c.ok ? "✓" : "✗"}</span><span>${c.txt}</span><b>${c.val}</b></div>`)}
      <small>D'après ton bilan de l'an dernier. On vérifie à la fin de chaque année.</small></div>`}
    ${ex.annonce && html`<div class="j-auto annonce">📣 L'an prochain, un beau local sera à vendre : <b>${ex.annonce.rue}</b>. <button type="button" class="j-petit" onClick=${() => voirPlan({ selection: ex.annonce.case })}>🗺 voir</button></div>`}
    ${m.niveau < 2 && ex.locaux.length > 0 && html`<div class="j-auto">💡 Tu peux t'étendre dès maintenant, mais avec 30 % de frais en plus tant que tu n'es pas une Bonne adresse.</div>`}
    <section class="j-bloc"><h2><i>1</i>Tes décisions <small class=${"j-max" + (nb ? " on" : "")}>${nb ? nb + " sur 2" : "jusqu'à 2"}</small></h2>
    <div class="j-options">
      ${ex.ameliorations.map((a) => { const sel = d.ameliorations.includes(a.id); return html`<button type="button" class=${"j-opt amelio" + (sel ? " sel" : "")} aria-pressed=${sel} disabled=${bloque(sel) || a.cout > m.treso + 15000} onClick=${() => maj("ameliorations", sel ? d.ameliorations.filter((x) => x !== a.id) : d.ameliorations.concat(a.id))}>
        <span><b>${a.nom}</b><small>${a.txt}</small>${a.cible && html`<small class="prog">Utile : l'an dernier, ${PROBLEMES[a.cible]}</small>`}${a.coupDePouce && html`<small class="prog">−30 % : coup de pouce aux derniers du classement</small>`}</span><span class="prix">${euros(a.cout)}</span></button>`; })}
      ${ex.ameliorations.length > 0 && html`<p class="aide-petite">Une amélioration est un investissement : elle s'amortit sur 5 ans et ce qui n'est pas amorti compte dans ta valeur.</p>`}
      ${montres.map((o) => { const sel = localChoisi && localChoisi.local === o.id; const usage = sel ? localChoisi.usage : o.usages[0];
        return html`<div class=${"j-opt local" + (sel ? " sel" : "")} role="group">
          <button type="button" class="j-opt-corps" aria-pressed=${sel} disabled=${bloque(sel) || o.pdp > m.treso + m.pretMax} onClick=${() => maj("local", sel ? null : { local: o.id, usage, max: o.pdp })}>
            <span><b>${o.usages.length === 1 && o.usages[0] === "agrandir" ? "Le local voisin" : o.rue}${o.nouveau ? html` <em class="tag-nouveau">NOUVEAU</em>` : ""}</b>
              <small>${o.m2} m² · passage ${"●".repeat(o.passage)}${"○".repeat(3 - o.passage)} · ${euros(o.loyerMois)}/mois · ouvert à tous</small>
              <small class="prog">${usage === "agrandir" ? "T'agrandir : plus de places, même boutique" : "Ouvrir une boutique de plus, tenue par un gérant"}</small></span>
            <span class="prix">dès ${euros(m.niveau < 2 ? Math.round(o.pdp * 1.3 / 1000) * 1000 : o.pdp)}${m.niveau < 2 ? html`<small>frais +30 % compris</small>` : ""}</span></button>
          <div class="j-opt-pied"><button type="button" class="j-petit" onClick=${() => voirPlan({ selection: o.case })}>🗺 voir</button>
            ${sel && o.usages.length > 1 && html`<span class="j-usage">${o.usages.map((u) => html`<button type="button" class=${"j-petit" + (usage === u ? " on" : "")} onClick=${() => maj("local", { ...localChoisi, usage: u })}>${u === "agrandir" ? "T'agrandir" : "Ouvrir une boutique"}</button>`)}</span>`}
            ${sel && html`<label class="j-mise">Si on te le dispute, tu montes jusqu'à <input type="number" min=${o.pdp} step="1000" value=${localChoisi.max} onInput=${(e) => maj("local", { ...localChoisi, max: Math.max(o.pdp, +e.target.value || o.pdp) })} /> €</label>`}</div></div>`; })}
      ${tries.length > 2 && !tous && html`<button type="button" class="passer" onClick=${() => voirTous(true)}>Voir les ${tries.length - 2} autres locaux à vendre</button>`}
      ${ex.actions.filter((a) => a.id !== "rien").map((a) => { const sel = d.action === a.id; return html`<button type="button" class=${"j-opt" + (sel ? " sel" : "")} aria-pressed=${sel} disabled=${bloque(sel) || a.cout > m.treso + 15000} onClick=${() => maj("action", sel ? "rien" : a.id)}><span><b>${a.nom}</b><small>${a.txt}</small></span><span class="prix">${a.cout ? euros(a.cout) : "gratuit"}</span></button>`; })}
    </div>
    ${(m.boutiques || []).length > 0 && html`<p class="aide-petite">Tes autres boutiques sont tenues par un gérant : mêmes prix que toi.</p>`}</section>`;
}
// Le plan par-dessus l'écran, la fiche du local en bas quand on en touche un
function PlanOuvert({ jeu, selection, fermer }) {
  const [sel, setSel] = useState(selection);
  const ex = jeu.exercice || {}, o = (ex.locaux || []).find((x) => x.case === sel);
  const libres = {}; for (const x of ex.locaux || []) libres[x.case] = { texte: "À VENDRE", couleur: "#1E7A52" };
  return html`<div class="ecran plan-ecran"><header class="j-entete"><div class="surtitre">Année ${(ex.an || jeu.annee)} sur ${jeu.duree}</div><h1>Le quartier</h1><button type="button" class="plan-fermer" aria-label="Fermer le plan" onClick=${fermer}>✕</button></header>
    <main class="contenu j-contenu"><div class="plan-cadre"><${LegendeNiveaux} bonus=${jeu.bonusNiveau} />
      <${Plan} q=${jeu.quartier} moi=${jeu.moi.id} joueurs=${jeu.joueurs} couleur=${couleurJoueur} libres=${libres} selection=${sel} bulle=${o ? "À VENDRE" : null} onTouche=${setSel} /></div>
      ${o && html`<div class="carte plan-fiche"><div class="h"><span class="tag-ouvert">OUVERT À TOUS</span><span>dès ${euros(o.pdp)}</span></div><b class="gros-titre">${o.rue} · ${o.m2} m²</b>
        <small>Passage ${"●".repeat(o.passage)}${"○".repeat(3 - o.passage)} · loyer ${euros(o.loyerMois)}/mois${(o.pres || []).length ? " · près du " + o.pres.join(" et du ") : ""}</small>
        <small>${o.usages.includes("agrandir") ? "Collé à ta boutique : tu peux t'agrandir ou y ouvrir une 2e boutique." : o.usages.includes("boutique") ? "Pour toi : une 2e boutique, tenue par un gérant." : "Tu ne peux pas le prendre pour l'instant."}</small></div>`}
    </main><div class="pied"><button class="btn btn-plein btn-large" type="button" onClick=${fermer}>Retour à mes décisions</button></div></div>`;
}
const LegendeJoueurs = ({ jeu }) => html`<div class="plan-legende">${jeu.joueurs.map((j) => html`<span><i style=${"background:" + couleurJoueur(j.id)}></i>${j.id === jeu.moi.id ? "Toi" : j.nom}</span>`)}<span><i style="background:#CFC7BA"></i>autres commerces</span></div>`;
// Début d'année : le plan avec ce qui a changé, numéroté
function QuartierBouge({ jeu, suite }) {
  const ch = jeu.changements || [], puces = {};
  ch.forEach((c, i) => { puces[c.case] = i + 1; });
  const libres = {}; for (const x of (jeu.exercice || {}).locaux || []) libres[x.case] = { texte: "À VENDRE", couleur: "#1E7A52" };
  return html`<div class="ecran plan-ecran"><header class="j-entete"><div class="surtitre">Début de l'année ${jeu.exercice.an} sur ${jeu.duree}</div><h1>${ch.every((c) => c.titre.startsWith("L'an prochain")) ? "Ce qui se prépare" : "Le quartier a bougé"}</h1></header>
    <main class="contenu j-contenu"><div class="plan-cadre"><${LegendeNiveaux} bonus=${jeu.bonusNiveau} />
      <${Plan} q=${jeu.quartier} moi=${jeu.moi.id} joueurs=${jeu.joueurs} couleur=${couleurJoueur} libres=${libres} puces=${puces} /></div>
      <div class="plan-changements">${ch.map((c, i) => html`<div><span class="puce">${i + 1}</span><span><b>${c.titre}</b><small>${c.detail}</small></span></div>`)}</div></main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" onClick=${suite}>Mes décisions</button></div></div>`;
}

// Négocier le taux : plus tu demandes bas, moins la banque a de chances d'accepter (tirage à la fin de l'année)
const pourcent = (x) => String(Math.round(x * 1000) / 10).replace(".", ",") + " %";
function NegoTaux({ base, valeur, changer }) {
  const chance = Math.max(.1, 1 - 40 * Math.max(0, base - valeur));
  return html`<div class="j-curseur nego"><div class="val"><b>${pourcent(valeur)}</b><small>taux demandé · la banque propose ${pourcent(base)}</small></div>
    <input type="range" min=${Math.round((base - .02) * 1000) / 1000} max=${base} step="0.0025" value=${valeur} onInput=${(ev) => changer(+ev.target.value)} aria-label="Taux demandé" />
    <div class=${"j-risque" + (chance < .6 ? " fort" : "")}>${chance >= 1 ? "Au taux de la banque, c'est accepté à coup sûr." : `${Math.round(chance * 100)} % de chances que la banque accepte. Si elle refuse : pas d'emprunt cette année.`}</div></div>`;
}

function texteDeal(jeu, x, moi) {
  if (x.type === "partenariat") return html`un partenariat de 3 ans : « ${x.nom} », +${Math.round((x.bonus - 1) * 100)} % de clients pour vous deux${x.voisins ? " (vous êtes voisins)" : ""}.`;
  const total = Math.round(x.montant * Math.pow(1 + x.taux, x.annees));
  const preteurMoi = x.preteur === moi;
  return html`${x.type === "pret" ? "un prêt sur 3 ans" : "une avance de trésorerie"} : ${preteurMoi ? "tu prêtes" : "tu reçois"} <b>${euros(x.montant)}</b> maintenant, ${preteurMoi ? "et tu récupères" : "puis tu rembourses"} <b>${euros(total / x.annees)}</b> ${x.annees > 1 ? "par an pendant " + x.annees + " ans" : "l'an prochain"}.`;
}
function FormDeal({ jeu, deal, setDeal, envoyer, occupe }) {
  const maj = (k, v) => setDeal({ ...deal, [k]: v });
  const total = Math.round(deal.montant * Math.pow(1 + deal.taux, deal.type === "pret" ? 3 : 1));
  return html`<div class="carte j-formdeal"><b>Deal avec ${nomDe(jeu, deal.a)}</b>
    <div class="choix-3">${[["avance", "Avance", "1 an"], ["pret", "Prêt", "3 ans"], ["partenariat", "Partenariat", "3 ans"]].map(([t, n, s]) => { const non = t === "partenariat" && jeu.exercice.partenaires && !jeu.exercice.partenaires.includes(deal.a);
      return html`<button type="button" class="choix" disabled=${non} aria-pressed=${deal.type === t} onClick=${() => maj("type", t)}>${n}<span>${non ? "pas compatible" : s}</span></button>`; })}</div>
    ${deal.type !== "partenariat" ? html`
      <div class="choix-3" style="grid-template-columns:1fr 1fr">${[["preter", "Je lui prête"], ["emprunter", "Je lui emprunte"]].map(([t, n]) => html`<button type="button" class="choix" style="min-height:48px" aria-pressed=${(deal.sens || "preter") === t} onClick=${() => maj("sens", t)}>${n}</button>`)}</div>
      <div class="j-curseur"><div class="val"><b>${euros(deal.montant)}</b><small>à ${Math.round(deal.taux * 100)} %</small></div>
        <input type="range" min="1000" max="100000" step="1000" value=${deal.montant} onInput=${(e) => maj("montant", +e.target.value)} aria-label="Montant" />
        <input type="range" min="0" max=".15" step=".01" value=${deal.taux} onInput=${(e) => maj("taux", +e.target.value)} aria-label="Taux" /></div>
      <div class="j-risque">Frise : ${(deal.sens || "preter") === "preter" ? "toi −" : "toi +"}${euros(deal.montant)} maintenant, puis ${(deal.sens || "preter") === "preter" ? "+" : "−"}${euros(total / (deal.type === "pret" ? 3 : 1))} ${deal.type === "pret" ? "par an pendant 3 ans" : "l'an prochain"}. Pour ${nomDe(jeu, deal.a)}, l'inverse.</div>`
      : html`<div class="j-risque">${jeu.beta2 ? "+8 % de clients pour vous deux pendant 3 ans (+11 % si vos boutiques sont voisines)" : "+6 % de clients pour vous deux pendant 3 ans"}, si vos secteurs sont complémentaires (restaurant et bar, salle de sport et boulangerie…).</div>`}
    <div class="j-deux"><button class="btn btn-contour" type="button" onClick=${() => setDeal(null)}>Annuler</button><button class="btn btn-plein" type="button" disabled=${occupe} onClick=${envoyer}>Envoyer</button></div></div>`;
}

// ---------------- Bilan ----------------
function pourquoi(b) {
  const l = [];
  if (b.faillite && b.noteCauses) l.push(["neg", "⚖️", "Redressement judiciaire : la banque a repris ton découvert dans ta dette, à rembourser sur 5 ans. Tu gardes ton commerce et ton équipe, mais 20 % de ta valeur finale sera retenue."]);
  if (b.refuses > 0) l.push(["neg", "🚪", `Tu as refusé ${b.refuses} clients par jour : ton équipe ou ton local est trop petit. Monte tes prix, renforce l'équipe ou agrandis-toi.`]);
  if (b.remplissage < .6 && b.clients > 0) l.push(["neg", "🪑", `Ton commerce n'était rempli qu'à ${Math.round(b.remplissage * 100)} % : trop d'équipe ou trop de place pour la demande.`]);
  if (b.salaires > b.ca * .45) l.push(["neg", "👥", `Les salaires pèsent ${Math.round(b.salaires / Math.max(1, b.ca) * 100)} % de ton chiffre d'affaires.`]);
  if (b.loyer > b.ca * .2) l.push(["neg", "🏠", `Ton loyer pèse ${Math.round(b.loyer / Math.max(1, b.ca) * 100)} % de ton chiffre d'affaires.`]);
  if (b.agios > 0) l.push(["neg", "🏦", `Le découvert t'a coûté ${euros(b.agios)} d'agios.`]);
  if (b.resultat > 0 && !l.length) l.push(["pos", "✅", "Ton commerce tourne bien : demande et capacité sont équilibrées."]);
  return l.slice(0, 3);
}
export function EcranBilan({ code, jeu }) {
  const bi = jeu.bilan, rev = bi.revelations;
  const cartes = [
    ...rev.miennes.filter((r) => r.type === "moment").map((r) => ({ type: !jeu.beta2 ? "Ton moment fort" : /repreneur/.test(r.titre) ? "Le repreneur" : "L'événement de l'année", titre: r.titre, verdict: r.verdict, ok: r.ok, texte: r.texte })),
    ...rev.publiques.filter((r) => r.type === "affaire").map((r) => { const m = rev.miennes.find((x) => x.type === "affaire") || {}; return { type: "Affaire du quartier", titre: r.nom, tableau: Object.entries(r.choix).map(([id, v]) => [id, v]), verdict: Math.round((m.part || 0) * 100) + " % du gain possible", ok: (m.part || 0) >= .7, texte: `Ton gain : ${euros(m.gain || 0)}. Le meilleur choix pour toi rapportait ${euros(m.meilleurGain || 0)}.` }; }),
    ...(rev.publiques.some((r) => r.type === "coup") ? [{ type: "Coups en douce", titre: "Les coups de l'année", lignes: rev.publiques.filter((r) => r.type === "coup").map((r) => `${r.coup} contre ${nomDe(jeu, r.cible)} : ${r.demasque ? "démasqué, c'est " + nomDe(jeu, r.auteur) + " !" : "auteur inconnu"}${r.degats ? " · " + r.degats : ""}${r.fort ? " (renforcé contre le 1er)" : ""}`) }] : []),
    ...rev.miennes.filter((r) => r.type === "action" && r.verdict).map((r) => ({ type: "Ton action", titre: r.titre, verdict: r.ok ? "Ça a marché" : "Raté", ok: r.ok, texte: r.verdict })),
    ...rev.miennes.filter((r) => r.type === "innovation").map((r) => ({ type: "Innovation", titre: r.titre, verdict: r.verdict, ok: r.ok })),
    ...rev.miennes.filter((r) => r.type === "deal").map((r) => ({ type: "Deal", titre: r.deal.type === "partenariat" ? "Partenariat : " + r.deal.nom : (r.deal.type === "pret" ? "Prêt" : "Avance") + " de " + euros(r.deal.montant), verdict: r.verdict === "accepté" ? "Accepté" : "Refusé", ok: r.verdict === "accepté" })),
    ...rev.publiques.filter((r) => r.type === "partenariat").map((r) => ({ type: "Dans le quartier", titre: `${nomDe(jeu, r.a)} et ${nomDe(jeu, r.b)} s'associent`, verdict: r.nom, ok: true })),
    ...rev.miennes.filter((r) => r.type === "defi").map((r) => ({ type: "Ton défi", titre: r.titre, verdict: r.ok ? "Réussi, +5 000 €" : "Raté", ok: r.ok })),
    ...rev.miennes.filter((r) => r.type === "amelioration").map((r) => ({ type: "Ton amélioration", titre: r.titre, verdict: "C'est fait", ok: true, texte: r.texte })),
    ...rev.publiques.filter((r) => r.type === "niveau").map((r) => ({ type: r.joueur === jeu.moi.id ? "Ton niveau" : "Dans le quartier", titre: `${r.joueur === jeu.moi.id ? "Tu" : nomDe(jeu, r.joueur)} ${r.sens > 0 ? (r.joueur === jeu.moi.id ? "deviens" : "devient") : (r.joueur === jeu.moi.id ? "redescends :" : "redescend :")} ${r.niveau === 3 ? "une Institution" : r.niveau === 2 ? "une Bonne adresse" : "un Petit commerce"}`, verdict: "Niveau " + r.niveau, ok: (r.sens > 0) === (r.joueur === jeu.moi.id) })),
    ...rev.publiques.filter((r) => r.type === "local").map((r) => ({ type: r.dispute ? "Enchère sur un local" : "Dans le quartier", titre: `${r.gagnant === jeu.moi.id ? "Tu" : nomDe(jeu, r.gagnant)} ${r.usage === "agrandir" ? (r.gagnant === jeu.moi.id ? "t'agrandis" : "s'agrandit") : (r.gagnant === jeu.moi.id ? "ouvres une 2e boutique" : "ouvre une 2e boutique")}`, verdict: r.rue + " · " + euros(r.prix), ok: r.gagnant === jeu.moi.id })),
  ];
  // les révélations ne se rejouent pas si on recharge la page
  const cleVu = "bilan:" + code + ":" + bi.annee;
  const [etape, setEtape_] = useState(() => dejaVu(cleVu) ? cartes.length : 0);
  const setEtape = (n) => { if (n >= cartes.length) marquerVu(cleVu); setEtape_(n); };
  const [revele, setRevele] = useState(false);
  const [detail, setDetail] = useState(null);
  const [agir, occupe] = useAgir(code);
  useEffect(() => {
    setRevele(false);
    if (etape >= cartes.length) return;
    jouer("suspense");
    const t = setTimeout(() => { setRevele(true); const c = cartes[etape]; jouer(c.lignes ? "notification" : c.ok ? "succes" : "echec"); }, 1100);
    return () => clearTimeout(t);
  }, [etape]);
  const moiPret = jeu.joueurs.find((j) => j.id === jeu.moi.id).pret;
  const fini = etape >= cartes.length;
  const c = cartes[etape];
  const b = bi.moi;
  const res = bi.classement.map((x) => x.resultat), ech = Math.max(1, ...res.map(Math.abs));
  const rue = jeu.joueurs.map((j) => { const x = bi.classement.find((y) => y.id === j.id) || {}; return { nom: j.nom, secteur: j.secteur, enseigne: x.enseigne || j.nom, m2: j.local ? j.local.m2 : 60, moi: j.id === jeu.moi.id, niveau: j.niveau, terrasse: j.id === jeu.moi.id && (bi.ameliorations || []).includes("terrasse"), eclat: fini ? .5 + (x.resultat || 0) / ech / 2 : .7 }; });
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} nuit=${true} pilules=${html`<span class="pil clair">Bilan de l'année ${bi.annee} sur ${jeu.duree}</span>`}>
      <${RueJoueurs} joueurs=${rue} nuit=${true} hauteur=${300} anime=${false} /></${Scene}>
    <main class="panneau">
      ${!fini ? html`<section class="j-bloc"><h2>Les révélations · ${etape + 1} sur ${cartes.length}</h2>
        <div class="j-revelation"><div class="type">${c.type}</div><h3>${c.titre}</h3>
          ${c.tableau && html`<table>${c.tableau.map(([id, v]) => html`<tr><td><${Pastille} j=${jr(jeu, id)} petit /> ${nomDe(jeu, id)}</td><td>${revele ? v : "?"}</td></tr>`)}</table>`}
          ${c.lignes ? c.lignes.map((t) => html`<p class="detail">${revele ? t : "…"}</p>`) : html`<div class=${"verdict " + (revele ? (c.ok ? "ok" : "ko") : "")}>${revele ? c.verdict : "…"}</div>`}
          ${revele && c.texte && html`<p class="detail">${c.texte}</p>`}</div>
        <div class="j-deux"><button class="btn btn-contour" type="button" onClick=${() => setEtape(cartes.length)}>Tout passer</button>
          <button class="btn btn-plein" type="button" disabled=${!revele} onClick=${() => setEtape(etape + 1)}>${etape < cartes.length - 1 ? "Suivant" : "Voir le classement"}</button></div></section>`
      : html`
      <section class="j-bloc"><h2>Classement · ${jeu.contexte.victoire.nom.toLowerCase()}</h2>
        ${bi.classement.map((x, k) => html`<button type="button" class=${"j-rang" + (x.id === jeu.moi.id ? " moi" : "")} onClick=${() => setDetail(detail === x.id ? null : x.id)}>
          <span class="n">${k + 1}<small class=${x.mouvement > 0 ? "monte" : x.mouvement < 0 ? "baisse" : ""}>${x.mouvement > 0 ? "▲" + x.mouvement : x.mouvement < 0 ? "▼" + -x.mouvement : "="}</small></span><${Pastille} j=${jr(jeu, x.id)} />
          <span class="nom"><b>${x.id === jeu.moi.id ? "Toi" : x.nom}</b><small>${icSecteur(x.secteur)} ${x.enseigne}${x.faillites ? (jeu.beta2 ? " · en redressement (−20 % à la fin)" : " · faillite, classé derrière") : ""}</small></span>
          <span class="val"><${Defile} v=${x.score} f=${(n) => formatScore(bi.victoire, n)} /><small>résultat ${euros(x.resultat)}</small></span></button>
          ${detail === x.id && html`<div class="j-detail"><div><span>Chiffre d'affaires</span><b>${euros(x.ca)}</b></div><div><span>Trésorerie</span><b>${euros(x.treso)}</b></div><div><span>Dettes</span><b>${euros(x.dette)}</b></div><div><span>Clients/jour</span><b>${x.clients}</b></div><div><span>Note</span><b>${String(x.note).replace(".", ",")} ★</b></div></div>`}`)}
      </section>
      <section class="j-bloc"><h2>Ton commerce</h2>
        <div class="j-tuiles"><div><small>Clients</small><b><${Defile} v=${b.clients} f=${(n) => Math.round(n)} /></b><${Jauge} x=${b.remplissage} /><span>rempli à ${Math.round(b.remplissage * 100)} %</span></div><div><small>Chiffre d'affaires</small><b><${Defile} v=${b.ca} /></b></div>
          <div><small>Résultat</small><b class=${b.resultat >= 0 ? "pos" : "neg"}><${Defile} v=${b.resultat} /></b></div><div><small>Trésorerie</small><b><${Defile} v=${b.treso} /></b></div></div>
        ${bi.parcours && bi.parcours.length > 1 && html`<${Parcours} p=${bi.parcours} b=${b} fin=${bi.annee >= jeu.duree} />`}
        ${b.noteCauses && html`<${NoteBouge} b=${b} />`}
        <div class="j-pourquoi">${pourquoi(b).map(([cl, ic, t]) => html`<div class=${cl}><span>${ic}</span><span>${t}</span></div>`)}</div>
      </section>`}
    </main>
    <div class="pied"><div class="j-pret"><button class="btn btn-plein" style="flex:1" type="button" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : jeu.annee >= jeu.duree ? "Voir la fin" : "Prêt pour l'année " + (jeu.annee + 1)}</button>
      <span class="qui">${jeu.joueurs.map((j) => html`<${Pastille} j=${j} petit eteint=${!j.pret} />`)}</span></div></div>
  </div>`;
}

// Ta boîte grandit : les clients servis depuis l'ouverture, les caps franchis cette année, et le bouche-à-oreille
const CAPS = [["clients", [50, 100, 150, 200, 300], (v) => v + " clients par jour !"], ["ca", [250000, 500000, 1000000, 2000000], (v) => (v >= 1e6 ? (v / 1e6) + " million" + (v >= 2e6 ? "s" : "") : (v / 1000) + " 000 €") + " de chiffre d'affaires !"], ["salaries", [5, 10], (v) => v + " salariés dans ton équipe !"]];
function Parcours({ p, b, fin }) {
  const a = p[0], z = p.at(-1), y = p.at(-2), evol = Math.round((z.clients / Math.max(1, a.clients) - 1) * 100);
  const max = Math.max(...p.map((x) => x.clients), 1), W = 260, H = 56;
  const pts = p.map((x, i) => [8 + i * (W - 16) / Math.max(1, p.length - 1), H - 8 - (x.clients / max) * (H - 30)]);
  const caps = CAPS.flatMap(([k, seuils, txt]) => seuils.filter((v) => (y[k] || 0) < v && (z[k] || 0) >= v).slice(-1).map(txt));
  return html`<div class="j-parcours">
    ${caps.map((t) => html`<div class="cap">🎉 ${t}</div>`)}
    <div class="h"><span>Depuis ton ouverture</span><b class=${evol >= 0 ? "pos" : "neg"}>${evol >= 0 ? "+" : "−"}${Math.abs(evol)} % de clients</b></div>
    <svg viewBox=${"0 0 " + W + " " + H} role="img" aria-label="Clients par jour, année après année">
      <path d=${"M" + pts.map((q) => q.join(" ")).join(" L") + ` L${pts.at(-1)[0]} ${H - 4} L${pts[0][0]} ${H - 4} Z`} fill="color-mix(in srgb, var(--vert) 18%, transparent)" />
      <path d=${"M" + pts.map((q) => q.join(" ")).join(" L")} fill="none" stroke="var(--vert)" stroke-width="2.5" stroke-linejoin="round" />
      ${pts.map((q, i) => html`<g><circle cx=${q[0]} cy=${q[1]} r="3.5" fill="var(--vert)" /><text x=${q[0]} y=${q[1] - 7} text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">${p[i].clients}</text></g>`)}
    </svg>
    ${!fin && b.clientele !== undefined && b.clientele !== 0 && html`<small class=${b.clientele > 0 ? "pos" : "neg"}>${b.clientele > 0 ? `Bouche-à-oreille : +${b.clientele} % de clientèle fidèle pour l'an prochain` : `Des clients déçus ne reviendront pas : ${b.clientele} % de clientèle`}</small>`}</div>`;
}

// Pourquoi la note a bougé : les 2 ou 3 causes qui ont le plus pesé
function NoteBouge({ b }) {
  const dn = Math.round((b.note - b.noteAvant) * 10) / 10, f = (x) => (x > 0 ? "+" : "−") + String(Math.abs(Math.round(x * 100) / 100)).replace(".", ",");
  return html`<div class="j-note-bouge"><div class="h"><span>Ta note</span><b>${String(b.noteAvant).replace(".", ",")} → ${String(b.note).replace(".", ",")} ★</b><span class=${dn > 0 ? "pos" : dn < 0 ? "neg" : ""}>${dn === 0 ? "stable" : f(dn)}</span></div>
    ${b.noteCauses.length > 0 && html`<ul>${b.noteCauses.concat(Math.abs(dn - b.noteCauses.reduce((x, c) => x + c.v, 0)) >= .05 ? [{ txt: "le reste (humeur des clients, petits détails)", v: Math.round((dn - b.noteCauses.reduce((x, c) => x + c.v, 0)) * 100) / 100 }] : []).map((c) => html`<li class=${c.v > 0 ? "pos" : "neg"}><span>${c.txt}</span><b>${f(c.v)}</b></li>`)}</ul>`}</div>`;
}

// Un chiffre qui défile jusqu'à sa valeur, avec un petit son à l'arrivée
function Defile({ v, f = euros }) {
  const x = useCompteur(v === null || v === undefined ? 0 : v);
  if (v === null || v === undefined) return f(v);
  return html`<span class="chiffre-defile">${f(x)}</span>`;
}

// ---------------- Fin de partie ----------------
export function EcranFin({ jeu }) {
  const f = jeu.fin, bi = jeu.bilan;
  const arret = f.arretee && html`<p class="aide-petite" style="text-align:center">${nomDe(jeu, f.arretee.par)} a ${jeu.seulHumain ? "arrêté la partie" : "déclaré forfait"} ${f.arretee.annee ? "après l'exercice " + f.arretee.annee : "avant la première année"}${jeu.seulHumain ? "" : " : classé dernier"}.</p>`;
  if (f.vide || !bi) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre=${jeu.contexte.lieu.nom} titre="Partie arrêtée" chrono=${false} />
    <main class="contenu j-contenu"><div class="carte vide">La partie a été arrêtée avant la fin du premier exercice : pas de classement.</div>${arret}</main>
    <div class="pied"><div class="j-deux"><a class="btn btn-contour" href="#/accueil" style="text-decoration:none">Menu principal</a><a class="btn btn-plein" href="#/creer" style="text-decoration:none">Nouvelle partie</a></div></div></div>`;
  if (f.campagne) return html`<${FinCampagne} jeu=${jeu} />`;
  const v = bi.victoire;
  const podium = bi.classement;
  const max = Math.max(1, ...f.courbes.flatMap((c) => c.points.filter((x) => x !== null)));
  const min = Math.min(0, ...f.courbes.flatMap((c) => c.points.filter((x) => x !== null)));
  const W = 320, H = 150, n = Math.max(2, f.courbes[0].points.length);
  const x = (i) => 10 + i * (W - 20) / (n - 1), y = (s) => H - 10 - (s - min) / (max - min || 1) * (H - 20);
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} chrono=${false} nuit=${jeu.nuit} pilules=${html`<span class="pil">Partie terminée</span>`}>
      <${RueJoueurs} joueurs=${podium.map((p) => { const j = jr(jeu, p.id); return { nom: p.nom, secteur: p.secteur, enseigne: p.enseigne || p.nom, m2: j.local ? j.local.m2 : 60, moi: p.id === jeu.moi.id }; })} nuit=${jeu.nuit} hauteur=${260} /></${Scene}>
    <main class="panneau"><h2 class="gros">${podium[0].id === jeu.moi.id ? "Tu l'emportes !" : podium[0].nom + " l'emporte !"}</h2>
      <${BandeauSucces} liste=${f.succes} />
      ${f.elo && html`<div class=${"elo-fin " + (f.elo.delta >= 0 ? "pos" : "neg")}><span>Partie classée</span><b>${f.elo.delta > 0 ? "+" : ""}${f.elo.delta} elo</b><span>${f.elo.avant} → ${f.elo.apres}</span></div>`}
      ${arret}
      <section class="j-bloc"><h2>Le podium</h2>${podium.map((p, k) => html`<div class=${"j-rang" + (p.id === jeu.moi.id ? " moi" : "")} style=${"animation-delay:" + (podium.length - k) * .5 + "s"}>
        <span class="n">${k + 1}</span><${Pastille} j=${jr(jeu, p.id)} /><span class="nom"><b>${p.id === jeu.moi.id ? "Toi" : p.nom}</b><small>${p.forfait ? "a déclaré forfait" : f.titres[p.id] || ""}${p.faillites ? (jeu.beta2 ? " · redressement judiciaire" : " · a fait faillite") : ""}</small></span><span class="val">${formatScore(v, p.score)}</span></div>`)}</section>
      <section class="j-bloc"><h2>La partie, année par année</h2>
        <div class="carte"><svg viewBox=${"0 0 " + W + " " + H} style="width:100%;height:auto" role="img" aria-label="Évolution du score de chaque joueur">
          ${f.courbes.map((c) => html`<polyline fill="none" stroke=${couleurJoueur(c.id)} stroke-width=${c.id === jeu.moi.id ? 3 : 2} points=${c.points.map((s, i) => s === null ? "" : x(i) + "," + y(s)).join(" ")} />`)}
        </svg><div class="j-legende">${f.courbes.map((c) => html`<span><i style=${"background:" + couleurJoueur(c.id)}></i>${c.id === jeu.moi.id ? "Toi" : c.nom}</span>`)}</div></div></section>
    </main>
    <div class="pied"><div class="j-deux"><a class="btn btn-contour" href="#/accueil" style="text-decoration:none">Menu principal</a><a class="btn btn-plein" href="#/creer" style="text-decoration:none">Nouvelle partie</a></div></div>
  </div>`;
}

// ---------------- Fin d'un niveau de campagne : les étoiles au-dessus de la vitrine allumée ----------------
const Etoile = ({ on, k, taille = 54 }) => html`<svg class=${"etoile-fin" + (on ? " on" : "")} style=${"animation-delay:" + (.4 + k * .45) + "s"} width=${taille} height=${taille} viewBox="-12 -12 24 24" aria-hidden="true">
  <path d="M0 -10.5 L3.1 -3.6 L10.5 -3.2 L4.8 1.7 L6.6 9.2 L0 5.1 L-6.6 9.2 L-4.8 1.7 L-10.5 -3.2 L-3.1 -3.6 Z" fill=${on ? "#F2B134" : "#E2D8C6"} stroke="#1E1B2E" stroke-width="1.6" stroke-linejoin="round" /></svg>`;
const enChiffre = (m, unite) => m == null ? "" : unite === "note" ? String(m.toFixed(2)).replace(".", ",") + " / 5" : unite === "€" ? euros(m) : Math.round(m).toLocaleString("fr-FR") + " " + unite;
function FinCampagne({ jeu }) {
  const c = jeu.fin.campagne, m = jeu.moi, bi = jeu.bilan;
  const [occupe, setOccupe] = useState(false);
  const rang = bi.classement.findIndex((p) => p.id === m.id) + 1;
  const reussi = c.faites[0];
  useEffect(() => { if (reussi) setTimeout(() => jouer("fanfare"), 300); }, []);
  async function lancer(n) {
    setOccupe(true);
    try { const r = await api("/campagne/" + n + "/jouer", {}); location.hash = "#/partie/" + r.code; }
    catch (e) { toast(e.message); setOccupe(false); }
  }
  const nb = c.faites.filter(Boolean).length;
  return html`<div class="ecran fin-niveau">
    <${Scene} jeu=${jeu} chrono=${false} nuit=${true} pilules=${html`<span class="pil">Niveau ${c.niveau} · ${c.titre}</span>`}>
      <${Vitrine} secteur=${m.secteur} gamme=${m.gamme} enseigne=${m.enseigne} salaries=${m.salaries} m2=${m.local ? m.local.m2 : 60} nuit=${true} remplissage=${reussi ? .9 : .2} file=${reussi ? 3 : 0} innovations=${m.innovations} renov=${m.renov} humeur=${reussi ? "bien" : "mal"} hauteur=${270} /></${Scene}>
    <main class="panneau">
      <div class="etoiles-fin" role="img" aria-label=${nb + " étoile" + (nb > 1 ? "s" : "") + " sur 3 dans cette partie"}>${[0, 1, 2].map((k) => html`<${Etoile} on=${c.faites[k]} k=${k} taille=${k === 1 ? 74 : 58} />`)}</div>
      <div class="etiq" style=${"text-align:center;color:" + (reussi ? "var(--vert)" : "#C8553D")}>${reussi ? "NIVEAU " + c.niveau + " RÉUSSI" : "NIVEAU " + c.niveau + " RATÉ"}</div>
      <h2 class="gros" style="margin:2px 0 4px;text-align:center">${reussi ? (nb === 3 ? "Sans faute !" : nb + " étoile" + (nb > 1 ? "s" : "") + " sur 3") : (c.faillite ? "Faillite…" : "Pas encore…")}</h2>
      <p class="sous" style="margin:0 0 12px;text-align:center">${reussi ? "Tu finis " + rang + (rang === 1 ? "er" : "e") + " sur " + bi.classement.length + "." : c.faites[0] === false && c.faillite ? "Ton commerce n'a pas tenu. Le niveau suivant reste fermé : retente ta chance." : "Mission ratée : le niveau suivant reste fermé. Retente ta chance."}
        ${c.nouvelles > 0 ? html` <b style="color:#B07A00">+${c.nouvelles} étoile${c.nouvelles > 1 ? "s" : ""} gagnée${c.nouvelles > 1 ? "s" : ""}.</b>` : ""}</p>
      <${BandeauSucces} liste=${jeu.fin.succes} />
      <div class="conditions-fin">${c.textes.map((t, k) => { const fait = c.faites[k], avant = c.avant && c.avant[k];
        return html`<div class=${"cond" + (fait ? " ok" : avant ? " avant" : "")}><span class="coche" aria-hidden="true">${fait || avant ? "★" : "☆"}</span>
          <span style="flex:1">${t}</span>
          <span class="etat">${fait ? "fait" : avant ? "déjà gagnée" : "raté"}</span></div>`; })}</div>
      ${c.unite && c.condRatee && c.brute != null ? html`<p class="aide-petite" style="margin-top:10px;text-align:center">Cette partie : <b>${enChiffre(c.brute, c.unite)}</b>, mais ça ne compte pas : ${c.condRatee}.</p>` : null}
      ${c.unite && c.mesure != null ? html`<p class="aide-petite" style="margin-top:10px;text-align:center">Cette partie : <b>${enChiffre(c.mesure, c.unite)}</b>${c.record != null && c.record !== c.mesure ? " · ton record : " + enChiffre(c.record, c.unite) : ""}</p>` : null}
    </main>
    <div class="pied"><div class="j-deux">
      <button type="button" class="btn btn-contour" disabled=${occupe} onClick=${() => lancer(c.niveau)}>Rejouer</button>
      ${c.suivant && c.debloque ? html`<button type="button" class="btn btn-plein" disabled=${occupe} onClick=${() => lancer(c.suivant)}>Niveau suivant</button>`
        : html`<a class="btn btn-plein" href="#/campagne" style="text-decoration:none">La carte</a>`}
    </div>${c.suivant && c.debloque ? html`<a class="lien-carte" href="#/campagne">Retour à la carte</a>` : null}</div>
  </div>`;
}
