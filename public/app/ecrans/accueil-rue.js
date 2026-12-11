// L'accueil vivant : la rue du soir ou de la nuit (jamais de jour dans les menus), avec passants, chat, scooter, guirlande.
// À la première ouverture de la journée : le rideau de fer de « Monte ta boîte » se lève, l'enseigne s'allume en néon,
// puis la caméra recule et la rue devient l'en-tête de l'accueil. Les autres fois, la rue apparaît directement.
// Et les deux devantures « En ligne » et « Solo ».
import { useEffect, useRef } from "preact/hooks";
import { html } from "../composants.js";

const INK = "#1E1B2E", NS = "http://www.w3.org/2000/svg", LUM = "#FFD98A";
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const doux = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
const anime = (n, kf, o) => { try { if (doux()) return n.animate(kf, { iterations: Infinity, ...o }); } catch (e) { /* rien */ } };
const bonhomme = (p, c, k = 1) => { const g = el("g", {}, p), b = el("g", { transform: `scale(${k})` }, g); el("ellipse", { cy: 1, rx: 5, ry: 1.6, fill: "#000", opacity: .2 }, b); el("rect", { x: -4.5, y: -14, width: 9, height: 11, rx: 4, fill: c, stroke: INK, "stroke-width": 1.2 }, b); el("circle", { cy: -18, r: 4.2, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, b); el("path", { d: "M-2 -3 V1 M2 -3 V1", stroke: INK, "stroke-width": 1.8 }, b); return g; };
const estNuit = () => { const h = new Date().getHours(); return !(h >= 7 && h < 21); };

function boutique(p, x, w, h, mur, enseigne, couleur) {
  const sol = 250, g = el("g", {}, p), f = [];
  el("rect", { x, y: sol - h, width: w, height: h, fill: mur, stroke: INK, "stroke-width": 2 }, g);
  el("rect", { x: x - 4, y: sol - h - 6, width: w + 8, height: 7, fill: mur, stroke: INK, "stroke-width": 1.8 }, g);
  for (let k = 0; k < Math.floor((w - 20) / 26); k++) { const fx = x + 14 + k * 26; el("rect", { x: fx, y: sol - h + 12, width: 16, height: 24, rx: 2, fill: "#5E587C", stroke: INK, "stroke-width": 1.4 }, g); f.push(el("rect", { x: fx, y: sol - h + 12, width: 16, height: 24, rx: 2, fill: LUM, stroke: INK, "stroke-width": 1.4 }, g)); }
  el("rect", { x: x - 2, y: sol - 70, width: w + 4, height: 70, fill: couleur, stroke: INK, "stroke-width": 2.2 }, g);
  el("rect", { x: x + 8, y: sol - 66, width: w - 16, height: 16, rx: 2, fill: INK }, g);
  const t = el("text", { x: x + w / 2, y: sol - 54, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 10, fill: "#FFF8EE", "letter-spacing": 1 }, g); t.textContent = enseigne;
  el("path", { d: `M${x + 4} ${sol - 46} H${x + w - 30} L${x + w - 25} ${sol - 36} H${x - 1}Z`, fill: couleur, stroke: INK, "stroke-width": 1.6 }, g);
  for (let k = 0; k < 6; k += 2) el("path", { d: `M${x + 4 + k * (w - 34) / 6} ${sol - 46} h${(w - 34) / 6} l1 10 h-${(w - 34) / 6 + 1}z`, fill: "#FFF8EE" }, g);
  el("rect", { x: x + 8, y: sol - 32, width: w - 42, height: 30, fill: LUM, stroke: INK, "stroke-width": 2 }, g);
  el("rect", { x: x + w - 28, y: sol - 40, width: 20, height: 40, fill: "#3A2420", stroke: INK, "stroke-width": 2 }, g);
  return f;
}
function dessiner(s, nuit) {
  s.innerHTML = "";
  const c1 = nuit ? "#141B3D" : "#3B2F6B", c2 = nuit ? "#3B2F6B" : "#F2996B";
  s.insertAdjacentHTML("afterbegin", `<defs><linearGradient id="av-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><radialGradient id="av-halo"><stop offset="0" stop-color="${LUM}" stop-opacity=".6"/><stop offset="1" stop-color="${LUM}" stop-opacity="0"/></radialGradient>
    <clipPath id="av-clip"><rect x="126" y="179" width="138" height="72"/></clipPath></defs>`);
  el("rect", { x: -100, y: -100, width: 600, height: 500, fill: "url(#av-ciel)" }, s);
  const cam = el("g", {}, s);
  if (nuit) for (let k = 0; k < 34; k++) { const e = el("circle", { cx: (k * 97 + 7) % 390, cy: 6 + (k * 29) % 90, r: k % 6 ? .8 : 1.4, fill: "#fff", opacity: .7 }, cam); if (k % 5 === 0) anime(e, [{ opacity: .2 }, { opacity: 1 }], { duration: 1500 + k * 20, direction: "alternate" }); }
  const l = el("g", { transform: "translate(262 38)" }, cam); el("circle", { r: 14, fill: "#F4EEDC" }, l); el("circle", { cx: 6, cy: -5, r: 12, fill: c1 }, l);
  const fond = el("g", { opacity: .5 }, cam);
  [[-10, 60, 150], [46, 50, 170], [92, 70, 140], [150, 56, 176], [200, 64, 150], [258, 56, 168], [310, 90, 144]].forEach(([x, w, h]) => el("rect", { x, y: 250 - h, width: w, height: h, fill: "#2B2650" }, fond));
  const f = [...boutique(cam, 2, 110, 150, "#E8DCC6", "LA FOURCHETTE", "#2E6B4F"), ...boutique(cam, 128, 134, 196, "#E9C9A6", "", "#8E3B2C"), ...boutique(cam, 278, 110, 156, "#D9C9E6", "FIL ROUGE", "#B23A48")];
  f.forEach((w, i) => w.setAttribute("opacity", (i * 7) % 5 < (nuit ? 3 : 2) ? 1 : 0));
  const ens = el("g", {}, cam);
  el("rect", { x: 140, y: 184, width: 110, height: 28, rx: 6, fill: INK, stroke: "#F2B134", "stroke-width": 2.4 }, ens);
  const neon = el("text", { x: 195, y: 204, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 16, fill: "#FFD45C", style: "filter: drop-shadow(0 0 3px #F2B134) drop-shadow(0 0 8px #F2B134)" }, ens); neon.textContent = "Monte ta boîte";
  const pan = el("g", { transform: "translate(180 234)" }, cam);
  el("path", { d: "M-10 -10 L0 -16 L10 -10", stroke: INK, "stroke-width": 1.4, fill: "none" }, pan);
  el("rect", { x: -24, y: -10, width: 48, height: 16, rx: 2, fill: "#FFF8EE", stroke: "#C8553D", "stroke-width": 2 }, pan);
  const tx = el("text", { y: 2, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 9, fill: "#C8553D" }, pan); tx.textContent = "À LOUER";
  pan.style.transformOrigin = "180px 218px"; anime(pan, [{ transform: "translate(180px,234px) rotate(-4deg)" }, { transform: "translate(180px,234px) rotate(4deg)" }], { duration: 2200, direction: "alternate", easing: "ease-in-out" });
  el("path", { d: "M0 86 Q100 112 195 92 T390 96", stroke: INK, "stroke-width": 1.2, fill: "none" }, cam);
  for (let k = 0; k < 16; k++) { const x = k * 26 + 6, y = 86 + Math.sin(k / 15 * Math.PI * 2) * 6 + (k < 8 ? k * 1.6 : (16 - k) * 1.2); const b = el("circle", { cx: x, cy: y + 4, r: 3, fill: ["#FFD98A", "#FF9C8F", "#8EC5FF", "#7BE0A8"][k % 4] }, cam); anime(b, [{ opacity: .35 }, { opacity: 1 }], { duration: 800 + (k % 3) * 300, delay: k * 90, direction: "alternate" }); }
  const chat = el("g", {}, cam); el("path", { d: "M0 0 q4 -8 10 -6 l2 -4 l2 4 l2 -4 l1 5 q-2 6 -8 6 q-6 2 -9 -1 M-2 -1 q-6 -4 -4 -10", fill: INK, stroke: INK, "stroke-width": 1.4 }, chat);
  anime(chat, [{ transform: "translate(20px,96px)" }, { transform: "translate(90px,96px)" }, { transform: "translate(90px,96px)" }, { transform: "translate(20px,96px)" }], { duration: 16000, easing: "ease-in-out" });
  el("rect", { x: -20, y: 250, width: 430, height: 22, fill: "#4A4566" }, cam); el("path", { d: "M-20 250 H410", stroke: INK, "stroke-width": 2 }, cam);
  el("rect", { x: -20, y: 272, width: 430, height: 40, fill: "#2C2846" }, cam);
  for (let k = 0; k < 10; k++) el("rect", { x: k * 44 + 6, y: 286, width: 24, height: 3, rx: 1.5, fill: "#FFF8EE", opacity: .6 }, cam);
  [118, 270].forEach((x) => { el("circle", { cx: x - 6, cy: 196, r: 28, fill: "url(#av-halo)" }, cam); el("path", { d: `M${x} 250 V198 q0 -6 -6 -6`, stroke: INK, "stroke-width": 2.4, fill: "none" }, cam); el("circle", { cx: x - 7, cy: 194, r: 4, fill: "#FFE7A3", stroke: INK, "stroke-width": 1 }, cam); });
  const passants = el("g", {}, cam);
  ["#E07A5F", "#3D8BD9", "#7FB069", "#B07FD6", "#F2B134"].forEach((c, i) => { const b = bonhomme(passants, c), aller = i % 2 === 0;
    anime(b, [{ transform: `translate(${aller ? -20 : 410}px, ${258 + (i % 3) * 5}px)` }, { transform: `translate(${aller ? 410 : -20}px, ${258 + (i % 3) * 5}px)` }], { duration: 9000 + i * 2300, delay: -i * 2700, easing: "linear" });
    anime(b.firstChild, [{ transform: "translateY(0)" }, { transform: "translateY(-1.6px)" }], { duration: 260, direction: "alternate" }); });
  const sc = el("g", {}, cam); el("circle", { cx: -10, cy: 0, r: 5, fill: INK }, sc); el("circle", { cx: 12, cy: 0, r: 5, fill: INK }, sc); el("path", { d: "M-10 0 h16 l7 -12 M-6 -5 h12", stroke: "#2A9D8F", "stroke-width": 4, "stroke-linecap": "round" }, sc); bonhomme(sc, "#C8553D").setAttribute("transform", "translate(0 -6)");
  anime(sc, [{ transform: "translate(-60px,292px)" }, { transform: "translate(460px,292px)" }], { duration: 7000, delay: 1500, easing: "linear" });
  const cadre = el("g", { "clip-path": "url(#av-clip)" }, cam), rideau = el("g", {}, cadre);
  el("rect", { x: 128, y: 180, width: 134, height: 70, fill: "#8A8D99", stroke: INK, "stroke-width": 2 }, rideau);
  for (let k = 0; k < 12; k++) el("path", { d: `M128 ${186 + k * 5.4} H262`, stroke: "#6E7180", "stroke-width": 1.6 }, rideau);
  el("rect", { x: 186, y: 242, width: 18, height: 5, rx: 2, fill: "#5A5D6A", stroke: INK, "stroke-width": 1 }, rideau);
  const tag = el("text", { x: 160, y: 222, "font-family": "Bricolage Grotesque, cursive", "font-weight": 800, "font-size": 14, fill: "#C8553D", transform: "rotate(-8 160 222)", opacity: .85 }, rideau); tag.textContent = "bientôt";
  rideau.style.display = "none";
  return { cam, rideau, neon };
}
// La rue. ouverture : la grande ouverture (rideau, néon, recul) ; sinon la rue est là tout de suite. pret() quand c'est fini.
export function RueVivante({ ouverture, pret }) {
  const ref = useRef(null);
  useEffect(() => {
    const s = ref.current; if (!s) return;
    const { cam, rideau, neon } = dessiner(s, estNuit());
    if (!ouverture || !doux()) { pret && pret(); return; }
    rideau.style.display = ""; neon.style.opacity = 0; cam.style.transformOrigin = "195px 215px";
    cam.animate([{ transform: "translateY(-70px) scale(1.9)" }, { transform: "translateY(-70px) scale(1.9)", offset: .6 }, { transform: "translateY(0) scale(1)" }], { duration: 3000, easing: "cubic-bezier(.6,0,.25,1)", fill: "both" });
    rideau.animate([{ transform: "translateY(0)" }, { transform: "translateY(0)", offset: .15 }, { transform: "translateY(-74px)", offset: .55 }, { transform: "translateY(-74px)" }], { duration: 1800, easing: "cubic-bezier(.5,0,.3,1)", fill: "both" });
    neon.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1, offset: .5 }, { opacity: .1, offset: .55 }, { opacity: 1, offset: .62 }, { opacity: .3, offset: .66 }, { opacity: 1, offset: .72 }, { opacity: 1 }], { duration: 2400, fill: "both" });
    const t = setTimeout(() => pret && pret(), 2500);
    return () => clearTimeout(t);
  }, []);
  return html`<svg ref=${ref} class="rue-vivante" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"></svg>`;
}
// la grande ouverture une fois par jour ; les autres fois, rien
export function ouvertureDuJour() {
  try { const j = new Date().toDateString(); if (localStorage.getItem("mtb-ouverture") === j) return false; localStorage.setItem("mtb-ouverture", j); return true; } catch (e) { return false; }
}

// ---------- les devantures « En ligne » et « Solo » ----------
export function PorteScene({ type }) {
  const ref = useRef(null);
  useEffect(() => {
    const s = ref.current; if (!s) return; s.innerHTML = "";
    if (type === "ligne") {
      el("rect", { width: 180, height: 96, fill: "#A8402C" }, s);
      el("rect", { x: 14, y: 14, width: 152, height: 70, rx: 4, fill: "#FFD98A", stroke: INK, "stroke-width": 2 }, s);
      ["#7B4FC0", "#2A9D8F", "#E09F3E", "#3D5A80"].forEach((c, i) => { const b = bonhomme(s, c, 1.5); b.setAttribute("transform", `translate(${40 + i * 34} 84)`); anime(b.firstChild, [{ transform: "scale(1.5) translateY(0)" }, { transform: "scale(1.5) translateY(-2px)" }], { duration: 400 + i * 90, direction: "alternate" }); });
      [["💬", 56, 34], ["🎲", 122, 30]].forEach(([t, x, y], i) => { const g = el("g", {}, s); el("rect", { x: x - 12, y: y - 12, width: 24, height: 20, rx: 8, fill: "#fff", stroke: INK, "stroke-width": 1.4 }, g); const tx = el("text", { x, y: y + 3, "text-anchor": "middle", "font-size": 11 }, g); tx.textContent = t;
        anime(g, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none", offset: .2 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 2600, delay: i * 1300 }); });
    } else {
      el("rect", { width: 180, height: 96, fill: "#1F7A6F" }, s);
      el("rect", { x: 14, y: 14, width: 152, height: 70, rx: 4, fill: "#BDEFE6", stroke: INK, "stroke-width": 2 }, s);
      bonhomme(s, "#7B4FC0", 1.6).setAttribute("transform", "translate(44 84)");
      [104, 132].forEach((x, i) => { const r = el("g", { transform: `translate(${x} 84)` }, s), b = el("g", {}, r);
        el("rect", { x: -9, y: -26, width: 18, height: 22, rx: 4, fill: "#8A8D99", stroke: INK, "stroke-width": 1.4 }, b);
        el("rect", { x: -7, y: -40, width: 14, height: 12, rx: 3, fill: "#B9BDC9", stroke: INK, "stroke-width": 1.4 }, b);
        const yeux = el("path", { d: "M-4 -34 h2 M2 -34 h2", stroke: "#4FE3F0", "stroke-width": 2.4, "stroke-linecap": "round" }, b);
        el("path", { d: "M0 -40 v-5", stroke: INK, "stroke-width": 1.2 }, b); el("circle", { cy: -46, r: 2, fill: "#C8553D" }, b);
        anime(yeux, [{ opacity: 1 }, { opacity: 1, offset: .9 }, { opacity: 0, offset: .95 }, { opacity: 1 }], { duration: 2600 + i * 700 });
        anime(b, [{ transform: "rotate(-4deg)" }, { transform: "rotate(4deg)" }], { duration: 900 + i * 200, direction: "alternate", easing: "ease-in-out" }); });
      const vs = el("text", { x: 76, y: 56, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 16, fill: "#1F7A6F" }, s); vs.textContent = "VS";
      anime(vs, [{ transform: "scale(1)" }, { transform: "scale(1.15)" }], { duration: 700, direction: "alternate" });
    }
  }, [type]);
  return html`<svg ref=${ref} class="porte-scene" viewBox="0 0 180 96" aria-hidden="true"></svg>`;
}
// l'écran suivant s'ouvre en cercle depuis le bouton touché, puis suite()
export function ouvrirEnCercle(e, couleur, suite) {
  if (!doux()) return suite();
  const r = e.currentTarget.getBoundingClientRect(), z = document.createElement("div");
  z.className = "cercle-ouvre"; z.style.cssText = `--zx:${r.left + r.width / 2}px;--zy:${r.top + r.height / 3}px;--zc:${couleur}`;
  document.body.append(z); requestAnimationFrame(() => z.classList.add("on"));
  setTimeout(() => { suite(); z.classList.add("fin"); setTimeout(() => z.remove(), 350); }, 420);
}
