// Début de partie (bêta 4) en deux onglets, comme une année : « 1 · La partie » puis « 2 · Ton commerce ».
// Onglet 1 : la ville illustrée et animée, la plaque du quartier, puis les trois cartes qui changent d'une partie à l'autre
// (règle du quartier, climat, ton profil). Onglet 2 : une devanture par métier et un badge qui croise le commerce avec le quartier.
// On peut revenir sur l'onglet 1 avant de valider.
import { useState, useEffect, useRef } from "preact/hooks";
import { html } from "../composants.js";
import { useAgir, euros, nomLieu, VILLES, COUL, Attente } from "./jeu.js";
import { Haut } from "./jeu-b4.js";
import { dejaVu, marquerVu } from "../vus.js";
import { jouer } from "../son.js";

const INK = "#1E1B2E", NS = "http://www.w3.org/2000/svg";
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const anime = (n, kf, o) => { try { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) n.animate(kf, { iterations: Infinity, ...o }); } catch (e) { /* rien */ } };
const R = (p, x, y, w, h, fill, extra = {}) => el("rect", { x, y, width: w, height: h, fill, stroke: INK, "stroke-width": 1.6, ...extra }, p);
const T = (p, x, y, txt, a = {}) => { const t = el("text", { x, y, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 10, ...a }, p); t.textContent = txt; return t; };
const bonhomme = (p, x, y, c, k = 1) => { const g = el("g", { transform: `translate(${x} ${y}) scale(${k})` }, p); el("rect", { x: -4, y: -12, width: 8, height: 10, rx: 3.5, fill: c, stroke: INK, "stroke-width": 1 }, g); el("circle", { cy: -15.5, r: 3.6, fill: "#E9B48F", stroke: INK, "stroke-width": 1 }, g); el("path", { d: "M-1.8 -2.5 V1 M1.8 -2.5 V1", stroke: INK, "stroke-width": 1.5 }, g); return g; };

// ---------------- les villes, de nuit ----------------
function cielNuit(s, h, id, luneX = 330) {
  s.innerHTML = `<defs><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151B45"/><stop offset=".7" stop-color="#3B2F6B"/><stop offset="1" stop-color="#7A4C7E"/></linearGradient>
    <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A4A8C"/><stop offset="1" stop-color="#162A5A"/></linearGradient>
    <radialGradient id="${id}h"><stop offset="0" stop-color="#FFD98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs>`;
  el("rect", { width: 390, height: h, fill: `url(#${id}c)` }, s);
  for (let k = 0; k < 40; k++) { const e = el("circle", { cx: (k * 97 + 7) % 390, cy: 8 + (k * 29) % 80, r: k % 6 ? .8 : 1.4, fill: "#fff", opacity: .75 }, s); if (k % 7 === 0) anime(e, [{ opacity: .2 }, { opacity: .9 }], { duration: 1400 + k * 30, direction: "alternate" }); }
  const lune = el("g", { transform: `translate(${luneX} 48)` }, s); el("circle", { r: 14, fill: "#F4EEDC" }, lune); el("circle", { cx: 6, cy: -5, r: 12, fill: "#1E2350" }, lune);
}
// une rangée d'immeubles avec fenêtres allumées au hasard
function facades(s, y, liste, toit) {
  const g = el("g", {}, s);
  liste.forEach(([x, w, hgt, c], i) => {
    el("rect", { x, y: y - hgt, width: w, height: hgt, fill: c, stroke: INK, "stroke-width": 1.4 }, g);
    if (toit === "zinc") el("path", { d: `M${x - 2} ${y - hgt} l6 -12 h${w - 8} l6 12z`, fill: "#5C6B80", stroke: INK, "stroke-width": 1.2 }, g);
    if (toit === "tuiles") el("path", { d: `M${x - 3} ${y - hgt} l${w / 2 + 3} -10 l${w / 2 + 3} 10z`, fill: "#B5523A", stroke: INK, "stroke-width": 1.2 }, g);
    if (toit === "pignon") { const n = 4, p = w / 2 / n; let d = `M${x} ${y - hgt}`; for (let k = 0; k < n; k++) d += ` v-${7} h${p}`; for (let k = 0; k < n; k++) d += ` h${p} v${7}`; el("path", { d: d + "z", fill: c, stroke: INK, "stroke-width": 1.2 }, g); }
    for (let r = 0; r < Math.floor((hgt - 6) / 17); r++) for (let k = 0; k < Math.floor((w - 4) / 13); k++) {
      const lit = (x * 7 + r * 13 + k * 5 + i) % 5 < 2;
      el("rect", { x: x + 5 + k * 13, y: y - hgt + 6 + r * 17, width: 7, height: 10, rx: toit === "tuiles" ? 0 : 1.5, fill: lit ? "#FFD98A" : "#5E587C", stroke: INK, "stroke-width": .7 }, g);
    }
  });
  return g;
}
function reverberes(s, id, y, xs) { xs.forEach((x) => { el("circle", { cx: x, cy: y - 46, r: 22, fill: `url(#${id}h)` }, s); el("path", { d: `M${x} ${y} V${y - 46} q0 -6 -6 -6`, stroke: INK, "stroke-width": 2.2, fill: "none" }, s); el("circle", { cx: x - 7, cy: y - 50, r: 4, fill: "#FFE7A3", stroke: INK, "stroke-width": 1 }, s); }); }
function eau(s, id, y, h) {
  el("rect", { y, width: 390, height: h, fill: `url(#${id}m)` }, s);
  el("path", { d: `M0 ${y} H390`, stroke: "#F4EEE4", "stroke-width": 1.5, opacity: .5 }, s);
  for (let k = 0; k < 16; k++) { const r = el("rect", { x: (k * 61) % 380, y: y + 8 + (k * 13) % (h - 12), width: 10 + (k % 4) * 6, height: 2, rx: 1, fill: "#FFD98A", opacity: .4 }, s); anime(r, [{ opacity: .1 }, { opacity: .6 }, { opacity: .1 }], { duration: 1800 + (k % 5) * 400, delay: k * 120 }); }
}
function palmier(s, x, y, h) { const g0 = el("g", { transform: `translate(${x} ${y})` }, s), g = el("g", {}, g0); g.style.transformOrigin = "0px 0px";
  el("path", { d: `M0 0 q-4 -${h / 2} 2 -${h}`, stroke: "#6B4A2E", "stroke-width": 4, fill: "none" }, g);
  [[-24, -8], [-16, 6], [18, 4], [24, -10], [0, -16], [-8, 10], [10, 12]].forEach(([dx, dy], i) => el("path", { d: `M2 -${h} q${dx / 2} ${dy - 10} ${dx} ${dy + 4}`, stroke: i % 2 ? "#2E6B4F" : "#3F8A5E", "stroke-width": 4, fill: "none", "stroke-linecap": "round" }, g));
  anime(g, [{ transform: "rotate(-1.5deg)" }, { transform: "rotate(2deg)" }], { duration: 2600 + x * 3, direction: "alternate", easing: "ease-in-out" }); }
function bateau(s, x, y, voile = "#F4EEE4") { const b = el("g", {}, s);
  el("path", { d: `M${x - 16} ${y} h32 l-5 7 h-22z`, fill: "#F4EEE4", stroke: INK, "stroke-width": 1.2 }, b);
  el("path", { d: `M${x} ${y} V${y - 26}`, stroke: INK, "stroke-width": 1.2 }, b); el("path", { d: `M${x + 1} ${y - 24} L${x + 14} ${y - 2} H${x + 1}Z`, fill: voile, stroke: INK, "stroke-width": 1 }, b);
  b.style.transformOrigin = `${x}px ${y + 4}px`; anime(b, [{ transform: "rotate(-3deg)" }, { transform: "rotate(3deg) translateY(1px)" }], { duration: 1700 + x * 2, direction: "alternate", easing: "ease-in-out" }); }
const VILLE_DESSIN = {
  nice(s) {
    cielNuit(s, 250, "vn");
    el("path", { d: "M0 120 Q40 92 90 104 T190 98 T300 92 T390 104 V140 H0Z", fill: "#2B2457" }, s);
    facades(s, 150, [[6, 46, 52, "#E8C9B0"], [52, 60, 66, "#F2D49B"], [112, 44, 48, "#E6B8A2"], [156, 92, 78, "#F4E4CF"], [248, 50, 56, "#E9C6A0"], [298, 46, 50, "#DDB89B"], [344, 52, 60, "#F0D2B4"]]);
    el("rect", { x: 186, y: 64, width: 32, height: 10, fill: "#F4E4CF", stroke: INK, "stroke-width": 1.2 }, s);
    el("path", { d: "M184 64 Q202 30 220 64Z", fill: "#E79AA0", stroke: INK, "stroke-width": 1.5 }, s);
    el("rect", { y: 150, width: 390, height: 24, fill: "#C9B79C" }, s); el("path", { d: "M0 150 H390", stroke: INK, "stroke-width": 2 }, s); el("rect", { y: 174, width: 390, height: 8, fill: "#E8DCC6" }, s);
    reverberes(s, "vn", 172, [40, 150, 260, 370]);
    palmier(s, 95, 172, 64); palmier(s, 205, 172, 72); palmier(s, 318, 172, 60);
    [[60, 168], [74, 169], [174, 168], [228, 169], [242, 168], [340, 169]].forEach(([x, y]) => { const c = el("g", { transform: `translate(${x} ${y})` }, s); el("path", { d: "M-6 0 L-4 -12 M4 0 L6 -8 M-5 -5 H7 M-4 -12 L-2 -5", stroke: "#3D8BD9", "stroke-width": 2.6, "stroke-linecap": "round" }, c); });
    eau(s, "vn", 182, 68);
  },
  paris(s) {
    cielNuit(s, 250, "vp", 340);
    // la tour Eiffel au loin, qui scintille
    const t = el("g", { transform: "translate(200 -2) scale(1.15)" }, s);
    el("path", { d: "M0 22 L-3 60 L-12 104 L-22 140 H-14 L-6 112 H6 L14 140 H22 L12 104 L3 60Z", fill: "#8A6A3F", stroke: INK, "stroke-width": 1.2 }, t);
    el("path", { d: "M-9 104 H9 M-4 60 H4", stroke: INK, "stroke-width": 1.4 }, t); el("path", { d: "M0 22 V12", stroke: INK, "stroke-width": 1.2 }, t);
    for (let k = 0; k < 14; k++) { const p = el("circle", { cx: ((k * 7) % 26) - 13, cy: 30 + k * 8, r: 1.2, fill: "#FFF6C8", opacity: 0 }, t); anime(p, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 700, delay: k * 140 }); }
    const ph = el("path", { d: "M0 16 L-80 4 L-80 10Z", fill: "#FFF6C8", opacity: .25 }, t); ph.style.transformOrigin = "0px 16px"; anime(ph, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 6000, easing: "linear" });
    // immeubles haussmanniens, toits en zinc
    facades(s, 176, [[-4, 84, 72, "#E6D6BB"], [80, 70, 64, "#EBDDC3"], [254, 62, 66, "#E3D2B4"], [316, 80, 74, "#EBDDC3"]], "zinc");
    facades(s, 176, [[150, 104, 40, "#E6D6BB"]], "zinc");
    [[0, 140], [84, 146], [258, 144], [320, 138]].forEach(([x, y]) => el("path", { d: `M${x} ${y} h60`, stroke: INK, "stroke-width": 1.6 }, s));
    // la terrasse du café et ses chaises
    R(s, 170, 150, 64, 26, "#2E6B4F"); el("path", { d: "M166 150 h72 l4 8 h-80z", fill: "#B23A48", stroke: INK, "stroke-width": 1.2 }, s);
    el("rect", { x: 176, y: 160, width: 36, height: 14, fill: "#FFD98A", stroke: INK, "stroke-width": 1 }, s);
    el("rect", { y: 176, width: 390, height: 74, fill: "#3A3557" }, s); el("path", { d: "M0 176 H390", stroke: INK, "stroke-width": 2 }, s);
    for (let k = 0; k < 20; k++) el("rect", { x: (k * 21) % 390, y: 184 + (k % 3) * 18, width: 18, height: 2, fill: "#4A4566" }, s);
    reverberes(s, "vp", 194, [30, 140, 280, 370]);
    [[150, 192], [250, 196], [96, 200]].forEach(([x, y], i) => { const b = bonhomme(s, x, y, ["#C8553D", "#2F6FB3", "#7FB069"][i], 1.2); anime(b, [{ transform: `translate(${x}px,${y}px) scale(1.2)` }, { transform: `translate(${x + 30}px,${y}px) scale(1.2)` }], { duration: 6000 + i * 1500, direction: "alternate", easing: "ease-in-out" }); });
  },
  marseille(s) {
    cielNuit(s, 250, "vm");
    // la colline et la Bonne Mère
    el("path", { d: "M180 150 Q230 70 300 64 Q350 70 390 120 V160 H180Z", fill: "#3A3462" }, s);
    const nd = el("g", { transform: "translate(300 64)" }, s);
    el("rect", { x: -12, y: -14, width: 24, height: 14, fill: "#E8DCC6", stroke: INK, "stroke-width": 1.2 }, nd); el("rect", { x: -4, y: -34, width: 8, height: 20, fill: "#E8DCC6", stroke: INK, "stroke-width": 1.2 }, nd);
    el("path", { d: "M-2 -34 V-42 M2 -34 V-42 M0 -44 l0 -3", stroke: "#F2B134", "stroke-width": 2.4 }, nd);
    const g = el("circle", { cx: 0, cy: -38, r: 12, fill: "#F2B134", opacity: .25 }, nd); anime(g, [{ opacity: .15 }, { opacity: .4 }], { duration: 1500, direction: "alternate" });
    facades(s, 150, [[0, 44, 58, "#F2D49B"], [44, 40, 66, "#E8A87C"], [84, 48, 54, "#F1C27D"], [132, 40, 70, "#E9B58A"], [172, 46, 50, "#F2D49B"]], "tuiles");
    // le Vieux-Port, ses mâts et ses bateaux
    el("rect", { y: 150, width: 390, height: 16, fill: "#C9B79C" }, s); el("path", { d: "M0 150 H390", stroke: INK, "stroke-width": 2 }, s);
    reverberes(s, "vm", 164, [26, 120, 214]);
    eau(s, "vm", 166, 84);
    [[60, 196], [130, 210], [200, 192], [270, 214], [340, 198]].forEach(([x, y], i) => bateau(s, x, y, i % 2 ? "#F2B134" : "#F4EEE4"));
  },
  lyon(s) {
    cielNuit(s, 250, "vl");
    // la colline de Fourvière et sa basilique illuminée
    el("path", { d: "M0 120 Q80 56 170 70 Q230 80 250 120 V150 H0Z", fill: "#3A3462" }, s);
    const b = el("g", { transform: "translate(140 74)" }, s);
    el("rect", { x: -26, y: -14, width: 52, height: 16, fill: "#F4EEE4", stroke: INK, "stroke-width": 1.2 }, b);
    [-22, -8, 8, 22].forEach((x) => el("rect", { x: x - 3, y: -28, width: 6, height: 16, fill: "#F4EEE4", stroke: INK, "stroke-width": 1 }, b));
    const lum = el("ellipse", { cx: 0, cy: -10, rx: 40, ry: 22, fill: "#FFD98A", opacity: .2 }, b); anime(lum, [{ opacity: .12 }, { opacity: .3 }], { duration: 2000, direction: "alternate" });
    // les façades colorées des quais de Saône
    facades(s, 160, [[0, 40, 70, "#E9A06B"], [40, 36, 78, "#F2D49B"], [76, 42, 66, "#D9725A"], [118, 38, 74, "#F1C27D"], [156, 44, 70, "#E8B4A0"], [200, 40, 76, "#F2D49B"], [240, 46, 68, "#D9725A"], [286, 40, 74, "#E9A06B"], [326, 64, 70, "#F1C27D"]], "tuiles");
    el("rect", { y: 160, width: 390, height: 12, fill: "#C9B79C" }, s); el("path", { d: "M0 160 H390", stroke: INK, "stroke-width": 2 }, s);
    reverberes(s, "vl", 170, [60, 200, 340]);
    eau(s, "vl", 172, 78);
    // la passerelle
    el("path", { d: "M120 172 Q195 140 270 172", stroke: "#E8DCC6", "stroke-width": 3, fill: "none" }, s); for (let k = 0; k < 9; k++) el("path", { d: `M${130 + k * 16} ${172 - Math.sin((k + .5) / 9 * Math.PI) * 28} v${Math.sin((k + .5) / 9 * Math.PI) * 28}`, stroke: "#E8DCC6", "stroke-width": 1 }, s);
  },
  lille(s) {
    cielNuit(s, 250, "vli", 150);
    // le beffroi
    const bf = el("g", { transform: "translate(320 0)" }, s);
    el("rect", { x: -12, y: 40, width: 24, height: 110, fill: "#B5523A", stroke: INK, "stroke-width": 1.4 }, bf);
    el("rect", { x: -9, y: 52, width: 18, height: 16, fill: "#F2E3C4", stroke: INK, "stroke-width": 1 }, bf); el("circle", { cx: 0, cy: 60, r: 5, fill: "#fff", stroke: INK, "stroke-width": 1 }, bf);
    el("path", { d: "M-14 40 L0 10 L14 40Z", fill: "#3E5C55", stroke: INK, "stroke-width": 1.4 }, bf); el("path", { d: "M0 10 V0", stroke: INK, "stroke-width": 1.4 }, bf);
    const aig = el("path", { d: "M0 60 V56", stroke: INK, "stroke-width": 1.2 }, bf); aig.style.transformOrigin = "0px 60px"; anime(aig, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 8000, easing: "linear" });
    // pignons flamands de la Grand-Place
    facades(s, 170, [[0, 46, 90, "#C9824A"], [46, 44, 98, "#E9C46A"], [90, 48, 86, "#B5523A"], [138, 44, 96, "#E8DCC6"], [182, 46, 92, "#C9824A"], [228, 44, 88, "#E9C46A"]], "pignon");
    el("rect", { y: 170, width: 390, height: 80, fill: "#4A4566" }, s); el("path", { d: "M0 170 H390", stroke: INK, "stroke-width": 2 }, s);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 26; k++) el("rect", { x: k * 15 + (r % 2) * 7, y: 176 + r * 16, width: 13, height: 13, rx: 2, fill: "#555072" }, s);
    reverberes(s, "vli", 196, [40, 170, 300]);
    // la grande roue de Noël
    const roue = el("g", { transform: "translate(268 140)" }, s); const rr = el("g", {}, roue);
    el("circle", { r: 28, fill: "none", stroke: "#F2B134", "stroke-width": 2 }, rr);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; el("path", { d: `M0 0 L${Math.cos(a) * 28} ${Math.sin(a) * 28}`, stroke: "#F2B134", "stroke-width": 1 }, rr); el("circle", { cx: Math.cos(a) * 28, cy: Math.sin(a) * 28, r: 3, fill: "#FFD98A" }, rr); }
    anime(rr, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 14000, easing: "linear" });
    el("path", { d: "M0 0 L-14 56 M0 0 L14 56", stroke: INK, "stroke-width": 2 }, roue);
  },
};
export function VilleScene({ ville }) {
  const ref = useRef(null);
  useEffect(() => { const s = ref.current; if (s) (VILLE_DESSIN[ville] || VILLE_DESSIN.paris)(s); }, [ville]);
  return html`<svg ref=${ref} class="d4-ville" viewBox="0 0 390 250" aria-label=${"La ville : " + (VILLES[ville] || ville) + ", la nuit"}></svg>`;
}

// ---------------- une devanture par métier ----------------
const FACADES = {
  restaurant(s) {
    R(s, 18, 10, 144, 86, "#7A2E22");
    el("path", { d: "M90 6 v6", stroke: INK, "stroke-width": 1.2 }, s);
    el("circle", { cx: 90, cy: 24, r: 12, fill: "#F4EEE4", stroke: INK, "stroke-width": 1.6 }, s); el("circle", { cx: 90, cy: 24, r: 7, fill: "none", stroke: "#C9A66B", "stroke-width": 1.2 }, s);
    el("path", { d: "M74 14 v8 M72 14 v5 q2 3 4 0 v-5 M74 22 v14", stroke: "#E8DCC6", "stroke-width": 1.6, fill: "none", "stroke-linecap": "round" }, s);
    el("path", { d: "M106 14 q4 6 0 12 v10", stroke: "#E8DCC6", "stroke-width": 2, fill: "none", "stroke-linecap": "round" }, s);
    el("path", { d: "M22 40 H158 L164 50 H16Z", fill: "#B23A48", stroke: INK, "stroke-width": 1.6 }, s);
    R(s, 28, 54, 82, 34, "#FFD98A");
    const chef = el("g", { transform: "translate(50 86)" }, s);
    el("rect", { x: -5, y: -15, width: 10, height: 13, rx: 4, fill: "#FFFFFF", stroke: INK, "stroke-width": 1 }, chef); el("circle", { cy: -19, r: 4, fill: "#E9B48F", stroke: INK, "stroke-width": 1 }, chef);
    el("path", { d: "M-5 -22 q-2 -9 5 -8 q5 -6 9 2 q4 1 0 6 z", fill: "#FFFFFF", stroke: INK, "stroke-width": 1 }, chef);
    anime(chef, [{ transform: "translate(50px,86px)" }, { transform: "translate(53px,86px)" }], { duration: 1200, direction: "alternate", easing: "ease-in-out" });
    el("path", { d: "M70 78 h30 M74 78 v10 M96 78 v10", stroke: INK, "stroke-width": 1.6 }, s); el("path", { d: "M78 76 h6 M88 76 h6", stroke: "#F4EEE4", "stroke-width": 2.4 }, s);
    R(s, 116, 54, 22, 42, "#2A1E1A"); R(s, 142, 58, 14, 20, "#2B2B2B"); el("path", { d: "M145 63 h8 M145 67 h6 M145 71 h7", stroke: "#F4EEE4", "stroke-width": 1 }, s);
    [[40, 104], [100, 104]].forEach(([x, y], i) => {
      el("rect", { x: x - 13, y: y - 12, width: 26, height: 6, fill: "#F4EEE4", stroke: INK, "stroke-width": 1 }, s);
      for (let k = 0; k < 4; k++) el("rect", { x: x - 13 + k * 6.5, y: y - 12, width: 3.25, height: 6, fill: "#C8553D" }, s);
      el("path", { d: `M${x - 9} ${y - 6} v8 M${x + 9} ${y - 6} v8`, stroke: INK, "stroke-width": 1.4 }, s);
      el("ellipse", { cx: x, cy: y - 13, rx: 6, ry: 1.8, fill: "#fff", stroke: INK, "stroke-width": .8 }, s);
      const f = el("path", { d: `M${x - 2} ${y - 16} q-2 -3 0 -6 q2 -3 0 -6 M${x + 2} ${y - 16} q-2 -3 0 -6`, stroke: "#F4EEE4", "stroke-width": 1.2, fill: "none", opacity: .7 }, s);
      anime(f, [{ opacity: 0, transform: "translateY(2px)" }, { opacity: .8 }, { opacity: 0, transform: "translateY(-5px)" }], { duration: 1800, delay: i * 500 });
    });
  },
  boulangerie(s) {
    R(s, 18, 10, 144, 86, "#E9D9B8");
    el("rect", { x: 64, y: 4, width: 52, height: 24, rx: 12, fill: "#24476B", stroke: "#E8C35A", "stroke-width": 1.8 }, s);
    [-24, 24].forEach((a) => el("rect", { x: 70, y: 13, width: 40, height: 6, rx: 3, fill: "#D9A05B", stroke: INK, "stroke-width": 1, transform: `rotate(${a / 2} 90 16)` }, s));
    T(s, 90, 40, "BOULANGERIE", { fill: "#24476B", "font-family": "Georgia, serif", "font-size": 10.5, "letter-spacing": 1.5 });
    el("path", { d: "M26 44 H154", stroke: "#E8C35A", "stroke-width": 1.5 }, s);
    R(s, 26, 50, 90, 40, "#FFE7B0");
    el("path", { d: "M26 70 h90 M26 82 h90", stroke: "#B9824A", "stroke-width": 1.6 }, s);
    for (let k = 0; k < 4; k++) { el("ellipse", { cx: 38 + k * 21, cy: 65, rx: 9, ry: 5, fill: "#C98A4A", stroke: INK, "stroke-width": 1 }, s); el("path", { d: `M${33 + k * 21} 64 l4 -3 M${38 + k * 21} 65 l4 -3`, stroke: INK, "stroke-width": .7 }, s); }
    for (let k = 0; k < 5; k++) el("path", { d: `M${32 + k * 17} 80 q6 -9 12 0 q-6 3 -12 0z`, fill: "#E2A85B", stroke: INK, "stroke-width": .9 }, s);
    R(s, 122, 50, 24, 46, "#24476B"); R(s, 126, 56, 16, 18, "#CFE3EE");
    el("path", { d: "M150 96 l2 -14 h14 l2 14z", fill: "#B9824A", stroke: INK, "stroke-width": 1.2 }, s);
    [153, 158, 163].forEach((x, i) => el("rect", { x: x - 2.5, y: 60 + i * 2, width: 5, height: 26, rx: 2.5, fill: "#D9A05B", stroke: INK, "stroke-width": .9 }, s));
    const c = el("g", {}, s); bonhomme(c, 0, 0, "#7FB069", 1.05); el("rect", { x: 3, y: -26, width: 4, height: 22, rx: 2, fill: "#D9A05B", stroke: INK, "stroke-width": .8, transform: "rotate(20)" }, c);
    anime(c, [{ transform: "translate(8px,108px)" }, { transform: "translate(-12px,108px)" }], { duration: 3200, direction: "alternate", easing: "ease-in-out" });
    [44, 70, 96].forEach((x, i) => { const v = el("path", { d: `M${x} 48 q-3 -4 0 -8 q3 -4 0 -8`, stroke: "#FFF8EE", "stroke-width": 1.6, fill: "none", opacity: 0, "stroke-linecap": "round" }, s); anime(v, [{ opacity: 0, transform: "translateY(3px)" }, { opacity: .75 }, { opacity: 0, transform: "translateY(-6px)" }], { duration: 2200, delay: i * 500 }); });
  },
  bar(s) {
    R(s, 18, 10, 144, 86, "#2A2540");
    for (let r = 0; r < 8; r++) for (let k = 0; k < 7; k++) el("rect", { x: 18 + k * 21 + (r % 2) * 10, y: 10 + r * 10.7, width: 20, height: 9.7, fill: "#352F52", opacity: .8 }, s);
    const neon = el("g", {}, s);
    el("path", { d: "M44 18 h24 l-12 13 z M56 31 v9 M50 40 h12", stroke: "#FF7AC6", "stroke-width": 2.4, fill: "none", "stroke-linejoin": "round", style: "filter: drop-shadow(0 0 3px #FF5FB8)" }, neon);
    T(neon, 112, 34, "BAR", { fill: "none", stroke: "#4FE3F0", "stroke-width": 1.4, "font-size": 20, style: "filter: drop-shadow(0 0 3px #4FE3F0)" });
    anime(neon, [{ opacity: 1 }, { opacity: 1, offset: .9 }, { opacity: .3, offset: .92 }, { opacity: 1, offset: .95 }, { opacity: 1 }], { duration: 3200 });
    el("path", { d: "M20 46 q35 10 70 0 q35 10 70 0", stroke: INK, "stroke-width": 1, fill: "none" }, s);
    [30, 45, 60, 75, 100, 115, 130, 145].forEach((x, i) => { const b = el("circle", { cx: x, cy: 49 + (i % 4 === 1 || i % 4 === 2 ? 2 : 0), r: 2.2, fill: "#FFD98A" }, s); anime(b, [{ opacity: .4 }, { opacity: 1 }], { duration: 900, delay: i * 150, direction: "alternate" }); });
    R(s, 28, 56, 84, 32, "#F2994A"); bonhomme(s, 48, 88, "#2A2540", 1.1); bonhomme(s, 66, 88, "#3A3550", 1.1); bonhomme(s, 92, 88, "#2A2540", 1.1);
    R(s, 120, 52, 30, 44, "#14121C"); el("path", { d: "M120 64 a15 12 0 0 1 30 0", fill: "#F2994A", stroke: INK, "stroke-width": 1.4 }, s);
    el("path", { d: "M10 96 V82 M4 82 h12 M168 96 V84 M162 84 h12", stroke: INK, "stroke-width": 2 }, s);
  },
  coiffeur(s) {
    R(s, 18, 10, 144, 86, "#EEF2F6");
    for (let r = 0; r < 9; r++) el("path", { d: `M18 ${10 + r * 9.5} H162`, stroke: "#D5DDE6", "stroke-width": .8 }, s);
    T(s, 90, 30, "Coiffeur", { fill: "#1E1B2E", "font-family": "Georgia, serif", "font-style": "italic", "font-size": 16 });
    el("path", { d: "M50 26 h-20 M130 26 h20", stroke: "#C8553D", "stroke-width": 1.5 }, s);
    R(s, 26, 40, 92, 50, "#CFE6F0");
    [44, 80].forEach((x) => { el("rect", { x: x - 10, y: 46, width: 20, height: 22, rx: 10, fill: "#E8F4FA", stroke: INK, "stroke-width": 1.2 }, s); el("path", { d: `M${x - 9} 86 v-12 h18 v12 M${x - 11} 74 h22`, stroke: INK, "stroke-width": 1.4, fill: "#B23A48" }, s); el("path", { d: `M${x} 86 v4`, stroke: INK, "stroke-width": 2 }, s); });
    R(s, 124, 40, 24, 56, "#1E1B2E"); R(s, 128, 46, 16, 22, "#CFE6F0");
    const px = 156; R(s, px, 36, 10, 44, "#fff", { rx: 5 });
    const id = "pole" + Math.random().toString(36).slice(2, 7);
    const clip = el("clipPath", { id }, s); el("rect", { x: px, y: 36, width: 10, height: 44, rx: 5 }, clip);
    const raies = el("g", { "clip-path": `url(#${id})` }, s), r2 = el("g", {}, raies);
    for (let k = -6; k < 10; k++) el("path", { d: `M${px - 4} ${36 + k * 8} l18 -10 v5 l-18 10z`, fill: k % 2 ? "#C8553D" : "#2F6FB3" }, r2);
    anime(r2, [{ transform: "translateY(0)" }, { transform: "translateY(16px)" }], { duration: 1400, easing: "linear" });
    el("rect", { x: px - 1, y: 33, width: 12, height: 4, rx: 2, fill: "#C9951F", stroke: INK, "stroke-width": 1 }, s); el("rect", { x: px - 1, y: 79, width: 12, height: 4, rx: 2, fill: "#C9951F", stroke: INK, "stroke-width": 1 }, s);
  },
  vetements(s) {
    R(s, 18, 10, 144, 86, "#F1E8DD");
    el("path", { d: "M18 22 H162 L168 34 H12Z", fill: "#1E1B2E", stroke: INK, "stroke-width": 1.6 }, s);
    for (let k = 0; k < 11; k += 2) el("path", { d: `M${18 + k * 13} 22 h13 l1 12 h-14z`, fill: "#F4EEE4" }, s);
    el("path", { d: "M90 4 q4 0 4 4 q0 3 -4 4 L70 20 h40 Z", fill: "none", stroke: "#1E1B2E", "stroke-width": 2, "stroke-linejoin": "round" }, s);
    R(s, 26, 38, 96, 52, "#FFF3DE");
    el("path", { d: "M30 44 H118", stroke: "#8A7A6A", "stroke-width": 1.5 }, s);
    const habit = (x, d, c, i) => { const g = el("g", {}, s); el("path", { d: `M${x} 44 l0 3 M${x - 7} 51 l7 -4 l7 4`, stroke: INK, "stroke-width": 1, fill: "none" }, g); el("path", { d, fill: c, stroke: INK, "stroke-width": 1.2, "stroke-linejoin": "round" }, g); g.style.transformOrigin = `${x}px 44px`; anime(g, [{ transform: "rotate(-3deg)" }, { transform: "rotate(3deg)" }], { duration: 1500 + i * 300, direction: "alternate", easing: "ease-in-out" }); };
    habit(44, "M37 51 l-8 5 l3 6 l4 -2 v16 h16 v-16 l4 2 l3 -6 l-8 -5 q-7 4 -14 0z", "#C8553D", 0);
    habit(74, "M68 51 h12 l2 8 l8 24 h-32 l8 -24z", "#2F6FB3", 1);
    habit(102, "M95 51 l-6 5 v26 h10 v-22 h6 v22 h10 v-26 l-6 -5 q-7 5 -14 0z", "#2E6B4F", 2);
    const soldes = el("g", { transform: "translate(112 84) rotate(-10)" }, s); el("rect", { x: -16, y: -7, width: 32, height: 13, rx: 2, fill: "#E5383B", stroke: INK, "stroke-width": 1 }, soldes); T(soldes, 0, 3, "SOLDES", { fill: "#fff", "font-size": 7.5 });
    anime(soldes, [{ transform: "translate(112px,84px) rotate(-10deg) scale(1)" }, { transform: "translate(112px,84px) rotate(-10deg) scale(1.12)" }], { duration: 700, direction: "alternate" });
    R(s, 128, 38, 22, 58, "#1E1B2E");
    el("path", { d: "M152 96 V70 M176 96 V70 M150 70 h28", stroke: INK, "stroke-width": 1.6 }, s);
    ["#F2B134", "#B07FD6", "#7FB069"].forEach((c, i) => el("path", { d: `M${156 + i * 7} 70 l-3 5 v12 h7 v-12 z`, fill: c, stroke: INK, "stroke-width": .8 }, s));
    const cl = el("g", {}, s); bonhomme(cl, 0, 0, "#B07FD6", 1.05); el("rect", { x: 5, y: -10, width: 7, height: 8, fill: "#F2B134", stroke: INK, "stroke-width": .8 }, cl); el("rect", { x: -12, y: -10, width: 7, height: 8, fill: "#E5383B", stroke: INK, "stroke-width": .8 }, cl);
    anime(cl, [{ transform: "translate(6px,108px)" }, { transform: "translate(14px,108px)" }], { duration: 2400, direction: "alternate", easing: "ease-in-out" });
  },
  sport(s) {
    R(s, 18, 10, 144, 86, "#8A3D2E");
    for (let r = 0; r < 9; r++) for (let k = 0; k < 8; k++) el("rect", { x: 18 + k * 18 + (r % 2) * 9, y: 10 + r * 9.5, width: 17, height: 8.5, fill: "#9C4A38", opacity: .9 }, s);
    R(s, 26, 12, 128, 22, "#1E1B2E"); T(s, 104, 27.5, "FIT CLUB", { fill: "#F2D24B", "font-size": 11, "letter-spacing": 2, style: "filter: drop-shadow(0 0 2px #F2D24B)" });
    const hn = el("path", { d: "M36 23 h28 M38 17 v12 M42 15 v16 M58 15 v16 M62 17 v12", stroke: "#F2D24B", "stroke-width": 2.6, "stroke-linecap": "round", style: "filter: drop-shadow(0 0 3px #F2D24B)" }, s);
    anime(hn, [{ opacity: 1 }, { opacity: 1, offset: .93 }, { opacity: .35, offset: .95 }, { opacity: 1 }], { duration: 2800 });
    R(s, 26, 38, 104, 52, "#9EC9DA");
    for (let k = 1; k < 4; k++) el("path", { d: `M${26 + k * 26} 38 v52`, stroke: INK, "stroke-width": 1 }, s);
    el("path", { d: "M34 84 h30 l4 -10 M64 74 v-14", stroke: INK, "stroke-width": 2, fill: "none" }, s);
    const cour = bonhomme(s, 48, 82, "#F2994A", 1); anime(cour, [{ transform: "translate(48px,82px)" }, { transform: "translate(48px,80px)" }], { duration: 260, direction: "alternate" });
    el("path", { d: "M82 84 h22 M82 80 v8 M85 78 v12 M101 78 v12 M104 80 v8", stroke: INK, "stroke-width": 2.2 }, s);
    const lev = el("g", {}, s); bonhomme(lev, 0, 0, "#2F6FB3", 1); el("path", { d: "M-4 -12 l-3 -8 M4 -12 l3 -8 M-14 -20 h28 M-14 -24 v8 M14 -24 v8", stroke: INK, "stroke-width": 2 }, lev);
    anime(lev, [{ transform: "translate(118px,88px)" }, { transform: "translate(118px,84px)" }], { duration: 700, direction: "alternate", easing: "ease-in-out" });
    R(s, 136, 44, 20, 52, "#1E1B2E");
    el("path", { d: "M8 96 a6 6 0 1 1 12 0z M11 90 a3 3 0 0 1 6 0", fill: "#1E1B2E", stroke: INK, "stroke-width": 1 }, s);
  },
  boite(s) {
    R(s, 18, 10, 144, 86, "#120E1E");
    const f = el("g", { opacity: .55 }, s);
    [["#B07FD6", -20], ["#4FE3F0", 15]].forEach(([c, a], i) => { const b = el("path", { d: "M90 30 L60 -20 L80 -20Z", fill: c, opacity: .5 }, f); b.style.transformOrigin = "90px 30px"; anime(b, [{ transform: `rotate(${a - 25}deg)` }, { transform: `rotate(${a + 25}deg)` }], { duration: 2200 + i * 500, direction: "alternate", easing: "ease-in-out" }); });
    el("path", { d: "M90 10 v6", stroke: "#888", "stroke-width": 1 }, s);
    const boule = el("circle", { cx: 90, cy: 22, r: 7, fill: "#D9D9E6", stroke: INK, "stroke-width": 1.2 }, s);
    el("path", { d: "M83 22 h14 M90 15 v14 M85 18 h10 M85 26 h10", stroke: "#9A98B0", "stroke-width": .7 }, s);
    anime(boule, [{ fill: "#D9D9E6" }, { fill: "#FFFFFF" }], { duration: 500, direction: "alternate" });
    T(s, 90, 44, "NUIT BLANCHE", { fill: "#B07FD6", "font-size": 10, "letter-spacing": 1.5, style: "filter: drop-shadow(0 0 3px #B07FD6)" });
    R(s, 74, 52, 32, 44, "#2A1E3E"); const lum = el("rect", { x: 78, y: 56, width: 24, height: 40, fill: "#B07FD6", opacity: .5 }, s); anime(lum, [{ fill: "#B07FD6" }, { fill: "#4FE3F0" }, { fill: "#FF7AC6" }], { duration: 2400 });
    el("path", { d: "M36 96 v-16 M64 96 v-16", stroke: "#C9951F", "stroke-width": 2.4 }, s); el("path", { d: "M36 82 q14 8 28 0", stroke: "#B23A48", "stroke-width": 2.6, fill: "none" }, s);
    bonhomme(s, 118, 96, "#0A0A0A", 1.3); [24, 30].forEach((x) => bonhomme(s, x, 96, "#5C3F96", .95));
  },
  bateaux(s) {
    el("rect", { x: 0, y: 72, width: 180, height: 38, fill: "#1E4F8C" }, s);
    const v = el("g", {}, s); for (let k = 0; k < 6; k++) el("path", { d: `M${k * 34} 84 q8 -4 16 0`, stroke: "#7FB8E8", "stroke-width": 1.4, fill: "none" }, v);
    anime(v, [{ transform: "translateX(0)" }, { transform: "translateX(-10px)" }], { duration: 2000, direction: "alternate", easing: "ease-in-out" });
    R(s, 0, 64, 112, 8, "#8A6A4A"); R(s, 14, 22, 84, 42, "#C9A66B");
    for (let k = 1; k < 7; k++) el("path", { d: `M14 ${22 + k * 6} h84`, stroke: "#A88452", "stroke-width": 1 }, s);
    el("path", { d: "M8 24 L56 4 L104 24Z", fill: "#2F6FB3", stroke: INK, "stroke-width": 1.6 }, s);
    R(s, 26, 26, 60, 11, "#F4EEE4"); T(s, 56, 34.5, "BATEAUX", { fill: "#2F6FB3", "font-size": 8.5, "letter-spacing": 1.5 });
    R(s, 24, 40, 24, 18, "#FFD98A"); R(s, 62, 40, 18, 24, "#2F6FB3");
    el("circle", { cx: 92, cy: 48, r: 6, fill: "none", stroke: "#fff", "stroke-width": 4 }, s); el("circle", { cx: 92, cy: 48, r: 6, fill: "none", stroke: "#C8553D", "stroke-width": 4, "stroke-dasharray": "4.7 4.7" }, s);
    el("path", { d: "M104 64 V14", stroke: INK, "stroke-width": 1.4 }, s); const d = el("path", { d: "M104 14 h16 l-4 5 l4 5 h-16z", fill: "#C8553D", stroke: INK, "stroke-width": 1 }, s);
    d.style.transformOrigin = "104px 19px"; anime(d, [{ transform: "skewY(0)" }, { transform: "skewY(-8deg)" }], { duration: 900, direction: "alternate" });
    const b = el("g", {}, s);
    el("path", { d: "M126 84 h40 l-6 8 h-28z", fill: "#F4EEE4", stroke: INK, "stroke-width": 1.4 }, b);
    el("path", { d: "M146 84 V46", stroke: INK, "stroke-width": 1.4 }, b); el("path", { d: "M147 48 L166 80 H147Z", fill: "#F4EEE4", stroke: INK, "stroke-width": 1.2 }, b); el("path", { d: "M145 52 L130 80 H145Z", fill: "#F2B134", stroke: INK, "stroke-width": 1.2 }, b);
    b.style.transformOrigin = "146px 88px"; anime(b, [{ transform: "rotate(-4deg) translateY(0)" }, { transform: "rotate(4deg) translateY(2px)" }], { duration: 1800, direction: "alternate", easing: "ease-in-out" });
  },
  casino(s) {
    R(s, 18, 10, 144, 86, "#6B1F2E");
    // marquise à ampoules qui clignotent en chenillard
    R(s, 22, 12, 136, 26, "#C9951F");
    T(s, 90, 30, "CASINO", { fill: "#6B1F2E", "font-family": "Georgia, serif", "font-size": 15, "letter-spacing": 3 });
    for (let k = 0; k < 22; k++) { const x = 24 + k * 6.3; [14, 36].forEach((y, j) => { const b = el("circle", { cx: x, cy: y, r: 1.5, fill: "#FFF6C8" }, s); anime(b, [{ opacity: 1 }, { opacity: .15 }, { opacity: 1 }], { duration: 900, delay: ((k + j * 2) % 3) * 300 }); }); }
    // vitrine : machine à sous et tapis vert
    R(s, 28, 46, 52, 42, "#1F5A3E");
    R(s, 36, 52, 36, 26, "#C9951F", { rx: 4 }); R(s, 40, 57, 28, 12, "#FFF8EE");
    const rouleau = el("g", {}, s); ["🍒", "7", "🍒"].forEach((x, i) => T(rouleau, 45 + i * 9, 66.5, x, { "font-size": 8, fill: "#B23A48" }));
    anime(rouleau, [{ opacity: 1 }, { opacity: .4 }, { opacity: 1 }], { duration: 600 });
    el("path", { d: "M74 56 v-6", stroke: INK, "stroke-width": 1.4 }, s); el("circle", { cx: 74, cy: 49, r: 2.4, fill: "#B23A48", stroke: INK, "stroke-width": .8 }, s);
    // tapis rouge et colonnes dorées
    el("path", { d: "M100 96 l8 -48 h24 l8 48z", fill: "#B23A48", stroke: INK, "stroke-width": 1.2 }, s);
    R(s, 108, 48, 24, 44, "#14121C"); [96, 140].forEach((x) => R(s, x, 46, 6, 50, "#C9951F"));
    bonhomme(s, 152, 96, "#1E1B2E", 1.2);
  },
  tacos(s) {
    R(s, 18, 10, 144, 86, "#F2B134");
    // enseigne néon : un tacos
    R(s, 26, 12, 128, 24, "#1E1B2E");
    const tc = el("g", { transform: "translate(46 24)" }, s);
    el("path", { d: "M-12 4 a12 10 0 0 1 24 0z", fill: "#F2D24B", stroke: "#FF9C2A", "stroke-width": 1.6, style: "filter: drop-shadow(0 0 2px #FF9C2A)" }, tc);
    el("path", { d: "M-9 3 q3 -4 6 0 q3 -4 6 0 q3 -4 6 0", stroke: "#7FB069", "stroke-width": 2, fill: "none" }, tc);
    T(s, 104, 29, "FRENCH TACOS", { fill: "#FFE27A", "font-size": 10.5, "letter-spacing": 1, style: "filter: drop-shadow(0 0 2px #FF9C2A)" });
    anime(tc, [{ transform: "translate(46px,24px) rotate(-6deg)" }, { transform: "translate(46px,24px) rotate(6deg)" }], { duration: 800, direction: "alternate" });
    // menus lumineux et comptoir
    R(s, 26, 42, 92, 20, "#1E1B2E"); [0, 1, 2].forEach((i) => { R(s, 30 + i * 29, 45, 26, 14, "#2C2846", { "stroke-width": .8 }); T(s, 43 + i * 29, 55, ["M", "L", "XL"][i], { fill: "#F2B134", "font-size": 8 }); });
    R(s, 26, 64, 92, 26, "#FFD98A"); bonhomme(s, 50, 88, "#C8553D", 1.05); bonhomme(s, 84, 88, "#C8553D", 1.05);
    R(s, 124, 42, 30, 54, "#C8553D"); R(s, 128, 48, 22, 18, "#FFD98A");
    // file d'étudiants et scooter de livraison
    [6, 14].forEach((x) => bonhomme(s, x, 106, "#3D8BD9", .95));
    const sc = el("g", {}, s); el("circle", { cx: -10, cy: 0, r: 4, fill: INK }, sc); el("circle", { cx: 10, cy: 0, r: 4, fill: INK }, sc); el("path", { d: "M-10 0 h14 l6 -10 M-6 -4 h10", stroke: "#C8553D", "stroke-width": 3 }, sc); R(sc, -14, -14, 10, 9, "#F2B134", { "stroke-width": 1 });
    anime(sc, [{ transform: "translate(200px,104px)" }, { transform: "translate(150px,104px)" }, { transform: "translate(150px,104px)" }, { transform: "translate(200px,104px)" }], { duration: 5000 });
  },
  brasserie(s) {
    R(s, 18, 10, 144, 86, "#8C3B2A");
    for (let r = 0; r < 9; r++) for (let k = 0; k < 8; k++) el("rect", { x: 18 + k * 18 + (r % 2) * 9, y: 10 + r * 9.5, width: 17, height: 8.5, fill: "#9E4835", opacity: .85 }, s);
    // pignon flamand
    el("path", { d: "M18 10 v-4 h12 v-4 h12 v-4 h96 v4 h12 v4 h12 v4", fill: "#8C3B2A", stroke: INK, "stroke-width": 1.4 }, s);
    // enseigne : une chope qui mousse
    const ch = el("g", { transform: "translate(90 22)" }, s);
    el("rect", { x: -8, y: -6, width: 16, height: 18, rx: 2, fill: "#F2B134", stroke: INK, "stroke-width": 1.4 }, ch); el("path", { d: "M8 -2 h4 v8 h-4", fill: "none", stroke: INK, "stroke-width": 1.4 }, ch);
    const mousse = el("path", { d: "M-9 -6 q3 -6 6 -2 q3 -5 6 0 q3 -4 6 2z", fill: "#FFF8EE", stroke: INK, "stroke-width": 1 }, ch);
    anime(mousse, [{ transform: "translateY(0)" }, { transform: "translateY(-1.5px)" }], { duration: 900, direction: "alternate" });
    T(s, 40, 26, "BIÈRE", { fill: "#F2D49B", "font-size": 8, "letter-spacing": 1 }); T(s, 140, 26, "MAISON", { fill: "#F2D49B", "font-size": 8, "letter-spacing": 1 });
    // houblon en guirlande
    el("path", { d: "M22 40 q34 8 68 0 q34 8 68 0", stroke: "#3F8A5E", "stroke-width": 1.6, fill: "none" }, s);
    [34, 56, 78, 102, 124, 146].forEach((x) => el("ellipse", { cx: x, cy: 44, rx: 3, ry: 4, fill: "#7FB069", stroke: INK, "stroke-width": .7 }, s));
    // cuves en cuivre en vitrine
    R(s, 26, 52, 90, 38, "#FFD98A");
    [44, 72, 98].forEach((x) => { el("rect", { x: x - 9, y: 58, width: 18, height: 26, rx: 8, fill: "#C9824A", stroke: INK, "stroke-width": 1.2 }, s); el("path", { d: `M${x} 58 v-4 h8`, stroke: INK, "stroke-width": 1.2, fill: "none" }, s); el("rect", { x: x - 4, y: 64, width: 3, height: 14, rx: 1.5, fill: "#F2C27D" }, s); });
    R(s, 124, 52, 28, 44, "#3A2420");
    // tonneau sur le trottoir
    el("rect", { x: 156, y: 80, width: 18, height: 16, rx: 4, fill: "#8A6A4A", stroke: INK, "stroke-width": 1.2 }, s); el("path", { d: "M156 85 h18 M156 91 h18", stroke: INK, "stroke-width": 1 }, s);
  },
};
export function Devanture({ id }) {
  const ref = useRef(null);
  useEffect(() => {
    const s = ref.current; if (!s) return; s.innerHTML = "";
    el("rect", { width: 180, height: 110, fill: "#20233F" }, s);
    for (let k = 0; k < 10; k++) el("circle", { cx: (k * 47 + 9) % 180, cy: 4 + (k * 13) % 20, r: .8, fill: "#fff", opacity: .6 }, s);
    if (id !== "bateaux") { el("rect", { x: 0, y: 96, width: 180, height: 14, fill: "#3A3557" }, s); el("path", { d: "M0 96 H180", stroke: INK, "stroke-width": 1.4 }, s); }
    (FACADES[id] || FACADES.restaurant)(s);
  }, [id]);
  return html`<svg ref=${ref} class="d4-dev" viewBox="0 0 180 110" aria-hidden="true"></svg>`;
}

// ---------------- l'écran ----------------
const ARRONDISSEMENTS = { "Le Marais": "4e ARRt", "Champs-Élysées": "8e ARRt", "Montmartre": "18e ARRt", "Châtelet-Les Halles": "1er ARRt", "Canal Saint-Martin": "10e ARRt", "Barbès": "18e ARRt" };
const PLAQUES = { paris: "#1D3E7A", marseille: "#0E6E8C", nice: "#1F6FB2", lyon: "#8C1D2C", lille: "#7A1F1F" };
const K_NOM = { aises: "aisés", etudiants: "étudiants", familles: "familles", touristes: "touristes" };
const ICONES = { regle: "🏙️", climat: "🌤️" };
// ce que le quartier favorise (+) ou défavorise (−), par clientèle
// ce que la règle du quartier et le climat favorisent (+) ou défavorisent (−), par clientèle, chacun de son côté
function tendances(c) {
  const t = { quartier: {}, climat: {} };
  for (const [src, x] of [["quartier", c.regle], ["climat", c.climat]]) for (const g of (x && x.tags) || []) { const k = K_NOM[g.k] || g.k; t[src][k] = (t[src][k] || 0) + (/baisse|moins/.test(g.fleche || "") ? -1 : 1); }
  return t;
}
// le badge dit d'où vient l'effet : le quartier (toute la partie) ou le climat (souvent quelques années seulement)
function badge(cl, t) {
  if (!cl) return null;
  const effet = (src) => Math.sign(t[src][cl.plus] || 0) - Math.sign(t[src][cl.moins] || 0);
  const plus = ["quartier", "climat"].filter((x) => effet(x) > 0), moins = ["quartier", "climat"].filter((x) => effet(x) < 0);
  const de = (l) => l.map((x) => (x === "quartier" ? "du quartier" : "du climat")).join(" et "), avec = (l) => l.map((x) => (x === "quartier" ? "le quartier" : "le climat")).join(" et ");
  if (plus.length && !moins.length) return ["bon", "✓ Profite " + de(plus)];
  if (moins.length && !plus.length) return ["mal", "⚠ Perd des clients avec " + avec(moins)];
  if (plus.length && moins.length) return ["mix", "Profite " + de(plus) + ", perd avec " + avec(moins)];
  const touche = ["quartier", "climat"].some((x) => t[x][cl.plus] || t[x][cl.moins]);
  return ["mix", touche ? "Gagne et perd ici" : "Neutre ici"];
}
const tagTxt = (g) => { const bas = /baisse|moins/.test(g.fleche || ""); return [(bas ? "↓ " : "↑ ") + (K_NOM[g.k] || g.k) + " · " + g.quand, bas]; };

export function DebutPartie4({ code, jeu }) {
  const c = jeu.contexte, m = jeu.moi, impose = jeu.secteurs && jeu.secteurs.length === 1, tuto = jeu.campagne && jeu.campagne.tuto;
  const [onglet, setOnglet] = useState(() => (dejaVu("contexte:" + code) ? 2 : 1));
  const [choix, setChoix] = useState(() => (impose ? jeu.secteurs[0].id : null));
  const [agir, occupe] = useAgir(code);
  useEffect(() => { window.scrollTo(0, 0); if (onglet === 2) marquerVu("contexte:" + code); }, [onglet]);
  if (m.secteur) return html`<div class="b3"><${Haut} jeu=${jeu} titre="Début de partie" etapes=${["La partie", "Ton commerce"]} ici=${2} /><${Attente} jeu=${jeu} texte="Les autres choisissent leur commerce" /></div>`;
  const [quartier, ville] = nomLieu(c.lieu).split(" · ");
  const titre = jeu.campagne ? "Niveau " + jeu.campagne.niveau + " · " + jeu.duree + " années" : jeu.duree + " années · " + jeu.joueurs.length + " joueurs";
  const t = tendances(c), tags = [c.regle, c.climat].flatMap((x) => (x && x.tags) || []);
  const choisi = jeu.secteurs.find((s) => s.id === choix);
  return html`<div class="b3 d4">
    <${Haut} jeu=${jeu} titre=${titre} etapes=${["La partie", "Ton commerce"]} ici=${onglet} onEtape=${(n) => { jouer("tic"); setOnglet(n); }} />
    ${onglet === 1 ? html`<div class="b3-corps d4-corps">
      <div class="d4-hero"><${VilleScene} ville=${c.lieu.ville} />
        <div class="d4-plaque" style=${"--fond:" + (PLAQUES[c.lieu.ville] || PLAQUES.paris)}><small>${ARRONDISSEMENTS[quartier] || (ville || VILLES[c.lieu.ville] || "").toUpperCase()}</small><b>${quartier.toUpperCase()}</b></div></div>
      ${jeu.campagne && jeu.campagne.etoiles && html`<div class="mission-depart"><small>TA MISSION · NIVEAU ${jeu.campagne.niveau}</small>
        <ol>${jeu.campagne.etoiles.map((e, i) => html`<li><span>${"★".repeat(i + 1)}</span>${e}</li>`)}</ol></div>`}
      ${!tuto && html`<div class="d4-sur">CE QUI COMPTE DANS CETTE PARTIE</div>
      <div class="d4-donne">
        ${[["RÈGLE DU QUARTIER", c.regle, "#5B9BE0", "regle"], ["CLIMAT", c.climat, "#F2B134", "climat"]].map(([lab, x, k, cle]) => x && html`<div class="d4-c" style=${"--k:" + k}>
          <span class="d4-ic">${x.ic || ICONES[cle]}</span><div><small>${lab}</small><b>${x.nom}</b><span>${x.desc}</span>
          ${(x.tags || []).length > 0 && html`<span class="d4-tags">${x.tags.map((g) => { const [txt, bas] = tagTxt(g); return html`<em class=${bas ? "bas" : ""}>${txt}</em>`; })}</span>`}</div></div>`)}
        <div class="d4-c profil" style="--k:#E07A5F"><span class="d4-ic">${m.profil.ic || "🧑‍💼"}</span><div><small>TON PROFIL</small><b>${m.profil.nom}</b><span>${m.profil.force}.${m.profil.faiblesse ? " " + m.profil.faiblesse : ""}</span></div></div>
      </div>`}
      <div class="d4-infos"><div>Pour démarrer<b>${euros(m.treso)}</b>${jeu.sansEmprunt ? "pas d'emprunt dans ce niveau" : "emprunt possible à 7 %/an"}</div><div>Pour gagner<b>Valoir le plus cher</b>à la fin de l'année ${jeu.duree}</div></div>
      <p class="d4-objectif">La valeur de ta boîte : <b>ta caisse moins tes dettes</b>, plus une partie de ce que tu as investi et de ton bénéfice de la dernière année.</p>
      <div class="d4-noms">${jeu.joueurs.map((j) => html`<span style=${"background:" + COUL[+j.id % COUL.length]}>${j.id === m.id ? "Toi" : j.nom}${j.bot ? " · bot" : ""}</span>`)}</div>
    </div>` : html`<div class="b3-corps d4-corps">
      <b class="d4-titre">${impose ? html`Tu ouvres : ${jeu.secteurs[0].nom.toLowerCase()}` : "Qu'est-ce que tu ouvres ?"}</b>
      <p class="d4-sous">${impose ? "Dans ce niveau, ton commerce est fixé. " : ""}Chaque commerce attire un peu plus une clientèle, et un peu moins une autre.</p>
      ${tags.length > 0 && html`<div class="d4-quartier">Dans cette partie : ${tags.map((g) => { const [txt, bas] = tagTxt(g); return html`<span class=${bas ? "bas" : ""}>${txt}</span>`; })}</div>`}
      <div class="d4-grille">${jeu.secteurs.map((s, i) => { const bd = badge(s.clientele, t); return html`<button type="button" key=${s.id} class=${"d4-com" + (choix === s.id ? " sel" : "")} style=${"animation-delay:" + i * 45 + "ms"} aria-pressed=${choix === s.id} onClick=${() => { jouer("choix"); setChoix(s.id); }}>
        <${Devanture} id=${s.id} /><span class="d4-coche" aria-hidden="true">✓</span>
        <span class="d4-n">${s.nom}</span>
        ${s.clientele && html`<span class="d4-k"><i class="pos">↑ ${s.clientele.plus}</i><i class="neg">↓ ${s.clientele.moins}</i></span>`}
        ${bd && tags.length > 0 && html`<span class=${"d4-badge " + bd[0]}>${bd[1]}</span>`}</button>`; })}</div>
      ${!impose && html`<p class="d4-note">Si plusieurs joueurs ouvrent le même commerce, ils se partagent son bonus : +10 % seul, +5 % chacun à deux, plus rien à trois.</p>`}
    </div>`}
    <div class="b3-barre"><div class="b3-barre-b">${onglet === 1
      ? html`<button type="button" class="b3-suite" onClick=${() => { jouer("tic"); setOnglet(2); }}>${impose ? "Voir mon commerce →" : "Choisir mon commerce →"}</button>`
      : html`<button type="button" class="b3-retour" onClick=${() => setOnglet(1)} aria-label="Revoir la partie">←</button><button type="button" class="b3-suite" disabled=${!choix || occupe} onClick=${() => agir("secteur", { secteur: choix })}>${impose ? "C'est parti" : choisi ? "Ouvrir : " + choisi.nom.toLowerCase() : "Choisis ton commerce"}</button>`}</div></div>
  </div>`;
}
