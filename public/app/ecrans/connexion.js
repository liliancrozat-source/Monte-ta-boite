// Connexion ou création de compte : pseudo + mot de passe.
import { useState, useEffect, useRef } from "preact/hooks";
import { html } from "../composants.js";

// La rue de nuit : quatre commerces ouverts, et au milieu un local à louer qui devient ta boutique dès que tu tapes ton pseudo
const NS = "http://www.w3.org/2000/svg", INK = "#0E0C1A", LUM = "#FFD98A";
const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const lent = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function dessinerRue(s) {
  s.innerHTML = ""; const SOL = 290, doux = !lent();
  el("rect", { width: 390, height: 330, fill: "#141B3D" }, s);
  for (let k = 0; k < 34; k++) el("circle", { cx: (k * 97 + 11) % 390, cy: 6 + (k * 23) % 110, r: k % 5 ? .8 : 1.4, fill: "#fff", opacity: .6 }, s);
  el("circle", { cx: 350, cy: 100, r: 14, fill: "#F4EEE4" }, s); el("circle", { cx: 357, cy: 95, r: 12, fill: "#141B3D" }, s);
  const neon = el("g", {}, s), t1 = el("text", { x: 195, y: 62, "text-anchor": "middle", "font-family": "Bricolage Grotesque, sans-serif", "font-weight": 800, "font-size": 40, fill: "#F4EEE4", style: "paint-order:stroke", stroke: INK, "stroke-width": 6 }, neon);
  t1.textContent = "Monte ta "; el("tspan", { fill: "#F2B134" }, t1).textContent = "boîte";
  if (doux) neon.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }, { opacity: .6 }, { opacity: 1 }], { duration: 1100, delay: 200, fill: "both" });
  [[0, 74, 118, "#3F6E5A", "LA FOURNÉE", "#6FD3A2"], [74, 70, 100, "#7A3B2E", "LE COMPTOIR", "#F2B134"], [246, 70, 108, "#2F4A5C", "FIL ROUGE", "#F08A6E"], [316, 74, 124, "#4A2F5C", "LA FOURCHETTE", "#8EC5FF"]].forEach(([x, w, h, mur, nom, c]) => {
    const top = SOL - h; el("rect", { x, y: top, width: w, height: h, fill: mur, stroke: INK, "stroke-width": 2 }, s);
    el("rect", { x: x + 6, y: top + 10, width: w - 12, height: 16, rx: 3, fill: INK, stroke: c, "stroke-width": 1.5 }, s);
    el("text", { x: x + w / 2, y: top + 21.5, "text-anchor": "middle", "font-family": "Inter, sans-serif", "font-weight": 800, "font-size": 7.5, fill: "#F4EEE4" }, s).textContent = nom;
    for (let k = 0; k < 5; k++) el("path", { d: `M${x + k * w / 5} ${top + 32} h${w / 5} v8 q-${w / 10} 5 -${w / 5} 0z`, fill: k % 2 ? "#F4EEE4" : c, stroke: INK, "stroke-width": .8 }, s);
    el("rect", { x: x + 8, y: top + 50, width: w - 16, height: h - 50, fill: LUM, stroke: INK, "stroke-width": 1.4, opacity: .85 }, s);
  });
  const bx = 150, bw = 90, bh = 150, haut = SOL - bh, g = el("g", {}, s);
  el("rect", { x: bx, y: haut, width: bw, height: bh, fill: "#3A3557", stroke: INK, "stroke-width": 2.2 }, g);
  const mur = el("rect", { x: bx, y: haut, width: bw, height: bh, fill: "#C8553D", opacity: 0, stroke: INK, "stroke-width": 2.2 }, g);
  const ens = el("rect", { x: bx + 7, y: haut + 14, width: bw - 14, height: 22, rx: 4, fill: INK, stroke: "#5E587C", "stroke-width": 1.8 }, g);
  const nomT = el("text", { x: bx + bw / 2, y: haut + 29.5, "text-anchor": "middle", "font-family": "Inter, sans-serif", "font-weight": 800, "font-size": 10, fill: "#8E889A" }, g); nomT.textContent = "À LOUER";
  const store = el("g", { opacity: 0 }, g); for (let k = 0; k < 6; k++) el("path", { d: `M${bx + k * bw / 6} ${haut + 44} h${bw / 6} v10 q-${bw / 12} 6 -${bw / 6} 0z`, fill: k % 2 ? "#F4EEE4" : "#C8553D", stroke: INK, "stroke-width": .9 }, store);
  const vit = el("rect", { x: bx + 10, y: haut + 64, width: bw - 20, height: bh - 64, fill: LUM, opacity: 0, stroke: INK, "stroke-width": 1.6 }, g);
  const clip = el("clipPath", { id: "cx-rideau" }, s); el("rect", { x: bx + 10, y: haut + 60, width: bw - 20, height: bh - 60 }, clip);
  const cadre = el("g", { "clip-path": "url(#cx-rideau)" }, g), rideau = el("g", {}, cadre);
  el("rect", { x: bx + 10, y: haut + 60, width: bw - 20, height: bh - 60, fill: "#34304E", stroke: INK, "stroke-width": 1.4 }, rideau);
  for (let k = 1; k < 10; k++) el("line", { x1: bx + 10, y1: haut + 60 + k * 9, x2: bx + bw - 10, y2: haut + 60 + k * 9, stroke: INK, "stroke-width": .8, opacity: .5 }, rideau);
  const moi = el("g", { opacity: 0 }, g); el("circle", { cx: bx + bw / 2, cy: SOL - 34, r: 11, fill: "#E9B48F", stroke: INK, "stroke-width": 1.6 }, moi); el("rect", { x: bx + bw / 2 - 14, y: SOL - 23, width: 28, height: 22, rx: 8, fill: "#7B4FC0", stroke: INK, "stroke-width": 1.6 }, moi);
  el("rect", { x: 0, y: SOL, width: 390, height: 40, fill: "#24203A" }, s); el("rect", { x: 0, y: SOL, width: 390, height: 3, fill: "#3A3557" }, s);
  for (let k = 0; k < 5; k++) { const p = el("g", {}, s), col = ["#6FD3A2", "#F2B134", "#8EC5FF", "#F08A6E", "#C21E56"][k];
    el("circle", { cx: 0, cy: -18, r: 4.5, fill: "#E9B48F", stroke: INK, "stroke-width": .9 }, p); el("rect", { x: -5, y: -14, width: 10, height: 14, rx: 3.5, fill: col, stroke: INK, "stroke-width": .9 }, p);
    const y = SOL + 22 + (k % 2) * 6, a = (k * 83) % 390;
    if (doux) p.animate([{ transform: `translate(${a}px,${y}px)` }, { transform: `translate(${(a + 200) % 390}px,${y}px)` }], { duration: 9000 + k * 1500, iterations: Infinity, direction: "alternate", delay: -k * 1700 }); else p.setAttribute("transform", `translate(${a} ${y})`); }
  // ouvre (ou referme) ta boutique selon le pseudo tapé
  let ouverte = false;
  return (nom) => {
    const ok = nom.trim().length >= 3, aff = nom.trim().toUpperCase();
    nomT.textContent = ok ? (aff.length > 11 ? aff.slice(0, 10) + "…" : aff) : "À LOUER";
    nomT.setAttribute("fill", ok ? "#F2B134" : "#8E889A"); ens.setAttribute("stroke", ok ? "#F2B134" : "#5E587C");
    if (ok && !ouverte) { ouverte = true;
      if (!lent()) { rideau.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${bh}px)` }], { duration: 800, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
        [mur, store, vit, moi].forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 300 + i * 120, fill: "forwards" }));
        ens.animate([{ opacity: .3 }, { opacity: 1 }, { opacity: .5 }, { opacity: 1 }], { duration: 600, delay: 700 }); }
      else { rideau.setAttribute("transform", `translate(0 -${bh})`); [mur, store, vit, moi].forEach((x) => x.setAttribute("opacity", 1)); } }
    if (!ok && ouverte) { ouverte = false; rideau.getAnimations().forEach((x) => x.cancel()); rideau.removeAttribute("transform");
      [mur, store, vit, moi].forEach((x) => { x.getAnimations().forEach((y) => y.cancel()); x.setAttribute("opacity", 0); }); }
  };
}
function RueConnexion({ pseudo }) {
  const ref = useRef(null), maj = useRef(null);
  useEffect(() => { if (ref.current) maj.current = dessinerRue(ref.current); }, []);
  useEffect(() => { if (maj.current) maj.current(pseudo); }, [pseudo]);
  return html`<svg ref=${ref} class="cx-rue" viewBox="0 0 390 330" role="img" aria-label="Monte ta boîte : une rue de commerces la nuit, et ta future boutique au milieu"></svg>`;
}
import { api } from "../api.js";

export function Connexion({ connecte }) {
  const [mode, setMode] = useState("creer"); // "creer" | "connexion"
  const [pseudo, setPseudo] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setErreur(""); setEnvoi(true);
    try {
      const r = await api(mode === "creer" ? "/inscription" : "/connexion", { pseudo: pseudo.trim(), mdp });
      connecte(r.joueur);
    } catch (err) { setErreur(err.message); }
    setEnvoi(false);
  }
  const changer = (m) => { setMode(m); setErreur(""); };

  return html`<div class="ecran connexion cx">
    <h1 class="cx-cache">Monte ta boîte</h1>
    <${RueConnexion} pseudo=${pseudo} />
    <form class="cx-form" onSubmit=${valider} novalidate>
      <p class="cx-accroche">Ouvre ton commerce, fais tourner la boutique, et finis plus riche que tes potes.</p>
      <div class="champ">
        <label for="pseudo">Pseudo</label>
        <input id="pseudo" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="16"
          value=${pseudo} onInput=${(e) => setPseudo(e.currentTarget.value)} placeholder="Ton pseudo" />
        ${mode === "creer" && html`<span class="aide">3 à 16 caractères, c'est ce que verront les autres joueurs.</span>`}
      </div>
      <div class="champ">
        <label for="mdp">Mot de passe</label>
        <div class="mdp">
          <input id="mdp" type=${voir ? "text" : "password"} autocomplete=${mode === "creer" ? "new-password" : "current-password"}
            value=${mdp} onInput=${(e) => setMdp(e.currentTarget.value)} placeholder=${mode === "creer" ? "6 caractères minimum" : "Ton mot de passe"} />
          <button type="button" onClick=${() => setVoir(!voir)} aria-pressed=${voir}>${voir ? "Cacher" : "Voir"}</button>
        </div>
      </div>
      <p class="erreur" role="alert">${erreur}</p>
      <button class="btn btn-plein btn-large" type="submit" disabled=${envoi}>${envoi ? "Un instant…" : mode === "creer" ? "Créer mon compte" : "Me connecter"}</button>
      ${mode === "creer"
        ? html`<p class="aide-petite" style="margin:2px 0 0;text-align:center">Tu retrouveras tes parties sur n'importe quel téléphone avec ce pseudo et ce mot de passe.</p>`
        : null}
      <p class="cx-bascule">${mode === "creer" ? "Déjà un compte ? " : "Pas encore de compte ? "}<button type="button" onClick=${() => changer(mode === "creer" ? "connexion" : "creer")}>${mode === "creer" ? "Se connecter" : "Créer un compte"}</button></p>
    </form>
  </div>`;
}
