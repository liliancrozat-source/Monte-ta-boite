// Une année de jeu, son bilan, et la fin de partie.
import { useState, useEffect } from "preact/hooks";
import { html, toast } from "../composants.js";
import { api } from "../api.js";
import { Entete, Attente, Pastille, useAgir, euros, icSecteur, estimer, Jauge, Scene, ambianceSalle, objectif, nomLieu, NOMS_SECTEURS } from "./jeu.js";
import { Vitrine, RueJoueurs, useCompteur } from "./vitrine.js";
import { jouer } from "../son.js";
import { BandeauSucces } from "./succes.js";

// ce que l'action choisie ajoute tout de suite sur la vitrine
const DECOR_ACTION = { enseigne: ["neon"], terrasse: ["terrasse"], nuit: ["scooter"], fidelite: ["ardoise"], menumidi: ["ardoise"], happyhour: ["ardoise"], anniversaire: ["fanions"], soiree: ["neon"], tournoi: ["neon"] };
const NOMS_GAMMES = { entree: "Entrée de gamme", milieu: "Milieu de gamme", premium: "Premium" };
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
  const [d, setD] = useState(() => ({ prix: m.prix, salaries: m.salaries, gamme: m.gamme, action: "rien", moment: ex.moment.controle.defaut, affaire: ex.affaire ? ex.affaire.controle.defaut : undefined, demenage: null, innovation: null, emprunt: 0, coup: null, avocat: false }));
  const [ouvert, ouvrir] = useState(null);
  const [deal, setDeal] = useState(null);
  const [agir, occupe] = useAgir(code);
  const maj = (k, v) => setD((o) => ({ ...o, [k]: v }));
  const valide = jeu.mesDecisions && jeu.mesDecisions.valide;
  const recus = ex.deals.filter((x) => x.a === m.id && x.statut === "propose");
  useEffect(() => { if (recus.length) jouer("notification"); }, [recus.length]);
  const blocDeals = recus.length > 0 && html`<section class="j-bloc"><h2>Propositions reçues</h2>${recus.map((x) => html`<div class="carte j-deal">
    <div><b>${nomDe(jeu, x.de)}</b> te propose ${texteDeal(jeu, x, m.id)}</div>
    <div class="j-deux"><button class="btn btn-contour" type="button" disabled=${occupe} onClick=${() => agir("repondre", { deal: x.id, accepte: false })}>Refuser</button>
      <button class="btn btn-plein" type="button" disabled=${occupe} onClick=${() => agir("repondre", { deal: x.id, accepte: true })}>Accepter</button></div></div>`)}</section>`;
  if (valide) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre=${"Exercice " + ex.an + " sur " + jeu.duree} titre="Année validée" />
    <main class="contenu j-contenu">${blocDeals}</main><${Attente} jeu=${jeu} /></div>`;

  const g = est.gammes[d.gamme] || est.gammes[m.gamme];
  const prix = Math.min(Math.max(d.prix, g.bande[0]), g.bande[1]);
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
>
      <${Vitrine} secteur=${m.secteur} gamme=${d.gamme} enseigne=${m.enseigne} salaries=${d.salaries} m2=${m2} nuit=${jeu.nuit} remplissage=${salle.remplissage} file=${salle.file}
        humeur=${db && db.resultat < 0 ? "mal" : "bien"} innovations=${(m.innovations || []).concat(DECOR_ACTION[d.action] || [])} renov=${(m.renov || 0) + (d.action === "renov" ? 1 : 0)} hauteur=${290} /></${Scene}>
    <main class="panneau">
      <div class="salle-cette-annee"><span>Avec tes réglages : <b>${pctSalle >= 97 ? "salle pleine" : "salle remplie à " + pctSalle + " %"}</b></span><${Jauge} x=${salle.remplissage} />
        ${salle.file > 0 && html`<span class="queue">Ça risque de faire la queue : des clients repartiront</span>`}</div>
    ${db && html`<div class="j-passe" style="margin:0"><div class="h"><span class="surtitre">L'an dernier</span><span>${db.clients} ${est.clients}</span><${Jauge} x=${db.remplissage} /><span>${Math.round(db.remplissage * 100)} %</span></div>
      <div class="chiffres"><span>CA <b>${euros(db.ca)}</b></span><span>Résultat <b class=${db.resultat >= 0 ? "pos" : "neg"}>${euros(db.resultat)}</b></span><span>Note <b>${String(m.note).replace(".", ",")} ★</b></span>${db.refuses > 0 && html`<span class="neg">${db.refuses} refusés/jour</span>`}</div>
      ${pourquoi(db)[0] && html`<div class="cause">${pourquoi(db)[0][2]}</div>`}</div>`}
      <div class="j-defi"><span>🎯</span><span>Ton défi de l'année : ${ex.defi.texte}. Bonus : <b>${euros(ex.defi.bonus)}</b></span></div>
      ${blocDeals}
      <div class="carte-moment entre"><div><div class="bandeau-carte"><span>MOMENT FORT</span><span>ANNÉE ${ex.an}</span></div>
        <div class="corps"><h3>${ex.moment.titre}</h3><p>${ex.moment.texte}</p>
          <${Controle} c=${ex.moment.controle} valeur=${d.moment} changer=${(v) => maj("moment", v)} table=${ex.moment.table} /></div></div></div>
      ${ex.affaire && html`<div class="carte-moment affaire entre"><div><div class="bandeau-carte"><span>AFFAIRE DU QUARTIER</span><span>TOUT LE MONDE JOUE</span></div>
        <div class="corps"><h3>${ex.affaire.nom}</h3><p>${ex.affaire.texte}</p>
          <${Controle} c=${ex.affaire.controle} valeur=${d.affaire} changer=${(v) => maj("affaire", v)} /></div></div></div>`}
      <section class="j-bloc"><h2><i>1</i>Ton action de l'année</h2>
        <div class="j-options">${ex.actions.map((a) => html`<button type="button" class=${"j-opt" + (d.action === a.id ? " sel" : "")} aria-pressed=${d.action === a.id} disabled=${a.cout > m.treso + 15000 && a.id !== "rien"} onClick=${() => maj("action", a.id)}><span><b>${a.nom}</b><small>${a.txt}</small></span><span class="prix">${a.cout ? euros(a.cout) : "gratuit"}</span></button>`)}</div></section>
      <section class="j-bloc"><h2><i>2</i>Tes réglages · touche seulement si tu veux</h2>
        <${Reglage} id="prix" titre="Prix" resume=${euros(prix) + " " + est.unite} modif=${prix !== m.prix} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="j-curseur"><div class="val"><b>${euros(prix)}</b><small>entre ${e.min} et ${e.max} ${est.clients} intéressés · étude ${est.precision}</small></div>
            <input type="range" min=${g.bande[0]} max=${g.bande[1]} step=${g.pas} value=${prix} onInput=${(ev) => maj("prix", +ev.target.value)} aria-label="Prix" /></div></${Reglage}>
        <${Reglage} id="equipe" titre="Équipe" resume=${d.salaries + " salariés"} modif=${d.salaries !== m.salaries} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="compteur"><button type="button" class="moins" disabled=${d.salaries <= 0} onClick=${() => maj("salaries", d.salaries - 1)}>−</button>
            <div style="text-align:center"><div class="nombre">${d.salaries}</div><div class="aide-petite">max ${est.maxSalaries} · ton équipe sert ≈ ${e.capacite} ${est.clients}</div></div>
            <button type="button" class="plus" disabled=${d.salaries >= est.maxSalaries} onClick=${() => maj("salaries", d.salaries + 1)}>+</button></div>
          <div class="j-equipe">${(m.equipe || []).map((p) => html`<span class=${p.neuf ? "neuf" : ""}>${p.nom}, ${p.trait}</span>`)}</div>
          <p class="aide-petite">Embauche : ${euros(est.salaire)}/an. Licenciement : 3 000 € d'indemnités.</p></${Reglage}>
        <${Reglage} id="gamme" titre="Gamme" resume=${NOMS_GAMMES[d.gamme]} modif=${d.gamme !== m.gamme} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="j-options">${Object.keys(est.gammes).map((gm) => html`<button type="button" class=${"j-opt" + (d.gamme === gm ? " sel" : "")} onClick=${() => setD((o) => ({ ...o, gamme: gm, prix: Math.round((est.gammes[gm].bande[0] + est.gammes[gm].bande[1]) / 2) }))}><span><b>${NOMS_GAMMES[gm]}</b><small>${euros(est.gammes[gm].bande[0])} à ${euros(est.gammes[gm].bande[1])}</small></span><span class="prix">${gm === m.gamme ? "actuelle" : "8 000 €"}</span></button>`)}</div></${Reglage}>
        <${Reglage} id="local" titre="Local" resume=${d.demenage !== null ? "déménagement" : m.local.m2 + " m²"} modif=${d.demenage !== null} ouvert=${ouvert} ouvrir=${ouvrir}>
          <p class="aide-petite">Actuel : ${m.local.m2} m², loyer ${euros(m.local.loyerMois)}/mois. Offres du moment :</p>
          <div class="j-options">${ex.offres.map((o, i) => html`<button type="button" class=${"j-opt" + (d.demenage === i ? " sel" : "")} onClick=${() => maj("demenage", i)}><span><b>${o.m2} m² · ${euros(o.loyerMois)}/mois</b><small>${o.desc}, 2 semaines fermé</small></span><span class="prix">${euros(o.frais)}</span></button>`)}
            <button type="button" class=${"j-opt" + (d.demenage === null ? " sel" : "")} onClick=${() => maj("demenage", null)}><span><b>Rester ici</b></span></button></div></${Reglage}>
        <${Reglage} id="innov" titre="Innovation" resume=${ex.innovationEnCours ? "en cours" : d.innovation ? "lancée" : "aucune"} modif=${!!d.innovation} ouvert=${ouvert} ouvrir=${ouvrir}>
          ${ex.innovationEnCours ? html`<p class="aide-petite">${ex.innovationEnCours} est en cours : verdict à la fin de l'année.</p>` : html`<div class="j-options">${ex.innovations.map((i) => html`<button type="button" class=${"j-opt" + (d.innovation === i.id ? " sel" : "")} onClick=${() => maj("innovation", d.innovation === i.id ? null : i.id)}><span><b>${i.nom}</b><small>${i.effet.clients ? "+" + Math.round((i.effet.clients - 1) * 100) + " % de clients" : "+" + Math.round((i.effet.ca - 1) * 100) + " % de chiffre d'affaires"} dès l'an prochain · ${Math.round(i.risque * 100)} % de risque d'échec</small></span><span class="prix">${euros(i.cout)}</span></button>`)}${!ex.innovations.length && html`<p class="aide-petite">Tu as déjà tout lancé.</p>`}</div>`}</${Reglage}>
        <${Reglage} id="banque" titre="Emprunt" resume=${d.emprunt ? "+" + euros(d.emprunt) : "rien de plus"} modif=${!!d.emprunt} ouvert=${ouvert} ouvrir=${ouvrir}>
          <div class="j-curseur"><div class="val"><b>${euros(d.emprunt)}</b><small>sur ${euros(m.pretMax)} possibles</small></div>
            <input type="range" min="0" max=${Math.floor(m.pretMax / 5000) * 5000} step="5000" value=${d.emprunt} onInput=${(ev) => maj("emprunt", +ev.target.value)} /></div></${Reglage}>
      </section>
      <section class="j-bloc"><h2><i>3</i>Les autres joueurs</h2>
        ${autres.map((j) => html`<div class="carte j-autre"><${Pastille} j=${j} /><div style="flex:1;min-width:0"><b>${j.nom}</b><small>${NOMS_SECTEURS[j.secteur] || ""} · ${j.enseigne || ""}</small></div>
          <button type="button" class=${"j-petit" + (deal && deal.a === j.id ? " on" : "")} onClick=${() => setDeal(deal && deal.a === j.id ? null : { a: j.id, type: "avance", montant: 10000, taux: .05 })}>Deal</button>
          ${ex.coups && html`<button type="button" class=${"j-petit" + (d.coup && d.coup.cible === j.id ? " on" : "")} onClick=${() => maj("coup", d.coup && d.coup.cible === j.id ? null : { type: "avis", cible: j.id })}>Coup</button>`}</div>
          ${d.coup && d.coup.cible === j.id && html`<div class="j-options">${ex.coups.map((c) => html`<button type="button" class=${"j-opt" + (d.coup.type === c.id ? " sel" : "")} onClick=${() => maj("coup", { type: c.id, cible: j.id })}><span><b>${c.nom}</b><small>${c.effet} Risque d'être démasqué : ${Math.round(c.risque * 100)} %. Si tu l'es : ${euros(c.prix)} d'amende en plus du prix, et ta réputation en prend un coup.</small></span><span class="prix">${euros(c.prix)}</span></button>`)}</div>`}`)}
        ${ex.coups && html`<label class="j-case"><input type="checkbox" checked=${d.avocat} onChange=${(ev) => maj("avocat", ev.target.checked)} /> Payer un avocat cette année (4 000 €) : tout coup tenté contre toi a beaucoup plus de chances d'être démasqué.</label>`}
        ${envoyes.map((x) => html`<div class="aide-petite">Proposition à ${nomDe(jeu, x.a)} : ${x.statut === "propose" ? "en attente" : x.statut === "accepte" ? "acceptée ✅" : "refusée"}</div>`)}
        ${deal && html`<${FormDeal} jeu=${jeu} deal=${deal} setDeal=${setDeal} envoyer=${async () => { await agir("deal", deal); setDeal(null); }} occupe=${occupe} />`}
      </section>
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${occupe} onClick=${() => agir("decisions", { ...d, prix })}>Valider mon année</button></div>
  </div>`;
}

function texteDeal(jeu, x, moi) {
  if (x.type === "partenariat") return html`un partenariat de 3 ans : « ${x.nom} », +6 % de clients pour vous deux.`;
  const total = Math.round(x.montant * Math.pow(1 + x.taux, x.annees));
  const preteurMoi = x.preteur === moi;
  return html`${x.type === "pret" ? "un prêt sur 3 ans" : "une avance de trésorerie"} : ${preteurMoi ? "tu prêtes" : "tu reçois"} <b>${euros(x.montant)}</b> maintenant, ${preteurMoi ? "et tu récupères" : "puis tu rembourses"} <b>${euros(total / x.annees)}</b> ${x.annees > 1 ? "par an pendant " + x.annees + " ans" : "l'an prochain"}.`;
}
function FormDeal({ jeu, deal, setDeal, envoyer, occupe }) {
  const maj = (k, v) => setDeal({ ...deal, [k]: v });
  const total = Math.round(deal.montant * Math.pow(1 + deal.taux, deal.type === "pret" ? 3 : 1));
  return html`<div class="carte j-formdeal"><b>Deal avec ${nomDe(jeu, deal.a)}</b>
    <div class="choix-3">${[["avance", "Avance", "1 an"], ["pret", "Prêt", "3 ans"], ["partenariat", "Partenariat", "3 ans"]].map(([t, n, s]) => html`<button type="button" class="choix" aria-pressed=${deal.type === t} onClick=${() => maj("type", t)}>${n}<span>${s}</span></button>`)}</div>
    ${deal.type !== "partenariat" ? html`
      <div class="choix-3" style="grid-template-columns:1fr 1fr">${[["preter", "Je lui prête"], ["emprunter", "Je lui emprunte"]].map(([t, n]) => html`<button type="button" class="choix" style="min-height:48px" aria-pressed=${(deal.sens || "preter") === t} onClick=${() => maj("sens", t)}>${n}</button>`)}</div>
      <div class="j-curseur"><div class="val"><b>${euros(deal.montant)}</b><small>à ${Math.round(deal.taux * 100)} %</small></div>
        <input type="range" min="1000" max="100000" step="1000" value=${deal.montant} onInput=${(e) => maj("montant", +e.target.value)} aria-label="Montant" />
        <input type="range" min="0" max=".15" step=".01" value=${deal.taux} onInput=${(e) => maj("taux", +e.target.value)} aria-label="Taux" /></div>
      <div class="j-risque">Frise : ${(deal.sens || "preter") === "preter" ? "toi −" : "toi +"}${euros(deal.montant)} maintenant, puis ${(deal.sens || "preter") === "preter" ? "+" : "−"}${euros(total / (deal.type === "pret" ? 3 : 1))} ${deal.type === "pret" ? "par an pendant 3 ans" : "l'an prochain"}. Pour ${nomDe(jeu, deal.a)}, l'inverse.</div>`
      : html`<div class="j-risque">+6 % de clients pour vous deux pendant 3 ans, si vos secteurs sont complémentaires (restaurant et bar, salle de sport et boulangerie…).</div>`}
    <div class="j-deux"><button class="btn btn-contour" type="button" onClick=${() => setDeal(null)}>Annuler</button><button class="btn btn-plein" type="button" disabled=${occupe} onClick=${envoyer}>Envoyer</button></div></div>`;
}

// ---------------- Bilan ----------------
function pourquoi(b) {
  const l = [];
  if (b.refuses > 0) l.push(["neg", "🚪", `Tu as refusé ${b.refuses} clients par jour : ton équipe ou ton local est trop petit.`]);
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
    ...rev.miennes.filter((r) => r.type === "moment").map((r) => ({ type: "Ton moment fort", titre: r.titre, verdict: r.verdict, ok: r.ok, texte: r.texte })),
    ...rev.publiques.filter((r) => r.type === "affaire").map((r) => { const m = rev.miennes.find((x) => x.type === "affaire") || {}; return { type: "Affaire du quartier", titre: r.nom, tableau: Object.entries(r.choix).map(([id, v]) => [id, v]), verdict: Math.round((m.part || 0) * 100) + " % du gain possible", ok: (m.part || 0) >= .7, texte: `Ton gain : ${euros(m.gain || 0)}. Le meilleur choix pour toi rapportait ${euros(m.meilleurGain || 0)}.` }; }),
    ...(rev.publiques.some((r) => r.type === "coup") ? [{ type: "Coups en douce", titre: "Les coups de l'année", lignes: rev.publiques.filter((r) => r.type === "coup").map((r) => `${r.coup} contre ${nomDe(jeu, r.cible)} : ${r.demasque ? "démasqué, c'est " + nomDe(jeu, r.auteur) + " !" : "auteur inconnu"}`) }] : []),
    ...rev.miennes.filter((r) => r.type === "action" && r.verdict).map((r) => ({ type: "Ton action", titre: r.titre, verdict: r.ok ? "Ça a marché" : "Raté", ok: r.ok, texte: r.verdict })),
    ...rev.miennes.filter((r) => r.type === "innovation").map((r) => ({ type: "Innovation", titre: r.titre, verdict: r.verdict, ok: r.ok })),
    ...rev.miennes.filter((r) => r.type === "deal").map((r) => ({ type: "Deal", titre: r.deal.type === "partenariat" ? "Partenariat : " + r.deal.nom : (r.deal.type === "pret" ? "Prêt" : "Avance") + " de " + euros(r.deal.montant), verdict: r.verdict === "accepté" ? "Accepté" : "Refusé", ok: r.verdict === "accepté" })),
    ...rev.publiques.filter((r) => r.type === "partenariat").map((r) => ({ type: "Dans le quartier", titre: `${nomDe(jeu, r.a)} et ${nomDe(jeu, r.b)} s'associent`, verdict: r.nom, ok: true })),
    ...rev.miennes.filter((r) => r.type === "defi").map((r) => ({ type: "Ton défi", titre: r.titre, verdict: r.ok ? "Réussi, +5 000 €" : "Raté", ok: r.ok })),
  ];
  const [etape, setEtape] = useState(0);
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
  const rue = jeu.joueurs.map((j) => { const x = bi.classement.find((y) => y.id === j.id) || {}; return { nom: j.nom, secteur: j.secteur, enseigne: x.enseigne || j.nom, m2: j.local ? j.local.m2 : 60, moi: j.id === jeu.moi.id, eclat: fini ? .5 + (x.resultat || 0) / ech / 2 : .7 }; });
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
          <span class="nom"><b>${x.nom}</b><small>${icSecteur(x.secteur)} ${x.enseigne}${x.faillites ? " · faillite, classé derrière" : ""}</small></span>
          <span class="val"><${Defile} v=${x.score} f=${(n) => formatScore(bi.victoire, n)} /><small>résultat ${euros(x.resultat)}</small></span></button>
          ${detail === x.id && html`<div class="j-detail"><div><span>Chiffre d'affaires</span><b>${euros(x.ca)}</b></div><div><span>Trésorerie</span><b>${euros(x.treso)}</b></div><div><span>Dettes</span><b>${euros(x.dette)}</b></div><div><span>Clients/jour</span><b>${x.clients}</b></div><div><span>Note</span><b>${String(x.note).replace(".", ",")} ★</b></div></div>`}`)}
      </section>
      <section class="j-bloc"><h2>Ton commerce</h2>
        <div class="j-tuiles"><div><small>Clients</small><b><${Defile} v=${b.clients} f=${(n) => Math.round(n)} /></b><${Jauge} x=${b.remplissage} /><span>rempli à ${Math.round(b.remplissage * 100)} %</span></div><div><small>Chiffre d'affaires</small><b><${Defile} v=${b.ca} /></b></div>
          <div><small>Résultat</small><b class=${b.resultat >= 0 ? "pos" : "neg"}><${Defile} v=${b.resultat} /></b></div><div><small>Trésorerie</small><b><${Defile} v=${b.treso} /></b></div></div>
        <div class="j-pourquoi">${pourquoi(b).map(([cl, ic, t]) => html`<div class=${cl}><span>${ic}</span><span>${t}</span></div>`)}</div>
      </section>`}
    </main>
    <div class="pied"><div class="j-pret"><button class="btn btn-plein" style="flex:1" type="button" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : jeu.annee >= jeu.duree ? "Voir la fin" : "Prêt pour l'année " + (jeu.annee + 1)}</button>
      <span class="qui">${jeu.joueurs.map((j) => html`<${Pastille} j=${j} petit eteint=${!j.pret} />`)}</span></div></div>
  </div>`;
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
  const COUL = ["#1E1B2E", "#C8553D", "#2A9D8F", "#6D597A", "#E09F3E", "#3D5A80"];
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} chrono=${false} nuit=${jeu.nuit} pilules=${html`<span class="pil">Partie terminée</span>`}>
      <${RueJoueurs} joueurs=${podium.map((p) => { const j = jr(jeu, p.id); return { nom: p.nom, secteur: p.secteur, enseigne: p.enseigne || p.nom, m2: j.local ? j.local.m2 : 60, moi: p.id === jeu.moi.id }; })} nuit=${jeu.nuit} hauteur=${260} /></${Scene}>
    <main class="panneau"><h2 class="gros">${podium[0].id === jeu.moi.id ? "Tu l'emportes !" : podium[0].nom + " l'emporte !"}</h2>
      <${BandeauSucces} liste=${f.succes} />
      ${f.elo && html`<div class=${"elo-fin " + (f.elo.delta >= 0 ? "pos" : "neg")}><span>Partie classée</span><b>${f.elo.delta > 0 ? "+" : ""}${f.elo.delta} elo</b><span>${f.elo.avant} → ${f.elo.apres}</span></div>`}
      ${arret}
      <section class="j-bloc"><h2>Le podium</h2>${podium.map((p, k) => html`<div class=${"j-rang" + (p.id === jeu.moi.id ? " moi" : "")} style=${"animation-delay:" + (podium.length - k) * .5 + "s"}>
        <span class="n">${k + 1}</span><${Pastille} j=${jr(jeu, p.id)} /><span class="nom"><b>${p.nom}</b><small>${p.forfait ? "a déclaré forfait" : f.titres[p.id] || ""}${p.faillites ? " · a fait faillite" : ""}</small></span><span class="val">${formatScore(v, p.score)}</span></div>`)}</section>
      <section class="j-bloc"><h2>La partie, année par année</h2>
        <div class="carte"><svg viewBox=${"0 0 " + W + " " + H} style="width:100%;height:auto" role="img" aria-label="Évolution du score de chaque joueur">
          ${f.courbes.map((c) => html`<polyline fill="none" stroke=${COUL[+c.id % COUL.length]} stroke-width=${c.id === jeu.moi.id ? 3 : 2} points=${c.points.map((s, i) => s === null ? "" : x(i) + "," + y(s)).join(" ")} />`)}
        </svg><div class="j-legende">${f.courbes.map((c) => html`<span><i style=${"background:" + COUL[+c.id % COUL.length]}></i>${c.nom}</span>`)}</div></div></section>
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
      ${c.unite && c.mesure != null ? html`<p class="aide-petite" style="margin-top:10px;text-align:center">Cette partie : <b>${enChiffre(c.mesure, c.unite)}</b>${c.record != null && c.record !== c.mesure ? " · ton record : " + enChiffre(c.record, c.unite) : ""}</p>` : null}
    </main>
    <div class="pied"><div class="j-deux">
      <button type="button" class="btn btn-contour" disabled=${occupe} onClick=${() => lancer(c.niveau)}>Rejouer</button>
      ${c.suivant && c.debloque ? html`<button type="button" class="btn btn-plein" disabled=${occupe} onClick=${() => lancer(c.suivant)}>Niveau suivant</button>`
        : html`<a class="btn btn-plein" href="#/campagne" style="text-decoration:none">La carte</a>`}
    </div>${c.suivant && c.debloque ? html`<a class="lien-carte" href="#/campagne">Retour à la carte</a>` : null}</div>
  </div>`;
}
