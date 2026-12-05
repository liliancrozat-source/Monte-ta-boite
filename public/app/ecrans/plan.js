// Bêta 2 : le plan du quartier, dessiné à partir de la vue envoyée par le serveur (v.quartier).
// Boutiques des joueurs à leur couleur, avec la silhouette de leur niveau ; commerces du quartier en gris ;
// locaux libres en pointillés ; square, métro, et du monde autour (plus de passage).
import { html } from "../composants.js";
import { Glyphe, murDe } from "./vitrine.js";

const ENCRE = "#1E1B2E", OR = "#F2B134", BRIQUE = "#C8553D";
const GENS = ["#E07A5F", "#3D5A80", "#81B29A", "#6D597A", "#F2B134", "#2A9D8F", "#B5835A"];
export const NIVEAUX = { 1: ["Petit commerce", "le départ"], 2: ["Bonne adresse", "+6 % de passage"], 3: ["Institution", "+12 % de passage"] };

// Une boutique vue de face, posée sur sa ligne de base. Le niveau change la silhouette.
export function Batisse({ x, base, w, h, niveau = 1, mur, couleur, secteur, gris, glyphe = true }) {
  const haut = Math.round(h * ({ 1: .56, 2: .8, 3: 1 }[niveau] || .56));
  const y0 = base - haut, store = couleur || "#B5AC9C";
  const fen = (rangs) => Array.from({ length: rangs }, (_, r) => [0, 1, 2].map((i) => html`<rect x=${x + 5 + i * (w - 10) / 3} y=${y0 + 8 + r * 13} width=${(w - 10) / 3 - 3} height="8" fill=${niveau === 3 ? "#FFE08A" : "#7AA6BF"} stroke=${ENCRE} stroke-width=".8" />`));
  return html`<g>
    ${niveau === 2 && html`<path d=${`M${x - 1} ${y0 + 6} L${x + w / 2} ${y0 - 6} L${x + w + 1} ${y0 + 6}z`} fill=${ENCRE} />`}
    <rect x=${niveau === 1 ? x + 3 : x} y=${y0 + (niveau === 2 ? 6 : 0)} width=${niveau === 1 ? w - 6 : w} height=${haut - (niveau === 2 ? 6 : 0)} fill=${gris ? "#CFC7BA" : mur} stroke=${ENCRE} stroke-width=${niveau === 3 ? 2.2 : 1.8} />
    ${niveau === 3 && html`<rect x=${x - 3} y=${y0 - 4} width=${w + 6} height="6" fill=${OR} stroke=${ENCRE} stroke-width="1.3" />
      <line x1=${x + w - 8} y1=${y0 - 4} x2=${x + w - 8} y2=${y0 - 20} stroke=${ENCRE} stroke-width="1.4" /><path d=${`M${x + w - 8} ${y0 - 20} l11 4 l-11 4z`} fill=${couleur || OR} stroke=${ENCRE} stroke-width="1" />`}
    ${niveau >= 2 && fen(niveau === 3 ? 2 : 1)}
    <path d=${`M${x - 2} ${base - 22} h${w + 4} l-4 7 h-${w - 4}z`} fill=${gris ? "#B5AC9C" : store} stroke=${ENCRE} stroke-width="1.3" />
    <rect x=${x + 5} y=${base - 12} width=${w - 10} height="10" rx="1.5" fill="#FFE7B8" stroke=${ENCRE} stroke-width="1.2" />
    ${glyphe && !gris && secteur && html`<circle cx=${x + w / 2} cy=${base - 30} r="7.5" fill="#FFF8EE" stroke=${ENCRE} stroke-width="1.2" /><${Glyphe} s=${secteur} x=${x + w / 2} y=${base - 30} e=${.42} />`}
  </g>`;
}

function Metro({ r }) {
  const x = r.x + 2, w = r.w - 4, y = r.y + r.h - 34;
  return html`<g aria-label="Métro">
    <rect x=${x} y=${y + 12} width=${w} height="22" rx="3" fill="#2B2F2A" />
    ${[0, 1, 2].map((k) => html`<rect x=${x + 5} y=${y + 16 + k * 5} width=${w - 10} height="2" fill="#6E746A" />`)}
    <path d=${`M${x - 1} ${y + 34} V${y + 12} M${x + w + 1} ${y + 34} V${y + 12}`} stroke="#2F6B4F" stroke-width="3" />
    <path d=${`M${x - 1} ${y + 14} Q${x + w / 2} ${y - 4} ${x + w + 1} ${y + 14}`} fill="none" stroke="#2F6B4F" stroke-width="3" />
    <rect x=${x + w / 2 - 20} y=${y - 6} width="40" height="13" rx="3" fill=${OR} stroke=${ENCRE} stroke-width="1.5" />
    <text x=${x + w / 2} y=${y + 4} text-anchor="middle" font-size="8" font-weight="800" fill=${ENCRE} font-family="Inter, sans-serif">MÉTRO</text>
  </g>`;
}
function Square({ r }) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return html`<g aria-label="Square">
    <rect x=${r.x} y=${r.y} width=${r.w} height=${r.h} rx="10" fill="#A9D08E" stroke=${ENCRE} stroke-width="2" />
    <path d=${`M${r.x} ${cy} H${r.x + r.w} M${cx} ${r.y} V${r.y + r.h}`} stroke="#EADBB8" stroke-width="8" />
    <circle cx=${cx} cy=${cy} r="12" fill="#EADBB8" stroke=${ENCRE} stroke-width="1.3" /><circle cx=${cx} cy=${cy} r="7" fill="#8FC9E8" stroke=${ENCRE} stroke-width="1.3" />
    ${[[r.x + 16, r.y + 18], [r.x + r.w - 16, r.y + 18], [r.x + r.w - 16, r.y + r.h - 14]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="9" fill="#5E9C5A" stroke=${ENCRE} stroke-width="1.3" />`)}
    <text x=${r.x + 30} y=${r.y + r.h - 10} font-size="8" font-weight="800" fill="#2E5A2C" font-family="Inter, sans-serif">SQUARE</text>
  </g>`;
}
// Des passants autour du métro et du square : placés d'après le plan, toujours au même endroit
function Passants({ q }) {
  const pts = [], m = q.metro, s = q.square;
  for (let k = 0; k < 4; k++) pts.push([m.x + 6 + k * (m.w - 12) / 3, m.y + m.h + 6 + (k % 2) * 4]);
  for (let k = 0; k < 4; k++) pts.push([s.x + 10 + k * (s.w - 20) / 3, s.y + s.h + 8 + (k % 2) * 3]);
  pts.push([s.x + s.w / 2 + 18, s.y + s.h / 2 - 8], [s.x + 22, s.y + s.h / 2 + 10]);
  return html`<g>${pts.map(([x, y], k) => html`<g><circle cx=${x} cy=${y - 11} r="3.3" fill="#F4C7A1" stroke=${ENCRE} stroke-width=".7" /><rect x=${x - 3.3} y=${y - 8} width="6.6" height="8.5" rx="3" fill=${GENS[k % GENS.length]} stroke=${ENCRE} stroke-width=".7" /></g>`)}</g>`;
}

// props : q (vue du quartier), joueurs (liste avec id, niveau, secteur), couleur(id), libres { [case]: { texte, couleur } },
// selection (case), bulle (texte au-dessus de la sélection), puces { [case]: numéro }, onTouche(case), hauteur
const ZONE_C = { aises: ["#C98A00", "AISÉS"], familles: ["#1E7A52", "FAMILLES"], etudiants: ["#3D7BD9", "ÉTUDIANTS"], touristes: ["#D4568C", "TOURISTES"] };
// Bêta 3 : chaque îlot du plan est la zone d'une clientèle
const Zones = ({ zones }) => html`<g pointer-events="none">${zones.map((z) => { const [c, n0] = ZONE_C[z.k] || ["#999", ""]; const nom = n0 + (z.taille ? " · " + z.taille.toUpperCase() : ""); const w = nom.length * 5.4 + 14;
  return html`<g><rect x=${z.x + 3} y=${z.y + 3} width=${z.w - 6} height=${z.h - 6} rx="10" fill=${c} fill-opacity=".1" stroke=${c} stroke-width="1.5" stroke-dasharray="5 4" />
    <rect x=${z.x + 7} y=${z.y + 6} width=${w} height="14" rx="7" fill=${c} /><text x=${z.x + 7 + w / 2} y=${z.y + 16} text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff" font-family="Inter, sans-serif">${nom}</text></g>`; })}</g>`;
export function Plan({ q, joueurs = [], moi = null, couleur, libres = {}, selection = null, bulle = null, puces = {}, onTouche, hauteur, zones = null, etoiles = false }) {
  if (!q) return null;
  const niv = (id) => ((joueurs.find((j) => j.id === id) || {}).niveau) || 1;
  const sel = selection !== null && q.cases.find((k) => k.id === selection);
  return html`<svg class="plan-quartier" viewBox=${`0 -14 ${q.largeur} ${q.hauteur + 14}`} style=${hauteur ? `height:${hauteur}px;width:auto;max-width:100%` : "width:100%;height:auto"} role="img" aria-label="Plan du quartier">
    <defs><radialGradient id="pq-anim"><stop offset="0" stop-color="#F2A81C" stop-opacity=".55" /><stop offset="1" stop-color="#F2A81C" stop-opacity="0" /></radialGradient></defs>
    <rect x="0" y="-14" width=${q.largeur} height=${q.hauteur + 14} fill="#E9DFCB" />
    <ellipse cx=${q.square.x + q.square.w / 2} cy=${q.square.y + q.square.h / 2} rx=${q.square.w * .9} ry=${q.square.h * 1.1} fill="url(#pq-anim)" />
    <ellipse cx=${q.metro.x + q.metro.w / 2} cy=${q.metro.y + q.metro.h / 2} rx="78" ry="58" fill="url(#pq-anim)" />
    <rect x="0" y=${q.ry} width=${q.largeur} height=${q.rue} fill="#5B5468" /><rect x=${q.rx} y="-14" width=${q.rue} height=${q.hauteur + 14} fill="#5B5468" />
    <text x=${q.rx / 2} y=${q.ry + q.rue / 2 + 3} text-anchor="middle" font-size="8" font-weight="800" fill="#CFC8D8" font-family="Inter, sans-serif">${(q.rues[0] || "").toUpperCase()}</text>
    <${Square} r=${q.square} /><${Metro} r=${q.metro} />
    ${q.cases.map((k) => {
      const touche = onTouche ? () => onTouche(k.id) : undefined, base = k.y, h = k.h;
      if (k.etat === "joueur") return html`<g onClick=${touche} style=${touche ? "cursor:pointer" : ""}><${Batisse} x=${k.x} base=${base} w=${k.w} h=${h} niveau=${niv(k.joueur)} mur=${murDe(k.secteur)} couleur=${couleur ? couleur(k.joueur) : BRIQUE} secteur=${k.secteur} glyphe=${!k.extension} />${k.terrasse && html`<g aria-label="Terrasse"><path d=${`M${k.x + k.w - 16} ${base - 9} q8 -9 16 0z`} fill="#E09F3E" stroke=${ENCRE} stroke-width="1.1" /><path d=${`M${k.x + k.w - 8} ${base - 9} v9`} stroke=${ENCRE} stroke-width="1.1" /></g>`}</g>`;
      if (k.etat === "commerce") return html`<g onClick=${touche}><${Batisse} x=${k.x} base=${base} w=${k.w} h=${h} niveau=${1} gris />
        ${k.concurrent !== undefined && html`<g pointer-events="none" aria-label="Concurrent"><rect x=${k.x - 2} y=${base - h * .6} width=${k.w + 4} height=${h * .6 + 2} rx="5" fill="none" stroke="#C8553D" stroke-width="2.2" stroke-dasharray="4 3" /><circle cx=${k.x + k.w / 2} cy=${base - h * .3} r="7.5" fill="#FFF8EE" stroke="#C8553D" stroke-width="1.4" /><${Glyphe} s=${k.secteur} x=${k.x + k.w / 2} y=${base - h * .3} e=${.4} /></g>`}
        ${k.bientot && html`<rect x=${k.x - 3} y=${base - h * .6} width=${k.w + 6} height=${h * .6 + 3} rx="6" fill="none" stroke=${OR} stroke-width="2.5" stroke-dasharray="5 3" /><rect x=${k.x + k.w / 2 - 25} y=${base - h * .6 - 10} width="50" height="14" rx="7" fill=${OR} stroke=${ENCRE} stroke-width="1.2" /><text x=${k.x + k.w / 2} y=${base - h * .6 + 0.5} text-anchor="middle" font-size="8.5" font-weight="800" fill=${ENCRE} font-family="Inter, sans-serif">BIENTÔT</text>`}</g>`;
      const l = libres[k.id], c = l ? l.couleur : "#9C9384";
      return html`<g onClick=${touche} style=${touche ? "cursor:pointer" : ""}><rect x=${k.x} y=${base - h * .62} width=${k.w} height=${h * .62} rx="4" fill=${l && l.hors ? "#EEE6D8" : "#FFF8EE"} stroke=${c} stroke-width="2" stroke-dasharray="5 3" />
        <text x=${k.x + k.w / 2} y=${base - h * .31 + 4} text-anchor="middle" font-size=${l && l.texte && l.texte.length > 6 ? 8.5 : 9.5} font-weight="800" fill=${c} font-family="Inter, sans-serif">${l ? l.texte : "LIBRE"}</text></g>`;
    })}
    <${Passants} q=${q} />
    ${zones && html`<${Zones} zones=${zones} />`}
    ${(q.partenariats || []).map((p) => { const a = q.cases[p.a], b = q.cases[p.b]; if (!a || !b) return null;
      return html`<path pointer-events="none" d=${`M${a.x + a.w / 2} ${a.y - a.h * .3} L${b.x + b.w / 2} ${b.y - b.h * .3}`} stroke="#1E7A52" stroke-width="2.4" stroke-dasharray="2 4" stroke-linecap="round" />`; })}
    ${q.cases.filter((k) => k.etat === "joueur" && !k.extension).map((k) => {
      const j = joueurs.find((x) => x.id === k.joueur) || {}, nom = (k.joueur === moi ? "Toi" : (j.nom || "?")).slice(0, 9);
      const haut = Math.round(k.h * ({ 1: .56, 2: .8, 3: 1 }[niv(k.joueur)] || .56)), w = nom.length * 5.6 + 10;
      const x = Math.max(1, Math.min(q.largeur - w - 1, k.x + k.w / 2 - w / 2)), y = k.y - haut - (niv(k.joueur) === 3 ? 34 : 22);
      return html`<g pointer-events="none"><rect x=${x} y=${y} width=${w} height="14" rx="7" fill=${couleur ? couleur(k.joueur) : BRIQUE} stroke=${ENCRE} stroke-width="1.2" />
        <text x=${x + w / 2} y=${y + 10.2} text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="Inter, sans-serif">${nom}</text>
        ${etoiles && html`<rect x=${x + w / 2 - 18} y=${y + 15} width="36" height="11" rx="5.5" fill=${ENCRE} /><text x=${x + w / 2} y=${y + 23.6} text-anchor="middle" font-size="8.5" fill=${OR} font-family="Inter, sans-serif">${"★".repeat(niv(k.joueur))}<tspan fill="#5A5470">${"★".repeat(3 - niv(k.joueur))}</tspan></text>`}</g>`; })}
    ${sel && html`<rect x=${sel.x - 5} y=${sel.y - sel.h - 6} width=${sel.w + 10} height=${sel.h + 10} rx="8" fill="none" stroke=${OR} stroke-width="4" pointer-events="none" />`}
    ${sel && bulle && html`<g pointer-events="none"><rect x=${Math.max(2, Math.min(q.largeur - 82, sel.x + sel.w / 2 - 40))} y=${Math.max(-12, sel.y - sel.h - 34)} width="80" height="22" rx="6" fill=${OR} stroke=${ENCRE} stroke-width="2" />
      <text x=${Math.max(42, Math.min(q.largeur - 42, sel.x + sel.w / 2))} y=${Math.max(2, sel.y - sel.h - 19)} text-anchor="middle" font-size="9.5" font-weight="800" fill=${ENCRE} font-family="Inter, sans-serif">${bulle}</text></g>`}
    ${Object.entries(puces).map(([c, n]) => { const k = q.cases.find((x) => x.id === +c); if (!k) return null; return html`<g pointer-events="none"><circle cx=${k.x + k.w - 4} cy=${k.y - k.h + 2} r="9" fill=${ENCRE} stroke="#FFF8EE" stroke-width="2" /><text x=${k.x + k.w - 4} y=${k.y - k.h + 6} text-anchor="middle" font-size="10" font-weight="800" fill=${OR} font-family="Inter, sans-serif">${n}</text></g>`; })}
  </svg>`;
}

// La ligne des niveaux, sous la légende du plan
// les bonus affichés viennent du serveur (jeu.bonusNiveau), pour ne jamais diverger du calcul
const bonusTxt = (bonus, n) => bonus && bonus[n] ? "+" + Math.round((bonus[n] - 1) * 100) + " %" : NIVEAUX[n][1].replace(" de passage", "");
export const LegendeNiveaux = ({ bonus } = {}) => html`<div class="plan-niveaux">${[1, 2, 3].map((n) => html`<span><i class="num-niveau">${n}</i><svg width="18" height="22" viewBox="-6 -26 52 76" aria-hidden="true"><${Batisse} x=${0} base=${46} w=${40} h=${68} niveau=${n} mur="#C8553D" couleur="#B5AC9C" glyphe=${false} /></svg><b>${NIVEAUX[n][0]}</b>${n > 1 ? " " + bonusTxt(bonus, n) : ""}</span>`)}
  <small>% de passage = plus de passants qui entrent chez toi</small></div>`;
