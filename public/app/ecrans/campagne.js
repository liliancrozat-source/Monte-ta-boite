// Onglet Campagne : la carte des niveaux, façon Candy Crush. Un chapitre tous les 10 niveaux, chacun avec son décor.
// Les niveaux eux-mêmes arrivent plus tard : pour l'instant la carte, la fiche d'un niveau et la porte du chapitre 2.
import { useState, useEffect } from "preact/hooks";
import { html, Barre } from "../composants.js";

const INK = "#1E1B2E";
const etoile = (x, y, t, on, rot = 0) => {
  const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? t * .45 : t; p.push(`${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`); }
  return html`<path transform=${`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})`} d=${"M" + p.join(" L") + "Z"} fill=${on ? "#F2B134" : "#E2D8C6"} stroke=${INK} stroke-width="1.6" stroke-linejoin="round" />`;
};
const arcEtoiles = (x, y, n) => [-.55, 0, .55].map((d, k) => etoile(x + 30 * Math.cos(-Math.PI / 2 + d), y + 30 * Math.sin(-Math.PI / 2 + d), 8, k < n, (k - 1) * 18));
const immeuble = (x, y, w, h, mur, toit = "#8FA3B8") => {
  const cols = Math.floor(w / 18), fy = y + h * .42;
  return html`<g><rect x=${x + 3} y=${y + 4} width=${w} height=${h} rx="3" fill=${INK} opacity=".18" />
    <rect x=${x} y=${y} width=${w} height=${h * .42} rx="3" fill=${toit} stroke=${INK} stroke-width="2" />
    ${Array.from({ length: cols }, (_, c) => html`<rect x=${x + 8 + c * 18} y=${y + 5} width="7" height="8" rx="1.5" fill="#B7C6D4" stroke=${INK} stroke-width="1.2" />`)}
    <rect x=${x} y=${fy} width=${w} height=${h * .58} fill=${mur} stroke=${INK} stroke-width="2" />
    ${[0, 1, 2].map((r) => Array.from({ length: cols }, (_, c) => html`<rect x=${x + 6 + c * 18} y=${fy + 5 + r * 11} width="8" height="7" rx="1" fill="#FFF3D6" stroke=${INK} stroke-width="1" />`))}</g>`;
};
const arbre = (x, y, r = 11) => html`<g><ellipse cx=${x + 2} cy=${y + r * .9} rx=${r} ry=${r * .35} fill=${INK} opacity=".15" /><circle cx=${x} cy=${y} r=${r} fill="#7FAE7A" stroke=${INK} stroke-width="2" /><circle cx=${x - r * .35} cy=${y - r * .3} r=${r * .35} fill="#9CC79A" /></g>`;
const terrasse = (x, y, c = "#C8553D") => [0, 1].map((k) => html`<g><circle cx=${x + k * 20} cy=${y} r="8" fill=${c} stroke=${INK} stroke-width="1.6" /><path d=${`M${x + k * 20 - 8} ${y} h16`} stroke="#FFF8EE" stroke-width="2" /></g>`);
const reverbere = (x, y) => html`<g><rect x=${x - 1} y=${y - 16} width="2" height="16" fill=${INK} /><circle cx=${x} cy=${y - 18} r="3.5" fill="#FFD27A" stroke=${INK} stroke-width="1.5" /></g>`;
const chemin = (pts) => pts.reduce((d, [x, y], i) => i === 0 ? `M${x} ${y}` : `${d} C ${pts[i - 1][0]} ${(pts[i - 1][1] + y) / 2}, ${x} ${(pts[i - 1][1] + y) / 2}, ${x} ${y}`, "");
const route = (d, fait) => html`<path d=${d} fill="none" stroke=${INK} stroke-width="30" stroke-linecap="round" />
  <path d=${d} fill="none" stroke=${fait ? "#F3E3C3" : "#CFC5B5"} stroke-width="22" stroke-linecap="round" />
  <path d=${d} fill="none" stroke=${fait ? "#E3CFA6" : "#BDB3A3"} stroke-width="22" stroke-linecap="round" stroke-dasharray="3 9" />`;

// Les 10 niveaux du chapitre 1, de bas en haut, sur une carte de 1500 de haut
const H = 1500;
const NIVEAUX = [[200, 1390], [110, 1290], [265, 1190], [235, 1060], [115, 960], [255, 860], [300, 740], [165, 640], [250, 530], [180, 430]];

function Noeud({ x, y, n, etat, choisir }) {
  const boss = n % 10 === 0;
  const clic = { onClick: () => choisir(n), style: "cursor:pointer" };
  if (etat === "actuel") return html`<g ...${clic}>
    <circle cx=${x} cy=${y} r="44" fill="#F2B134" opacity=".25" /><circle cx=${x} cy=${y} r="37" fill="none" stroke="#F2B134" stroke-width="3" stroke-dasharray="6 6" class="halo" />
    <circle cx=${x} cy=${y + 5} r="30" fill=${INK} /><circle cx=${x} cy=${y} r="30" fill="#C8553D" stroke=${INK} stroke-width="3.5" />
    <text x=${x} y=${y + 9} text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="26" fill="#fff">${n}</text>
    <g transform=${`translate(${x} ${y + 50})`}><rect x="-38" y="-12" width="76" height="24" rx="12" fill=${INK} /><text y="5" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="12" fill="#F2B134">À TOI !</text></g></g>`;
  if (etat === "verrou") { const r = boss ? 26 : 21; return html`<g ...${clic}>
    <circle cx=${x} cy=${y + 4} r=${r} fill=${INK} /><circle cx=${x} cy=${y} r=${r} fill=${boss ? "#E8D9A8" : "#D9CFC1"} stroke=${INK} stroke-width="3" />
    ${boss && html`<path d=${`M${x - 13} ${y - 26} l5 9 l8 -11 l8 11 l5 -9 v12 h-26z`} fill="#F2B134" stroke=${INK} stroke-width="2" />`}
    <rect x=${x - 7} y=${y - 1} width="14" height="11" rx="2" fill="#8E889A" /><path d=${`M${x - 4} ${y - 1} v-4 a4 4 0 0 1 8 0 v4`} fill="none" stroke="#8E889A" stroke-width="2.4" /></g>`; }
  return html`<g ...${clic}><circle cx=${x} cy=${y + 4} r="24" fill=${INK} /><circle cx=${x} cy=${y} r="24" fill="#FFF8EE" stroke=${INK} stroke-width="3" />
    <text x=${x} y=${y + 7} text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="20" fill=${INK}>${n}</text>${arcEtoiles(x, y, etat)}</g>`;
}

function Carte({ progres, choisir }) {
  const etats = NIVEAUX.map((_, i) => progres[i + 1] !== undefined ? progres[i + 1] : i === Object.keys(progres).length ? "actuel" : "verrou");
  const iActuel = Math.max(0, etats.indexOf("actuel"));
  const pts = NIVEAUX;
  return html`<svg class="carte-campagne" viewBox=${"0 0 390 " + H} aria-hidden="true">
    <rect width="390" height=${H} fill="#EFE3CC" />
    <!-- chapitre 2 : la mer et le Vieux-Port, en haut -->
    <rect width="390" height="360" fill="#7FC1DC" />
    ${[0, 1, 2, 3, 4, 5].map((k) => html`<path d=${`M${(k * 61) % 300} ${60 + k * 45} q10 -5 20 0 t20 0`} stroke="#fff" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round" />`)}
    <path d=${`M-10 150 L120 150 L120 200 L270 200 L270 150 L400 150 L400 360 L-10 360Z`} fill="#E6D3AE" stroke=${INK} stroke-width="3" />
    ${[[150, 172, "#C8553D"], [200, 164, "#2A9D8F"], [245, 174, "#F2B134"], [70, 90, "#C8553D"], [320, 80, "#2A9D8F"]].map(([x, y, c]) => html`<g transform=${`translate(${x} ${y})`}><path d="M-16 0 h32 l-5 8 h-22z" fill=${c} stroke=${INK} stroke-width="1.8" /><path d="M0 0 v-22" stroke=${INK} stroke-width="1.8" /><path d="M1 -20 l12 18 h-12z" fill="#FFF8EE" stroke=${INK} stroke-width="1.5" /></g>`)}
    <g transform="translate(345 140)"><rect x="-11" y="-60" width="22" height="60" fill="#FFF8EE" stroke=${INK} stroke-width="2.5" /><rect x="-11" y="-44" width="22" height="8" fill="#C8553D" /><rect x="-11" y="-22" width="22" height="8" fill="#C8553D" /><rect x="-15" y="-70" width="30" height="10" fill=${INK} /><circle cy="-76" r="6" fill="#F2B134" stroke=${INK} stroke-width="2" /></g>
    ${terrasse(30, 260, "#2A9D8F")}${terrasse(300, 270)}${arbre(20, 210, 10)}${arbre(370, 210, 10)}
    <path d="M-10 360 Q 40 340 90 360 T 190 360 T 290 360 T 400 360 L400 380 L-10 380Z" fill="#EFE3CC" stroke=${INK} stroke-width="3" />
    <!-- le Marais -->
    <path d="M-10 1100 C 80 1086, 170 1114, 260 1100 S 380 1088, 400 1100 L400 1144 C 320 1132, 240 1156, 150 1144 S 30 1134, -10 1144 Z" fill="#8EC3DD" stroke=${INK} stroke-width="2.5" />
    ${immeuble(8, 1010, 84, 46, "#E8C9A0")}${immeuble(300, 1250, 84, 50, "#C9A3B4")}${immeuble(18, 820, 80, 46, "#9EB89A")}${immeuble(306, 950, 76, 50, "#F2D49B")}
    ${immeuble(10, 1330, 80, 46, "#9EB89A")}${immeuble(300, 620, 80, 44, "#E8C9A0", "#7D8FA3")}${immeuble(10, 560, 90, 46, "#C9A3B4")}${immeuble(300, 420, 80, 46, "#9EB89A")}
    ${[[40, 1220], [70, 1190], [330, 1060], [355, 1170], [40, 930], [80, 900], [345, 850], [345, 800], [30, 700], [60, 470], [350, 560]].map(([x, y]) => arbre(x, y))}
    ${terrasse(170, 1290)}${terrasse(320, 1370, "#2A9D8F")}${terrasse(150, 780, "#2A9D8F")}
    ${route(chemin(pts.slice(iActuel).concat([[195, 320], [210, 230]])), false)}${route(chemin(pts.slice(0, iActuel + 1)), true)}
    ${[-21, 21].map((dx) => html`<g><rect x=${242 + dx - 3} y="1096" width="6" height="52" rx="2" fill="#D8C9A8" stroke=${INK} stroke-width="2" /></g>`)}
    ${[[165, 1270], [300, 1130], [185, 1010], [170, 900], [285, 800], [210, 600]].map(([x, y]) => reverbere(x, y))}
    <!-- la porte du chapitre 2 -->
    <g><rect x="80" y="300" width="22" height="80" fill="#E6D3AE" stroke=${INK} stroke-width="3" /><rect x="288" y="300" width="22" height="80" fill="#E6D3AE" stroke=${INK} stroke-width="3" />
      <rect x="74" y="290" width="34" height="12" fill=${INK} /><rect x="282" y="290" width="34" height="12" fill=${INK} />
      <path d="M91 304 Q 195 260 299 304" fill="none" stroke=${INK} stroke-width="10" /><path d="M91 304 Q 195 260 299 304" fill="none" stroke="#2A9D8F" stroke-width="5" />
      <rect x="105" y="308" width="180" height="40" rx="10" fill="#2A9D8F" stroke=${INK} stroke-width="3" />
      <text x="195" y="324" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="10" fill="#DFF3EF" letter-spacing="1">CHAPITRE 2 · MARSEILLE</text>
      <text x="195" y="340" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="16" fill="#fff">Le Vieux-Port</text>
      <g transform="translate(195 364)"><rect x="-66" y="-11" width="132" height="22" rx="11" fill=${INK} /><text y="5" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="11.5" fill="#F2B134">20 ★ pour entrer</text></g></g>
    ${pts.map(([x, y], i) => html`<${Noeud} x=${x} y=${y} n=${i + 1} etat=${etats[i]} choisir=${choisir} />`)}
  </svg>`;
}

function FicheNiveau({ n, fermer }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label=${"Niveau " + n}><span class="poignee" aria-hidden="true"></span>
      <div class="fiche-niv-h"><span class="num">${n}</span><div style="flex:1"><small>NIVEAU ${n} · LE MARAIS</small><h2>${n === 10 ? "Le grand final du Marais" : "Bientôt disponible"}</h2></div><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <p class="feuille-sous" style="margin:0">Les niveaux de la campagne sont en préparation : chacun aura son histoire, ses conditions (secteur imposé ou au choix, durée, budget de départ) et ses 3 étoiles à gagner.</p>
      <div class="etoiles-niv"><div class="etiq">TES ÉTOILES</div>
        ${["Finir le niveau sans faillite", "Un objectif propre au niveau", "Un défi encore plus dur"].map((t) => html`<div class="l"><span aria-hidden="true">☆</span>${t}</div>`)}</div>
      <button type="button" class="btn btn-plein btn-large" disabled>Bientôt</button>
    </div>`;
}

export function Campagne() {
  const [fiche, setFiche] = useState(null);
  const progres = {}; // niveau → étoiles ; vide tant que les niveaux ne sont pas jouables
  const etoiles = Object.values(progres).reduce((a, b) => a + b, 0);
  useEffect(() => { const el = document.querySelector(".carte-campagne"); if (el) el.scrollIntoView({ block: "end" }); scrollTo(0, document.body.scrollHeight); }, []);
  return html`<div class="ecran campagne2">
    <div class="chap-entete"><div class="l1"><div style="flex:1"><small>CHAPITRE 1 · PARIS</small><b>Le Marais</b></div><span class="et">${etoiles}<span> / 30</span> <i>★</i></span></div>
      <div class="jauge-et"><i style=${"width:" + Math.round(etoiles / 30 * 100) + "%"}></i></div></div>
    <${Carte} progres=${progres} choisir=${setFiche} />
    <div class="pied pied-campagne"><button type="button" class="btn btn-plein btn-large" onClick=${() => setFiche(Object.keys(progres).length + 1)}>Niveau ${Object.keys(progres).length + 1} · Jouer</button></div>
    ${fiche && html`<${FicheNiveau} n=${fiche} fermer=${() => setFiche(null)} />`}
    <${Barre} actif="campagne" />
  </div>`;
}
