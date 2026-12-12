// Morceaux d'interface réutilisés sur tous les écrans.
import { h } from "preact";
import htm from "htm";
import { useState as useStateLocal, useEffect as useEffetLocal, useRef as useRefLocal } from "preact/hooks";
export const html = htm.bind(h);

export const COULEURS = ["#D64550", "#2E86AB", "#E3B04B", "#1F8A57", "#7B4FBF", "#E07A2E", "#3A506B", "#C2185B"];

// ---------- Icônes (traits, couleur du texte) ----------
const TRACES = {
  accueil: html`<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>`,
  parties: html`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5"/>`,
  profil: html`<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>`,
  regles: html`<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 8h6M8 12h6"/>`,
  retour: html`<path d="M15 18l-6-6 6-6"/>`,
  cadenas: html`<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  sortie: html`<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>`,
  partager: html`<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14"/>`,
  lieu: html`<path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>`,
  bot: html`<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6"/>`,
  croix: html`<path d="M18 6L6 18M6 6l12 12"/>`,
  fleche: html`<path d="M9 18l6-6-6-6"/>`
};
export function Icone({ nom, taille = 22 }) {
  return html`<svg width=${taille} height=${taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACES[nom]}</svg>`;
}

// ---------- Bandeau des cours (décor : variations du jour, les mêmes pour tout le monde) ----------
const QUARTIERS = ["LE MARAIS", "MONTMARTRE", "CHÂTELET", "CANAL SAINT-MARTIN", "CHAMPS-ÉLYSÉES", "BARBÈS"];
function cours() {
  const jour = Math.floor(Date.now() / 864e5);
  return QUARTIERS.map((q, i) => {
    const x = Math.sin((jour + 1) * (i + 3) * 12.9898) * 43758.5453;
    const v = Math.round(((x - Math.floor(x)) * 6 - 2.5) * 10) / 10;
    return { q, v };
  });
}
export function Bandeau() {
  const liste = cours();
  const ligne = liste.map(({ q, v }) => html`<span>${q} <b class=${v >= 0 ? "monte" : "baisse"}>${v >= 0 ? "▲ +" : "▼ −"}${Math.abs(v).toLocaleString("fr-FR", { minimumFractionDigits: 1 })} %</b></span>`);
  return html`<div class="bandeau" aria-hidden="true"><div class="bandeau-piste">${ligne}${ligne}</div></div>`;
}

export function Rue() {
  const b = (flex, haut, c, porte) => html`<div class="boutique" style=${`flex:${flex};height:${haut}px;--c:${c}`}><i></i><u style=${`height:${porte}px`}></u></div>`;
  return html`<div class="rue" aria-hidden="true">${b(1, 62, "var(--or)", 22)}${b(1.3, 78, "var(--vert-vif)", 30)}${b(1, 56, "var(--rouge-vif)", 20)}</div>`;
}

export function Avatar({ joueur, taille = 44, anneau }) {
  if (joueur && joueur.photoV) return html`<img class="avatar photo" src=${"/api/photo/" + joueur.id + "?v=" + joueur.photoV} alt="" width=${taille} height=${taille} style=${`width:${taille}px;height:${taille}px${anneau ? ";box-shadow:0 0 0 3px var(--or)" : ""}`} />`;
  const c = COULEURS[(joueur && joueur.couleur) % COULEURS.length] || COULEURS[0];
  const lettre = joueur ? joueur.pseudo.charAt(0).toUpperCase() : "?";
  return html`<span class="avatar" aria-hidden="true" style=${`width:${taille}px;height:${taille}px;font-size:${Math.round(taille * 0.4)}px;background:${c};color:${c === "#E3B04B" ? "#14213D" : "#fff"}${anneau ? ";box-shadow:0 0 0 3px var(--or)" : ""}`}>${lettre}</span>`;
}

// En-tête simple des écrans secondaires : bouton retour (facultatif), surtitre, titre.
export function EnteteSimple({ surtitre, titre, retour, droite }) {
  return html`<header class="entete simple">
    <div class="haut">
      ${retour && html`<a class="icone-btn" href=${retour} aria-label="Retour"><${Icone} nom="retour" taille=${20} /></a>`}
      <div style="flex:1;min-width:0"><div class="surtitre">${surtitre}</div><h1 class="titre-ecran">${titre}</h1></div>
      ${droite}
    </div>
  </header>`;
}

// La barre du bas : Jouer, Campagne, Classement, Profil
const ONGLETS = [
  ["accueil", "Jouer", (c) => html`<path d="M7 5 l12 7 l-12 7z" fill=${c} />`],
  ["campagne", "Campagne", (c) => html`<path d="M4 18 q4 -8 8 -4 t8 -6" fill="none" stroke=${c} stroke-width="2.4" stroke-linecap="round" /><circle cx="4" cy="18" r="2.4" fill=${c} /><circle cx="12" cy="14" r="2.4" fill=${c} /><path d="M18 3 l1.2 2.5 l2.7 .4 l-2 1.9 l.5 2.7 l-2.4 -1.3 l-2.4 1.3 l.5 -2.7 l-2 -1.9 l2.7 -.4z" fill=${c} />`],
  ["classement", "Classement", (c) => html`<rect x="3" y="12" width="5" height="8" rx="1" fill=${c} /><rect x="9.5" y="6" width="5" height="14" rx="1" fill=${c} /><rect x="16" y="9" width="5" height="11" rx="1" fill=${c} />`],
  ["profil", "Profil", (c) => html`<circle cx="12" cy="8" r="4" fill="none" stroke=${c} stroke-width="2.2" /><path d="M4 21 q8 -10 16 0" fill="none" stroke=${c} stroke-width="2.2" />`],
];
// la pastille de l'onglet actif glisse depuis l'onglet qu'on vient de quitter
let ongletAvant = -1;
function Curseur({ i }) {
  const ref = useRefLocal(null);
  useEffetLocal(() => {
    const el = ref.current, de = ongletAvant; ongletAvant = i;
    if (!el || de < 0 || de === i || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.transition = "none"; el.style.transform = `translateX(${de * 100}%)`; void el.offsetWidth;
    el.style.transition = ""; el.style.transform = `translateX(${i * 100}%)`;
  }, [i]);
  return i < 0 ? null : html`<span class="barre-curseur" ref=${ref} style=${`transform:translateX(${i * 100}%)`} aria-hidden="true"><i></i></span>`;
}
export function Barre({ actif }) {
  const i = ONGLETS.findIndex((o) => o[0] === actif);
  return html`<nav class="barre" aria-label="Navigation"><${Curseur} i=${i} />${ONGLETS.map(([cle, texte, ic]) => html`<a href=${"#/" + cle} aria-current=${actif === cle ? "page" : undefined}>
    <span class="ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">${ic(actif === cle ? "#C8553D" : "#8E889A")}</svg></span>${texte}</a>`)}</nav>`;
}

// Petit message temporaire en bas de l'écran.
let afficherToast = null;
export function Toast() {
  const [msg, setMsg] = useStateLocal(null);
  afficherToast = setMsg;
  if (!msg) return null;
  return html`<div class="toast" role="status">${msg}</div>`;
}
let minuteur = null;
export function toast(m) { if (!afficherToast) return; afficherToast(m); clearTimeout(minuteur); minuteur = setTimeout(() => afficherToast(null), 2600); }


// Chargement : des blocs gris qui scintillent à la place du texte « Chargement… »
export const Squelette = ({ n = 3, haut = 64 }) => html`<div class="squelette" aria-busy="true" aria-label="Chargement">${Array.from({ length: n }, (_, i) => html`<i style=${"height:" + haut + "px;animation-delay:" + i * .12 + "s"}></i>`)}</div>`;
