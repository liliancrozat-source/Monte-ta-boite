// La partie en cours : un écran par phase (lancement, enchères, création, années, bilans, fin).
// Le serveur envoie à chaque changement la vue du joueur (v.jeu) ; ici on l'affiche et on envoie les choix.
import { useState, useEffect, useMemo, useRef } from "preact/hooks";
import { html, toast } from "../composants.js";
import { agirJeu } from "../temps-reel.js";
import { jouer, changerAmbiance, lireReglages, couperTout } from "../son.js";
import { EcranAnnee, EcranBilan, EcranFin } from "./jeu-annee.js";
import { EcranAnnee3, EcranBilan3 } from "./jeu-b3.js";
import { EcranOuverture4, EcranOffre4, Revelation4, EcranAnnee4, EcranBilan4 } from "./jeu-b4.js";
import { Vitrine, RueLocaux, RueJoueurs, Quartier, Glyphe, kEuros, murDe, RueEnchere } from "./vitrine.js";
import { Plan } from "./plan.js";
import { dejaVu, marquerVu } from "../vus.js";
import { DebutPartie4 } from "./debut4.js";
import { BandeauDefi, SituationDefi, situationAMontrer, ClassementDefi } from "./defi.js";

const NOM_K = { aises: "aisés", etudiants: "étudiants", familles: "familles", touristes: "touristes" };
export const euros = (n) => (n < 0 ? "−" : "") + new Intl.NumberFormat("fr-FR").format(Math.abs(Math.round(n))).replace(/\s/g, " ") + " €";
export const COUL = ["#7B4FC0", "#C8553D", "#2A9D8F", "#E09F3E", "#3D5A80", "#D4568C"];
// Couleur d'un joueur sur le plan (le n° 0 est l'encre : trop sombre pour un store, on prend le violet)
export const couleurJoueur = (id) => COUL[+id % COUL.length];
// Initiales des pastilles : deux lettres quand deux joueurs de la partie commencent par la même (mise à jour à chaque vue reçue)
let nomsPartie = [];
const initiale = (nom) => { const n = nom || "?", i = n[0].toUpperCase(); return nomsPartie.filter((x) => x && x[0].toUpperCase() === i).length > 1 ? i + n.slice(1, 2).toLowerCase() : i; };
export const Pastille = ({ j, petit, eteint }) => html`<span class=${"j-av" + (petit ? " petit" : "") + (eteint ? " eteint" : "")} style=${"background:" + COUL[+j.id % COUL.length]} title=${j.nom}>${initiale(j.nom)}</span>`;
const SECTEUR_IC = { restaurant: "🍽️", boulangerie: "🥐", bar: "🍸", coiffeur: "✂️", vetements: "👕", sport: "🏋️", boite: "🪩", bateaux: "⛵", casino: "🎰", tacos: "🌯", brasserie: "🍺" };
export const icSecteur = (s) => SECTEUR_IC[s] || "🏪";
export const NOMS_SECTEURS = { restaurant: "Restaurant", boulangerie: "Boulangerie-café", bar: "Bar", coiffeur: "Coiffeur", vetements: "Boutique de vêtements", sport: "Salle de sport", boite: "Boîte de nuit", bateaux: "Location de bateaux", casino: "Casino", tacos: "French tacos", brasserie: "Micro-brasserie" };

// Compte à rebours calé sur l'heure du serveur.
export function Chrono({ jeu, rouge = 30 }) {
  const decalage = useMemo(() => jeu.maintenant - Date.now(), [jeu.maintenant]);
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 500); return () => clearInterval(t); }, []);
  const s = jeu.fin ? Math.max(0, Math.ceil((jeu.fin - (Date.now() + decalage)) / 1000)) : null;
  const dernier = useRef(null);
  useEffect(() => { if (s !== null && s !== dernier.current && s > 0 && s <= 10) jouer(s <= 5 ? "ticUrgent" : "tic"); dernier.current = s; }, [s]);
  if (s === null) return null;
  return html`<div class=${"j-chrono" + (s <= 10 ? " urgent critique" : s <= rouge ? " urgent" : "")} role="timer" aria-label="Temps restant">${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</div>`;
}
// Menu de la partie : son, et arrêter la partie (tout de suite en solo, par un vote entre humains sinon).
let codeCourant = null;
export function MenuPartie({ jeu }) {
  const [ouvert, setOuvert] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [objectifs, setObjectifs] = useState(false);
  const [coupe, setCoupe] = useState(() => { const r = lireReglages(); return !r.musique && !r.effets; });
  const [agir, occupe] = useAgir(codeCourant);
  const fini = jeu.phase === "fin";
  return html`<div class="j-menu">
    <button type="button" class="j-son" aria-label="Menu de la partie" aria-expanded=${ouvert} onClick=${() => { setOuvert(!ouvert); setConfirmer(false); }}>⋯</button>
    ${ouvert && html`<div class="j-menu-liste">
      <a href="#/accueil" class="lien-menu">↩ Retour au menu${!fini ? html`<small>${jeu.seulHumain ? "La partie se met en pause : tu la reprends quand tu veux, là où tu en étais" : "La partie continue sans toi, tu la reprends quand tu veux"}</small>` : ""}</a>
      ${jeu.campagne && jeu.campagne.etoiles && html`<button type="button" aria-expanded=${objectifs} onClick=${() => setObjectifs(!objectifs)}>🎯 Objectifs du niveau</button>
        ${objectifs && html`<div class="j-objectifs"><b>Niveau ${jeu.campagne.niveau} · ${jeu.campagne.titre}</b><p>${jeu.campagne.mission}</p>
          <ol>${jeu.campagne.etoiles.map((t, i) => html`<li><span>${"★".repeat(i + 1)}</span>${t}</li>`)}</ol>
          <small>Chaque étoile demande la précédente. Il faut aller au bout de la partie, sans redressement judiciaire.</small></div>`}`}
      <button type="button" onClick=${() => { couperTout(!coupe); setCoupe(!coupe); }}>${coupe ? "🔊 Remettre le son" : "🔇 Couper le son"}</button>
      ${!fini && (!confirmer
        ? html`<button type="button" disabled=${!jeu.seulHumain && (!!jeu.arret || !jeu.peutProposerArret)} onClick=${() => setConfirmer(true)}>${jeu.seulHumain ? "⏹ Arrêter la partie" : "🏳️ Déclarer forfait"}</button>`
        : html`<div class="j-confirmer"><p>${jeu.seulHumain ? "La partie s'arrête tout de suite. Tu es compté comme ayant abandonné." : "Tu seras classé dernier. Les autres joueurs doivent tous accepter d'arrêter la partie ; les autres places suivent le classement actuel."}</p>
            <div class="j-deux"><button type="button" class="btn btn-contour" onClick=${() => setConfirmer(false)}>Annuler</button>
            <button type="button" class="btn btn-plein" disabled=${occupe} onClick=${async () => { const ok = await agir("arreter"); setOuvert(false); setConfirmer(false); if (jeu.seulHumain && ok !== false) location.hash = "#/accueil"; }}>${jeu.seulHumain ? "Arrêter" : "Déclarer forfait"}</button></div></div>`)}
    </div>`}
  </div>`;
}
// Bandeau de vote quand quelqu'un propose d'arrêter
function BandeauArret({ jeu }) {
  const [agir, occupe] = useAgir(codeCourant);
  const nom = (id) => (jeu.joueurs.find((j) => j.id === id) || {}).nom;
  if (jeu.arret) {
    if (jeu.arret.par === jeu.moi.id || jeu.arret.oui.includes(jeu.moi.id)) return html`<div class="j-bandeau">Forfait déclaré : en attente de l'accord de ${jeu.arret.attendus.map(nom).join(", ")}…</div>`;
    return html`<div class="j-bandeau"><span><b>${nom(jeu.arret.par)}</b> déclare forfait et propose d'arrêter la partie. Il serait classé dernier, les autres places suivant le classement actuel.</span>
      <div class="j-deux"><button type="button" class="btn btn-contour" disabled=${occupe} onClick=${() => agir("voteArret", { accepte: false })}>Refuser</button>
      <button type="button" class="btn btn-plein" disabled=${occupe} onClick=${() => agir("voteArret", { accepte: true })}>Accepter</button></div></div>`;
  }
  if (jeu.arretRefuse && jeu.arretRefuse.par === jeu.moi.id) return html`<div class="j-bandeau">${nom(jeu.arretRefuse.refusePar)} a refusé ton forfait : la partie continue.</div>`;
  return null;
}
export const Entete = ({ jeu, surtitre, titre, sous, etape, chrono = true }) => html`<header class="j-entete">
  <div class="surtitre">${surtitre}</div><${MenuPartie} jeu=${jeu} />${chrono && html`<${Chrono} jeu=${jeu} />`}
  <h1>${titre}</h1>${sous && html`<p>${sous}</p>`}
  ${etape && html`<div class="j-etapes">${[1, 2, 3, 4].map((i) => html`<i class=${i <= etape ? "fait" : ""}></i>`)}</div>`}
</header>`;
// Écran illustré : le dessin en haut, les pastilles d'info et le chrono par-dessus
export const Scene = ({ jeu, pilules, chrono = true, nuit, children, apres }) => html`<div class=${"scene" + (nuit ? " nuit" : "")}>${children}
  <div class="pilules">${pilules}${chrono && html`<span class="fin"><${Chrono} jeu=${jeu} /></span>`}</div><${MenuPartie} jeu=${jeu} />${apres}</div>`;
export const VILLES = { paris: "Paris", marseille: "Marseille", nice: "Nice", lyon: "Lyon", lille: "Lille" };
export const nomLieu = (l) => l.nom.includes(",") ? l.nom.replace(", ", " · ") : l.nom + " · " + (VILLES[l.ville] || "");
export function Attente({ jeu, texte = "En attente des autres joueurs" }) {
  const moi = jeu.moi && jeu.moi.id;
  return html`<div class="j-attente"><div><div class="points">${texte}</div>
    <ul class="j-statuts">${jeu.joueurs.map((j) => html`<li class=${j.pret ? "pret" : "attend"}>
      <${Pastille} j=${j} petit eteint=${!j.pret} /><span class="n">${j.id === moi ? "Toi" : j.nom}</span>
      <span class="s">${j.pret ? "✓ Prêt" : "En attente…"}</span></li>`)}</ul></div></div>`;
}
// Envoie une action et affiche le refus éventuel.
export function useAgir(code) {
  const [occupe, setOccupe] = useState(false);
  const agir = async (type, data) => {
    setOccupe(true);
    try { await agirJeu(code, type, data); if (type === "creation") jouer("caisse"); else if (!["monter", "lacher", "pret"].includes(type)) jouer("valider"); }
    catch (e) { jouer("echec"); toast(e.message); setOccupe(false); return false; }
    setOccupe(false); return true;
  };
  return [agir, occupe];
}

export function Jeu({ code, partie, joueur }) {
  const jeu = partie.jeu;
  // défi du jour : la situation de départ avant la première décision, et le classement du jour à la fin
  const [situVue, setSituVue] = useState(false), [revoir, setRevoir] = useState(false);
  if (jeu && jeu.joueurs) nomsPartie = jeu.joueurs.map((j) => j.nom);
  const phase = jeu && jeu.phase;
  useEffect(() => {
    if (!phase) return;
    // en campagne, l'année se joue sur la musique du chapitre (accordéon à Montmartre, guitare à Marseille)
    const fond = jeu && jeu.campagne ? (jeu.campagne.niveau > 10 ? "marseille" : "paris") : "partie";
    changerAmbiance(["attribution", "enchere", "repli", "offre4", "repli4", "revelation"].includes(phase) ? "tension" : ["bilan", "fin"].includes(phase) ? "bilan" : fond);
    const s = { attribution: "notification", revelation: "revelation", annee: "notification", fin: "fanfare" }[phase];
    if (s) jouer(s);
  }, [phase]);
  // changement d'étape de la partie : le nouvel écran apparaît en fondu, sans à-coup
  const etapeVue = useRef(null), cleEtape = phase + "-" + ((jeu && (jeu.annee4 ? jeu.annee4.an : jeu.annee)) || "");
  useEffect(() => {
    if (!phase) return;
    if (etapeVue.current && etapeVue.current !== cleEtape && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const b = document.body; b.classList.remove("fondu-etape"); void b.offsetWidth; b.classList.add("fondu-etape");
      clearTimeout(Jeu.m); Jeu.m = setTimeout(() => b.classList.remove("fondu-etape"), 400);
    }
    etapeVue.current = cleEtape;
  }, [cleEtape]);
  if (!jeu) return html`<div class="ecran"><main class="contenu"><div class="carte vide">Chargement de la partie…</div></main></div>`;
  codeCourant = code;
  const p = { code, jeu, joueur };
  if (jeu.defi && !situVue && situationAMontrer(jeu)) return html`<${SituationDefi} jeu=${jeu} suite=${() => setSituVue(true)} />`;
  if (jeu.defi && jeu.phase === "fin" && !revoir) return html`<${ClassementDefi} jour=${jeu.defi.jour} res=${jeu.fin && jeu.fin.defi} revoir=${() => setRevoir(true)} />`;
  return html`<${BandeauArret} jeu=${jeu} />${jeu.defi && html`<${BandeauDefi} jeu=${jeu} />`}${ecranPhase(jeu, p)}${jeu.campagne && jeu.campagne.tuto && html`<${Tuto} phase=${jeu.phase} />`}${jeu.campagne && jeu.campagne.nouveau && jeu.phase === "annee" && html`<${Tuto} phase=${"nouveau-" + jeu.campagne.n} texte=${jeu.campagne.nouveau} />`}`;
}

// ---------------- Tutoriel du niveau 1 de campagne : une bulle par étape, une seule fois ----------------
const TUTO = {
  secteur: ["Bienvenue", "Ta mission : décrocher les 3 étoiles affichées juste en dessous. Tu les retrouves à tout moment dans le menu ⋯."],
  ouverture4: ["Choisis ton local", "Chaque zone a sa clientèle : les bonshommes disent s'il y a du monde, les flèches si ça va monter. Le carrefour (★) est plus passant, mais plus cher."],
  offre4: ["Un local disputé", "Un autre joueur veut ce local. Propose un prix en secret : le plus offrant le prend, et tu ne paies que si tu gagnes."],
  revelation: ["Qui a ouvert où", "Tout le monde se partage les mêmes clients : ta zone, ton prix et ta réputation font la différence."],
  annee: ["Ton année", "Règle ton équipe et ton prix. Plus bas, la jauge estime combien de clients veulent venir et combien tu peux en servir, avec ton quartier, ton prix et ta boutique. Elle ne sait pas ce que feront tes rivaux, ni combien de clients en plus tes achats vont attirer : ça, c'est à toi de l'anticiper."],
  bilan: ["Le bilan", "Ce qui s'est passé, puis ton année en trois barres. Touche une barre pour voir son détail."],
};
// étapes où la bulle se met en haut, pour laisser voir ce qu'elle explique (la mission, la jauge)
const TUTO_HAUT = ["secteur", "annee"];
const lireTuto = () => { try { return JSON.parse(localStorage.getItem("mtb-tuto") || "[]"); } catch (e) { return []; } };
function Tuto({ phase, texte }) {
  const cle = phase === "repli4" ? "ouverture4" : phase;
  const [vus, setVus] = useState(lireTuto);
  const t = texte || TUTO[cle];
  if (!t || vus.includes(cle) || (!texte && vus.includes("tout"))) return null;
  const marquer = (k) => { const v = vus.concat(k); setVus(v); try { localStorage.setItem("mtb-tuto", JSON.stringify(v)); } catch (e) {} };
  return html`<div class=${"tuto" + (TUTO_HAUT.includes(cle) && !texte ? " haut" : "")} role="note"><div class="t-h"><b>${t[0]}</b></div><p>${t[1]}</p>
    <div class="t-b"><button type="button" onClick=${() => marquer("tout")}>Passer le tuto</button><button type="button" class="ok" onClick=${() => marquer(cle)}>Compris</button></div></div>`;
}
function ecranPhase(jeu, p) {
  switch (jeu.phase) {
    case "secteur": return html`<${Secteur} ...${p} />`;
    case "local": return html`<${Locaux} ...${p} />`;
    case "attribution": case "enchere": case "enchereLocal": return html`<${Encheres} ...${p} />`;
    case "repli": return html`<${Repli} ...${p} />`;
    case "ouverture4": case "repli4": return html`<${EcranOuverture4} ...${p} />`;
    case "offre4": return html`<${EcranOffre4} ...${p} />`;
    case "revelation": return jeu.b4 ? html`<${Revelation4} ...${p} />` : html`<${Revelation} ...${p} />`;
    case "creation": return html`<${Creation} ...${p} />`;
    case "annee": return jeu.b4 ? html`<${EcranAnnee4} ...${p} />` : jeu.b3 ? html`<${EcranAnnee3} ...${p} />` : html`<${EcranAnnee} ...${p} />`;
    case "bilan": return jeu.b4 ? html`<${EcranBilan4} ...${p} />` : jeu.b3 ? html`<${EcranBilan3} ...${p} />` : html`<${EcranBilan} ...${p} />`;
    case "fin": try { localStorage.setItem("mtb-1re-partie", "1"); } catch (e) {} return html`<${EcranFin} ...${p} />`;
  }
  return null;
}

// ---------------- Lancement : la partie, puis le secteur ----------------
// Les objectifs dits simplement
export const OBJECTIFS = {
  riche: ["Finir avec le plus d'argent", (n) => `Ta trésorerie moins tes dettes, après ${n} années`],
  revente: ["Valoir le plus cher à la revente", () => "Ta trésorerie nette plus 3 fois ton résultat moyen des 2 dernières années"],
  grosse: ["Faire le plus de chiffre d'affaires", () => "Le total de tes ventes sur toute la partie"],
  reputation: ["Avoir la meilleure note", () => "La note de tes clients à la fin de la partie"],
  valeur: ["Valoir le plus cher", () => "Ta trésorerie nette, plus 3 fois ton dernier résultat, plus ce que valent tes boutiques"],
};
export const objectif = (jeu) => { if (jeu.b4) return ["Valoir le plus cher", "La valeur de ta boîte : ta caisse moins tes dettes, plus une partie de ce que tu as investi et de ton bénéfice de la dernière année."];
  const o = OBJECTIFS[jeu.contexte.victoire.id] || [jeu.contexte.victoire.nom, () => jeu.contexte.victoire.desc]; return [o[0], o[1](jeu.duree)]; };
function Contexte({ code, jeu, suite }) {
  const c = jeu.contexte, m = jeu.moi;
  // Les tirages se dévoilent un par un (moins de 5 s) ; un tap montre tout. Une seule fois par partie.
  const [vu, setVu] = useState(() => dejaVu("contexte:" + code) ? 9 : 0);
  useEffect(() => {
    if (vu >= 6) { marquerVu("contexte:" + code); return; }
    const t = setTimeout(() => { setVu(vu + 1); jouer("tic"); }, vu === 0 ? 350 : 700);
    return () => clearTimeout(t);
  }, [vu]);
  const cl = (k) => "tirage" + (vu > k ? " vu" : "");
  const [titre, detail] = objectif(jeu);
  const taux = String(Math.round(m.taux * 1000) / 10).replace(".", ",");
  return html`<div class="ecran" onClick=${() => vu < 6 && setVu(9)}>
    <${Scene} jeu=${jeu} nuit=${jeu.nuit} chrono=${vu >= 6} pilules=${html`<span class="pil">${jeu.campagne ? "Niveau " + jeu.campagne.niveau + " · " + jeu.duree + " années" : jeu.duree + " années · " + jeu.joueurs.length + " joueurs"}</span>`}
      apres=${html`<div class=${"objectif " + cl(0)}><small>POUR GAGNER</small><b>${titre}</b><span>${detail}</span></div>`}>
      <${Quartier} ville=${c.lieu.ville} nuit=${jeu.nuit} hauteur=${250} /></${Scene}>
    <main class="panneau">
      ${jeu.campagne && jeu.campagne.etoiles && html`<div class="mission-depart"><small>TA MISSION · NIVEAU ${jeu.campagne.niveau}</small>
        <ol>${jeu.campagne.etoiles.map((t, i) => html`<li><span>${"★".repeat(i + 1)}</span>${t}</li>`)}</ol>
        ${jeu.b4 && html`<p>La valeur de ta boîte, c'est ta caisse moins tes dettes, plus une partie de ce que tu as investi.</p>`}</div>`}
      <div class=${cl(1)}><${PlaqueLieu} lieu=${c.lieu} />
        ${jeu.b4 ? html`<div class="sous" style="margin:2px 0 8px">4 zones, une par clientèle : les aisés, les étudiants, les familles et les touristes. Tu découvres le plan en choisissant ton local.</div>`
          : html`<div class="sous" style="margin:2px 0 8px">${c.lieu.desc}</div>
        <div class="jauges4">${c.lieu.jauges.slice(0, 4).map(([n, v]) => html`<div>${n}<${Points} n=${v} /></div>`)}</div>`}</div>
      ${!(jeu.campagne && jeu.campagne.tuto) && html`<div class=${"deux-cartes " + cl(2)}>
        <div><small style="color:#2A6FB0">RÈGLE DU QUARTIER</small><b>${c.regle.nom}</b><span>${c.regle.desc}</span></div>
        <div><small style="color:#A86A00">CLIMAT</small><b>${c.climat.nom}</b><span>${c.climat.desc}</span></div></div>
      <div class=${"carte-profil " + cl(3)}><${Portrait} />
        <div style="flex:1;min-width:0"><small>TON PROFIL</small><b>${m.profil.nom}</b><span>${m.profil.force}. ${m.profil.faiblesse}</span></div></div>`}
      ${jeu.b4 ? html`<div class=${"ligne-treso " + cl(4)}><${Coffre} /><span>Tu démarres avec <b>${euros(m.treso)}</b>${jeu.sansEmprunt ? " · pas d'emprunt possible dans ce niveau" : " · tu pourras emprunter à 7 % par an pour ouvrir plus grand"}</span></div>`
      : html`<div class=${"ligne-treso " + cl(4)}><${Coffre} /><span>Tu démarres avec <b>${euros(m.treso)}</b>${m.treso !== c.budget.montant ? html` (les autres : ${euros(c.budget.montant)})` : ""} · ta banque (${c.banque.nom}) te prête jusqu'à ${euros(m.pretMax)} à ${taux} %</span></div>`}
      <div class=${"noms " + cl(5)}>${jeu.joueurs.map((j) => html`<span style=${"background:" + COUL[+j.id % COUL.length]}>${j.id === m.id ? "Toi" : j.nom}${j.bot ? " · bot" : ""}</span>`)}</div>
      ${vu < 6 && html`<button type="button" class="passer" onClick=${(e) => { e.stopPropagation(); setVu(9); }}>Tout voir</button>`}
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${vu < 6} onClick=${suite}>Choisir mon commerce</button></div>
  </div>`;
}
// Le quartier tiré, comme une plaque de rue émaillée (bleue à Paris, chaque ville a sa couleur)
const ARRONDISSEMENTS = { "Le Marais": "4e ARRt", "Champs-Élysées": "8e ARRt", "Montmartre": "18e ARRt", "Châtelet-Les Halles": "1er ARRt", "Canal Saint-Martin": "10e ARRt", "Barbès": "18e ARRt" };
const PLAQUES = { paris: ["#1D3E7A", "#2E6B4F"], marseille: ["#0E6E8C", "#C8A24A"], nice: ["#1F6FB2", "#E3B04B"], lyon: ["#8C1D2C", "#3E3A36"], lille: ["#7A1F1F", "#C9A227"] };
function PlaqueLieu({ lieu }) {
  const [quartier, ville] = nomLieu(lieu).split(" · ");
  const [fond, cadre] = PLAQUES[lieu.ville] || PLAQUES.paris;
  const haut = ARRONDISSEMENTS[quartier] || (VILLES[lieu.ville] || "").toUpperCase();
  return html`<div class="plaque-lieu" style=${"--fond:" + fond + ";--cadre:" + cadre}>
    <div class="plaque"><small>${haut}</small><b>${quartier.toUpperCase()}</b></div>
    <span class="plaque-ville">${ville}</span></div>`;
}
const Portrait = () => html`<svg width="56" height="56" viewBox="0 0 58 58" aria-hidden="true" style="flex-shrink:0"><rect width="58" height="58" rx="12" fill="#F2B134" /><circle cx="29" cy="24" r="10" fill="#FFCDB2" /><path d="M12 54 q17 -20 34 0" fill="#FFF8EE" /><path d="M17 16 h24 v-6 h-24z" fill="#1E1B2E" /><rect x="13" y="16" width="32" height="3" fill="#1E1B2E" /></svg>`;
const Coffre = () => html`<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style="flex-shrink:0"><rect x="3" y="12" width="28" height="18" rx="4" fill="#2A9D8F" stroke="#1E1B2E" stroke-width="2.5" /><rect x="9" y="5" width="16" height="8" rx="2" fill="#FFF8EE" stroke="#1E1B2E" stroke-width="2.5" /><circle cx="17" cy="21" r="3" fill="#FFF8EE" /></svg>`;

function Secteur({ code, jeu }) {
  if (jeu.b4 && jeu.secteurs) return html`<${DebutPartie4} code=${code} jeu=${jeu} />`;
  const [vu, setVu] = useState(false);
  const [choix, setChoix] = useState(() => jeu.secteurs && jeu.secteurs.length === 1 ? jeu.secteurs[0].id : null);
  const [agir, occupe] = useAgir(code);
  const impose = jeu.secteurs && jeu.secteurs.length === 1;
  if (jeu.moi.secteur) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Choix secret" titre="Les autres choisissent" etape=${2} /><${Attente} jeu=${jeu} /></div>`;
  if (!vu) return html`<${Contexte} code=${code} jeu=${jeu} suite=${() => setVu(true)} />`;
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre=${impose ? "Imposé dans ce niveau" : "Choix secret · 1 sur 2"} titre=${impose ? html`Tu ouvres un <span>${jeu.secteurs[0].nom.toLowerCase()}</span>` : html`Qu'est-ce que tu <span>ouvres</span> ?`}
      sous=${jeu.b4 ? (impose ? "Dans ce niveau, ton commerce est fixé. " : "") + "Chaque commerce attire un peu plus une clientèle, et un peu moins une autre." : impose ? "Dans ce niveau, le secteur est fixé. Les autres ne le découvriront qu'à l'ouverture." : jeu.campagne && jeu.campagne.secteurs ? "Dans ce niveau, tu choisis parmi ces secteurs." : "Les autres ne le découvriront qu'à l'ouverture."} etape=${2} />
    <main class="contenu j-contenu">
      ${jeu.b4 && jeu.contexte && jeu.contexte.climat && html`<div class="j-quartier"><b>Dans ce quartier</b>
        <span class="lst">${[jeu.contexte.climat, jeu.contexte.regle].filter(Boolean).map((x) => html`<span class="l"><span class="ic" aria-hidden="true">${x.ic}</span><span>${x.nom}${(x.tags || []).length
          ? html`<small class="eff">${x.tags.map((t, i) => { const bas = /baisse|moins/.test(t.fleche || ""); return html`${i ? " · " : ""}<i class=${bas ? "neg" : "pos"}>${bas ? "↓" : "↑"} ${NOM_K[t.k] || t.k}</i> ${t.quand}`; })}</small>`
          : html`<small class="eff">${x.desc}</small>`}</span></span>`)}</span></div>`}
      <div class="j-grille">${jeu.secteurs.map((s) => html`<button type="button" class=${"j-choix" + (choix === s.id ? " sel" : "")} aria-pressed=${choix === s.id} onClick=${() => setChoix(s.id)}>
        <svg width="46" height="38" viewBox="-23 -19 46 38" aria-hidden="true"><rect x="-23" y="-19" width="46" height="38" rx="10" fill=${murDe(s.id)} /><${Glyphe} s=${s.id} /></svg>
        <b>${s.nom}</b>${!jeu.b4 && html`<span>${s.desc}</span><span class="min">${s.min} m² minimum</span>`}${jeu.b4 && s.clientele && html`<span class="j-clientele"><i class="pos">↑ ${s.clientele.plus}</i> <i class="neg">↓ ${s.clientele.moins}</i></span>`}</button>`)}</div>
      ${jeu.b4 && !impose && html`<p class="j-partage"><b>Doublons :</b> à deux sur le même commerce, bonus divisé par deux. À trois ou plus, plus de bonus.</p>`}
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${!choix || occupe} onClick=${() => agir("secteur", { secteur: choix })}>${impose ? "C'est parti" : "Valider mon secteur"}</button></div>
  </div>`;
}

// ---------------- Les locaux : la rue, puis les fiches qu'on fait glisser ----------------
// Couleur du prix selon ton budget
const couleurBudget = (jeu) => (l) => !l.compatible || l.pris ? "gris" : l.pdp <= jeu.moi.treso ? "vert" : l.pdp <= jeu.moi.treso + jeu.moi.pretMax ? "orange" : "gris";
function ChoixLocal({ jeu, locaux, choix, setChoix }) {
  const ref = useRef(null);
  const couleur = couleurBudget(jeu);
  const index = Math.max(0, locaux.findIndex((l) => l.id === choix));
  // glisser une fiche choisit le local ; toucher un immeuble fait glisser jusqu'à sa fiche
  const surDefile = () => { const el = ref.current; if (!el) return; const i = Math.round(el.scrollLeft / Math.max(1, el.firstElementChild.offsetWidth + 12)); const l = locaux[Math.min(locaux.length - 1, Math.max(0, i))]; if (l && l.id !== choix) setChoix(l.id); };
  const aller = (id) => { const i = locaux.findIndex((l) => l.id === id); const el = ref.current; if (el && i >= 0) el.scrollTo({ left: i * (el.firstElementChild.offsetWidth + 12), behavior: "smooth" }); setChoix(id); };
  useEffect(() => { if (choix === null && locaux.length) setChoix(locaux[0].id); }, []);
  const TEINTES = { vert: "#1E7A52", orange: "#C27C0E", gris: "#9C9384" };
  const libres = {}; for (const l of locaux) if (l.case !== undefined) { const c = couleur(l); libres[l.case] = { texte: kEuros(l.pdp), couleur: TEINTES[c], hors: c === "gris" }; }
  const choisi = locaux.find((l) => l.id === choix);
  const dessin = jeu.quartier && locaux.some((l) => l.case !== undefined)
    ? html`<div class="plan-cadre"><div class="plan-legende"><span style="color:#1E7A52">┅ dans ton budget</span><span style="color:#C27C0E">┅ avec un emprunt</span><span style="color:#9C9384">┅ trop cher</span></div>
        <${Plan} q=${jeu.quartier} moi=${jeu.moi.id} joueurs=${jeu.joueurs} couleur=${couleurJoueur} libres=${libres} zones=${jeu.zones} selection=${choisi ? choisi.case : null} bulle="TON CHOIX" onTouche=${(c) => { const l = locaux.find((x) => x.case === c); if (l) aller(l.id); }} /></div>`
    : html`<${RueLocaux} locaux=${locaux} choix=${choix} couleur=${couleur} onChoisir=${aller} />`;
  return html`${dessin}
    <div class="fiches" ref=${ref} onScroll=${surDefile}>${locaux.map((l) => { const c = couleur(l), emprunt = l.pdp > jeu.moi.treso && c === "orange";
      return html`<div class=${"fiche" + (c === "gris" ? " hors" : "")} role="group" aria-label=${l.rue}>
        <div class="h"><b>${l.rue}</b><span style="font-weight:700">${l.m2} m²</span></div>
        <div class="trois"><div><small>Pas-de-porte</small><b>${euros(l.pdp)}</b></div><div><small>Loyer</small><b>${euros(l.loyerMois)}/mois</b></div>
          <div><small>Passage</small><b class="passage">${"●".repeat(l.passage)}${"○".repeat(3 - l.passage)}</b></div></div>
        ${l.zone && html`<div class="fiche-zone" style=${"--z:" + ZONE_COUL[l.zone]}><b>Zone ${ZONE_NOM[l.zone]}</b> · +30 % d'attrait chez les ${ZONE_NOM[l.zone]}${(() => { const z = (jeu.zones || []).find((x) => x.k === l.zone); return z && z.taille ? (z.taille === "beaucoup" ? ", nombreux dans ce quartier" : ", rares dans ce quartier") : ""; })()}</div>`}
        ${(l.atout || l.defaut || emprunt || l.reve || c === "gris") && html`<div class="j-tags">${!l.compatible ? html`<span class="tag moins">Ne convient pas à ton secteur</span>` : l.pris ? html`<span class="tag moins">Déjà pris</span>` : c === "gris" ? html`<span class="tag moins">Au-dessus de ton budget</span>` : null}
          ${emprunt && html`<span class="tag emp">Emprunt nécessaire</span>`}${l.reve && html`<span class="tag reve">★ Le local de rêve</span>`}${l.atout && html`<span class="tag plus">+ ${l.atout}</span>`}${l.defaut && html`<span class="tag moins">− ${l.defaut}</span>`}</div>`}
      </div>`; })}</div>
    <div class="points-nav" role="img" aria-label=${"Local " + (index + 1) + " sur " + locaux.length}>${locaux.map((l, i) => html`<i class=${i === index ? "on" : ""}></i>`)}</div>`;
}
const ZONE_NOM = { aises: "aisés", familles: "familles", etudiants: "étudiants", touristes: "touristes" };
const ZONE_COUL = { aises: "#C98A00", familles: "#1E7A52", etudiants: "#3D7BD9", touristes: "#D4568C" };
const triParPrix = (locaux) => locaux.slice().sort((a, b) => b.pdp - a.pdp);
function Locaux({ code, jeu }) {
  const [choix, setChoix] = useState(null);
  const [agir, occupe] = useAgir(code);
  if (jeu.monChoix !== undefined && jeu.monChoix !== null) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Choix secret" titre="Les autres choisissent leur local" etape=${3} /><${Attente} jeu=${jeu} /></div>`;
  const locaux = triParPrix(jeu.locaux);
  const l = locaux.find((x) => x.id === choix);
  const ok = l && couleurBudget(jeu)(l) !== "gris";
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Choix secret · 2 sur 2" titre=${html`Choisis ton <span>local</span>`} sous="Seul dessus, il est à toi. À plusieurs, enchère en direct." />
    <main class="contenu j-contenu" style="padding-top:8px;gap:10px"><${ChoixLocal} jeu=${jeu} locaux=${locaux} choix=${choix} setChoix=${setChoix} /></main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${!ok || occupe} onClick=${() => agir("local", { local: choix })}>Je veux celui-là</button></div>
  </div>`;
}

// ---------------- Attribution et enchères en direct ----------------
export function Encheres({ code, jeu }) {
  const [agir, occupe] = useAgir(code);
  const nom = (id) => (jeu.joueurs.find((j) => j.id === id) || {}).nom;
  const jr = (id) => jeu.joueurs.find((j) => j.id === id);
  const e = jeu.phase === "enchere" || jeu.phase === "enchereLocal" ? jeu.enchere : null;
  const dernier = jeu.enchere && jeu.enchere.journal.at(-1);
  const cle = jeu.enchere ? jeu.enchere.local + "-" + jeu.enchere.journal.length + "-" + (dernier ? dernier.t : "") : "";
  useEffect(() => { if (!dernier) return; if (dernier.t === "monte") jouer("mise"); if (dernier.t === "gagne") jouer("adjuge"); }, [cle]);
  const lignes = html`<div class="j-liste">${jeu.locaux.filter((l) => l.choisiPar && l.choisiPar.length).map((l) => {
    const conflit = l.choisiPar.length > 1 && l.attribueA === undefined;
    return html`<div class=${"j-attrib" + (conflit ? " conflit" : "")}><div><b>${l.rue}</b><div class="de">${l.m2} m² · ${euros(l.pdp)}</div></div>
      <div class="qui">${(l.attribueA !== undefined ? [l.attribueA] : l.choisiPar).map((id) => html`<${Pastille} j=${jr(id)} petit />`)}
        ${l.attribueA !== undefined ? html`<span class="badge ok">${nom(l.attribueA)}</span>` : conflit ? html`<span class="badge">Enchère</span>` : null}</div></div>`; })}</div>`;
  if (!e) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Attribution des locaux" titre=${html`Qui a pris <span>quoi</span> ?`} sous="Les secteurs restent secrets jusqu'à la fin." etape=${3} chrono=${false} />
    <main class="contenu j-contenu">${jeu.auto && html`<div class="j-auto">⏱ Temps écoulé : le jeu a choisi pour toi le local le moins cher adapté à ton secteur.</div>`}${lignes}
    ${jeu.enchere && jeu.enchere.finie && html`<div class="j-auto">Dernière enchère : <b>${nom(jeu.enchere.leader)}</b> l'emporte à ${euros(jeu.enchere.prix)}.</div>`}</main></div>`;
  const l = e.annee ? e.fiche : jeu.locaux.find((x) => x.id === e.local);
  const moi = jeu.moi.id, dedans = e.actifs.includes(moi);
  const prochain = e.leader === null ? e.prix : e.prix + e.pas;
  const emprunt = Math.max(0, prochain - e.treso);
  const derniere = (id) => { const x = e.journal.slice().reverse().find((y) => y.id === id && y.t === "monte"); return x ? x.prix : null; };
  const spectateurs = jeu.joueurs.filter((j) => !e.part.includes(j.id)).map((j) => j.id === moi ? "Toi" : j.nom);
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} chrono=${false} pilules=${html`<span class="pil">${e.annee ? "Enchère · année " + (jeu.annee + 1) : "Enchère"}</span><span class="pil clair">${l.rue} · ${l.m2} m²</span>`}>
      <${RueEnchere} joueurs=${e.part.map((id) => ({ id, nom: id === moi ? "Toi" : nom(id), couleur: COUL[+id % COUL.length], mise: derniere(id), mene: e.leader === id, sorti: !e.actifs.includes(id) }))} /></${Scene}>
    <main class="panneau">
      <div class="ench-prix"><${Anneau} jeu=${jeu} fin=${e.fin} />
        <div><span>${e.leader === null ? "Personne n'a encore misé" : (e.leader === moi ? "Tu mènes à" : nom(e.leader) + " mène à")}</span><b>${euros(e.prix)}</b></div></div>
      ${dedans && html`<div class="ench-budget">Ta caisse : <b>${euros(e.treso)}</b>. ${prochain > e.plafond ? html`Tu as atteint ton plafond de ${euros(e.plafond)}.` : emprunt > 0 ? html`Au-delà, la banque te prête le reste : miser ${euros(prochain)}, c'est <b class="emp">${euros(emprunt)} d'emprunt</b>.` : html`Tu peux miser jusqu'à ${euros(e.plafond)} avec l'aide de la banque.`}</div>`}
      ${!dedans && html`<div class="ench-budget">Tu regardes l'enchère.${e.part.includes(moi) ? " Tu as lâché." : ""}</div>`}
    </main>
    <div class="pied">${dedans && html`<div class="j-deux ench-boutons"><button class="btn btn-contour" type="button" disabled=${occupe} onClick=${() => agir("lacher")}>Je lâche</button>
        <button class="btn btn-plein" type="button" disabled=${occupe || e.leader === moi || prochain > e.plafond} onClick=${() => agir("monter")}>${e.leader === moi ? "Tu mènes" : "Je monte à " + euros(prochain)}</button></div>`}
      ${spectateurs.length > 0 && html`<p class="ench-public">${spectateurs.join(" et ")} ${spectateurs.length > 1 ? "regardent" : "regarde"} l'enchère en direct</p>`}</div>
  </div>`;
}
// Le compte à rebours en anneau : chaque mise relance les secondes
function Anneau({ jeu, fin }) {
  const decalage = useMemo(() => jeu.maintenant - Date.now(), [jeu.maintenant]);
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 100); return () => clearInterval(t); }, []);
  const reste = Math.max(0, fin - (Date.now() + decalage)), part = Math.min(1, reste / 6000), r = 34, c = 2 * Math.PI * r;
  return html`<svg width="84" height="84" viewBox="0 0 84 84" role="timer" aria-label=${Math.ceil(reste / 1000) + " secondes"}><circle cx="42" cy="42" r=${r} fill="none" stroke="#E8DED0" stroke-width="10" />
    <circle cx="42" cy="42" r=${r} fill="none" stroke="#C8553D" stroke-width="10" stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${c * (1 - part)} transform="rotate(-90 42 42)" />
    <text x="42" y="51" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="26" fill="#1E1B2E">${Math.ceil(reste / 1000)}</text></svg>`;
}
function Minuteur({ jeu, fin }) {
  const decalage = useMemo(() => jeu.maintenant - Date.now(), [jeu.maintenant]);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const reste = Math.max(0, fin - (Date.now() + decalage));
    el.style.transition = "none"; el.style.transform = `scaleX(${Math.min(1, reste / 6000)})`;
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = `transform ${reste}ms linear`; el.style.transform = "scaleX(0)"; }));
  }, [fin]);
  return html`<div class="j-minuteur"><i ref=${ref}></i></div>`;
}

function Repli({ code, jeu }) {
  const [choix, setChoix] = useState(null);
  const [agir, occupe] = useAgir(code);
  if (jeu.moi.local || !jeu.perdants.includes(jeu.moi.id)) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Repli" titre="Les perdants choisissent un autre local" etape=${3} /><${Attente} jeu=${jeu} texte="En attente des joueurs sans local" /></div>`;
  const locaux = triParPrix(jeu.locaux.filter((l) => !l.pris));
  const l = locaux.find((x) => x.id === choix);
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Repli" titre=${html`Il te faut un <span>autre local</span>`} sous="Il reste ces locaux, au prix affiché. Premier arrivé, premier servi." />
    <main class="contenu j-contenu" style="padding-top:8px;gap:10px"><${ChoixLocal} jeu=${jeu} locaux=${locaux} choix=${choix} setChoix=${setChoix} /></main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${!l || occupe} onClick=${() => agir("repli", { local: choix })}>Prendre ce local</button></div>
  </div>`;
}

// ---------------- Révélation ----------------
function Revelation({ code, jeu }) {
  const [agir, occupe] = useAgir(code);
  const moiPret = jeu.joueurs.find((j) => j.id === jeu.moi.id).pret;
  const ordre = jeu.joueurs.filter((j) => j.id === jeu.moi.id).concat(jeu.joueurs.filter((j) => j.id !== jeu.moi.id));
  const rue = ordre.map((j) => ({ nom: j.nom, secteur: j.secteur, enseigne: j.id === jeu.moi.id ? "Toi" : j.nom, m2: j.local ? j.local.m2 : 60, moi: j.id === jeu.moi.id }));
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} nuit=${jeu.nuit} pilules=${html`<span class="pil">Ouverture</span><span class="pil clair">${nomLieu(jeu.contexte.lieu)}</span>`}>
      <${RueJoueurs} joueurs=${rue} nuit=${jeu.nuit} hauteur=${330} /></${Scene}>
    <main class="panneau">
      <h2 class="gros">Qui a ouvert quoi</h2>
      ${ordre.map((j, k) => html`<div class=${"qui-ouvre apparait" + (j.id === jeu.moi.id ? " moi" : "")} style=${"animation-delay:" + k * .45 + "s"}>
        <${Pastille} j=${j} /><div><b>${j.id === jeu.moi.id ? "Toi" : j.nom} · ${NOMS_SECTEURS[j.secteur] || ""}</b><small>${j.local ? j.local.rue + " · " + j.local.m2 + " m²" : ""} · ${j.profil}</small>${j.zone && html`<span class="zone-pilule" style=${"background:" + ZONE_COUL[j.zone]}>Zone ${ZONE_NOM[j.zone]}${(() => { const z = (jeu.zones || []).find((x) => x.k === j.zone); return z && z.taille ? (z.taille === "beaucoup" ? " · nombreux" : " · rares") : ""; })()}</span>`}</div>
        <div class="paye">payé<b>${euros(j.paye || 0)}</b></div></div>`)}
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : "Monter mon commerce"}</button></div>
  </div>`;
}

// ---------------- Création du commerce ----------------
const NOMS_GAMMES = { entree: "Petit prix", milieu: "Classique", premium: "Chic" };
export function estimer(est, gamme, prix, salaries) {
  const g = est.gammes[gamme];
  let p = g.points[0];
  for (const x of g.points) if (x.prix <= prix + 1e-9) p = x;
  let equipe = salaries * g.parSalarie;
  // bêta 2 : au-delà de 85 % de la salle, chaque salarié en plus sert moitié moins
  if (est.serre && equipe > est.serre * g.capaciteLocal) equipe = est.serre * g.capaciteLocal + (equipe - est.serre * g.capaciteLocal) * .5;
  const cap = Math.min(equipe, g.capaciteLocal), a = est.saison || 0;
  return { min: p.min, max: p.max, capacite: Math.round(cap), saison: a,
    haute: [Math.round(p.min * (1 + a)), Math.round(p.max * (1 + a))], basse: [Math.round(p.min * (1 - a)), Math.round(p.max * (1 - a))], serre: est.serre ? Math.round(est.serre * g.capaciteLocal) : null };
}
// Équipe conseillée : de quoi servir la demande moyenne, sans dépasser le seuil de salle serrée
export function equipeConseillee(est, gamme, prix) {
  const g = est.gammes[gamme], e = estimer(est, gamme, prix, 1), dem = (e.min + e.max) / 2;
  const cible = Math.min(dem, est.serre ? est.serre * g.capaciteLocal : g.capaciteLocal);
  return Math.max(1, Math.min(est.maxSalaries, Math.ceil(cible / Math.max(.1, g.parSalarie))));
}
// Résultat estimé de l'année (boutique principale) : une fourchette, d'après l'étude de marché et les coûts connus
export function resultatEstime(est, gamme, prix, salaries) {
  const c = est.charges; if (!c) return null;
  const e = estimer(est, gamme, prix, salaries), a = est.saison || 0;
  const res = (d) => { const clients = .5 * Math.min(d * (1 + a), e.capacite) + .5 * Math.min(d * (1 - a), e.capacite);
    const ca = clients * prix * est.jours; let r = ca * (1 - c.achats[gamme]) - salaries * c.salaire - c.fixes; if (r > 0) r *= 1 - c.impot; return { r, ca }; };
  const bas = res(e.min), haut = res(e.max);
  const pourquoi = salaries * c.salaire > haut.ca * .5 ? "tes salaires mangent plus de la moitié de tes ventes : trop d'équipe pour la demande"
    : e.capacite < e.min * .85 ? "ton équipe est trop petite pour la demande : tu refuses des clients" : "tes ventes ne couvrent pas ton loyer et tes frais : essaie une autre gamme ou un autre prix";
  return { min: Math.round(bas.r / 1000) * 1000, max: Math.round(haut.r / 1000) * 1000, pourquoi };
}
// Pas de chiffre (le résultat reste une inconnue) : seulement une alerte quand les réglages font clairement perdre de l'argent
export const ResultatEstime = ({ r }) => r && r.max < 0 && html`<div class="res-estime perte"><small>⚠️ Attention : avec ces réglages, tu risques de perdre de l'argent. ${r.pourquoi.charAt(0).toUpperCase() + r.pourquoi.slice(1)}.</small></div>`;
// Jauge de remplissage : verte quand c'est bien rempli sans refuser de monde
export const Jauge = ({ x }) => html`<span class=${"j-jauge" + (x >= .97 ? " plein" : x < .6 ? " vide" : "")} role="img" aria-label=${"Rempli à " + Math.round(x * 100) + " %"}><i style=${"width:" + Math.round(Math.min(1, x) * 100) + "%"}></i></span>`;
export const Points = ({ n }) => html`<span class="j-points" aria-label=${n + " sur 5"}>${[1, 2, 3, 4, 5].map((k) => html`<i class=${k <= n ? "on" : ""}></i>`)}</span>`;
const IDEES = { restaurant: ["Le Petit Gueuleton", "Chez Nous Deux", "Bistrot du Coin"], boulangerie: ["Au Pain Doré", "La Mie Câline", "Le Fournil"], bar: ["Le Comptoir", "Happy Hour", "Le Dernier Verre"], coiffeur: ["Tif'Annie", "Hair Force One", "Coupe du Monde"], vetements: ["Fil Rouge", "Le Dressing", "Sape Comme Jamais"], sport: ["Muscle Factory", "Fit & Furious", "Body Atelier"], boite: ["Le Nuage", "Club Insomnie", "Le Sous-Sol"], bateaux: ["Cap Évasion", "Marin d'Eau Douce"], casino: ["Le Grand Jeu", "Le Tapis Vert"], tacos: ["Tacos Factory", "Gratiné Gang"], brasserie: ["La Mousse du Nord", "Houblon & Ch'ti"] };
// Ce que la salle donnerait avec ces réglages : utile au dessin (clients dedans, file dehors)
export function ambianceSalle(e, capaciteLocal) {
  const demande = (e.min + e.max) / 2, servis = Math.min(demande, e.capacite);
  return { remplissage: servis / Math.max(1, capaciteLocal), file: demande > e.capacite * 1.05 ? Math.min(6, Math.ceil((demande - e.capacite) / Math.max(1, e.capacite) * 8)) : 0 };
}
const GAMMES_TXT = { entree: ["€", "Petit prix", "beaucoup de monde, petite marge", "#2A9D8F"], milieu: ["€€", "Classique", "le juste milieu", "#B07A00"], premium: ["€€€", "Chic", "moins de monde, grosse marge", "#C8553D"] };
const prixTxt = (n) => n >= 100 ? euros(n) : String(Math.round(n * 100) / 100).replace(".", ",") + " €";
function Creation({ code, jeu }) {
  const est = jeu.estimations, s = jeu.moi.secteur;
  const g0 = est.gammes.milieu ? "milieu" : Object.keys(est.gammes)[0], e0 = est.gammes[g0];
  const [f, setF] = useState(() => ({ enseigne: (IDEES[s] || ["Mon commerce"])[0], gamme: g0, prix: Math.round((e0.bande[0] + e0.bande[1]) / 2 / e0.pas) * e0.pas, salaries: equipeConseillee(est, g0, Math.round((e0.bande[0] + e0.bande[1]) / 2 / e0.pas) * e0.pas), emprunt: 0 }));
  const [emprunt, voirEmprunt] = useState(false);
  const [agir, occupe] = useAgir(code);
  if (jeu.maCreation) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Création" titre=${jeu.maCreation.enseigne} /><${Attente} jeu=${jeu} /></div>`;
  const g = est.gammes[f.gamme], e = estimer(est, f.gamme, f.prix, f.salaries);
  const salle = ambianceSalle(e, g.capaciteLocal);
  const maj = (k, x) => setF((o) => ({ ...o, [k]: x }));
  // changer de gamme change la demande : on recale l'équipe conseillée
  const choisirGamme = (gm) => { const b = est.gammes[gm].bande, px = Math.round((b[0] + b[1]) / 2 / est.gammes[gm].pas) * est.gammes[gm].pas; setF((o) => ({ ...o, gamme: gm, prix: px, salaries: equipeConseillee(est, gm, px) })); };
  const pas = (sens) => maj("prix", Math.min(g.bande[1], Math.max(g.bande[0], Math.round((f.prix + sens * g.pas) * 100) / 100)));
  return html`<div class="ecran">
    <${Scene} jeu=${jeu} nuit=${jeu.nuit} pilules=${html`<span class="pil">${NOMS_SECTEURS[s] || ""} · ${jeu.moi.local.m2} m²</span>`}>
      <${Vitrine} secteur=${s} gamme=${f.gamme} enseigne=${f.enseigne} salaries=${f.salaries} m2=${jeu.moi.local.m2} nuit=${jeu.nuit} remplissage=${salle.remplissage} file=${salle.file} hauteur=${250} /></${Scene}>
    <main class="panneau">
      <label style="display:flex;flex-direction:column;gap:6px"><span class="etiq">TON ENSEIGNE</span>
        <span class="enseigne-champ"><input type="text" maxlength="30" value=${f.enseigne} onInput=${(ev) => maj("enseigne", ev.target.value)} aria-label="Nom de ton commerce" />
          <button type="button" aria-label="Une idée de nom" onClick=${() => { const l = IDEES[s] || []; maj("enseigne", l[(l.indexOf(f.enseigne) + 1) % l.length] || f.enseigne); }}>💡</button></span></label>
      ${Object.keys(est.gammes).length > 1 && html`<div><div class="etiq" style="margin-bottom:6px">TA GAMME</div>
        <div class="gammes">${Object.keys(est.gammes).map((gm) => { const [sym, nom, txt, c] = GAMMES_TXT[gm]; return html`<button type="button" aria-pressed=${f.gamme === gm} onClick=${() => choisirGamme(gm)}>
          <span class="sym" style=${"color:" + c}>${sym}</span><b>${nom}</b><span>${prixTxt(est.gammes[gm].bande[0])} à ${prixTxt(est.gammes[gm].bande[1])}<br />${txt}</span></button>`; })}</div></div>`}
      <div class="duo">
        <div class="reglette"><span class="etiq">PRIX · ${est.unite.toUpperCase()}</span>
          <span class="ligne"><button type="button" aria-label="Moins cher" disabled=${f.prix <= g.bande[0]} onClick=${() => pas(-1)}>−</button><b>${prixTxt(f.prix)}</b><button type="button" class="plus" aria-label="Plus cher" disabled=${f.prix >= g.bande[1]} onClick=${() => pas(1)}>+</button></span>
          <input type="range" min=${g.bande[0]} max=${g.bande[1]} step=${g.pas} value=${f.prix} onInput=${(ev) => maj("prix", +ev.target.value)} aria-label="Prix" />
          <span>${e.saison ? html`haute saison ${e.haute[0]} à ${e.haute[1]}, basse saison ${e.basse[0]} à ${e.basse[1]} ${est.clients} intéressés` : html`entre ${e.min} et ${e.max} ${est.clients} intéressés`} · étude ${est.precision}</span></div>
        <div class="reglette"><span class="etiq">TON ÉQUIPE</span>
          <span class="ligne"><button type="button" aria-label="Un salarié de moins" disabled=${f.salaries <= 1} onClick=${() => maj("salaries", f.salaries - 1)}>−</button><b>${f.salaries}</b><button type="button" class="plus" aria-label="Un salarié de plus" disabled=${f.salaries >= est.maxSalaries} onClick=${() => maj("salaries", f.salaries + 1)}>+</button></span>
          <span>servent environ ${e.capacite} ${est.clients} (ton local : ${g.capaciteLocal}${e.serre ? ", serré au-delà de " + e.serre : ""})<br />${euros(f.salaries * est.salaire)} de salaires par an</span></div>
      </div>
      <${ResultatEstime} r=${resultatEstime(est, f.gamme, f.prix, f.salaries)} />
      <div style="font-size:13px;color:var(--encre-2);text-align:center">Trésorerie : <b style="color:var(--encre)">${euros(jeu.moi.treso)}</b>${jeu.moi.dette ? " · dette " + euros(jeu.moi.dette) : ""} · emprunt en plus : <button type="button" class="passer" style="min-height:0;padding:0" onClick=${() => voirEmprunt(!emprunt)}>${f.emprunt ? euros(f.emprunt) : "aucun"}</button></div>
      ${emprunt && html`<div class="reglette"><span class="etiq">EMPRUNT EN PLUS · ${euros(f.emprunt)} sur ${euros(jeu.moi.pretMax)}</span>
        <input type="range" min="0" max=${Math.floor(jeu.moi.pretMax / 5000) * 5000} step="5000" value=${f.emprunt} onInput=${(ev) => maj("emprunt", +ev.target.value)} aria-label="Emprunt" /></div>`}
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${occupe || !f.enseigne.trim()} onClick=${() => agir("creation", f)}>Ouvrir mon commerce</button></div>
  </div>`;
}
