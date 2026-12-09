// Les illustrations du jeu : ta vitrine (qui réagit à tes choix et à tes résultats), la rue des locaux,
// la rue des joueurs (révélation, bilan) et le quartier du départ. Tout est en SVG dessiné ici, sans image.
import { useState, useEffect, useRef } from "preact/hooks";
import { html } from "../composants.js";

export const ENCRE = "#1E1B2E", CREME = "#FFF8EE", BRIQUE = "#C8553D", JAUNE = "#F2B134", SARCELLE = "#2A9D8F";
const MURS = { restaurant: "#9EB89A", boulangerie: "#F2D49B", bar: "#C8553D", coiffeur: "#B5C7E0", vetements: "#C9A3B4", sport: "#E8C9A0",
  boite: "#6D597A", bateaux: "#A8D5E2", casino: "#7FB7A4", tacos: "#F2B134", brasserie: "#B5835A" };
const PALETTE = ["#E8C9A0", "#9EB89A", "#C9A3B4", "#F2B134", "#B5C7E0", "#E8A87C", "#A8D5E2", "#C8553D"];
const GENS = ["#E07A5F", "#3D5A80", "#81B29A", "#6D597A", "#F2B134", "#2A9D8F", "#B5835A"];
export const murDe = (s, i = 0) => MURS[s] || PALETTE[i % PALETTE.length];
const moinsAnime = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Petit dessin du métier, centré sur (0, 0), environ 26 px
export function Glyphe({ s, x = 0, y = 0, e = 1 }) {
  const t = `translate(${x} ${y}) scale(${e})`;
  switch (s) {
    case "bar": return html`<g transform=${t} fill=${ENCRE}><path d="M-9 -9 h18 l-9 11z" /><rect x="-1" y="2" width="2" height="9" /><rect x="-6" y="11" width="12" height="2" /></g>`;
    case "restaurant": return html`<g transform=${t}><circle r="8" fill="#fff" stroke=${ENCRE} stroke-width="2" /><circle r="4" fill="none" stroke=${ENCRE} stroke-width="1.2" /><rect x="11" y="-9" width="2" height="18" fill=${ENCRE} /><rect x="-13" y="-9" width="2" height="18" fill=${ENCRE} /></g>`;
    case "boulangerie": return html`<g transform=${t}><path d="M-13 5 q13 -20 26 0 q-6 -4 -13 -4 q-7 0 -13 4z" fill="#D9963F" stroke=${ENCRE} stroke-width="1.5" /><path d="M-4 -6 l2 6 M4 -6 l-2 6" stroke=${ENCRE} stroke-width="1.2" /></g>`;
    case "coiffeur": return html`<g transform=${t} stroke=${ENCRE} stroke-width="2" fill="none"><circle cx="-6" cy="8" r="4" /><circle cx="6" cy="8" r="4" /><path d="M-4 5 L7 -11 M4 5 L-7 -11" /></g>`;
    case "vetements": return html`<g transform=${t}><path d="M-6 -10 h12 l8 6 l-4 6 l-3 -2 v14 h-14 v-14 l-3 2 l-4 -6z" fill=${BRIQUE} stroke=${ENCRE} stroke-width="1.5" /></g>`;
    case "sport": return html`<g transform=${t} fill=${ENCRE}><rect x="-12" y="-2" width="24" height="4" rx="2" /><rect x="-16" y="-8" width="6" height="16" rx="2" /><rect x="10" y="-8" width="6" height="16" rx="2" /></g>`;
    case "boite": return html`<g transform=${t}><line y1="-14" y2="-8" stroke=${ENCRE} stroke-width="1.5" /><circle r="9" fill="#CFC8D8" stroke=${ENCRE} stroke-width="1.5" /><path d="M-9 0 h18 M0 -9 v18 M-6 -6 l12 12 M6 -6 l-12 12" stroke="#fff" stroke-width="1" /></g>`;
    case "bateaux": return html`<g transform=${t}><path d="M0 -13 v18" stroke=${ENCRE} stroke-width="1.5" /><path d="M1 -12 l10 16 h-10z" fill="#fff" stroke=${ENCRE} stroke-width="1.5" /><path d="M-13 7 h26 l-4 6 h-18z" fill=${BRIQUE} stroke=${ENCRE} stroke-width="1.5" /></g>`;
    case "casino": return html`<g transform=${t}><circle r="10" fill=${BRIQUE} stroke=${ENCRE} stroke-width="1.5" /><circle r="6" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 2" /></g>`;
    case "tacos": return html`<g transform=${t}><path d="M-13 7 a13 13 0 0 1 26 0z" fill="#E8B04B" stroke=${ENCRE} stroke-width="1.5" /><path d="M-8 3 h16 M-6 -1 h12" stroke="#81B29A" stroke-width="2" /></g>`;
    case "brasserie": return html`<g transform=${t}><rect x="-8" y="-7" width="13" height="18" rx="2" fill=${JAUNE} stroke=${ENCRE} stroke-width="1.5" /><path d="M5 -3 h4 v8 h-4" fill="none" stroke=${ENCRE} stroke-width="1.5" /><circle cx="-5" cy="-8" r="3.5" fill="#fff" /><circle cx="0" cy="-9" r="4" fill="#fff" /><circle cx="4" cy="-8" r="3" fill="#fff" /></g>`;
  }
  return html`<g transform=${t}><rect x="-9" y="-9" width="18" height="18" rx="3" fill=${JAUNE} stroke=${ENCRE} stroke-width="1.5" /></g>`;
}

// Un passant : tête + corps, pieds au point (x, y)
const Passant = ({ x, y, c, h = 1 }) => html`<g><circle cx=${x} cy=${y - 30 * h} r=${6 * h} fill="#F4C7A1" /><rect x=${x - 7 * h} y=${y - 23 * h} width=${14 * h} height=${23 * h} rx=${5 * h} fill=${c} /></g>`;

// Les innovations réussies se voient sur la façade
const PROPS = { livraison: "scooter", commandes: "scooter", emporter: "scooter", eshop: "scooter", cours: "ardoise", coaching: "ardoise", brunch: "ardoise", snacking: "ardoise", quiz: "ardoise", visites: "ardoise",
  djs: "neon", vip: "neon", spectacles: "neon", poker: "neon", geant: "neon", produits: "fanions", barbier: "fanions", retouches: "fanions", coucher: "fanions", permis: "fanions", cavistes: "fanions" };

// Ta vitrine. Tout ce qu'on passe change le dessin : la gamme (store et enseigne), l'équipe (personnes au comptoir),
// la salle (clients dedans), la file dehors, l'humeur de l'année, les innovations, la rénovation, le jour ou la nuit.
export function Vitrine({ secteur, gamme = "milieu", enseigne = "", salaries = 0, m2 = 80, nuit = false, remplissage = .5, file = 0, humeur = "bien", innovations = [], renov = 0, hauteur = 260 }) {
  const etages = m2 < 70 ? 1 : m2 < 120 ? 2 : 3;
  const haut = 124 - 42 * etages - 8;
  const mur = murDe(secteur);
  const props = new Set(innovations.map((i) => PROPS[i] || i));
  const eteint = humeur === "mal";
  const ciel = nuit ? "#2B2850" : "#BFE0F0", sol = nuit ? "#3A3550" : "#D9CFC1";
  const vitre = nuit ? (eteint ? "#8C7A55" : "#FFD27A") : (eteint ? "#E6DCCB" : "#FFE7B8");
  const fen = nuit ? "#FFD27A" : "#7AA6BF";
  const nb = Math.max(0, Math.min(8, salaries)), dedans = Math.round(Math.max(0, Math.min(1, remplissage)) * 6);
  const nom = (enseigne || "").toUpperCase().slice(0, 22);
  const taille = nom.length > 16 ? 11 : nom.length > 11 ? 13 : 15;
  const signe = gamme === "entree" ? { fond: CREME, texte: ENCRE, bord: ENCRE } : gamme === "premium" ? { fond: ENCRE, texte: JAUNE, bord: JAUNE } : { fond: ENCRE, texte: JAUNE, bord: ENCRE };
  const store = gamme === "entree" ? SARCELLE : gamme === "premium" ? ENCRE : BRIQUE;
  return html`<svg class="vitrine" viewBox=${"0 0 390 " + hauteur} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="390" height=${hauteur} fill=${ciel} />
    ${nuit ? html`<circle cx="340" cy="34" r="16" fill="#F4EBD0" /><circle cx="333" cy="29" r="15" fill=${ciel} /><g fill="#F4EBD0">${[[40, 30], [90, 18], [150, 40], [230, 22], [290, 50], [20, 70]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="1.5" />`)}</g>`
      : html`<g fill="#fff" opacity=".85"><ellipse cx="60" cy="40" rx="26" ry="9" /><ellipse cx="80" cy="34" rx="16" ry="9" /><ellipse cx="320" cy="56" rx="22" ry="7" /></g>`}
    <g transform=${"translate(0 " + (hauteur - 260) + ")"}>
      <rect x="45" y=${haut} width="300" height=${232 - haut} fill=${mur} />
      <rect x="40" y=${haut - 6} width="310" height="8" fill=${ENCRE} opacity=".85" />
      ${Array.from({ length: etages }, (_, k) => { const y = 124 - 42 * (k + 1) + 6; return html`<g>${[70, 175, 280].map((x) => html`<rect x=${x} y=${y} width="40" height="28" rx="2" fill=${nuit && (k + x) % 3 === 0 ? "#4A4468" : fen} />${renov > 0 && html`<rect x=${x - 3} y=${y + 28} width="46" height="6" fill="#5E8C61" /><circle cx=${x + 8} cy=${y + 27} r="3" fill=${BRIQUE} /><circle cx=${x + 22} cy=${y + 26} r="3" fill=${JAUNE} /><circle cx=${x + 34} cy=${y + 27} r="3" fill=${BRIQUE} />`}`)}</g>`; })}
      ${props.has("fanions") && html`<path d="M45 ${haut + 4} q150 26 300 0" fill="none" stroke=${ENCRE} stroke-width="1.2" />${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const x = 60 + k * 33, y = haut + 4 + Math.sin(Math.PI * (x - 45) / 300) * 13; return html`<path d=${`M${x - 6} ${y} h12 l-6 9z`} fill=${GENS[k % GENS.length]} />`; })}`}
      <!-- enseigne -->
      ${props.has("neon") && html`<rect x="96" y="121" width="198" height="32" rx="8" fill="none" stroke="#FF5FA2" stroke-width="3" opacity=${nuit ? 1 : .8} /><rect x="92" y="117" width="206" height="40" rx="10" fill="none" stroke="#FF5FA2" stroke-width="1.5" opacity=".35" />`}
      <rect x="102" y="126" width="186" height="22" rx="4" fill=${signe.fond} stroke=${signe.bord} stroke-width=${gamme === "premium" ? 2 : 1.5} />
      <text x="195" y="141.5" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size=${taille} letter-spacing="1" fill=${eteint ? "#8E889A" : signe.texte}>${nom}</text>
      <!-- store -->
      ${gamme === "entree" ? html`<path d="M48 152 h294 l-8 20 h-278z" fill=${store} /><g fill=${CREME} opacity=".9">${[0, 1, 2, 3, 4, 5, 6].map((k) => html`<rect x=${62 + k * 40} y="152" width="14" height="20" />`)}</g>`
        : gamme === "premium" ? html`<path d="M44 151 h302 l-10 22 h-282z" fill=${store} /><rect x="54" y="170" width="282" height="3" fill=${JAUNE} /><g fill=${store}>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => html`<path d=${`M${54 + k * 28.2} 173 q14 10 28.2 0z`} />`)}</g>
            <path d="M58 176 q137 16 274 0" fill="none" stroke=${ENCRE} stroke-width="1" />${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => { const x = 70 + k * 25, y = 176 + Math.sin(Math.PI * (x - 58) / 274) * 8; return html`<circle cx=${x} cy=${y + 3} r="3" fill="#FFE08A" opacity=${nuit ? 1 : .9} />`; })}`
        : html`<path d="M46 152 h298 l-12 24 h-274z" fill=${store} /><g fill=${CREME}>${[0, 1, 2, 3, 4, 5, 6].map((k) => html`<path d=${`M${66 + k * 40} 152 h18 l-2 24 h-18z`} />`)}</g><g fill=${store}>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => html`<path d=${`M${58 + k * 24.9} 176 q12.4 8 24.9 0z`} />`)}</g>`}
      <!-- vitrine et salle -->
      <rect x="60" y="182" width="192" height="50" fill=${vitre} stroke=${ENCRE} stroke-width="4" />
      ${nuit && !eteint && html`<path d="M60 232 L252 232 L290 260 L30 260 Z" fill="#FFD27A" opacity=".22" />`}
      <${Glyphe} s=${secteur} x=${84} y=${200} e=${.8} />
      <g>${Array.from({ length: dedans }, (_, k) => html`<circle cx=${118 + k * 22} cy=${200 + (k % 2) * 3} r="5.5" fill=${GENS[(k + 2) % GENS.length]} opacity=".9" />`)}</g>
      <rect x="66" y="214" width="180" height="7" fill="#8C5A3C" />
      <g>${Array.from({ length: nb }, (_, k) => html`<g><circle cx=${80 + k * 22} cy=${212} r="5" fill="#F4C7A1" /><rect x=${75 + k * 22} y="216" width="10" height="12" rx="3" fill=${SARCELLE} /></g>`)}</g>
      <!-- porte -->
      <rect x="264" y="178" width="58" height="54" fill=${ENCRE} />
      <rect x="270" y="184" width="46" height="22" fill=${nuit && !eteint ? "#FFD27A" : "#4A4458"} opacity=".8" />
      <circle cx="310" cy="216" r="2.5" fill=${JAUNE} />
      <!-- trottoir -->
      <rect x="0" y="232" width="390" height="28" fill=${sol} />
      <rect x="0" y="232" width="390" height="3" fill=${nuit ? "#4A4468" : "#C9BCA9"} />
      ${props.has("terrasse") && html`<g>${[22, 362].map((x) => html`<g><path d=${`M${x - 18} 222 q18 -16 36 0z`} fill=${x < 200 ? BRIQUE : SARCELLE} stroke=${ENCRE} stroke-width="1.5" /><rect x=${x - 1} y="222" width="2" height="26" fill=${ENCRE} /><rect x=${x - 11} y="244" width="22" height="3" fill="#8C5A3C" /><rect x=${x - 9} y="247" width="2" height="10" fill="#8C5A3C" /><rect x=${x + 7} y="247" width="2" height="10" fill="#8C5A3C" /></g>`)}</g>`}
      ${props.has("ardoise") && html`<g><path d="M330 256 l8 -28 h16 l8 28" fill="none" stroke=${ENCRE} stroke-width="2" /><rect x="335" y="226" width="22" height="22" rx="2" fill="#2F3A33" stroke=${ENCRE} stroke-width="1.5" /><path d="M339 233 h14 M339 238 h10 M339 243 h12" stroke="#fff" stroke-width="1.2" /></g>`}
      ${props.has("scooter") && html`<g><circle cx="14" cy="252" r="6" fill=${ENCRE} /><circle cx="40" cy="252" r="6" fill=${ENCRE} /><path d="M10 246 h18 l6 -12 h6 M30 246 h10" stroke=${ENCRE} stroke-width="2.5" fill="none" /><rect x="6" y="232" width="16" height="12" rx="2" fill=${BRIQUE} stroke=${ENCRE} stroke-width="1.5" /></g>`}
      <g>${Array.from({ length: Math.max(0, Math.min(8, file)) }, (_, k) => html`<${Passant} x=${250 - k * 24} y=${258} c=${GENS[k % GENS.length]} h=${.8} />`)}</g>
    </g>
  </svg>`;
}

// La rue des locaux disponibles : largeur et hauteur suivent la surface. Les prix au-dessus,
// en couleur selon ton budget (vert : tu paies seul ; orange : avec un emprunt ; gris : hors de portée ou incompatible).
export function RueLocaux({ locaux, choix, couleur, onChoisir, hauteur = 230 }) {
  const n = locaux.length, marge = 8, ecart = 6;
  const poids = locaux.map((l) => Math.sqrt(l.m2));
  const total = poids.reduce((a, b) => a + b, 0);
  const dispo = 390 - 2 * marge - ecart * (n - 1);
  let x = marge;
  const sol = hauteur - 26;
  return html`<svg class="rue-locaux" viewBox=${"0 0 390 " + hauteur} aria-hidden="true">
    <rect width="390" height=${hauteur} fill="#BFE0F0" />
    ${locaux.map((l, i) => {
      const w = dispo * poids[i] / total, h = Math.min(sol - 42, 54 + l.m2 * .75), y = sol - h, x0 = x; x += w + ecart;
      const sel = l.id === choix, c = couleur(l), gris = c === "gris";
      const porte = Math.min(22, w * .35);
      return html`<g class="rl-local" style=${"cursor:pointer;opacity:" + (gris ? .45 : 1)} onClick=${() => onChoisir(l.id)}>
        <rect x=${x0} y=${y} width=${w} height=${h} fill=${PALETTE[i % PALETTE.length]} />
        ${h > 80 && html`<g fill="#7AA6BF">${[0, 1, 2].filter((k) => w > 40 || k < 2).slice(0, w > 60 ? 3 : 2).map((k, _, a) => html`<rect x=${x0 + (k + .5) * w / a.length - 7} y=${y + 10} width="14" height="18" rx="2" />`)}</g>`}
        <rect x=${x0 + 4} y=${sol - Math.min(56, h * .5)} width=${w - 8} height=${Math.min(56, h * .5)} fill="#5E5868" />
        <rect x=${x0 + 9} y=${sol - Math.min(48, h * .45)} width=${Math.max(6, w - 18 - porte)} height=${Math.min(48, h * .45)} fill="#8E889A" />
        ${sel && html`<rect x=${x0 + w / 2 - kEuros(l.pdp).length * 4.6 - 7} y=${y - 27} width=${kEuros(l.pdp).length * 9.2 + 14} height="22" rx="8" fill=${ENCRE} />`}
        <text x=${x0 + w / 2} y=${y - 11} text-anchor="middle" font-family=${sel ? "Bricolage Grotesque, sans-serif" : "Inter, sans-serif"} font-weight=${sel ? 800 : 700} font-size=${sel ? 14 : w < 40 ? 10.5 : 12}
          fill=${sel ? CREME : c === "vert" ? "#1E7A52" : c === "orange" ? "#A86A00" : "#6E6880"}>${kEuros(l.pdp)}</text>
        ${sel && html`<rect x=${x0 - 4} y=${y - 4} width=${w + 8} height=${h + 8} fill="none" stroke=${JAUNE} stroke-width="4" stroke-dasharray="9 6" rx="5" /><path d=${`M${x0 + w / 2} ${sol + 6} l-7 10 h14 z`} fill=${ENCRE} />`}
      </g>`;
    })}
    <rect x="0" y=${sol} width="390" height="26" fill="#D9CFC1" />
  </svg>`;
}
export const kEuros = (n) => (n >= 100000 ? Math.round(n / 1000) : Math.round(n / 100) / 10).toString().replace(".", ",") + " k€";

// La rue des joueurs : un commerce par joueur, sa hauteur suit la taille du local.
// eclat (0 à 1) : à quel point la vitrine brille (le résultat de l'année, au bilan).
export function RueJoueurs({ joueurs, nuit = false, hauteur = 300, anime = true }) {
  const n = Math.max(1, joueurs.length), marge = 8, ecart = 6;
  const w = (390 - 2 * marge - ecart * (n - 1)) / n;
  const sol = hauteur - 30;
  return html`<svg class="rue-joueurs" viewBox=${"0 0 390 " + hauteur} aria-hidden="true">
    <rect width="390" height=${hauteur} fill=${nuit ? "#22203A" : "#FDE2B8"} />
    ${nuit ? html`<g fill="#F4EBD0">${[[30, 26], [110, 50], [200, 20], [280, 44], [360, 28]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="1.6" />`)}</g><circle cx="340" cy="60" r="14" fill="#F4EBD0" />`
      : html`<circle cx="56" cy="62" r="26" fill="#FFD166" /><path d="M120 50 q20 -10 40 0 q20 10 40 0 q20 -10 40 0 q20 10 40 0" stroke="#E07A5F" stroke-width="3" fill="none" /><g fill="#E07A5F">${[128, 168, 208, 248].map((x) => html`<path d=${`M${x} 52 l5 9 l5 -9z`} />`)}</g>`}
    ${joueurs.map((j, i) => {
      const x = marge + i * (w + ecart);
      const h = Math.min(sol - 80, 100 + Math.max(0, Math.min(1, (j.m2 - 40) / 120)) * 110), y = sol - h;
      const eclat = j.eclat === undefined ? 1 : j.eclat;
      const vitre = nuit ? (eclat > .66 ? "#FFD27A" : eclat > .33 ? "#D9B46A" : "#6E6390") : "#FFE7B8";
      const nom = (j.enseigne || j.nom || "").toUpperCase();
      const fs = Math.max(6, Math.min(9.5, (w - 14) / Math.max(6, nom.length) * 1.75));
      return html`<g class=${anime && !moinsAnime() ? "rj-monte" : ""} style=${"animation-delay:" + i * .45 + "s"}>
        <rect x=${x} y=${y} width=${w} height=${h} fill=${murDe(j.secteur, i)} />
        ${h > 150 && html`<g fill=${nuit ? "#4A4468" : "#7AA6BF"}>${[.25, .75].map((p) => html`<rect x=${x + w * p - 7} y=${y + 14} width="14" height="18" rx="2" />`)}</g>`}
        <rect x=${x + 6} y=${sol - 104} width=${w - 12} height="18" rx="3" fill=${ENCRE} />
        <text x=${x + w / 2} y=${sol - 91.5} text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size=${fs} fill=${j.moi ? JAUNE : CREME}>${nom.slice(0, 22)}</text>
        <rect x=${x + 6} y=${sol - 80} width=${w - 12} height="80" fill=${vitre} />
        ${nuit && eclat > .5 && html`<path d=${`M${x + 6} ${sol} h${w - 12} l10 30 h${-(w + 8)} z`} fill="#FFD27A" opacity=${.15 + eclat * .2} />`}
        <${Glyphe} s=${j.secteur} x=${x + w / 2} y=${sol - 44} e=${Math.min(1, w / 70)} />
        ${j.moi && html`<path d=${`M${x + w / 2} ${sol + 8} l-7 10 h14 z`} fill=${nuit ? JAUNE : ENCRE} />`}
        ${(j.niveau || 1) > 1 && html`<g aria-label=${j.niveau >= 3 ? "Institution" : "Bonne adresse"}>${Array.from({ length: j.niveau - 1 }, (_, k) => html`<path transform=${`translate(${x + w / 2 + (k - (j.niveau - 2) / 2) * 16} ${sol - 116})`} d="M0 -7 l2 4.6 5 .5 -3.8 3.3 1.1 4.9 -4.3 -2.5 -4.3 2.5 1.1 -4.9 -3.8 -3.3 5 -.5z" fill=${JAUNE} stroke=${ENCRE} stroke-width="1" />`)}</g>`}
        ${j.terrasse && html`<g><path d=${`M${x + w - 4} ${sol - 22} q12 -12 24 0z`} fill="#C8553D" stroke=${ENCRE} stroke-width="1.2" /><rect x=${x + w + 7} y=${sol - 22} width="2" height="22" fill=${ENCRE} /></g>`}
      </g>`;
    })}
    <rect x="0" y=${sol} width="390" height="30" fill=${nuit ? "#3A3550" : "#D9CFC1"} opacity=".9" />
  </svg>`;
}

// Le quartier du départ, avec une touche selon la ville
export function Quartier({ ville = "paris", nuit = false, hauteur = 300 }) {
  const sol = hauteur - 30, ciel = nuit ? "#2B2850" : "#BFE0F0";
  const mer = ville === "marseille" || ville === "nice";
  return html`<svg class="quartier" viewBox=${"0 0 390 " + hauteur} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="390" height=${hauteur} fill=${ciel} />
    ${nuit ? html`<circle cx="320" cy="62" r="20" fill="#F4EBD0" /><circle cx="312" cy="56" r="19" fill=${ciel} />` : html`<circle cx="320" cy="62" r="28" fill="#FFD166" />`}
    ${mer && html`<rect x="0" y=${sol - 60} width="390" height="60" fill=${nuit ? "#2E4A7A" : "#5FA8D3"} /><path d=${`M0 ${sol - 50} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} stroke="#fff" stroke-width="2" fill="none" opacity=".6" />`}
    ${ville === "marseille" && html`<g><path d="M200 ${sol - 62} v-40" stroke=${ENCRE} stroke-width="2" /><path d="M202 ${sol - 100} l22 34 h-22z" fill="#fff" stroke=${ENCRE} stroke-width="1.5" /><path d="M180 ${sol - 62} h50 l-6 8 h-38z" fill=${BRIQUE} /></g>`}
    ${ville === "nice" && html`<g><rect x="70" y=${sol - 120} width="7" height="90" fill="#8C5A3C" /><g fill="#5E8C61">${[-50, -20, 10, 40].map((a) => html`<ellipse cx="73" cy=${sol - 120} rx="30" ry="7" transform=${`rotate(${a} 73 ${sol - 120})`} />`)}</g></g>`}
    ${ville === "lyon" && html`<path d=${`M0 ${sol - 90} q80 -60 170 -10 q100 -50 220 0 v100 h-390z`} fill=${nuit ? "#3D4A6A" : "#9EC4A8"} />`}
    ${!mer && html`<g>
      ${[[0, 80, 150, "#E8C9A0"], [80, 92, 174, BRIQUE], [172, 78, 138, "#9EB89A"], [250, 94, 160, JAUNE], [344, 46, 130, "#6D597A"]].map(([x, w, h, c], k) => html`<g>
        ${ville === "lille" ? html`<path d=${`M${x} ${sol - h} h${w / 4} v-10 h${w / 4} v-10 h${w / 4} v10 h${w / 4} v10z`} fill=${k % 2 ? "#A44A3F" : "#B5835A"} />`
          : ville === "paris" ? html`<path d=${`M${x + 4} ${sol - h} l6 -16 h${w - 20} l6 16z`} fill="#7D8FA3" />` : null}
        <rect x=${x} y=${sol - h} width=${w} height=${h} fill=${ville === "lille" ? (k % 2 ? "#A44A3F" : "#B5835A") : c} />
        <g fill=${nuit ? "#FFD27A" : k % 2 ? "#FCEBD3" : "#7AA6BF"}>${[.3, .7].map((p) => html`<rect x=${x + w * p - 10} y=${sol - h + 16} width="20" height="28" rx="2" /><rect x=${x + w * p - 10} y=${sol - h + 60} width="20" height="28" rx="2" />`)}</g>
        <rect x=${x + 6} y=${sol - 42} width=${w - 12} height="42" fill=${ENCRE} /><rect x=${x + 12} y=${sol - 36} width=${w - 24} height="30" fill=${nuit ? "#FFD27A" : "#FFE7B8"} />
      </g>`)}</g>`}
    ${mer && html`<g>${[[20, 70, 60, "#E8C9A0"], [100, 80, 50, BRIQUE], [290, 90, 64, JAUNE]].map(([x, w, h, c]) => html`<g><rect x=${x} y=${sol - h} width=${w} height=${h} fill=${c} /><rect x=${x + 6} y=${sol - 34} width=${w - 12} height="34" fill=${ENCRE} /><rect x=${x + 12} y=${sol - 28} width=${w - 24} height="24" fill="#FFE7B8" /></g>`)}</g>`}
    <rect x="0" y=${sol} width="390" height="30" fill=${nuit ? "#3A3550" : "#D9CFC1"} />
  </svg>`;
}

// Un montant qui défile jusqu'à sa valeur
export function useCompteur(cible, duree = 900) {
  const [v, setV] = useState(moinsAnime() ? cible : 0);
  const depart = useRef(0);
  useEffect(() => {
    if (moinsAnime()) { setV(cible); return; }
    const de = depart.current, t0 = performance.now();
    let id;
    const pas = (t) => { const p = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - p, 3); const x = de + (cible - de) * e; setV(x); depart.current = x; if (p < 1) id = requestAnimationFrame(pas); };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [cible]);
  return v;
}

// L'enchère : l'immeuble « À vendre », et les joueurs devant, chacun avec sa dernière mise dans une bulle
export function RueEnchere({ joueurs, hauteur = 350 }) {
  const n = joueurs.length, sol = hauteur - 56;
  const xs = joueurs.map((_, i) => n === 1 ? 195 : 70 + i * (250 / (n - 1)));
  return html`<svg class="rue-enchere" viewBox=${"0 0 390 " + hauteur} aria-hidden="true">
    <rect width="390" height=${hauteur} fill="#F6C98F" />
    <circle cx="70" cy="74" r="32" fill="#FBE3B0" />
    <rect x="60" y="84" width="270" height=${sol - 84} fill="#E9E2D4" /><rect x="60" y="84" width="270" height="10" fill="#CFC5B5" />
    <g fill="#B9D6E8">${[100, 180, 260].map((x) => html`<rect x=${x} y="104" width="40" height="30" />`)}</g>
    <rect x="80" y=${sol - 106} width="230" height="106" fill="#5E5868" /><rect x="88" y=${sol - 100} width="150" height="100" fill="#8E889A" />
    <path d=${`M88 ${sol - 100} L238 ${sol} M238 ${sol - 100} L88 ${sol}`} stroke="#6E6880" stroke-width="3" />
    <g transform=${`translate(195 ${sol - 132}) rotate(-5)`}><rect x="-66" y="-22" width="132" height="44" rx="6" fill="#fff" stroke=${BRIQUE} stroke-width="4" /><text y="8" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="21" fill=${BRIQUE}>À VENDRE</text></g>
    <rect x="0" y=${sol} width="390" height="14" fill="#D9CFC1" /><rect x="0" y=${sol + 14} width="390" height=${hauteur - sol - 14} fill="#4A4458" />
    ${joueurs.map((j, i) => { const x = xs[i], y = sol + 40, o = j.sorti ? .35 : 1;
      return html`<g opacity=${o}>
        <circle cx=${x} cy=${y - 92} r="17" fill="#F4C7A1" /><path d=${`M${x - 17} ${y - 98} q17 -20 34 0`} fill=${j.couleur === ENCRE ? "#3A3550" : ENCRE} />
        <rect x=${x - 19} y=${y - 72} width="38" height="54" rx="12" fill=${j.couleur} /><rect x=${x - 13} y=${y - 22} width="10" height="24" rx="4" fill=${j.couleur} /><rect x=${x + 3} y=${y - 22} width="10" height="24" rx="4" fill=${j.couleur} />
        <text x=${x} y=${y + 16} text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="13" fill="#fff">${j.nom}</text>
        ${(j.mise || j.sorti) && html`<g transform=${`translate(${x} ${y - 128})`}><rect x="-44" y="-17" width="88" height="34" rx="12" fill=${j.mene ? j.couleur : "#fff"} stroke=${ENCRE} stroke-width="2.5" />
          <text y="6" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="15" fill=${j.mene ? "#fff" : ENCRE}>${j.sorti ? "Je lâche" : Math.round(j.mise).toLocaleString("fr-FR").replace(/\s/g, " ") + " €"}</text></g>`}
      </g>`; })}
  </svg>`;
}

// La petite rue de l'accueil : ta vitrine au milieu (celle de ta dernière partie), ou un local « à louer »
export function RueAccueil({ vitrine, nuit, hauteur = 190 }) {
  // mode sombre : la rue passe de nuit (et suit le réglage s'il change)
  const [sombre, setSombre] = useState(() => document.documentElement.dataset.theme === "sombre");
  useEffect(() => { const f = () => setSombre(document.documentElement.dataset.theme === "sombre"); addEventListener("theme", f); return () => removeEventListener("theme", f); }, []);
  if (nuit === undefined) nuit = sombre;
  const ciel = nuit ? "#2B2850" : "#BFE0F0", sol = nuit ? "#3A3550" : "#D9CFC1", vit = nuit ? "#FFD27A" : "#FFE7B8", s = hauteur - 24;
  const boutique = (x, w, hh, mur, store, nom, fs, moi) => { const y = s - hh; return html`<g>
    <rect x=${x} y=${y} width=${w} height=${hh} fill=${mur} />
    <g fill=${nuit ? "#4A4468" : "#7AA6BF"}><rect x=${x + w * .22 - 9} y=${y + 12} width="18" height="22" rx="2" /><rect x=${x + w * .72 - 9} y=${y + 12} width="18" height="22" rx="2" /></g>
    ${nom === null ? html`<rect x=${x + 10} y=${s - 76} width=${w - 20} height="18" rx="3" fill="#fff" stroke=${BRIQUE} stroke-width="2" /><text x=${x + w / 2} y=${s - 63} text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="11" fill=${BRIQUE}>À LOUER</text>`
      : html`<rect x=${x + 10} y=${s - 76} width=${w - 20} height="18" rx="3" fill=${ENCRE} /><text x=${x + w / 2} y=${s - 63.5} text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size=${fs} fill=${moi ? JAUNE : CREME}>${nom.toUpperCase().slice(0, 18)}</text>`}
    ${nom !== null && html`<path d=${`M${x + 4} ${s - 56} h${w - 8} l-6 14 h${-(w - 20)}z`} fill=${store} />`}
    <rect x=${x + 12} y=${s - 40} width=${w * .6} height="40" fill=${nom === null ? "#8E889A" : vit} stroke=${ENCRE} stroke-width="3" />
    ${nom === null && html`<path d=${`M${x + 12} ${s - 40} l${w * .6} 40 M${x + 12 + w * .6} ${s - 40} l${-w * .6} 40`} stroke="#6E6880" stroke-width="2" />`}
    ${moi && nom !== null && html`<${Glyphe} s=${vitrine.secteur} x=${x + 12 + w * .3} y=${s - 20} e=${.7} />`}
    <rect x=${x + w * .6 + 18} y=${s - 44} width=${w - w * .6 - 30} height="44" fill=${ENCRE} /></g>`; };
  const g = vitrine && vitrine.gamme, store = g === "entree" ? SARCELLE : g === "premium" ? ENCRE : BRIQUE;
  return html`<svg class="rue-accueil" viewBox=${"0 0 390 " + hauteur} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="390" height=${hauteur} fill=${ciel} />
    ${nuit ? html`<circle cx="330" cy="46" r="16" fill="#F4EBD0" /><circle cx="323" cy="41" r="15" fill=${ciel} />` : html`<circle cx="330" cy="50" r="22" fill="#FFD166" />`}
    ${boutique(0, 110, 120, "#9EB89A", SARCELLE, "La Fourchette", 8.5)}
    ${boutique(118, 154, 150, vitrine ? murDe(vitrine.secteur) : "#E8C9A0", store, vitrine ? (vitrine.enseigne || "Ton commerce") : null, 10, true)}
    ${boutique(280, 110, 110, "#C9A3B4", "#E07A5F", "Fil Rouge", 8.5)}
    <g><circle cx="110" cy=${s - 18} r="5" fill="#F4C7A1" /><rect x="104" y=${s - 12} width="12" height="18" rx="4" fill="#3D5A80" /><circle cx="268" cy=${s - 18} r="5" fill="#F4C7A1" /><rect x="262" y=${s - 12} width="12" height="18" rx="4" fill="#E07A5F" /></g>
    <rect x="0" y=${s} width="390" height="24" fill=${sol} />
  </svg>`;
}

// La rue de l'onglet Jouer : trois façades, l'enseigne du jeu sur l'immeuble du milieu et un local à louer.
// Le jour en mode clair, le soir (guirlande, vitrines allumées) en mode sombre.
export function RueJouer() {
  const [nuit, setNuit] = useState(() => document.documentElement.dataset.theme === "sombre");
  useEffect(() => { const f = () => setNuit(document.documentElement.dataset.theme === "sombre"); addEventListener("theme", f); return () => removeEventListener("theme", f); }, []);
  const c = nuit
    ? { h: "#252147", m: "#5B4677", b: "#D98A73", toits: "#3A3160", g: "#4C6B5A", c: "#6B4E57", d: "#5A4A6E", fen: "#FFD27A", fen2: "#2E2A45", vit: "#FFD27A", loc: "#FFE3A0", sol: "#3A3550", bord: "#2E2A45" }
    : { h: "#A9D6EC", m: "#C9E6F2", b: "#E4F3F8", toits: "#CFE6EE", g: "#9EB89A", c: "#F3D9B1", d: "#D9A6B8", fen: "#7AA6BF", fen2: "#7AA6BF", vit: "#FFE7B8", loc: "#E9E1D3", sol: "#E3D6C3", bord: "#CDBEA8" };
  const store = (x, id) => html`<path d=${`M${x} 168 h110 v12` + " q-6.9 8 -13.8 0".repeat(8) + "z"} fill=${"url(#" + id + ")"} stroke=${ENCRE} stroke-width="2" />`;
  const raye = (id, col) => html`<pattern id=${id} width="16" height="20" patternUnits="userSpaceOnUse"><rect width="8" height="20" fill=${col} /><rect x="8" width="8" height="20" fill=${CREME} /></pattern>`;
  const fen = (x, y, w, h, allumee, cl) => html`<rect class=${cl || null} x=${x} y=${y} width=${w} height=${h} rx="2" fill=${allumee ? c.fen : c.fen2} stroke=${ENCRE} stroke-width="2" />`;
  const passant = (cl, corps, tete, enfant) => html`<g class=${"rj-passant " + cl}><g class="rj-pas"><circle cy="206" r="5.5" fill=${tete} /><rect x="-6" y="212" width="12" height="18" rx="4" fill=${corps} />
    ${enfant && html`<circle cx="13" cy="213" r="3.9" fill=${tete} /><rect x="8.8" y="217" width="8.4" height="12.6" rx="3" fill=${enfant} />`}</g></g>`;
  return html`<svg class="rue-jouer" viewBox="0 40 390 234" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="rj-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${c.h} /><stop offset=".6" stop-color=${c.m} /><stop offset="1" stop-color=${c.b} /></linearGradient>
      ${raye("rj-a", SARCELLE)}${raye("rj-b", BRIQUE)}
      <filter id="rj-lueur" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="4" result="f" /><feMerge><feMergeNode in="f" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
    <rect y="40" width="390" height="234" fill="url(#rj-ciel)" />
    ${nuit ? html`<g fill=${CREME}>${[[40, 52, 1.4, 0], [150, 48, 1, -1], [230, 58, 1.3, -2], [300, 46, 1, -.5], [365, 60, 1.4, -1.6]].map(([x, y, r, d]) => html`<circle class="rj-etoile" cx=${x} cy=${y} r=${r} style=${"animation-delay:" + d + "s"} />`)}</g>
        <circle cx="96" cy="64" r="14" fill="#F4EBD0" /><circle cx="90" cy="59" r="13" fill="#2E2752" />`
      : html`<circle class="rj-halo" cx="100" cy="62" r="30" fill="#FFE9A8" opacity=".5" /><circle cx="100" cy="62" r="20" fill=${JAUNE} />
        <g fill="#fff" opacity=".92"><g class="rj-nuage rj-n1"><ellipse cx="40" cy="58" rx="26" ry="9" /><ellipse cx="58" cy="52" rx="16" ry="9" /></g>
          <g class="rj-nuage rj-n2"><ellipse cx="20" cy="76" rx="20" ry="7" /><ellipse cx="34" cy="71" rx="12" ry="7" /></g><g class="rj-nuage rj-n3"><ellipse cy="48" rx="18" ry="6" /></g></g>
        <g class="rj-oiseau" fill="none" stroke=${ENCRE} stroke-width="1.6" stroke-linecap="round"><path class="rj-aile" d="M0 70 q4 -4 8 0 q4 -4 8 0" /></g>`}
    <path d="M0 120 h30 v-14 h20 v14 h40 v-22 h14 v22 h60 v-10 h30 v10 h60 v-18 h18 v18 h118 v20 H0z" fill=${c.toits} />
    <rect y="98" width="118" height="132" fill=${c.g} />${fen(16, 112, 22, 28, nuit)}${fen(62, 112, 22, 28, false)}
    <rect x="8" y="150" width="104" height="16" rx="3" fill=${ENCRE} /><text x="60" y="162" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="10" fill=${CREME}>LA FOURCHETTE</text>
    ${store(4, "rj-a")}<rect x="14" y="190" width="58" height="40" fill=${c.vit} stroke=${ENCRE} stroke-width="2.5" /><rect x="80" y="186" width="26" height="44" fill=${ENCRE} />
    <rect x="124" y="70" width="146" height="160" fill=${c.c} />${fen(140, 84, 24, 30, nuit)}${fen(185, 84, 24, 30, nuit, nuit ? "rj-fenetre" : null)}${fen(230, 84, 24, 30, nuit)}
    <path d="M136 116 h36 M181 116 h36 M226 116 h36" stroke=${ENCRE} stroke-width="2" />
    <g filter=${nuit ? "url(#rj-lueur)" : null}><rect x="134" y="132" width="126" height="30" rx="6" fill=${ENCRE} stroke=${JAUNE} stroke-width="2.5" />
      <text x="197" y="153" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="17" fill=${nuit ? "#FFD27A" : CREME}>Monte ta boîte</text></g>
    <rect x="138" y="176" width="88" height="54" fill=${c.loc} stroke=${ENCRE} stroke-width="2.5" />
    <g class="rj-pancarte"><path d="M162 176 v12 M202 176 v12" stroke=${ENCRE} stroke-width="1.5" /><rect x="150" y="188" width="64" height="22" rx="3" fill="#fff" stroke=${BRIQUE} stroke-width="2" />
      <text x="182" y="203" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="10" fill=${BRIQUE}>À LOUER</text></g>
    <rect x="234" y="172" width="28" height="58" fill=${ENCRE} /><circle cx="256" cy="202" r="2" fill=${JAUNE} />
    <rect x="276" y="104" width="114" height="126" fill=${c.d} />${fen(292, 116, 22, 26, false)}${fen(340, 116, 22, 26, nuit, nuit ? "rj-fenetre rj-f2" : null)}
    <rect x="284" y="150" width="100" height="16" rx="3" fill=${ENCRE} /><text x="334" y="162" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="10" fill=${CREME}>FIL ROUGE</text>
    ${store(280, "rj-b")}<rect x="290" y="190" width="60" height="40" fill=${c.vit} stroke=${ENCRE} stroke-width="2.5" /><rect x="356" y="186" width="26" height="44" fill=${ENCRE} />
    ${nuit && html`<path d="M0 96 q98 30 195 6 q98 -24 195 8" fill="none" stroke=${ENCRE} stroke-width="1.5" />
      <g fill="#FFD27A">${[[30, 104], [75, 112], [120, 114], [165, 107], [215, 98], [260, 92], [305, 93], [350, 100]].map(([x, y], i) => html`<circle class="rj-ampoule" cx=${x} cy=${y} r="3.5" style=${"animation-delay:" + (-.6 * i) + "s"} />`)}</g>`}
    <rect y="230" width="390" height="44" fill=${c.sol} /><rect y="230" width="390" height="3" fill=${c.bord} />
    <g><rect x="94" y="218" width="14" height="12" fill=${BRIQUE} stroke=${ENCRE} stroke-width="2" /><circle cx="101" cy="212" r="8" fill="#5E9C6A" /></g>
    <g><rect x="264" y="218" width="14" height="12" fill=${BRIQUE} stroke=${ENCRE} stroke-width="2" /><circle cx="271" cy="212" r="8" fill="#5E9C6A" /></g>
    ${passant("rj-p1", "#3D5A80", "#F4C7A1")}${passant("rj-p2", JAUNE, "#8D5A3B")}${passant("rj-p3", BRIQUE, "#E8B48F", SARCELLE)}${passant("rj-p4", "#6D597A", "#F4C7A1")}
  </svg>`;
}
