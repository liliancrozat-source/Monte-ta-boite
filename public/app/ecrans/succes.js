// Succès : la médaille, la section du profil, la feuille avec tout, et le bandeau de fin de partie.
import { useState, useEffect } from "preact/hooks";
import { html } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";

const INK = "#1E1B2E";
export const FAMILLES = {
  debut: ["Débuts", "#E0A526", "#FBEBC4"],
  gestion: ["Gestion", "#2A9D8F", "#D6F0EC"],
  coups: ["Coups bas", "#6D597A", "#E8DFF0"],
  classe: ["Classé et amis", "#C8553D", "#F8DDD5"],
  campagne: ["Campagne", "#3D5A80", "#DCE6F2"],
};
// un pictogramme par famille, dessiné dans un carré de 24
const PICTO = {
  debut: html`<path d="M8 19 V5 M8 5 h9 l-2 3 l2 3 h-9" fill="none" stroke=${INK} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`,
  gestion: html`<circle cx="12" cy="12" r="7" fill="none" stroke=${INK} stroke-width="2" /><path d="M14.5 9.2 a3.4 3.4 0 1 0 0 5.6 M8 11 h5 M8 13 h5" fill="none" stroke=${INK} stroke-width="1.7" stroke-linecap="round" />`,
  coups: html`<path d="M4 9 q8 -4 16 0 q0 7 -8 8 q-8 -1 -8 -8z" fill="none" stroke=${INK} stroke-width="2" stroke-linejoin="round" /><circle cx="9" cy="11" r="1.6" fill=${INK} /><circle cx="15" cy="11" r="1.6" fill=${INK} />`,
  classe: html`<path d="M7 5 h10 v4 a5 5 0 0 1 -10 0z M12 14 v3 M8.5 19 h7 M7 6 h-2.5 a2.5 2.5 0 0 0 2.6 3.4 M17 6 h2.5 a2.5 2.5 0 0 1 -2.6 3.4" fill="none" stroke=${INK} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`,
  campagne: html`<path d="M12 4 l2.4 5 l5.4 .6 l-4 3.7 l1.1 5.3 l-4.9 -2.8 l-4.9 2.8 l1.1 -5.3 l-4 -3.7 l5.4 -.6z" fill="none" stroke=${INK} stroke-width="1.9" stroke-linejoin="round" />`,
};
export function Medaille({ s, taille = 52 }) {
  const [, c, clair] = FAMILLES[s.famille] || FAMILLES.debut;
  const on = s.obtenu;
  return html`<svg class=${"medaille" + (on ? "" : " eteinte")} width=${taille} height=${taille} viewBox="0 0 52 52" aria-hidden="true">
    <circle cx="27" cy="28" r="22" fill=${INK} />
    <circle class="m-out" cx="25" cy="25" r="22" fill=${on ? c : "#E2D8C6"} stroke=${INK} stroke-width="2.5" />
    <circle class="m-in" cx="25" cy="25" r="15.5" fill=${on ? clair : "#F3EBDD"} stroke=${INK} stroke-width="2" style=${on ? "--m-sombre:" + c + "33" : ""} />
    <g class="m-pic" transform="translate(13 13)" opacity=${on ? 1 : .35}>${PICTO[s.famille]}</g>
    ${s.palier && html`<g class="m-pal" transform="translate(39 39)"><circle r="8" fill=${on ? "#FFF8EE" : "#F3EBDD"} stroke=${INK} stroke-width="2" /><text y="3.6" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="10.5" fill=${INK}>${s.palier}</text></g>`}
  </svg>`;
}
const nombre = (n) => Math.round(n).toLocaleString("fr-FR");
const Ligne = ({ s }) => html`<div class=${"succes-l" + (s.obtenu ? " on" : "")}><${Medaille} s=${s} taille=${48} />
  <div style="flex:1;min-width:0"><b>${s.nom}</b><span>${s.desc}</span>
    ${s.obtenu ? html`<small class="obt">Obtenu le ${new Date(s.le).toLocaleDateString("fr-FR")}</small>`
      : s.cible > 1 ? html`<div class="succes-prog"><i style=${"width:" + Math.round(s.progres * 100) + "%"}></i></div><small>${nombre(s.valeur)} / ${nombre(s.cible)}</small>` : null}</div></div>`;

function FeuilleSucces({ liste, fermer }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const n = liste.filter((s) => s.obtenu).length;
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Succès"><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Succès · ${n} / ${liste.length}</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      ${Object.entries(FAMILLES).map(([f, [nom]]) => { const l = liste.filter((s) => s.famille === f); return html`<div class="etiq" style="margin:12px 0 6px">${nom.toUpperCase()} · ${l.filter((s) => s.obtenu).length} / ${l.length}</div>
        <div class="succes-liste">${l.map((s) => html`<${Ligne} s=${s} />`)}</div>`; })}
    </div>`;
}

// Section du profil : les 4 plus récents obtenus, puis les plus proches d'être obtenus
export function SectionSucces() {
  const [d, setD] = useState(() => enCache("succes"));
  const [tout, setTout] = useState(false);
  useEffect(() => { api("/moi/succes").then((r) => setD(mettreEnCache("succes", r))).catch(() => {}); }, []);
  if (!d) return null;
  const l = d.succes, n = l.filter((s) => s.obtenu).length;
  const vitrine = l.filter((s) => s.obtenu).sort((a, b) => new Date(b.le) - new Date(a.le)).slice(0, 4)
    .concat(l.filter((s) => !s.obtenu).sort((a, b) => b.progres - a.progres)).slice(0, 4);
  return html`<div class="titre-section"><span class="etiq">SUCCÈS · ${n} / ${l.length}</span><button type="button" class="lien-mod" onClick=${() => setTout(true)}>Tout voir</button></div>
    <div class="succes-etagere"><div class="succes-vitrine">${vitrine.map((s) => html`<button type="button" class=${"succes-case" + (s.obtenu ? " on" : "")} onClick=${() => setTout(true)} aria-label=${s.nom + (s.obtenu ? ", obtenu" : ", pas encore obtenu")}>
      <${Medaille} s=${s} taille=${50} /><b>${s.nom}</b>${!s.obtenu && s.cible > 1 ? html`<div class="succes-prog"><i style=${"width:" + Math.round(s.progres * 100) + "%"}></i></div>` : null}</button>`)}</div><div class="succes-planche"></div></div>
    ${tout && html`<${FeuilleSucces} liste=${l} fermer=${() => setTout(false)} />`}`;
}

// Bandeau de fin de partie
export const BandeauSucces = ({ liste }) => liste && liste.length ? html`<div class="succes-bandeau" role="status">
  ${liste.map((s, k) => html`<div class="sb" style=${"animation-delay:" + (1 + k * .4) + "s"}><${Medaille} s=${{ ...s, obtenu: true }} taille=${44} />
    <div><small>SUCCÈS DÉBLOQUÉ</small><b>${s.nom}</b><span>${s.desc}</span></div></div>`)}</div>` : null;
