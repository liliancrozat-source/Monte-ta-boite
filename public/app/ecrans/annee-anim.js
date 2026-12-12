// L'année en direct : la rue raconte l'écart entre ce que la jauge annonçait et ce qui s'est vraiment passé.
// On part du chiffre de la jauge, puis chaque cause (prix des rivaux, leurs achats, tes achats, coups en douce, imprévu)
// s'anime dans la rue avec son effet sur tes clients, jusqu'au vrai chiffre. Ensuite le bilan arrive.
// Une année sans surprise dure 3 secondes ; chaque cause ajoute environ 3 secondes (moitié moins en « animations courtes »).
import { useState, useEffect, useRef } from "preact/hooks";
import { html } from "../composants.js";
import { couleurJoueur } from "./jeu.js";
import { jouer } from "../son.js";

const INK = "#1E1B2E", LUM = "#FFD98A", NS = "http://www.w3.org/2000/svg", SOL = 238;
const CLI = ["#E07A5F", "#3D8BD9", "#7FB069", "#B07FD6"];
const lireCourt = () => { try { return localStorage.getItem("mtb-anim-courte") === "1"; } catch (e) { return false; } };
const ecrireCourt = (v) => { try { localStorage.setItem("mtb-anim-courte", v ? "1" : "0"); } catch (e) { /* rien */ } };
const signe = (d) => (d > 0 ? "+" + d : d < 0 ? "−" + -d : "±0");
const liste = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l.at(-1) : l[0] || "");

// ---------- les étapes à raconter, avec leurs textes ----------
function etapesDe(b, moi, nom) {
  const cl = b.cl || {}, ec = cl.ecart;
  if (!ec) return null;
  // arrondis cumulés : les chiffres affichés tombent toujours juste
  let cum = ec.prevu, avant = Math.round(ec.prevu);
  const l = ec.etapes.map((x) => { cum += x.delta; const apres = Math.round(cum), d = apres - avant; avant = apres; return { ...x, d, apres }; }).filter((x) => x.d !== 0);
  const out = [];
  for (const x of l) {
    if (x.cle === "prix") out.push({ ...x, ic: "🏷️", titre: "Les rivaux changent leurs prix", sous: x.details.map((p) => nom(p.ref) + " " + p.de + " → " + p.a + " €").join(" · "), ligne: "Prix des rivaux", detail: x.details.map((p) => [nom(p.ref), p.de + " € → " + p.a + " €", p.a < p.de ? "neg" : "pos"]) });
    if (x.cle === "rivaux") out.push({ ...x, ic: "🏗️", titre: "Tes rivaux investissent", sous: x.details.map((p) => nom(p.ref) + " : " + liste(p.quoi)).join(" · "), ligne: "Achats des rivaux", detail: x.details.map((p) => [nom(p.ref), liste(p.quoi)]) });
    if (x.cle === "moi") out.push({ ...x, ic: "✨", titre: "Tes achats attirent du monde", sous: liste(x.details), ligne: "Tes achats (" + liste(x.details) + ")" });
    if (x.cle === "coups") { const contre = x.details.filter((c) => c.cible === moi && c.type === "rumeur");
      const txt = x.details.map((c) => (c.type === "rumeur" ? (c.cible === moi ? "rumeur sur toi" + (c.de ? " (" + nom(c.de) + ")" : "") : "rumeur sur " + nom(c.cible)) : "débauchage chez " + nom(c.cible)) + (c.pris && c.de !== moi ? ", " + nom(c.de) + " démasqué" : c.pris ? ", tu es démasqué" : ""));
      out.push({ ...x, ic: "🤫", titre: contre.length ? "Coups en douce, dont un contre toi" : "Coups en douce dans le quartier", sous: txt.join(" · "), ligne: "Coups en douce", detail: txt.map((t) => [t, ""]) }); }
    if (x.cle === "imprevu") out.push({ ...x, ic: x.details.ic, titre: x.details.nom, sous: "Pour tout le quartier", ligne: "Imprévu : " + x.details.nom.toLowerCase(), imprevu: x.details.type, detail: [[x.details.nom, "pour tout le quartier"]] });
    if (x.cle === "autre") out.push({ ...x, ic: "🔎", titre: "Autres effets", sous: "", ligne: "Autres effets" });
  }
  // la capacité ne change pas la demande, mais elle change les servis : on la raconte aussi
  if (cl.debauche) { const prod = cl.capEquipe / Math.max(1, b.moi.salaries || 1);
    out.push({ cle: "capacite", d: 0, ic: "🧑‍🍳", titre: "On débauche " + (cl.debauche > 1 ? cl.debauche + " de tes salariés" : "un de tes salariés"), sous: "Tu sers moins de monde", ligne: "Ta capacité " + Math.round(cl.capEquipe + cl.debauche * prod) + " → " + Math.round(cl.capEquipe), capacite: true }); }
  return { prevu: Math.round(ec.prevu), reel: Math.round(ec.reel), etapes: out };
}

// ---------- la scène (impératif, dans un <svg>) ----------
function scene(svg, d, cb) {
  const el = (t, a = {}, p = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  let alea = 7; const h = () => (alea = (alea * 16807) % 2147483647) / 2147483647;
  const N = d.shops.length, S = 390 / N, Wd = Math.min(112, S - 10), K = Wd / 112;
  d.shops.forEach((s, i) => { s.x = i * S + (S - Wd) / 2; s.porte = s.x + 90 * K; s.milieu = s.x + 56 * K; });
  const MOI = d.shops.find((s) => s.moi), shopDe = (ref) => d.shops.find((s) => s.id === ref);
  svg.innerHTML = "";
  el("defs").innerHTML = `<linearGradient id="aa-gc" x1="0" y1="0" x2="0" y2="1"><stop id="aa-c1" offset="0"/><stop id="aa-c2" offset="1"/></linearGradient>`;
  el("rect", { width: 390, height: 330, fill: "url(#aa-gc)" });
  const etoiles = el("g", { opacity: 0 });
  for (let k = 0; k < 30; k++) el("circle", { cx: (k * 97 + 13) % 390, cy: 44 + (k * 41) % 70, r: k % 5 ? .9 : 1.5, fill: "#fff" }, etoiles);
  const soleil = el("circle", { r: 16, fill: "#FFD45C", stroke: INK, "stroke-width": 2 });
  const lune = el("g", { opacity: 0 }); el("circle", { r: 12, fill: "#F4EEDC" }, lune); el("circle", { cx: 5, cy: -4, r: 10, fill: "#1F2A55" }, lune);
  const fond = el("g", { opacity: .55 });
  [[-10, 60, 120], [44, 52, 140], [96, 70, 108], [160, 58, 132], [214, 64, 118], [272, 56, 138], [326, 74, 112]].forEach(([x, w, hg]) => el("rect", { x, y: SOL - hg - 60, width: w, height: hg, fill: "#9DB2C8" }, fond));
  const groupe = (s, p = svg) => el("g", { transform: `translate(${s.x} ${SOL}) scale(${K}) translate(0 ${-SOL})` }, p);
  const fenetres = [];
  for (const s of d.shops) {
    const g = groupe(s), haut = SOL - 150;
    s.facade = g;
    el("rect", { x: 0, y: haut, width: 112, height: 72, fill: "#EBDDC3", stroke: INK, "stroke-width": 2.2 }, g);
    el("rect", { x: -4, y: haut - 7, width: 120, height: 8, fill: "#EBDDC3", stroke: INK, "stroke-width": 2 }, g);
    [20, 66].forEach((fx) => { el("rect", { x: fx, y: haut + 12, width: 26, height: 40, rx: 2, fill: "#B9CCDA", stroke: INK, "stroke-width": 1.6 }, g); fenetres.push([s, fx, haut + 12]); });
    el("rect", { x: -3, y: SOL - 78, width: 118, height: 78, fill: s.couleur, stroke: INK, "stroke-width": 2.6 }, g);
    el("rect", { x: -3, y: SOL - 78, width: 118, height: 78, fill: "#000", opacity: .25 }, g);
    const ay = SOL - 50;
    el("path", { d: `M2 ${ay} H70 L76 ${ay + 15} H-4Z`, fill: s.couleur, stroke: INK, "stroke-width": 2 }, g);
    for (let k = 0; k < 5; k += 2) el("path", { d: `M${2 + k * 13.6} ${ay} h13.6 l1.6 15 h-14.4z`, fill: "#FFF8EE" }, g);
    el("rect", { x: 78, y: SOL - 46, width: 26, height: 46, fill: "#3A2420", stroke: INK, "stroke-width": 2.2 }, g);
    el("rect", { x: 82, y: SOL - 41, width: 18, height: 14, fill: "#B9CCDA", stroke: INK, "stroke-width": 1 }, g);
    const c = el("g", { transform: `translate(56 ${haut - 22})` }, g);
    el("rect", { x: -30, y: -11, width: 60, height: 22, rx: 11, fill: s.moi ? "#F2B134" : "#FFF8EE", stroke: INK, "stroke-width": 2 }, c);
    const ic = el("text", { y: 5.5, "text-anchor": "middle", "font-size": 14 }, c); ic.textContent = s.ic || "🏪";
    if (s.moi) el("path", { d: "M-6 14 L0 22 L6 14Z", fill: "#F2B134", stroke: INK, "stroke-width": 1.6 }, c);
  }
  el("rect", { x: 0, y: SOL, width: 390, height: 34, fill: "#E2D6BF" }); el("path", { d: `M0 ${SOL} H390`, stroke: INK, "stroke-width": 2.4 });
  el("rect", { x: 0, y: SOL + 34, width: 390, height: 60, fill: "#8F877C" }); el("path", { d: `M0 ${SOL + 34} H390`, stroke: INK, "stroke-width": 2.4 });
  for (let k = 0; k < 10; k++) el("rect", { x: k * 44 + 6, y: SOL + 62, width: 24, height: 4, rx: 2, fill: "#FFF8EE" });
  const voile = el("rect", { width: 390, height: 330, fill: "#0E1636", opacity: 0, "pointer-events": "none" });
  const givre = el("rect", { width: 390, height: 330, fill: "#BFE3FF", opacity: 0, "pointer-events": "none" });
  const fenLum = [];
  for (const s of d.shops) {
    const g = groupe(s);
    el("rect", { x: 6, y: SOL - 36, width: 64, height: 32, fill: LUM, stroke: INK, "stroke-width": 2.4 }, g);
    s.equipe = el("g", {}, g);
    el("rect", { x: 10, y: SOL - 76, width: 92, height: 20, fill: INK, stroke: s.moi ? "#F2B134" : INK, "stroke-width": 2 }, g);
    const t = el("text", { x: 56, y: SOL - 61.5, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 12, fill: s.moi ? "#F2B134" : "#FFF8EE", "letter-spacing": 1.2 }, g);
    t.textContent = s.moi ? "TOI" : s.nom.toUpperCase().slice(0, 9);
    s.eclat = el("g", { opacity: 0 }, g); // les étincelles d'un achat
    [[8, -150], [104, -130], [56, -168], [-6, -100], [116, -92]].forEach(([x, y]) => el("path", { d: `M${x} ${SOL + y - 7} l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z`, fill: "#FFE27A", stroke: INK, "stroke-width": 1 }, s.eclat));
  }
  for (const [s, fx, fy] of fenetres) { const g = groupe(s); fenLum.push(el("rect", { x: fx, y: fy, width: 26, height: 40, rx: 2, fill: LUM, stroke: INK, "stroke-width": 1.6, opacity: 0 }, g)); }
  const personne = (x, y, couleur, parent, tablier, chapeau) => {
    const g = el("g", { transform: `translate(${x} ${y})` }, parent);
    el("rect", { x: -4.5, y: -14, width: 9, height: 11, rx: 4, fill: couleur, stroke: INK, "stroke-width": 1.2 }, g);
    if (tablier) el("rect", { x: -3, y: -11, width: 6, height: 8, fill: "#C8553D" }, g);
    el("circle", { cy: -18, r: 4.2, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, g);
    if (chapeau) el("path", { d: chapeau, fill: INK }, g);
    el("path", { d: "M-2 -3 V1 M2 -3 V1", stroke: INK, "stroke-width": 1.8 }, g);
    return g;
  };
  const dessinerEquipe = (s, n) => { s.equipe.innerHTML = ""; for (let k = 0; k < Math.min(4, n); k++) personne(16 + k * 14, SOL - 6, "#FFF8EE", s.equipe, true); };
  d.shops.forEach((s) => dessinerEquipe(s, s.moi ? d.salariesDebut : 3));
  const panne = el("rect", { width: 390, height: SOL, fill: "#05060F", opacity: 0, "pointer-events": "none" });
  const tokens = el("g"), acteurs = el("g"), neige = el("g", { opacity: 0 });
  for (let k = 0; k < 46; k++) el("circle", { cx: (k * 53) % 390, cy: (k * 37) % 330, r: k % 3 ? 1.6 : 2.4, fill: "#fff" }, neige);

  // ---------- la frise : intro, une étape par cause, fin ----------
  const R = d.court ? .45 : 1, INTRO = 1.6 * R, PAS = 3.2 * R, OUTRO = (d.etapes.length ? 2 : 1.4) * R;
  const T = INTRO + d.etapes.length * PAS + OUTRO;
  let t = 0, accel = false, fini = false, raf, last = 0, prochain = 0, etapeVue = -1, froid = false, rumeurMoi = 1;
  let clients = [], anims = [];
  const bulle = (x, y, texte, couleur, taille = 12) => {
    const g = el("g", { transform: `translate(${x} ${y})` }, tokens);
    const tx = el("text", { "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": taille, fill: couleur, stroke: "#fff", "stroke-width": 3.5, "stroke-linejoin": "round", "paint-order": "stroke" }, g);
    tx.textContent = texte; clients.push({ bulle: g, nait: t, x, y, duree: 2.2 * R });
  };
  const poids = () => d.shops.map((s) => (s.moi ? Math.max(.5, d.courant) * rumeurMoi : s.poids));
  function nouveauClient() {
    const p = poids(), tot = p.reduce((a, b) => a + b, 0);
    let u = h() * tot * 1.18, cible = null;
    for (let i = 0; i < d.shops.length; i++) { if (u < p[i]) { cible = d.shops[i]; break; } u -= p[i]; }
    const gauche = h() < .5, g = el("g", {}, tokens);
    el("ellipse", { cy: 1, rx: 5, ry: 1.6, fill: "#000", opacity: .18 }, g);
    const corps = el("g", {}, g);
    el("rect", { x: -4.5, y: -14, width: 9, height: 11, rx: 4, fill: CLI[Math.floor(h() * 4)], stroke: INK, "stroke-width": 1.2 }, corps);
    el("circle", { cy: -18, r: 4.2, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, corps);
    el("path", { d: "M-2 -3 V1 M2 -3 V1", stroke: INK, "stroke-width": 1.8 }, corps);
    const c = { g, corps, x: gauche ? -12 : 402, y: SOL + 8 + h() * 20, v: 54 + h() * 22, cible, etat: cible ? "va" : "passe", phase: h() * 6 };
    if (!cible) c.dest = gauche ? 430 : -30;
    clients.push(c);
  }
  const avancer = (c, dest, dt) => { const e = dest - c.x, pas = Math.min(Math.abs(e), c.v * dt); c.x += Math.sign(e) * pas; return Math.abs(dest - c.x) < .5; };
  // des clients en route changent d'avis : vers toi (gain) ou loin de toi (perte)
  function detourner(versMoi, autres, n) {
    let k = 0;
    for (const c of clients) {
      if (k >= n || !c.g || c.etat !== "va") continue;
      if (versMoi && c.cible !== MOI) { c.cible = MOI; k++; bulle(c.x, c.y - 26, "!", "#1E8A5E", 11); }
      else if (!versMoi && c.cible === MOI && autres.length) { c.cible = autres[Math.floor(h() * autres.length)]; k++; bulle(c.x, c.y - 26, "?!", "#D64545", 11); }
    }
  }
  function lancer(i) {
    const e = d.etapes[i], gain = e.d > 0;
    cb.etape(i);
    jouer(e.capacite || !gain ? "echec" : "succes");
    d.courant = e.apres ?? d.courant;
    const autres = d.shops.filter((s) => !s.moi), n = Math.min(6, Math.max(1, Math.round(Math.abs(e.d) / 2)));
    if (e.cle === "prix") { for (const p of e.details) { const s = shopDe(p.ref); if (s) bulle(s.milieu, SOL - 92, p.de + "€ → " + p.a + "€", p.a < p.de ? "#C8553D" : "#1E8A5E", 12); } detourner(gain, e.details.map((p) => shopDe(p.ref)).filter(Boolean), n); }
    if (e.cle === "rivaux") { for (const p of e.details) { const s = shopDe(p.ref); if (s) { anims.push({ type: "eclat", s, t0: t }); bulle(s.milieu, SOL - 178, p.quoi[0], "#7B4FC0", 13); } } detourner(gain, e.details.map((p) => shopDe(p.ref)).filter(Boolean), n); }
    if (e.cle === "moi") { anims.push({ type: "eclat", s: MOI, t0: t }); bulle(MOI.milieu, SOL - 178, e.details[0] || "", "#1E8A5E", 13); detourner(gain, autres, n); }
    if (e.cle === "coups") {
      for (const c of e.details) {
        const cible = shopDe(c.cible), de = c.de ? shopDe(c.de) : null;
        if (c.type === "rumeur" && cible) {
          const g = el("g", {}, acteurs);
          el("rect", { x: -6, y: -20, width: 12, height: 18, rx: 4, fill: "#3A3550", stroke: INK, "stroke-width": 1.3 }, g);
          el("circle", { cy: -24, r: 4.6, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, g);
          el("path", { d: "M-7 -26 h14 l-2 -6 h-10z", fill: "#3A3550", stroke: INK, "stroke-width": 1.1 }, g);
          anims.push({ type: "rumeur", g, t0: t, depart: de ? de.porte : -20, arrivee: cible.porte - 22 * K, cible, pris: c.pris });
          if (cible.moi) rumeurMoi = .9;
        }
        if (c.pris && de) bulle(de.milieu, SOL - 120, "DÉMASQUÉ", "#D64545", 11);
      }
      detourner(gain, autres, n);
    }
    if (e.cle === "imprevu") {
      const ty = e.imprevu;
      if (ty === "froid") froid = true;
      if (ty === "hygiene" || ty === "critique") anims.push({ type: "visite", g: personne(0, 0, ty === "hygiene" ? "#FFFFFF" : "#1E1B2E", acteurs, false, ty === "critique" ? "M-5 -21 q5 -6 10 0 z" : null), t0: t, ok: e.d >= 0, ty });
      if (ty === "panne") anims.push({ type: "panne", t0: t });
      if (ty === "tournage") { const g = el("g", {}, acteurs); el("path", { d: "M0 0 L-8 22 M0 0 L8 22 M0 0 V22", stroke: INK, "stroke-width": 1.6 }, g); el("rect", { x: -9, y: -10, width: 18, height: 11, rx: 2, fill: INK }, g); el("circle", { cx: 11, cy: -5, r: 4, fill: INK }, g);
        anims.push({ type: "tournage", g, cone: el("path", { d: "M0 -4 L-70 120 L70 120Z", fill: "#FFF6C8", opacity: 0 }, acteurs), t0: t }); }
      detourner(gain, autres, n);
    }
    if (e.capacite) { const g = personne(0, 0, "#FFF8EE", acteurs, true); dessinerEquipe(MOI, d.salariesFin); anims.push({ type: "debauche", g, t0: t }); d.refus = Math.min(.9, d.refusFin * 1.4); }
  }
  function animer() {
    for (const A of anims) {
      const k = Math.min(1, (t - A.t0) / (2.4 * R));
      if (A.type === "eclat") { A.s.eclat.setAttribute("opacity", k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) : 0); }
      if (A.type === "rumeur") {
        const x = k < .3 ? A.depart + (A.arrivee - A.depart) * (k / .3) : k < .75 ? A.arrivee : A.arrivee + (A.depart - A.arrivee) * ((k - .75) / .25);
        A.g.setAttribute("transform", `translate(${x} ${SOL + 12}) scale(${(k > .75 ? -1 : 1) * (Math.sign(A.arrivee - A.depart) || 1)} 1)`);
        if (k >= .3 && !A.dit) { A.dit = true; bulle(A.arrivee + 4, SOL - 22, "psst…", "#3A3550", 11); }
        if (k >= 1) A.g.setAttribute("opacity", 0);
      }
      if (A.type === "visite") {
        const x = k < .4 ? -20 + (MOI.porte + 20) * (k / .4) : MOI.porte;
        A.g.setAttribute("transform", `translate(${x} ${SOL + 12})`); A.g.setAttribute("opacity", k > .8 ? Math.max(0, 1 - (k - .8) * 5) : 1);
        if (k >= .45 && !A.dit) { A.dit = true; bulle(MOI.porte - 20, SOL - 50, A.ty === "hygiene" ? (A.ok ? "✔ CONFORME" : "✘ AMENDE") : (A.ok ? "★★★★★" : "★☆☆☆☆"), A.ok ? "#1E8A5E" : "#D64545", 12); }
      }
      if (A.type === "panne") panne.setAttribute("opacity", k < 1 && Math.sin(k * 40) > 0 ? .55 : 0);
      if (A.type === "tournage") { const x = d.shops[0].porte + 12; A.g.setAttribute("transform", `translate(${x} ${SOL + 6})`); A.cone.setAttribute("transform", `translate(${x} ${SOL - 4})`); A.cone.setAttribute("opacity", k < 1 ? .25 + .2 * Math.sin(t * 20) : 0); }
      if (A.type === "debauche") {
        const x = k < .15 ? MOI.porte : MOI.porte + (430 - MOI.porte) * Math.min(1, (k - .15) / .85);
        A.g.setAttribute("transform", `translate(${x} ${SOL + 10 - (k < .15 ? (1 - k / .15) * 8 : 0)})`);
      }
    }
    if (froid) { neige.setAttribute("opacity", 1); givre.setAttribute("opacity", .16);
      [...neige.children].forEach((n, i) => { n.setAttribute("cy", (((i * 37) % 330) + t * 60 / R * (1 + (i % 3) * .3)) % 330); n.setAttribute("cx", ((i * 53) % 390) + Math.sin(t * 2 + i) * 4); }); }
  }
  function ciel(f) {
    const cles = [[0, "#FCD7A6", "#CFE6F0"], [.25, "#7CC4F0", "#CFE6F0"], [.6, "#F79D6B", "#F6D3A0"], [.78, "#5A4C8C", "#C77D7D"], [1, "#141B3D", "#2A3466"]];
    const mix = (a, b, k) => { const p = (x) => [1, 3, 5].map((i) => parseInt(x.substr(i, 2), 16)); const A = p(a), B = p(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
    let i = 0; while (i < cles.length - 2 && f > cles[i + 1][0]) i++;
    const [f0, a0, b0] = cles[i], [f1, a1, b1] = cles[i + 1], k = Math.min(1, Math.max(0, (f - f0) / (f1 - f0)));
    svg.querySelector("#aa-c1").setAttribute("stop-color", mix(a0, a1, k)); svg.querySelector("#aa-c2").setAttribute("stop-color", mix(b0, b1, k));
    const nuit = Math.max(0, (f - .7) / .3);
    voile.setAttribute("opacity", nuit * .45); etoiles.setAttribute("opacity", nuit);
    soleil.setAttribute("cx", 40 + f * 330); soleil.setAttribute("cy", 110 - Math.sin(Math.min(1, f / .85) * Math.PI) * 70);
    soleil.setAttribute("opacity", Math.max(0, 1 - nuit * 1.6));
    lune.setAttribute("opacity", nuit); lune.setAttribute("transform", `translate(330 ${70 - nuit * 20})`);
    fenLum.forEach((w, k) => w.setAttribute("opacity", nuit > (k % 2 ? .5 : .2) ? 1 : 0));
  }
  function boucle(ts) {
    const reel = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    const dt = reel * (accel ? 3 : 1);
    if (!fini) {
      t += dt;
      const f = Math.min(1, t / T);
      ciel(f); cb.temps(f);
      const i = Math.floor((t - INTRO) / PAS);
      while (etapeVue < Math.min(i, d.etapes.length - 1)) lancer(++etapeVue);
      if (t >= T - OUTRO && etapeVue >= d.etapes.length - 1 && !boucle.outro) { boucle.outro = true; cb.etape(d.etapes.length); }
      animer();
      prochain -= reel * 5.2 * (froid ? .8 : 1);
      while (prochain <= 0 && f < .97) { nouveauClient(); prochain += 1; }
      if (t >= T) { fini = true; cb.fin(); }
    }
    for (const c of clients) {
      if (c.bulle) { const a = (t - c.nait) / c.duree; c.bulle.setAttribute("transform", `translate(${c.x} ${c.y - a * 30})`); c.bulle.setAttribute("opacity", Math.max(0, 1 - a)); if (a > 1) { c.bulle.remove(); c.fini = true; } continue; }
      if (!c.g) continue;
      c.phase += reel * 12;
      if (c.etat === "va" || c.etat === "passe" || c.etat === "part") {
        const dest = c.etat === "va" ? c.cible.porte : c.dest, dir = Math.sign(dest - c.x) || 1, arrive = avancer(c, dest, reel);
        if (c.etat === "va" && arrive) {
          if (c.cible.moi && h() < d.refus) { c.etat = "attend"; c.t0 = t; c.rang = (c.cible.file = (c.cible.file || 0) + 1); }
          else c.etat = "entre", c.t0 = t;
        }
        if ((c.etat === "passe" || c.etat === "part") && arrive) { c.g.remove(); c.g = null; continue; }
        c.corps.setAttribute("transform", `translate(0 ${Math.abs(Math.sin(c.phase)) * -1.6})`);
        c.g.setAttribute("transform", `translate(${c.x} ${c.y}) scale(${dir < 0 ? -1 : 1} 1)`);
      } else if (c.etat === "attend") {
        const x = c.cible.porte - 14 - (c.rang - 1) * 9;
        c.x += (x - c.x) * Math.min(1, reel * 6); c.g.setAttribute("transform", `translate(${c.x} ${c.y})`);
        if (t - c.t0 > 1.1 * R) {
          c.cible.file--; clients.forEach((o) => { if (o.etat === "attend" && o.cible === c.cible && o.rang > c.rang) o.rang--; });
          c.etat = "part"; c.dest = c.x < 195 ? -30 : 430; c.v = 72; c.corps.querySelector("rect").setAttribute("fill", "#9A9A9A");
          bulle(c.x, c.y - 26, "💢", "#D64545");
        }
      } else if (c.etat === "entre") {
        const a = (t - c.t0) / .35;
        c.g.setAttribute("transform", `translate(${c.cible.porte} ${c.y - a * 10}) scale(${Math.max(.1, 1 - a * .5)})`); c.g.setAttribute("opacity", Math.max(0, 1 - a));
        if (a >= 1) { c.g.remove(); c.g = null; }
      }
    }
    clients = clients.filter((c) => c.g || (c.bulle && !c.fini));
    raf = requestAnimationFrame(boucle);
  }
  boucle.outro = false;
  raf = requestAnimationFrame(boucle);
  return { accelerer: () => (accel = !accel), arreter: () => cancelAnimationFrame(raf), estAccel: () => accel };
}

// ---------- la rue et le compte, en haut du bilan ----------
// ctl.current.passer() : arrête l'animation (bouton « Passer » du bilan) ; onFin() quand l'année est finie ou passée.
export function RueAnimee({ jeu, b, onFin, ctl }) {
  const moi = jeu.moi.id, svgRef = useRef(null), moteur = useRef(null);
  const [court, setCourt] = useState(lireCourt);
  const [f, setF] = useState(0);
  const [vu, setVu] = useState(-1); // nombre d'étapes déjà racontées (-1 : l'intro)
  const [accel, setAccel] = useState(false);
  const [ouvert, setOuvert] = useState(null); // ligne du détail ouverte (qui a changé son prix, qui a acheté quoi)
  const [fini, setFini] = useState(false);
  const cl = b.cl || {};
  const nom = (ref) => (ref === moi ? "Toi" : (jeu.joueurs.find((j) => j.id === ref) || {}).nom || "?");
  const ec = etapesDe(b, moi, nom) || { prevu: Math.round(cl.demande ?? b.moi.demande), reel: Math.round(cl.demande ?? b.moi.demande), etapes: [] };
  const servi = Math.round(cl.servi ?? b.moi.clients), cap = cl.capSalle ? Math.round(Math.min(cl.capSalle, cl.capEquipe)) : null;
  useEffect(() => {
    const shops = b.classement.map((x) => ({ id: x.id, nom: x.nom, moi: x.id === moi, couleur: couleurJoueur(x.id), ic: ((jeu.joueurs.find((j) => j.id === x.id) || {}).commerce || {}).ic, poids: Math.max(.5, x.servi ?? 10) }));
    const i = shops.findIndex((s) => s.moi), m = shops.splice(i, 1)[0]; shops.splice(Math.floor(shops.length / 2), 0, m); // ta boutique au milieu
    const refusFin = ec.reel > 0 ? Math.max(0, (ec.reel - servi) / ec.reel) : 0, deb = cl.debauche || 0, salFin = b.moi.salaries || 3;
    let termine = false;
    const terminer = () => { if (termine) return; termine = true; setFini(true); setF(1); setVu(ec.etapes.length); onFin(); };
    setFini(false); setF(0); setVu(-1);
    moteur.current = scene(svgRef.current, { shops, etapes: ec.etapes, court, courant: ec.prevu, refus: deb ? refusFin * .4 : refusFin, refusFin, salariesDebut: salFin + deb, salariesFin: salFin },
      { temps: setF, etape: (i) => setVu(i), fin: () => { jouer("caisse"); terminer(); } });
    if (ctl) ctl.current = { passer: () => { moteur.current && moteur.current.arreter(); terminer(); } };
    return () => moteur.current && moteur.current.arreter();
  }, [court]);
  const toucher = () => { if (!moteur.current || fini) return; moteur.current.accelerer(); setAccel(moteur.current.estAccel()); };
  const enCours = !fini && vu >= 0 && vu < ec.etapes.length ? ec.etapes[vu] : null;
  const courant = vu < 0 ? ec.prevu : vu >= ec.etapes.length ? ec.reel : ec.etapes.slice(0, vu + 1).reduce((v, e) => e.apres ?? v, ec.prevu);
  const surprise = ec.etapes.some((e) => !e.capacite);
  return html`<div class=${"aa" + (fini ? " fini" : "")}>
      <div class="aa-ecran" onClick=${toucher}>
        <svg ref=${svgRef} viewBox="0 0 390 330" aria-label="Ton année dans la rue"></svg>
        <div class="aa-compteur"><small>${vu < 0 ? "LA JAUGE PRÉVOYAIT" : vu >= ec.etapes.length ? "EN VRAI" : "CLIENTS PAR JOUR"}</small><b key=${courant}>${courant}</b></div>
        <div class=${"aa-vite" + (accel && !fini ? " on" : "")}>⏩ ×3</div>
        ${enCours && html`<div class=${"aa-evt " + (enCours.capacite || enCours.d < 0 ? "rouge" : "vert")} key=${vu}><span class="aa-evt-ic">${enCours.ic}</span><span><b>${enCours.titre}</b><small>${enCours.sous}</small></span>${!enCours.capacite && html`<em>${signe(enCours.d)}</em>`}</div>`}
        ${!fini && vu >= ec.etapes.length && html`<div class="aa-evt fin" key="fin"><span><b>${surprise ? "Voilà d'où vient l'écart" : "Pas de surprise cette année"}</b><small>${ec.prevu} prévus → ${ec.reel} en vrai</small></span></div>`}
        ${f < .25 && !accel && !fini && ec.etapes.length > 1 && html`<div class="aa-astuce">Touche la rue pour accélérer</div>`}
      </div>
      <div class="b3-carte aa-compte">
        <div class="aa-l prevu"><span>La jauge prévoyait</span><b>${ec.prevu}</b></div>
        ${ec.etapes.map((e, i) => i <= vu && (e.detail && e.detail.length ? html`<button type="button" class=${"aa-l aa-ouv" + (ouvert === i ? " ouvert" : "")} key=${i} onClick=${(ev) => { ev.stopPropagation(); setOuvert(ouvert === i ? null : i); }} aria-expanded=${ouvert === i}>
            <span>${e.ic} ${e.ligne} <small>${ouvert === i ? "▴" : "▾"}</small></span><b class=${e.d > 0 ? "pos" : "neg"}>${signe(e.d)}</b>
            ${ouvert === i && html`<span class="aa-det">${e.detail.map(([n, v, c]) => html`<span><span>${n}</span>${v && html`<b class=${c || ""}>${v}</b>`}</span>`)}</span>`}</button>`
          : html`<div class=${"aa-l" + (e.capacite ? " cap" : "")} key=${i}><span>${e.ic} ${e.ligne}</span><b class=${e.capacite ? "" : e.d > 0 ? "pos" : "neg"}>${e.capacite ? "" : signe(e.d)}</b></div>`))}
        ${!ec.etapes.length && vu >= 0 && html`<div class="aa-l"><span>Rien d'inattendu : les rivaux et le quartier n'ont presque rien changé.</span></div>`}
        ${vu >= ec.etapes.length && html`<div class="aa-l total"><span>Veulent venir chez toi</span><b>${ec.reel}</b></div>
          <div class="aa-l servis"><span>Servis${cap != null && servi < ec.reel ? " (tu ne pouvais en servir que " + cap + ")" : ""}</span><b>${servi}${ec.reel > servi ? html` <small class="neg">· ${ec.reel - servi} repartis</small>` : ""}</b></div>`}
      </div>
      ${!fini && html`<label class="aa-court"><input type="checkbox" checked=${court} onChange=${(e) => { ecrireCourt(e.target.checked); setCourt(e.target.checked); }} /> Animations courtes</label>`}
    </div>`;
}
