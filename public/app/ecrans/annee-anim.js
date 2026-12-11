// L'année en direct : juste après la résolution, l'année se joue en 10 secondes dans la rue
// (3 en « animations courtes »). Les clients choisissent une boutique, ta file grossit quand ton équipe ne suit plus,
// et ce qui te concerne (coups en douce, imprévu, affaires gagnées) s'anime pendant que l'année continue.
// Les compteurs affichent les vrais chiffres du bilan ; l'animation n'est qu'une introduction : tout reste écrit ensuite.
import { useState, useEffect, useRef } from "preact/hooks";
import { html } from "../composants.js";
import { euros, couleurJoueur } from "./jeu.js";
import { jouer } from "../son.js";

const INK = "#1E1B2E", LUM = "#FFD98A", NS = "http://www.w3.org/2000/svg", SOL = 238;
const CLI = ["#E07A5F", "#3D8BD9", "#7FB069", "#B07FD6"];
const MOIS = ["JANVIER", "FÉVRIER", "MARS", "AVRIL", "MAI", "JUIN", "JUILLET", "AOÛT", "SEPTEMBRE", "OCTOBRE", "NOVEMBRE", "DÉCEMBRE"];
const lireCourt = () => { try { return localStorage.getItem("mtb-anim-courte") === "1"; } catch (e) { return false; } };
const ecrireCourt = (v) => { try { localStorage.setItem("mtb-anim-courte", v ? "1" : "0"); } catch (e) { /* rien */ } };

// ---------- les événements qui te concernent, tirés du rapport de l'année ----------
const IMP_SOUS = (im, v) => im.type === "hygiene" ? (v < 0 ? "Amende de " + euros(-v) + " chez toi" : "Ta salle passe le contrôle")
  : im.type === "panne" ? "Réparations : " + euros(-v || 0) : im.type === "greve" ? "Marchandises +10 % pour tous"
  : v > 0 ? "+" + v + " % de clients chez toi" : v < 0 ? "−" + -v + " % de clients chez toi" : "Pas d'effet chez toi";
function evenements(b, moi, nom) {
  const r = b.rapport, l = [];
  for (const c of r.coups) {
    if (c.cible === moi) l.push({ type: c.type === "rumeur" ? "rumeur" : "debauche", de: c.de, vers: moi, ic: c.type === "rumeur" ? "🤫" : "🧑‍🍳", rouge: true,
      titre: c.type === "rumeur" ? (c.de ? nom(c.de) + " lance une rumeur" : "Une rumeur court sur toi") : (c.de ? nom(c.de) + " débauche un salarié" : "On débauche un de tes salariés"),
      sous: (c.type === "rumeur" ? "−10 % de clients chez toi" : "Un salarié de moins") + (c.pris ? " · démasqué, il te paie" : ""), pris: c.pris });
    else if (c.de === moi) l.push({ type: c.type === "rumeur" ? "rumeur" : "debauche", de: moi, vers: c.cible, ic: c.type === "rumeur" ? "🤫" : "🕵️",
      titre: c.type === "rumeur" ? "Ta rumeur contre " + nom(c.cible) : "Tu débauches chez " + nom(c.cible), sous: c.pris ? "Démasqué : tu paies " + euros(c.dommages) : "Personne ne sait que c'est toi", rouge: c.pris, pris: c.pris });
  }
  const im = r.imprevu;
  if (im && im.effets && !["taxe", "loyers", "penurie", "prime"].includes(im.type)) l.push({ type: im.type, ic: im.ic, titre: im.nom, sous: IMP_SOUS(im, im.effets[moi] || 0), effet: im.effets[moi] || 0, froid: im.type === "froid", rouge: (im.effets[moi] || 0) < 0 });
  const gagnees = r.affaires.filter((a) => a.gagnants.includes(moi) && a.type !== "liquidation" || (a.type === "liquidation" && a.issue === "double" && a.gagnants.includes(moi)));
  if (gagnees.length) l.push({ type: "affaires", ic: b.affairesTitres[gagnees[0].type].ic, titre: gagnees.length > 1 ? "Tu remportes " + gagnees.length + " affaires" : "Affaire remportée", sous: gagnees.map((a) => b.affairesTitres[a.type].titre).join(" · "), vert: true });
  if ((r.b2 || []).includes(moi)) l.push({ type: "b2", ic: "🏪", titre: "Ta 2e boutique ouvre", sous: "Plus de place, plus de clients", vert: true });
  if ((r.renov || []).includes(moi)) l.push({ type: "renov", ic: "🔨", titre: "Grande rénovation", sous: "Ta boutique attire plus", vert: true });
  return l.slice(0, 5);
}

// ---------- le moteur de la scène (impératif, dans un <svg>) ----------
function scene(svg, d, hud, onFin) {
  const el = (t, a = {}, p = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  let alea = 7; const h = () => (alea = (alea * 16807) % 2147483647) / 2147483647;
  const N = d.shops.length, S = 390 / N, Wd = Math.min(112, S - 10), K = Wd / 112;
  d.shops.forEach((s, i) => { s.x = i * S + (S - Wd) / 2; s.porte = s.x + 90 * K; s.n = 0; });
  const MOI = d.shops.find((s) => s.moi);
  let soleil, lune, etoiles, voile, givre, neige, panne, tokens, acteurs, fenetres = [];
  // décor
  svg.innerHTML = "";
  el("defs").innerHTML = `<linearGradient id="aa-gc" x1="0" y1="0" x2="0" y2="1"><stop id="aa-c1" offset="0"/><stop id="aa-c2" offset="1"/></linearGradient>`;
  el("rect", { width: 390, height: 330, fill: "url(#aa-gc)" });
  etoiles = el("g", { opacity: 0 });
  for (let k = 0; k < 30; k++) el("circle", { cx: (k * 97 + 13) % 390, cy: 44 + (k * 41) % 70, r: k % 5 ? .9 : 1.5, fill: "#fff" }, etoiles);
  soleil = el("circle", { r: 16, fill: "#FFD45C", stroke: INK, "stroke-width": 2 });
  lune = el("g", { opacity: 0 }); el("circle", { r: 12, fill: "#F4EEDC" }, lune); el("circle", { cx: 5, cy: -4, r: 10, fill: "#1F2A55" }, lune);
  const fond = el("g", { opacity: .55 });
  [[-10, 60, 120], [44, 52, 140], [96, 70, 108], [160, 58, 132], [214, 64, 118], [272, 56, 138], [326, 74, 112]].forEach(([x, w, hg]) => el("rect", { x, y: SOL - hg - 60, width: w, height: hg, fill: "#9DB2C8" }, fond));
  const groupe = (s) => el("g", { transform: `translate(${s.x} ${SOL}) scale(${K}) translate(0 ${-SOL})` });
  for (const s of d.shops) {
    const g = groupe(s), haut = SOL - 150;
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
  voile = el("rect", { width: 390, height: 330, fill: "#0E1636", opacity: 0, "pointer-events": "none" });
  givre = el("rect", { width: 390, height: 330, fill: "#BFE3FF", opacity: 0, "pointer-events": "none" });
  // par-dessus la nuit : vitrines, enseignes, équipe derrière la vitrine
  const fenLum = [];
  for (const s of d.shops) {
    const g = groupe(s);
    s.vitrine = el("rect", { x: 6, y: SOL - 36, width: 64, height: 32, fill: LUM, stroke: INK, "stroke-width": 2.4 }, g);
    s.equipe = el("g", {}, g);
    el("rect", { x: 10, y: SOL - 76, width: 92, height: 20, fill: INK, stroke: s.moi ? "#F2B134" : INK, "stroke-width": 2 }, g);
    const t = el("text", { x: 56, y: SOL - 61.5, "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": 12, fill: s.moi ? "#F2B134" : "#FFF8EE", "letter-spacing": 1.2 }, g);
    t.textContent = s.moi ? "TOI" : s.nom.toUpperCase().slice(0, 9);
  }
  for (const [s, fx, fy] of fenetres) { const g = groupe(s); fenLum.push(el("rect", { x: fx, y: fy, width: 26, height: 40, rx: 2, fill: LUM, stroke: INK, "stroke-width": 1.6, opacity: 0 }, g)); }
  const dessinerEquipe = (s, n) => { s.equipe.innerHTML = ""; for (let k = 0; k < Math.min(4, n); k++) personne(16 + k * 14, SOL - 6, "#FFF8EE", s.equipe, true); };
  d.shops.forEach((s) => dessinerEquipe(s, s.moi ? d.salariesDebut : 3));
  panne = el("rect", { width: 390, height: SOL, fill: "#05060F", opacity: 0, "pointer-events": "none" });
  tokens = el("g"); acteurs = el("g"); neige = el("g", { opacity: 0 });
  for (let k = 0; k < 46; k++) el("circle", { cx: (k * 53) % 390, cy: (k * 37) % 330, r: k % 3 ? 1.6 : 2.4, fill: "#fff" }, neige);

  function personne(x, y, couleur, parent, tablier, chapeau) {
    const g = el("g", { transform: `translate(${x} ${y})` }, parent);
    el("rect", { x: -4.5, y: -14, width: 9, height: 11, rx: 4, fill: couleur, stroke: INK, "stroke-width": 1.2 }, g);
    if (tablier) el("rect", { x: -3, y: -11, width: 6, height: 8, fill: "#C8553D" }, g);
    el("circle", { cy: -18, r: 4.2, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, g);
    if (chapeau) el("path", { d: chapeau, fill: INK }, g);
    el("path", { d: "M-2 -3 V1 M2 -3 V1", stroke: INK, "stroke-width": 1.8 }, g);
    return g;
  }
  function bulle(x, y, texte, couleur, taille = 12) {
    const g = el("g", { transform: `translate(${x} ${y})` }, tokens);
    const tx = el("text", { "text-anchor": "middle", "font-family": "Bricolage Grotesque, Inter, sans-serif", "font-weight": 800, "font-size": taille, fill: couleur, stroke: "#fff", "stroke-width": 3.5, "stroke-linejoin": "round", "paint-order": "stroke" }, g);
    tx.textContent = texte; clients.push({ bulle: g, nait: t, x, y });
  }
  function piece(s) { // une pièce qui monte au-dessus de ta boutique
    const g = el("g", { transform: `translate(${s.x + 56 * K} ${SOL - 160})` }, tokens);
    el("circle", { r: 7, fill: "#F2B134", stroke: INK, "stroke-width": 1.5 }, g);
    const tx = el("text", { y: 3.5, "text-anchor": "middle", "font-size": 9, "font-weight": 800, fill: INK, "font-family": "Inter, sans-serif" }, g); tx.textContent = "€";
    clients.push({ bulle: g, nait: t, x: s.x + 56 * K, y: SOL - 160 });
  }

  // ---------- état ----------
  let t = 0, accel = false, fini = false, raf, last = 0, prochain = 0, ticSon = 0;
  let clients = [], anims = [];
  const evts = d.evts.map((e, i) => ({ ...e, f: .14 + i * (.72 / Math.max(1, d.evts.length - 1 || 1)) }));
  if (evts.length === 1) evts[0].f = .35;
  const faits = new Set();
  let rumeur = false, debauche = false, froid = false;
  const totalPoids = d.shops.reduce((s, x) => s + x.poids, 0) || 1;
  const refus = MOI.refus; // part des clients venus chez toi qui repartent
  const visuel = d.court ? 34 : 64; // groupes dessinés sur l'année (un échantillon : les compteurs, eux, sont exacts)

  function nouveauClient() {
    let u = h() * totalPoids * 1.18, cible = null;
    for (const s of d.shops) { const p = s.poids * (s.moi && rumeur ? .9 : 1); if (u < p) { cible = s; break; } u -= p; }
    const gauche = h() < .5, g = el("g", {}, tokens);
    el("ellipse", { cy: 1, rx: 5, ry: 1.6, fill: "#000", opacity: .18 }, g);
    const corps = el("g", {}, g);
    el("rect", { x: -4.5, y: -14, width: 9, height: 11, rx: 4, fill: CLI[Math.floor(h() * 4)], stroke: INK, "stroke-width": 1.2 }, corps);
    el("circle", { cy: -18, r: 4.2, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, corps);
    el("path", { d: "M-2 -3 V1 M2 -3 V1", stroke: INK, "stroke-width": 1.8 }, corps);
    const c = { g, corps, x: gauche ? -12 : 402, y: SOL + 8 + h() * 20, v: 50 + h() * 22, cible, etat: cible ? "va" : "passe", phase: h() * 6 };
    if (!cible) c.dest = gauche ? 430 : -30;
    clients.push(c);
  }
  const avancer = (c, dest, dt) => { const e = dest - c.x, pas = Math.min(Math.abs(e), c.v * dt); c.x += Math.sign(e) * pas; return Math.abs(dest - c.x) < .5; };
  const shopDe = (id) => d.shops.find((s) => s.id === id);

  function lancer(e) {
    faits.add(e); hud.evt(e); if (e.rouge) jouer("echec"); else if (e.vert) jouer("succes"); else jouer("tic");
    const A = { e, t0: t };
    if (e.type === "rumeur") {
      const vers = shopDe(e.vers), de = e.de ? shopDe(e.de) : null;
      A.g = el("g", {}, acteurs);
      el("rect", { x: -6, y: -20, width: 12, height: 18, rx: 4, fill: "#3A3550", stroke: INK, "stroke-width": 1.3 }, A.g);
      el("circle", { cy: -24, r: 4.6, fill: "#E9B48F", stroke: INK, "stroke-width": 1.2 }, A.g);
      el("path", { d: "M-7 -26 h14 l-2 -6 h-10z", fill: "#3A3550", stroke: INK, "stroke-width": 1.1 }, A.g);
      A.depart = de ? de.porte : -20; A.arrivee = vers.porte - 22 * K; A.vers = vers;
      if (vers.moi) rumeur = true;
    }
    if (e.type === "debauche") {
      const de = shopDe(e.vers), vers = e.de ? shopDe(e.de) : null; // le salarié part de chez la victime
      A.g = personne(0, 0, "#FFF8EE", acteurs, true); A.depart = de.porte; A.arrivee = vers ? vers.porte : 430;
      if (de.moi) { debauche = true; dessinerEquipe(MOI, d.salariesFin); }
      if (vers) { A.billet = el("g", { opacity: 0 }, acteurs); el("rect", { x: -11, y: -7, width: 22, height: 13, rx: 2, fill: "#7FB069", stroke: INK, "stroke-width": 1.4 }, A.billet);
        const tb = el("text", { y: 3.5, "text-anchor": "middle", "font-size": 9, "font-weight": 800, fill: INK, "font-family": "Inter, sans-serif" }, A.billet); tb.textContent = "€"; }
    }
    if (e.type === "hygiene" || e.type === "critique") {
      A.g = personne(0, 0, e.type === "hygiene" ? "#FFFFFF" : "#1E1B2E", acteurs, false, e.type === "critique" ? "M-5 -21 q5 -6 10 0 z" : null);
      A.depart = -20; A.arrivee = MOI.porte;
    }
    if (e.type === "froid") froid = true;
    if (e.type === "tournage") { A.g = el("g", {}, acteurs); el("path", { d: "M0 0 L-8 22 M0 0 L8 22 M0 0 V22", stroke: INK, "stroke-width": 1.6 }, A.g); el("rect", { x: -9, y: -10, width: 18, height: 11, rx: 2, fill: INK }, A.g); el("circle", { cx: 11, cy: -5, r: 4, fill: INK }, A.g); A.cone = el("path", { d: "M0 -4 L-70 120 L70 120Z", fill: "#FFF6C8", opacity: 0 }, acteurs); }
    anims.push(A);
  }
  function animer() {
    const dd = d.court ? .45 : 1;
    for (const A of anims) {
      const e = A.e, k = Math.min(1, (t - A.t0) / (1.5 * dd));
      if (e.type === "rumeur") {
        const x = k < .3 ? A.depart + (A.arrivee - A.depart) * (k / .3) : k < .75 ? A.arrivee : A.arrivee + (A.depart - A.arrivee) * ((k - .75) / .25);
        A.g.setAttribute("transform", `translate(${x} ${SOL + 12}) scale(${(k > .75 ? -1 : 1) * Math.sign(A.arrivee - A.depart || 1)} 1)`);
        if (k >= .3 && !A.dit) { A.dit = true; bulle(A.arrivee + 4, SOL - 22, "psst…", "#3A3550", 11);
          for (const c of clients) if (c.g && c.etat === "va" && c.cible === A.vers && h() < .55) { const autres = d.shops.filter((s) => s !== A.vers); if (!autres.length) break; c.cible = autres[Math.floor(h() * autres.length)]; bulle(c.x, c.y - 26, "?!", "#D64545", 11); }
          if (e.pris) bulle(A.arrivee, SOL - 40, "DÉMASQUÉ", "#D64545", 11); }
      }
      if (e.type === "debauche") {
        const x = k < .15 ? A.depart : A.depart + (A.arrivee - A.depart) * Math.min(1, (k - .15) / .7);
        A.g.setAttribute("transform", `translate(${x} ${SOL + 10 - (k < .15 ? (1 - k / .15) * 8 : 0)})`);
        A.g.setAttribute("opacity", k > .9 ? Math.max(0, 1 - (k - .9) * 10) : 1);
        if (A.billet) { A.billet.setAttribute("opacity", k < .85 ? Math.min(1, k * 4) : 0); A.billet.setAttribute("transform", `translate(${A.arrivee} ${SOL - 56 + Math.sin(t * 9) * 2})`); }
        if (k >= .5 && e.pris && !A.dit) { A.dit = true; bulle(x, SOL - 30, "DÉMASQUÉ", "#D64545", 11); }
      }
      if (e.type === "hygiene" || e.type === "critique") {
        const x = k < .4 ? A.depart + (A.arrivee - A.depart) * (k / .4) : A.arrivee;
        A.g.setAttribute("transform", `translate(${x} ${SOL + 12})`); A.g.setAttribute("opacity", k > .8 ? Math.max(0, 1 - (k - .8) * 5) : 1);
        if (k >= .45 && !A.dit) { A.dit = true; const ok = e.effet >= 0;
          bulle(MOI.porte - 20, SOL - 50, e.type === "hygiene" ? (ok ? "✔ CONFORME" : "✘ AMENDE") : (e.effet > 0 ? "★★★★★" : e.effet < 0 ? "★☆☆☆☆" : "★★★☆☆"), ok ? "#2A9D6F" : "#D64545", 12); }
      }
      if (e.type === "panne") panne.setAttribute("opacity", k < 1 && Math.sin(k * 40) > 0 ? .55 : 0);
      if (e.type === "tournage") { A.g.setAttribute("transform", `translate(${d.shops[0].porte + 12} ${SOL + 6})`); A.cone.setAttribute("transform", `translate(${d.shops[0].porte + 12} ${SOL - 4})`); A.cone.setAttribute("opacity", k < 1 ? .25 + .2 * Math.sin(t * 20) : 0); }
      if (k >= 1 && A.g && e.type !== "tournage") A.g.setAttribute("opacity", 0);
    }
    if (froid) { neige.setAttribute("opacity", 1); givre.setAttribute("opacity", .16);
      [...neige.children].forEach((n, i) => { n.setAttribute("cy", (((i * 37) % 330) + t * 60 * (1 + (i % 3) * .3)) % 330); n.setAttribute("cx", ((i * 53) % 390) + Math.sin(t * 2 + i) * 4); }); }
  }
  function ciel(f) {
    const cles = [[0, "#FCD7A6", "#CFE6F0"], [.25, "#7CC4F0", "#CFE6F0"], [.6, "#F79D6B", "#F6D3A0"], [.78, "#5A4C8C", "#C77D7D"], [1, "#141B3D", "#2A3466"]];
    const mix = (a, b, k) => { const p = (x) => [1, 3, 5].map((i) => parseInt(x.substr(i, 2), 16)); const A = p(a), B = p(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
    let i = 0; while (i < cles.length - 2 && f > cles[i + 1][0]) i++;
    const [f0, a0, b0] = cles[i], [f1, a1, b1] = cles[i + 1], k = Math.min(1, Math.max(0, (f - f0) / (f1 - f0)));
    svg.querySelector("#aa-c1").setAttribute("stop-color", mix(a0, a1, k)); svg.querySelector("#aa-c2").setAttribute("stop-color", mix(b0, b1, k));
    const nuit = Math.max(0, (f - .7) / .3);
    voile.setAttribute("opacity", nuit * .45); etoiles.setAttribute("opacity", nuit);
    soleil.setAttribute("cx", 40 + f * 330); soleil.setAttribute("cy", 110 - Math.sin(Math.min(1, f / .85) * Math.PI) * 70 + (f > .7 ? (f - .7) * 300 : 0));
    lune.setAttribute("opacity", nuit); lune.setAttribute("transform", `translate(330 ${70 - nuit * 20})`);
    soleil.setAttribute("opacity", Math.max(0, 1 - nuit * 1.6));
    fenLum.forEach((w, k) => w.setAttribute("opacity", nuit > (k % 2 ? .5 : .2) ? 1 : 0));
  }
  function boucle(ts) {
    const reel = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    const duree = d.court ? 3 : 10, dt = reel * (accel ? 3 : 1) * (10 / duree);
    if (!fini) {
      t += dt;
      const f = Math.min(1, t / 10);
      ciel(f); hud.temps(f);
      for (const e of evts) if (!faits.has(e) && f >= e.f) lancer(e);
      animer();
      prochain -= dt * (visuel / 10) * (1 + .45 * Math.sin(f * Math.PI)) * (froid ? .85 : 1) / .9;
      while (prochain <= 0 && f < .96) { nouveauClient(); prochain += 1; }
      if (f >= 1) for (const c of clients) if (c.g) { c.v = 170; if (c.etat === "attend") c.t0 = -99; }
      if (f >= 1 && (!clients.some((c) => c.g) || t > 11.5)) { fini = true; hud.fin(); }
    }
    for (const c of clients) {
      if (c.bulle) { const a = (t - c.nait) * (10 / (d.court ? 3 : 10)) / 1.1; c.bulle.setAttribute("transform", `translate(${c.x} ${c.y - a * 28})`); c.bulle.setAttribute("opacity", Math.max(0, 1 - a)); if (a > 1) { c.bulle.remove(); c.fini = true; } continue; }
      if (!c.g) continue;
      c.phase += dt * 12;
      if (c.etat === "va" || c.etat === "passe" || c.etat === "part") {
        const dest = c.etat === "va" ? c.cible.porte : c.dest, dir = Math.sign(dest - c.x) || 1, arrive = avancer(c, dest, dt);
        if (c.etat === "va" && arrive) {
          // chez toi, une partie des clients repart : ton équipe ou ta salle ne suit pas (plus encore après un débauchage)
          const r = c.cible.moi ? Math.min(.9, refus * (debauche ? 1.5 : d.debauche ? .5 : 1)) : 0;
          if (h() < r) { c.etat = "attend"; c.t0 = t; c.rang = (c.cible.file = (c.cible.file || 0) + 1); }
          else { c.etat = "entre"; c.t0 = t; }
        }
        if ((c.etat === "passe" || c.etat === "part") && arrive) { c.g.remove(); c.g = null; continue; }
        c.corps.setAttribute("transform", `translate(0 ${Math.abs(Math.sin(c.phase)) * -1.6})`);
        c.g.setAttribute("transform", `translate(${c.x} ${c.y}) scale(${dir < 0 ? -1 : 1} 1)`);
      } else if (c.etat === "attend") {
        const x = c.cible.porte - 14 - (c.rang - 1) * 9;
        c.x += (x - c.x) * Math.min(1, dt * 6); c.g.setAttribute("transform", `translate(${c.x} ${c.y})`);
        if (t - c.t0 > 1.1) {
          c.cible.file--; clients.forEach((o) => { if (o.etat === "attend" && o.cible === c.cible && o.rang > c.rang) o.rang--; });
          c.etat = "part"; c.dest = c.x < 195 ? -30 : 430; c.v = 72; c.corps.querySelector("rect").setAttribute("fill", "#9A9A9A");
          bulle(c.x, c.y - 26, "💢", "#D64545");
        }
      } else if (c.etat === "entre") {
        const a = (t - c.t0) / .35;
        c.g.setAttribute("transform", `translate(${c.cible.porte} ${c.y - a * 10}) scale(${Math.max(.1, 1 - a * .5)})`); c.g.setAttribute("opacity", Math.max(0, 1 - a));
        if (a >= 1) { c.g.remove(); c.g = null; if (c.cible.moi) { piece(c.cible); if (ts - ticSon > 160) { ticSon = ts; jouer("tic"); } } }
      }
    }
    clients = clients.filter((c) => c.g || (c.bulle && !c.fini));
    raf = requestAnimationFrame(boucle);
  }
  raf = requestAnimationFrame(boucle);
  return { accelerer: () => (accel = !accel), arreter: () => cancelAnimationFrame(raf), estAccel: () => accel };
}

// ---------- la rue, en haut du bilan ----------
// ctl.current.passer() : arrête l'animation (bouton « Passer » du bilan) ; onFin() quand l'année est finie ou passée.
export function RueAnimee({ jeu, b, onFin, ctl }) {
  const moi = jeu.moi.id, svgRef = useRef(null), moteur = useRef(null);
  const [court, setCourt] = useState(lireCourt);
  const [f, setF] = useState(0);
  const [evt, setEvt] = useState(null);
  const [accel, setAccel] = useState(false);
  const [fini, setFini] = useState(false);
  const cl = b.cl || {}, flux = b.flux, J = b.jours || 70;
  const servi = cl.servi ?? b.moi.clients, demande = cl.demande ?? b.moi.demande;
  const servisAn = servi * J, repartisAn = Math.max(0, demande - servi) * J;
  const debut = flux ? flux.debut : b.moi.debut, finCaisse = flux ? flux.fin : b.moi.fin;
  useEffect(() => {
    const nom = (id) => (id === moi ? "Toi" : (jeu.joueurs.find((j) => j.id === id) || {}).nom || "?");
    const liste = b.classement.map((x) => ({ id: x.id, nom: x.nom, moi: x.id === moi, couleur: couleurJoueur(x.id), ic: ((jeu.joueurs.find((j) => j.id === x.id) || {}).commerce || {}).ic,
      poids: Math.max(.5, x.id === moi ? demande : (x.servi ?? 10)), refus: x.id === moi && demande > 0 ? Math.max(0, (demande - servi) / demande) : 0 }));
    const i = liste.findIndex((s) => s.moi), m = liste.splice(i, 1)[0]; liste.splice(Math.floor(liste.length / 2), 0, m); // ta boutique au milieu
    const salFin = b.moi.salaries || 3, deb = cl.debauche || 0;
    let termine = false;
    const terminer = () => { if (termine) return; termine = true; setFini(true); setF(1); onFin(); };
    setFini(false); setF(0);
    moteur.current = scene(svgRef.current, { shops: liste, evts: evenements(b, moi, nom), court, salariesDebut: salFin + deb, salariesFin: salFin, debauche: deb },
      { temps: (x) => setF(x), evt: (e) => { setEvt(e); setTimeout(() => setEvt((y) => (y === e ? null : y)), court ? 900 : 1800); }, fin: () => { jouer("caisse"); terminer(); } });
    if (ctl) ctl.current = { passer: () => { moteur.current && moteur.current.arreter(); setEvt(null); terminer(); } };
    return () => moteur.current && moteur.current.arreter();
  }, [court]);
  const toucher = () => { if (!moteur.current || fini) return; moteur.current.accelerer(); setAccel(moteur.current.estAccel()); };
  const mois = Math.min(11, Math.floor(f * 12));
  return html`<div class=${"aa" + (fini ? " fini" : "")}>
      <div class="aa-ecran" onClick=${toucher}>
        <svg ref=${svgRef} viewBox="0 0 390 330" aria-label="Ton année dans la rue : les clients choisissent une boutique"></svg>
        <div class="aa-mois">${MOIS.map((_, i) => html`<i><b style=${"width:" + Math.max(0, Math.min(1, f * 12 - i)) * 100 + "%"}></b></i>`)}</div>
        <div class="aa-mois-nom">${MOIS[mois]}</div>
        <div class=${"aa-vite" + (accel && !fini ? " on" : "")}>⏩ ×3</div>
        ${evt && !fini && html`<div class=${"aa-evt" + (evt.rouge ? " rouge" : evt.froid ? " froid" : evt.vert ? " vert" : "")} key=${evt.titre}><span class="aa-evt-ic">${evt.ic}</span><span><b>${evt.titre}</b><small>${evt.sous}</small></span></div>`}
        ${f < .2 && !accel && !fini && html`<div class="aa-astuce">Touche la rue pour accélérer</div>`}
      </div>
      <div class="aa-hud">
        <div class="ok"><small>CLIENTS SERVIS</small><b>${Math.round(servisAn * f).toLocaleString("fr-FR")}</b></div>
        <div class="ko"><small>REPARTIS</small><b>${Math.round(repartisAn * f).toLocaleString("fr-FR")}</b></div>
        <div><small>TA CAISSE</small><b>${euros(debut + (finCaisse - debut) * f)}</b></div>
      </div>
      ${!fini && html`<label class="aa-court"><input type="checkbox" checked=${court} onChange=${(e) => { ecrireCourt(e.target.checked); setCourt(e.target.checked); }} /> Animations courtes (3 secondes)</label>`}
    </div>`;
}
