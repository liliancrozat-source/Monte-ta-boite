// La carte de la campagne : Montmartre (chapitre 1) en bas, Marseille (chapitre 2) au-dessus.
// Chaque niveau est un rond sur le chemin, devant sa boutique ; le quartier s'embellit en montant.
// Le dessin est généré une fois (chaîne SVG) ; les ronds portent data-n pour ouvrir la fiche du niveau.
// ---------- version de nuit (thème sombre) ----------
// Le décor est assombri et bleui couleur par couleur ; les lumières (vitrines, fenêtres allumées, réverbères, la statue dorée)
// gardent leur éclat et reçoivent un halo ; on ajoute la lune et les étoiles. Le chemin et les ronds restent tels quels.
let NUIT = false;
const GARDE = new Set(["#FFD98A", "#FFE7A3", "#F2B134", "#E8C35A", "#FFD166"]);
function teinte(hex) {
  let h = hex.toUpperCase(); if (h.length === 4) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  if (GARDE.has(h)) return h;
  const v = parseInt(h.slice(1), 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  const c = (x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0");
  return "#" + c(r * .36 + 12) + c(g * .4 + 16) + c(b * .5 + 44);
}
function deNuit(decor, [lx, ly]) {
  const sombre = decor.replace(/#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b/g, teinte);
  let halos = "";
  // halo autour de chaque vitrine ou fenêtre allumée
  decor.replace(/<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"[^>]*fill="#FFD98A"/g, (_, x, y, w, h) => { halos += `<ellipse cx="${+x + w / 2}" cy="${+y + h / 2}" rx="${w * .9 + 6}" ry="${h * .9 + 6}" fill="url(#cr-lueur)"/>`; });
  // halo des réverbères
  decor.replace(/<path d="M([\d.-]+) ([\d.-]+) h10 l-2 -9 h-6z" fill="#FFD98A"/g, (_, x, y) => { halos += `<circle cx="${+x + 5}" cy="${+y - 4}" r="26" fill="url(#cr-lueur)"/>`; });
  let ciel = "";
  for (let k = 0; k < 46; k++) { const x = (k * 97 + 13) % 390, y = (k * 53 + 7) % 190, t = k % 5 === 0 ? 1.6 : .9; ciel += `<circle cx="${x}" cy="${y}" r="${t}" fill="#FFF8EE" opacity="${.5 + (k % 3) * .2}"${k % 7 === 0 ? ' class="cr-lum"' : ""}/>`; }
  ciel += `<circle cx="${lx}" cy="${ly}" r="30" fill="#F4EEDC" opacity=".12"/><circle cx="${lx}" cy="${ly}" r="17" fill="#F4EEDC"/><circle cx="${lx + 7}" cy="${ly - 4}" r="15" fill="${teinte("#CFE6F0")}"/>`;
  return `<defs><radialGradient id="cr-lueur"><stop offset="0" stop-color="#FFD98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs>${sombre}<g style="mix-blend-mode:screen">${halos}</g>${ciel}`;
}
function paris(ETAT, TITRES) {
  const out = [];

const INK = "#1E1B2E", PIERRE = "#EBDDC3", PIERRE2 = "#DCCAA8", ZINC = "#8C9DB0", ZINC2 = "#6F8196", VITRE = "#B9CCDA", LUM = "#FFD98A";
const W = 390, H = 1370, BAND = 170, RUE = 80;
const TR = "#5A5368"; // trait du décor, plus doux que celui du chemin et des ronds
const T = (s) => s; 
const add = (s) => out.push(s);
const etoile = (x, y, t, on) => { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? t * .45 : t; p.push((x + r * Math.cos(a)).toFixed(1) + " " + (y + r * Math.sin(a)).toFixed(1)); }
  return `<path d="M${p.join(" L")}Z" fill="${on ? "#F2B134" : "#E2D8C6"}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`; };

// ---------- ciel, nuages, Sacré-Cœur ----------
function ciel() {
  add(`<defs><linearGradient id="cp-cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6D7B0"/><stop offset=".5" stop-color="#CFE6F0"/><stop offset="1" stop-color="#CFE6F0"/></linearGradient>
    <pattern id="cp-paves" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="16" height="10" fill="#B9B0A2"/><path d="M0 9 Q4 5 8 9 Q12 5 16 9" fill="none" stroke="#A39A8C" stroke-width="1.2"/><path d="M-8 4 Q-4 0 0 4 Q4 0 8 4 Q12 0 16 4 Q20 0 24 4" fill="none" stroke="#A39A8C" stroke-width="1.2"/></pattern>
    <pattern id="cp-rideau" width="6" height="5" patternUnits="userSpaceOnUse"><rect width="6" height="5" fill="#A7A9B2"/><path d="M0 4.5 H6" stroke="#868896" stroke-width="1.2"/></pattern>
    <radialGradient id="cp-spot"><stop offset="0" stop-color="#FFE7A3" stop-opacity=".95"/><stop offset="1" stop-color="#FFE7A3" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#cp-cg)"/>`);
  // nuages
  [[30, 60, 60], [200, 120, 80], [120, 30, 95]].forEach(([x, y, d], i) => add(`<g class="cr-nuage" style="animation-duration:${d}s;animation-delay:-${i * 23}s"><g transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="26" ry="9" fill="#fff" opacity=".9"/><ellipse cx="12" cy="-6" rx="14" ry="9" fill="#fff" opacity=".9"/></g></g>`));
  // toits lointains de Paris + tour Eiffel au loin
  add(`<path d="M0 210 L20 196 L40 204 L60 190 L84 200 L104 186 L130 198 L150 192 L176 202 L200 188 L226 200 L250 192 L276 204 L300 190 L330 200 L356 188 L390 198 V250 H0Z" fill="#B7C3D3"/>`);
  add(`<g transform="translate(345 120)" opacity=".75"><path d="M0 0 L-4 30 L-12 78 H-6 L0 54 L6 78 H12 L4 30Z M-7 52 H7 M-3 28 H3" fill="none" stroke="#7D8AA0" stroke-width="2.2" stroke-linejoin="round"/></g>`);
  // la butte et le Sacré-Cœur (niveau 10)
  add(`<path d="M-10 250 C 60 170, 140 150, 195 150 C 250 150, 330 170, 400 250Z" fill="#9CC79A" stroke="${INK}" stroke-width="2.5"/>`);
  // le Sacré-Cœur : pierre blanche, grand dôme en ogive, deux petits dômes, campanile derrière, parvis et escalier
  const B = "#F6F1E7", B2 = "#E6DDCB", T2 = "#6B6478";
  const dome = (cx, base, r, h) => `<path d="M${cx - r} ${base} Q${cx - r} ${base - h * .75} ${cx} ${base - h} Q${cx + r} ${base - h * .75} ${cx + r} ${base}Z" fill="${B}" stroke="${INK}" stroke-width="2"/>
    <path d="M${cx - r * .45} ${base - 2} Q${cx - r * .5} ${base - h * .6} ${cx} ${base - h + 3}" fill="none" stroke="${B2}" stroke-width="${r * .25}" stroke-linecap="round"/>
    ${Array.from({ length: 4 }, (_, k) => `<path d="M${cx - r + (k + 1) * r * 2 / 5} ${base} Q${cx - r + (k + 1) * r * 2 / 5} ${base - h * .6} ${cx} ${base - h + 2}" fill="none" stroke="${T2}" stroke-width=".7" opacity=".55"/>`).join("")}`;
  const lanterne = (cx, y, r) => `<rect x="${cx - r}" y="${y - r * 2.2}" width="${r * 2}" height="${r * 2.2}" fill="${B}" stroke="${INK}" stroke-width="1.5"/><path d="M${cx - r - 1} ${y - r * 2.2} Q${cx} ${y - r * 4.2} ${cx + r + 1} ${y - r * 2.2}Z" fill="${B}" stroke="${INK}" stroke-width="1.5"/><path d="M${cx} ${y - r * 4} V${y - r * 5.2}" stroke="${INK}" stroke-width="1.4"/>`;
  const tambour = (cx, base, w, h, n) => `<rect x="${cx - w / 2}" y="${base - h}" width="${w}" height="${h}" fill="${B}" stroke="${INK}" stroke-width="1.8"/>${Array.from({ length: n }, (_, k) => `<path d="M${cx - w / 2 + (k + .5) * w / n - 2} ${base - 3} V${base - h + 6} Q${cx - w / 2 + (k + .5) * w / n} ${base - h + 3} ${cx - w / 2 + (k + .5) * w / n + 2} ${base - h + 6} V${base - 3}Z" fill="#B9CCDA" stroke="${INK}" stroke-width=".8"/>`).join("")}`;
  add(`<g>
    <!-- campanile derrière, à droite -->
    <rect x="250" y="66" width="18" height="70" fill="${B2}" stroke="${INK}" stroke-width="1.8"/>${[78, 98].map((y) => `<path d="M255 ${y + 10} V${y} Q259 ${y - 5} 263 ${y} V${y + 10}Z" fill="#B9CCDA" stroke="${INK}" stroke-width=".9"/>`).join("")}
    ${dome(259, 66, 11, 22)}${lanterne(259, 45, 3)}
    <!-- corps de la basilique -->
    <rect x="128" y="120" width="134" height="50" fill="${B}" stroke="${INK}" stroke-width="2.2"/>
    <path d="M128 128 H262" stroke="${T2}" stroke-width="1" opacity=".6"/>
    ${tambour(152, 120, 18, 14, 2)}${dome(152, 106, 11, 24)}${lanterne(152, 83, 2.6)}
    ${tambour(238, 120, 18, 14, 2)}${dome(238, 106, 11, 24)}${lanterne(238, 83, 2.6)}
    ${tambour(195, 120, 40, 26, 4)}${dome(195, 94, 23, 54)}${lanterne(195, 41, 4.5)}
    <!-- porche à trois arcs et sa statue équestre au-dessus -->
    <rect x="166" y="132" width="58" height="38" fill="${B2}" stroke="${INK}" stroke-width="1.8"/>
    ${[172, 189, 206].map((x) => `<path d="M${x} 170 V150 Q${x + 6} 140 ${x + 12} 150 V170Z" fill="#5E5870" stroke="${INK}" stroke-width="1.4"/>`).join("")}
    <path d="M166 132 L195 122 L224 132Z" fill="${B}" stroke="${INK}" stroke-width="1.6"/>
    ${[134, 248].map((x) => `<path d="M${x} 162 V146 Q${x + 4} 140 ${x + 8} 146 V162Z" fill="#B9CCDA" stroke="${INK}" stroke-width="1"/>`).join("")}
    <!-- parvis et grand escalier -->
    <rect x="112" y="170" width="166" height="8" fill="${B2}" stroke="${INK}" stroke-width="1.8"/>
    ${Array.from({ length: 4 }, (_, k) => `<rect x="${120 - k * 8}" y="${178 + k * 9}" width="${150 + k * 16}" height="9" fill="${k % 2 ? "#EFE6D5" : "#E8DCC6"}" stroke="${INK}" stroke-width="1.2"/>`).join("")}
    ${[104, 286].map((x) => `<circle cx="${x}" cy="172" r="9" fill="#7FAE7A" stroke="${INK}" stroke-width="1.6"/><circle cx="${x - 3}" cy="169" r="3" fill="#9CC79A"/>`).join("")}
  </g>`);
  // plaque du niveau 10 (boss, verrouillé)
}

// ---------- éléments ----------
function plaque(x, y, n, etat, boss) {
  const bleu = etat === "verrou" ? "#8E889A" : "#2F4B8C";
  add(`<g transform="translate(${x} ${y})">${boss ? `<path d="M-12 -24 l5 8 l7 -10 l7 10 l5 -8 v11 h-24z" fill="#F2B134" stroke="${INK}" stroke-width="1.8" transform="translate(0 4)"/>` : ""}
    <rect x="-17" y="-12" width="34" height="24" rx="6" fill="${INK}" transform="translate(2 2)"/><rect x="-17" y="-12" width="34" height="24" rx="6" fill="${bleu}" stroke="#E7F0E4" stroke-width="2"/>
    <rect x="-17" y="-12" width="34" height="24" rx="6" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <text y="5.5" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="15" fill="#fff">${etat === "verrou" ? "" : n}</text>${etat === "verrou" ? `<g transform="translate(-4 -4) scale(1.3)"><rect x="0" y="4" width="8" height="6.5" rx="1.2" fill="#fff"/><path d="M1.7 4 v-2 a2.3 2.3 0 0 1 4.6 0 v2" fill="none" stroke="#fff" stroke-width="1.6"/></g>` : ""}</g>`);
}
function etoilesSur(x, y, n) { add([-14, 0, 14].map((d, k) => etoile(x + d, y - (k === 1 ? 4 : 0), 7, k < n)).join("")); }
// façade haussmannienne : x, sol, largeur, étages
// riche : 0 = faubourg modeste (crépi, volets, tuiles) … 3 = beaux quartiers (pierre, balcons dorés, fleurs)
const CREPIS = ["#E7C7A2", "#DCB9A6", "#D9C9A0", "#E3BFA0"];
function facade(x, sol, w, et = 3, opts = {}) {
  const R = opts.riche ?? 2, k = opts.k || 0;
  const rdc = 56, eh = 30, toit = R === 0 ? 16 : 22, haut = sol - rdc - et * eh, cols = Math.max(1, Math.round((w - 8) / (R <= 1 ? 36 : 32))), pas = (w - 8) / cols;
  const mur = R === 0 ? CREPIS[k % 4] : R === 1 ? ["#EFDCC0", "#EADBC6", "#F0E0C4"][k % 3] : (opts.mur || PIERRE);
  const bas = R <= 1 ? mur : PIERRE2;
  let s = `<g>`;
  // cheminées
  s += `<rect x="${x + w * .2}" y="${haut - toit - 10}" width="9" height="12" fill="#B86A4B" stroke="${TR}" stroke-width="1.5"/>${R >= 1 ? `<rect x="${x + w * .66}" y="${haut - toit - 8}" width="7" height="10" fill="#B86A4B" stroke="${TR}" stroke-width="1.5"/>` : ""}`;
  if (R === 0) {
    // toit de tuiles, simple
    s += `<path d="M${x - 2} ${haut} L${x + 8} ${haut - toit} H${x + w - 8} L${x + w + 2} ${haut}Z" fill="#B5654A" stroke="${TR}" stroke-width="1.6" stroke-linejoin="round"/>` + [4, 9, 13].map((d) => `<path d="M${x + 6} ${haut - d} H${x + w - 6}" stroke="#9A5038" stroke-width="1"/>`).join("");
  } else {
    s += `<path d="M${x + 3} ${haut} L${x + 10} ${haut - toit} H${x + w - 10} L${x + w - 3} ${haut}Z" fill="${ZINC}" stroke="${TR}" stroke-width="1.6" stroke-linejoin="round"/>`;
    for (let c = 0; c < cols; c++) { const cx = x + 4 + c * pas + pas / 2;
      if (R === 3) s += `<circle cx="${cx}" cy="${haut - 10}" r="6" fill="${PIERRE}" stroke="${TR}" stroke-width="1.2"/><circle cx="${cx}" cy="${haut - 10}" r="3.2" fill="${VITRE}"/><circle cx="${cx}" cy="${haut - 17}" r="1.6" fill="#E0A526"/>`;
      else s += `<path d="M${cx - 5} ${haut - 2} V${haut - 15} Q${cx} ${haut - 21} ${cx + 5} ${haut - 15} V${haut - 2}Z" fill="${PIERRE}" stroke="${TR}" stroke-width="1.2"/><rect x="${cx - 2.5}" y="${haut - 13}" width="5" height="9" fill="${VITRE}"/>`; }
  }
  s += `<rect x="${x}" y="${haut}" width="${w}" height="${sol - haut}" fill="${mur}" stroke="${TR}" stroke-width="1.6"/>`;
  if (R >= 2) s += `<rect x="${x - 2}" y="${haut}" width="${w + 4}" height="${R === 3 ? 6 : 4}" fill="${PIERRE2}" stroke="${TR}" stroke-width="1.5"/>${R === 3 ? `<path d="M${x} ${haut + 6} H${x + w}" stroke="#E0A526" stroke-width="1.2"/>` : ""}`;
  for (let r = 0; r < et; r++) { const y = haut + 6 + r * eh;
    for (let c = 0; c < cols; c++) { const cx = x + 4 + c * pas + pas / 2, lit = opts.lum && (r * 3 + c * 7 + x) % (NUIT ? 4 : 11) === 0;
      if (R <= 1) { const vol = ["#5E8C6A", "#6C8FB0", "#9A6B8C", "#5E8C6A"][k % 4]; s += `<rect x="${cx - 10.5}" y="${y}" width="5" height="${eh - 9}" fill="${vol}" stroke="${TR}" stroke-width=".9"/><rect x="${cx + 5.5}" y="${y}" width="5" height="${eh - 9}" fill="${vol}" stroke="${TR}" stroke-width=".9"/>`; }
      s += `<rect x="${cx - 4.5}" y="${y}" width="9" height="${eh - 9}" rx="${R === 3 ? 4.5 : 1}" fill="${lit ? LUM : VITRE}" stroke="${TR}" stroke-width="1.1" ${lit ? 'class="cr-lum"' : ""}/>`;
      if (R === 3 && r === 0) s += `<rect x="${cx - 6}" y="${y + eh - 11}" width="12" height="4" rx="1" fill="#7A5A44"/><circle cx="${cx - 3}" cy="${y + eh - 12}" r="2" fill="#E07A8F"/><circle cx="${cx + 1}" cy="${y + eh - 12.5}" r="2" fill="#C8553D"/><circle cx="${cx + 4}" cy="${y + eh - 12}" r="1.8" fill="#7FAE7A"/>`; }
    const balcon = (R === 1 && r === 1) || (R >= 2 && r === 1) || (R === 3 && r === et - 1);
    if (balcon) { const by = y + eh - 9, or = R === 3; s += `<path d="M${x + 3} ${by} H${x + w - 3}" stroke="${TR}" stroke-width="2.2"/>` + Array.from({ length: Math.floor((w - 6) / 4) }, (_, j) => `<path d="M${x + 4 + j * 4} ${by} v-4" stroke="${or && j % 2 ? "#C9951F" : TR}" stroke-width=".8"/>`).join("") + `<path d="M${x + 3} ${by - 4} H${x + w - 3}" stroke="${or ? "#C9951F" : TR}" stroke-width="${or ? 1.4 : 1}"/>`; }
  }
  if (R === 0) { s += `<ellipse cx="${x + w * .3}" cy="${haut + 18}" rx="${w * .12}" ry="6" fill="#000" opacity=".06"/><ellipse cx="${x + w * .75}" cy="${sol - 70}" rx="${w * .1}" ry="8" fill="#000" opacity=".05"/>`;
    if (w > 80) { const ly = haut + 6 + eh - 4; s += `<path d="M${x + 8} ${ly} Q${x + w / 2} ${ly + 6} ${x + w - 8} ${ly}" fill="none" stroke="${TR}" stroke-width=".8"/>` + [0, 1, 2, 3].map((j) => `<rect x="${x + 16 + j * (w - 32) / 4}" y="${ly + 2}" width="7" height="${j % 2 ? 9 : 7}" fill="${["#E8A93A", "#FFF8EE", "#6C8FB0", "#E07A8F"][j]}" stroke="${TR}" stroke-width=".6"/>`).join(""); } }
  if (R === 3 && w > 80) s += `<g transform="translate(${x + w / 2} ${haut + 10})"><path d="M0 0 V-14" stroke="${TR}" stroke-width="1.2"/><rect x="0" y="-14" width="5" height="8" fill="#2F4B8C"/><rect x="5" y="-14" width="5" height="8" fill="#fff"/><rect x="10" y="-14" width="5" height="8" fill="#C8553D"/></g>`;
  s += `<rect x="${x}" y="${sol - rdc}" width="${w}" height="${rdc}" fill="${bas}" stroke="${TR}" stroke-width="1.6"/>`;
  if (R === 3) s += [x + 4, x + w - 4].map((lx) => `<rect x="${lx - 1}" y="${sol - 70}" width="2" height="8" fill="${TR}"/><rect x="${lx - 3}" y="${sol - 76}" width="6" height="7" rx="1.5" fill="${LUM}" stroke="${TR}" stroke-width="1"/>`).join("");
  s += `</g>`; add(s);
  return { haut, rdc };
}
function auvent(x, y, w, c1, c2 = "#FFF8EE") { const n = Math.max(3, Math.round(w / 12)), p = w / n; let s = `<path d="M${x - 3} ${y} H${x + w + 3} L${x + w + 7} ${y + 13} H${x - 7}Z" fill="${c1}" stroke="${TR}" stroke-width="2" stroke-linejoin="round"/>`;
  for (let k = 0; k < n; k += 2) s += `<path d="M${x - 3 + k * p} ${y} h${p} l${p * .3} 13 h-${p * 1.05}z" fill="${c2}" opacity=".9"/>`;
  s += `<path d="M${x - 7} ${y + 13} ` + Array.from({ length: n }, (_, k) => `q${(w + 14) / n / 2} 7 ${(w + 14) / n} 0`).join(" ") + `" fill="${c1}" stroke="${TR}" stroke-width="2"/>`; add(s); }
// petite boutique décorative au rez-de-chaussée
// les commerces du quartier disent sa richesse : laverie et tabac en bas, joaillier et haute couture en haut
const ENSEIGNES = [[["LAVERIE", "#7D8FA3"], ["TABAC", "#A86B52"], ["SUPÉRETTE", "#6E8B5A"]],
  [["BOULANGERIE", "#E8A93A"], ["LIBRAIRIE", "#2F4B8C"], ["FROMAGES", "#3F7A5E"]],
  [["FLEURS", "#C8553D"], ["CAFÉ", "#2A9D8F"], ["CAVISTE", "#7A3B5C"]],
  [["JOAILLIER", "#1F3B2E"], ["COUTURE", "#1E1B2E"], ["PARFUMS", "#1F3B2E"]]];
function boutique(x, sol, w, k, R = 2) { const [nom, c] = ENSEIGNES[R][k % 3], luxe = R === 3;
  add(`<rect x="${x + 3}" y="${sol - 52}" width="${w - 6}" height="12" fill="${c}" stroke="${luxe ? "#C9951F" : TR}" stroke-width="1.6"/><text x="${x + w / 2}" y="${sol - 43}" text-anchor="middle" font-family="${luxe ? "Georgia,serif" : "Inter,sans-serif"}" font-weight="800" font-size="${Math.min(7.5, (w - 10) / nom.length * 1.6)}" fill="${luxe ? "#E8C35A" : "#FFF8EE"}" letter-spacing=".4">${nom}</text>`);
  if (R === 0) { add(`<rect x="${x + 6}" y="${sol - 40}" width="${w - 12}" height="14" fill="url(#cp-rideau)" stroke="${TR}" stroke-width="1.2"/>`); }
  else auvent(x + 6, sol - 39, w - 12, c, luxe ? "#C9951F" : "#FFF8EE");
  add(`<rect x="${x + 6}" y="${sol - 24}" width="${w * .55}" height="22" fill="${LUM}" stroke="${TR}" stroke-width="1.6"/><rect x="${x + 8 + w * .58}" y="${sol - 26}" width="${w * .28}" height="26" fill="#4B4560" stroke="${TR}" stroke-width="1.6"/>`);
}
// boutique-niveau : la devanture large, selon son état
function boutiqueNiveau(x, sol, w, n, etat, titre, R = 2) {
  const g = x + w / 2;
  if (etat === "actuel") {
    add(`<ellipse cx="${g}" cy="${sol - 30}" rx="${w * .75}" ry="58" fill="url(#cp-spot)" class="cr-halo"/>`);
    add(`<rect x="${x + 4}" y="${sol - 52}" width="${w - 8}" height="13" fill="#FFF8EE" stroke="${INK}" stroke-width="1.8"/><text x="${g}" y="${sol - 42.5}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="${Math.min(8, (w - 14) / titre.length * 1.5)}" fill="${INK}" letter-spacing=".4">${titre.toUpperCase()}</text>`);
    add(`<rect x="${x + 8}" y="${sol - 36}" width="${w * .6}" height="34" fill="#F4EEE2" stroke="${INK}" stroke-width="1.8"/>`);
    add(`<g transform="translate(${x + 8 + w * .3} ${sol - 19}) rotate(-6)"><rect x="-24" y="-9" width="48" height="18" rx="2" fill="#fff" stroke="#C8553D" stroke-width="2.2"/><text y="4" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="8.5" fill="#C8553D">À LOUER</text></g>`);
    add(`<rect x="${x + 14 + w * .6}" y="${sol - 38}" width="${w * .28}" height="38" fill="#4B4560" stroke="${INK}" stroke-width="1.8"/><circle cx="${x + 18 + w * .6}" cy="${sol - 18}" r="1.6" fill="#F2B134"/>`);
    // bulle « à toi »
  } else if (etat === "verrou") {
    add(`<rect x="${x + 4}" y="${sol - 52}" width="${w - 8}" height="13" fill="#8E889A" stroke="${INK}" stroke-width="1.8"/><text x="${g}" y="${sol - 42.5}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="${Math.min(8, (w - 14) / titre.length * 1.5)}" fill="#D9D3E2" letter-spacing=".4">${titre.toUpperCase()}</text>`);
    add(`<rect x="${x + 6}" y="${sol - 39}" width="${w - 12}" height="37" fill="url(#cp-rideau)" stroke="${INK}" stroke-width="1.8"/><rect x="${x + 6}" y="${sol - 41}" width="${w - 12}" height="5" fill="#7D7F8C" stroke="${INK}" stroke-width="1.4"/>`);
    add(`<path d="M${x + w * .2} ${sol - 25} q8 -6 16 0 q8 6 16 0" fill="none" stroke="#C8553D" stroke-width="2" opacity=".6"/>`);
  } else {
    // gagnée : c'est ta boutique
    // ta boutique monte en gamme avec le quartier : simple en bas, noir et or en haut
    const st = [{ fond: "#8C7B6B", txt: "#FFF8EE", a1: "#B9A58C", a2: "#B9A58C", cadre: INK, police: "Inter,sans-serif" },
      { fond: INK, txt: "#F2B134", a1: "#C8553D", a2: "#FFF8EE", cadre: INK, police: "Bricolage Grotesque,sans-serif" },
      { fond: "#1F3B2E", txt: "#F2D49B", a1: "#2A6F57", a2: "#FFF8EE", cadre: INK, police: "Bricolage Grotesque,sans-serif" },
      { fond: "#14121C", txt: "#E8C35A", a1: "#14121C", a2: "#C9951F", cadre: "#C9951F", police: "Georgia,serif" }][R];
    add(`<rect x="${x + 4}" y="${sol - 54}" width="${w - 8}" height="15" fill="${st.fond}" stroke="${st.cadre}" stroke-width="1.8"/><text x="${g}" y="${sol - 43}" text-anchor="middle" font-family="${st.police}" font-weight="800" font-size="${Math.min(10, (w - 14) / titre.length * 1.55)}" fill="${st.txt}" letter-spacing=".3">${titre.toUpperCase()}</text>`);
    auvent(x + 8, sol - 39, w - 16, st.a1, st.a2);
    add(`<rect x="${x + 8}" y="${sol - 24}" width="${w * .62}" height="22" fill="${LUM}" stroke="${st.cadre}" stroke-width="${R === 3 ? 2.4 : 1.8}"/>`);
    if (R === 3) add(`<rect x="${x + 2}" y="${sol - 56}" width="${w - 4}" height="56" fill="none" stroke="#C9951F" stroke-width="1.4"/>`);
    // clients dans la vitrine
    [0, 1, 2].forEach((k) => add(`<circle cx="${x + 18 + k * 16}" cy="${sol - 15}" r="3.6" fill="${["#C8553D", "#2A9D8F", "#7A3B5C"][k]}"/><rect x="${x + 14.5 + k * 16}" y="${sol - 11}" width="7" height="9" rx="3" fill="${["#C8553D", "#2A9D8F", "#7A3B5C"][k]}"/>`));
    add(`<rect x="${x + 14 + w * .62}" y="${sol - 27}" width="${w * .26}" height="27" fill="#4B4560" stroke="${INK}" stroke-width="1.8"/>`);
  }
}
// escalier de Montmartre dans un passage entre deux immeubles
// la place du Tertre : deux platanes et des peintres à leur chevalet
function placeTertre(x, w, sol) {
  add(`<rect x="${x}" y="${sol - 6}" width="${w}" height="6" fill="#D9CBB0"/>`);
  [x + w * .25, x + w * .78].forEach((cx, j) => add(`<g><rect x="${cx - 2.5}" y="${sol - 46}" width="5" height="44" fill="#9A8064" stroke="${TR}" stroke-width="1.2"/><ellipse cx="${cx}" cy="${sol - 62}" rx="${20 - j * 3}" ry="${22 - j * 3}" fill="#7FAE7A" stroke="${TR}" stroke-width="1.6"/><ellipse cx="${cx - 6}" cy="${sol - 70}" rx="7" ry="6" fill="#9CC79A"/></g>`));
  // chevalet et toile
  const cx = x + w * .5; add(`<g><path d="M${cx - 6} ${sol} L${cx} ${sol - 22} L${cx + 6} ${sol}" fill="none" stroke="#7A5A44" stroke-width="1.6"/><rect x="${cx - 8}" y="${sol - 24}" width="16" height="12" fill="#FFF8EE" stroke="${TR}" stroke-width="1.1"/><path d="M${cx - 6} ${sol - 15} q4 -6 8 -2 q3 3 6 -2" stroke="#2A9D8F" stroke-width="1.4" fill="none"/><circle cx="${cx + 3}" cy="${sol - 20}" r="2" fill="#E8A93A"/></g>`);
}
// une fontaine Wallace sous un arbre
function placeFontaine(x, w, sol) {
  add(`<rect x="${x}" y="${sol - 6}" width="${w}" height="6" fill="#D9CBB0"/>`);
  const t = x + w * .3; add(`<g><rect x="${t - 2.5}" y="${sol - 44}" width="5" height="42" fill="#9A8064" stroke="${TR}" stroke-width="1.2"/><circle cx="${t}" cy="${sol - 60}" r="19" fill="#7FAE7A" stroke="${TR}" stroke-width="1.6"/><circle cx="${t - 6}" cy="${sol - 67}" r="6" fill="#9CC79A"/></g>`);
  const f = x + w * .72; add(`<g><rect x="${f - 7}" y="${sol - 6}" width="14" height="6" fill="#3F7A5E" stroke="${TR}" stroke-width="1.1"/>${[-4, 0, 4].map((d) => `<rect x="${f + d - 1}" y="${sol - 20}" width="2" height="14" fill="#3F7A5E"/>`).join("")}<path d="M${f - 7} ${sol - 20} Q${f} ${sol - 32} ${f + 7} ${sol - 20}Z" fill="#3F7A5E" stroke="${TR}" stroke-width="1.1"/><path d="M${f} ${sol - 18} v10" stroke="#8EC3DD" stroke-width="1.6" class="cr-lum"/></g>`);
}
// le funiculaire de Montmartre : une cabine qui monte et descend le long de la pente
function funiculaire(x, w, bas, haut) {
  add(`<rect x="${x}" y="${haut}" width="${w}" height="${bas - haut}" fill="#9CC79A" stroke="${TR}" stroke-width="1.6"/>`);
  [[x + 8, haut + 40], [x + w - 8, haut + 110]].forEach(([cx, cy]) => add(`<circle cx="${cx}" cy="${cy}" r="9" fill="#7FAE7A" stroke="${TR}" stroke-width="1.3"/>`));
  const rx = x + 9; add(`<path d="M${rx} ${bas} V${haut + 4} M${rx + 10} ${bas} V${haut + 4}" stroke="${TR}" stroke-width="1.6"/>${Array.from({ length: Math.floor((bas - haut) / 10) }, (_, k) => `<path d="M${rx - 1} ${bas - 4 - k * 10} h12" stroke="${TR}" stroke-width=".8" opacity=".6"/>`).join("")}`);
  add(`<g class="cr-funi"><g transform="translate(${rx - 3} ${bas - 34})"><rect width="16" height="26" rx="3" fill="#E8A93A" stroke="${INK}" stroke-width="1.6"/><rect x="3" y="4" width="10" height="8" fill="${VITRE}" stroke="${INK}" stroke-width="1"/><rect x="3" y="14" width="10" height="7" fill="${VITRE}" stroke="${INK}" stroke-width="1"/></g></g>`);
}
function escalier(x, w, bas, haut, fait) {
  add(`<rect x="${x}" y="${haut}" width="${w}" height="${bas - haut}" fill="#D9CBB0" stroke="${TR}" stroke-width="2"/>`);
  // murs et verdure
  add(`<path d="M${x} ${haut + 12} q10 -14 20 0 q10 -12 ${w - 20} 0 V${haut}H${x}Z" fill="#7FAE7A" stroke="${TR}" stroke-width="1.6"/>`);
  const n = Math.floor((bas - haut - 10) / 9);
  add(`<rect x="${x}" y="${haut}" width="7" height="${bas - haut}" fill="#C9B894" stroke="${TR}" stroke-width="1.5"/><rect x="${x + w - 7}" y="${haut}" width="7" height="${bas - haut}" fill="#C9B894" stroke="${TR}" stroke-width="1.5"/>`);
  for (let k = 0; k < n; k++) add(`<rect x="${x + 7}" y="${bas - 9 - k * 9}" width="${w - 14}" height="9" fill="${k % 2 ? "#E8DCC6" : "#E1D3BA"}" stroke="${TR}" stroke-width=".9"/>`);
  [[x + 3, haut + 60], [x + w - 3, haut + 120]].forEach(([cx, cy]) => add(`<circle cx="${cx}" cy="${cy}" r="7" fill="#7FAE7A" stroke="${TR}" stroke-width="1.4"/>`));
  // rampe au milieu
  add(`<path d="M${x + w / 2} ${bas - 4} V${haut + 14}" stroke="${TR}" stroke-width="2.2"/>${[0, 1, 2, 3].map((k) => `<rect x="${x + w / 2 - 1.5}" y="${bas - 30 - k * 36}" width="3" height="6" fill="${TR}"/>`).join("")}`);
  // réverbère
  add(`<g><rect x="${x + 3}" y="${haut + 30}" width="2.5" height="34" fill="${TR}"/><rect x="${x}" y="${haut + 22}" width="9" height="10" rx="2" fill="${LUM}" stroke="${TR}" stroke-width="1.4"/></g>`);
}
// rue : trottoir, chaussée pavée, trottoir d'en face
function rue(sol, R = 2) {
  const trot = ["#D3C8B4", "#DED3BE", "#E2D6BF", "#EFE6D3"][R];
  add(`<rect x="0" y="${sol}" width="${W}" height="14" fill="${trot}"/>${R === 0 ? [40, 150, 260].map((x) => `<path d="M${x} ${sol + 2} l6 5 l-3 6" stroke="#B5A88F" stroke-width="1" fill="none"/>`).join("") : ""}<path d="M0 ${sol + 14} H${W}" stroke="${INK}" stroke-width="2"/>`);
  add(`<rect x="0" y="${sol + 14}" width="${W}" height="${RUE - 30}" fill="url(#cp-paves)"/>`);
  add(`<rect x="0" y="${sol + RUE - 16}" width="${W}" height="16" fill="#E2D6BF"/><path d="M0 ${sol + RUE - 16} H${W}" stroke="${INK}" stroke-width="2"/>`);
}
function passant(sol, d, delai, c, sens = 1) {
  add(`<g class="${sens > 0 ? "cr-pd" : "cr-pg"}" style="animation-duration:${d}s;animation-delay:-${delai}s"><g class="cr-pas"><g transform="translate(0 ${sol})"><circle cx="0" cy="-17" r="3.6" fill="#E9B48F" stroke="${INK}" stroke-width="1.2"/><rect x="-4" y="-13.5" width="8" height="10" rx="3" fill="${c}" stroke="${INK}" stroke-width="1.2"/><path d="M-2 -4 V0 M2 -4 V0" stroke="${INK}" stroke-width="1.8"/></g></g></g>`);
}
function auto(y, d, delai, c) {
  add(`<g class="cr-auto" style="animation-duration:${d}s;animation-delay:-${delai}s"><g transform="translate(0 ${y})"><path d="M0 0 h44 v-9 l-7 -2 l-5 -8 h-20 l-6 8 h-6z" fill="${c}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><rect x="14" y="-17" width="7" height="6" fill="${VITRE}"/><rect x="23" y="-17" width="7" height="6" fill="${VITRE}"/><circle cx="10" cy="1" r="4" fill="${INK}"/><circle cx="35" cy="1" r="4" fill="${INK}"/></g></g>`);
}
function velo(y, d, delai) {
  add(`<g class="cr-pg" style="animation-duration:${d}s;animation-delay:-${delai}s"><g transform="translate(0 ${y})"><circle cx="0" cy="0" r="5" fill="none" stroke="${INK}" stroke-width="1.6"/><circle cx="16" cy="0" r="5" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M0 0 L6 -8 H14 L16 0 M6 -8 L8 -14" stroke="${INK}" stroke-width="1.6" fill="none"/><circle cx="9" cy="-22" r="3.4" fill="#E9B48F" stroke="${INK}" stroke-width="1.1"/><path d="M8 -18 L9 -11" stroke="#2A9D8F" stroke-width="4" stroke-linecap="round"/></g></g>`);
}
function pigeon(x, y) { add(`<g class="cr-pigeon" transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="6" ry="4" fill="#9A9AA8" stroke="${INK}" stroke-width="1.1"/><g class="cr-tete"><circle cx="5" cy="-4" r="2.6" fill="#9A9AA8" stroke="${INK}" stroke-width="1.1"/><path d="M7.4 -4 l2 .8" stroke="#E8A93A" stroke-width="1.2"/></g></g>`); }
function terrasse(x, sol) { [0, 1].forEach((k) => add(`<g><rect x="${x + k * 20 - .6}" y="${sol + 2}" width="1.2" height="10" fill="${INK}"/><path d="M${x + k * 20 - 9} ${sol + 3} Q${x + k * 20} ${sol - 6} ${x + k * 20 + 9} ${sol + 3}Z" fill="${k ? "#FFF8EE" : "#C8553D"}" stroke="${INK}" stroke-width="1.3"/><ellipse cx="${x + k * 20}" cy="${sol + 12}" rx="5" ry="1.8" fill="#FFF8EE" stroke="${INK}" stroke-width="1.1"/></g>`)); }
function arbre(x, sol) { add(`<g><rect x="${x - 2}" y="${sol - 4}" width="4" height="16" fill="#7A5A44" stroke="${INK}" stroke-width="1.1"/><circle cx="${x}" cy="${sol - 14}" r="12" fill="#7FAE7A" stroke="${INK}" stroke-width="1.8"/><circle cx="${x - 4}" cy="${sol - 18}" r="4.5" fill="#9CC79A"/><rect x="${x - 7}" y="${sol + 11}" width="14" height="2" fill="#7D6B55"/></g>`); }
function reverbere(x, sol, dore) { add(`<g><rect x="${x - 1.4}" y="${sol - 30}" width="2.8" height="44" fill="${dore ? "#C9951F" : INK}"/><path d="M${x - 5} ${sol - 30} h10 l-2 -9 h-6z" fill="${LUM}" stroke="${INK}" stroke-width="1.3"/>${dore ? `<circle cx="${x}" cy="${sol - 41}" r="2" fill="#C9951F"/>` : ""}</g>`); }
function poubelles(x, y) { add([0, 11].map((d) => `<g><rect x="${x + d}" y="${y - 13}" width="9" height="13" rx="1.5" fill="#5E8C6A" stroke="${TR}" stroke-width="1.1"/><rect x="${x + d - 1}" y="${y - 15}" width="11" height="3" rx="1" fill="#4F7A5A" stroke="${TR}" stroke-width="1"/></g>`).join("")); }
function scooter(x, y) { add(`<g><circle cx="${x}" cy="${y - 3}" r="3.5" fill="${INK}"/><circle cx="${x + 18}" cy="${y - 3}" r="3.5" fill="${INK}"/><path d="M${x} ${y - 6} h14 l4 -8 h-4" fill="#C8553D" stroke="${TR}" stroke-width="1.2"/><path d="M${x + 2} ${y - 9} h9" stroke="${TR}" stroke-width="3" stroke-linecap="round"/></g>`); }
function buis(x, y) { add(`<g><path d="M${x - 6} ${y} l2 -9 h8 l2 9z" fill="#E8DCC6" stroke="${TR}" stroke-width="1.1"/><circle cx="${x}" cy="${y - 15}" r="7" fill="#5E8C6A" stroke="${TR}" stroke-width="1.2"/><path d="M${x - 6} ${y - 9} h12" stroke="#C9951F" stroke-width="1.2"/></g>`); }

// ---------- les rangées, de haut en bas ----------
// chaque rangée : sol (pied des façades), côté de l'escalier, niveaux [gauche, droite] et leur état
const RANGS = [
  { sol: 420, esc: "G", g: 9, d: 8 },
  { sol: 670, esc: "D", g: 6, d: 7 },
  { sol: 920, esc: "G", g: 5, d: 4 },
  { sol: 1170, esc: "D", g: 2, d: 3 },
];
function rangee({ sol, esc, g, d }, i) {
  const haut = sol - BAND;
  // les toits plus loin, derrière la rangée : plus de ciel vide entre deux rues
  if (i > 0) { let d = `M0 ${haut + 40}`; for (let x = 0; x <= W; x += 26) d += ` L${x} ${haut + 8 + ((x * 7 + i * 13) % 17)} L${x + 13} ${haut + 2 + ((x * 3 + i * 5) % 13)}`; add(`<path d="${d} L${W} ${haut + 60} L0 ${haut + 60}Z" fill="${["#E6CFA0", "#C9C3B8", "#B4B9C2", "#A9AFB8"][i]}"/>`);
    for (let x = 10; x < W; x += 47) add(`<rect x="${x}" y="${haut + 6 + (x % 9)}" width="6" height="9" fill="#9AA8BA"/>`); }
  // parcours : fait jusqu'au niveau actuel (7)
  const faitEsc = Math.max(g, d) < 9;
  const L = esc === "D" ? [[0, 22, "f"], [22, 122, "n", g], [144, 56, "f"], [200, 120, "n", d], [320, 54, "e"], [374, 16, "f"]]
    : [[0, 16, "f"], [16, 54, "e"], [70, 118, "n", g], [188, 58, "f"], [246, 122, "n", d], [368, 22, "f"]];
  L.forEach(([x, w, t, n], k) => {
    if (t === "e") { if (i === 1) funiculaire(x, w, sol, haut); else escalier(x, w, sol, haut, faitEsc); return; }
    // les petits bouts d'immeubles au bord de l'écran : un arbre à la place, pour respirer
    if (t === "f" && w < 30) { arbre(x + w / 2, sol - 4); return; }
    // une place au milieu de certaines rues, pour casser la répétition
    if (t === "f" && i === 1) { placeTertre(x, w, sol); return; }
    if (t === "f" && i === 2) { placeFontaine(x, w, sol); return; }
    const et = (t === "n" ? 3 : 2 + ((k + i) % 2)) - (i === 3 ? 1 : 0);
    facade(x, sol, w, et, { lum: true, mur: (k + i) % 3 === 0 ? "#EFE2CB" : PIERRE, riche: 3 - i, k: k + i });
    if (t === "n") boutiqueNiveau(x, sol, w, n, ETAT[n], TITRES[n], 3 - i); else if (w > 40) boutique(x, sol, w, k + i, 3 - i);
  });
  // pigeons sur un toit
  pigeon(L[3][0] + 20, haut + 2 + (i % 2) * 20);
  rue(sol, 3 - i);
  // le chemin sur le trottoir : du niveau d'entrée vers le suivant, puis l'escalier
  const xs = L.filter((e) => e[2] === "n").map((e) => e[0] + e[1] / 2), xe = L.find((e) => e[2] === "e"), xEsc = xe[0] + xe[1] * .28;
  const fait = (n) => typeof ETAT[n] === "number";
  const seg = (a, b, ok) => add(`<path d="M${a} ${sol + 7} H${b}" stroke="${ok ? "#F2B134" : "#FFF8EE"}" stroke-width="3.5" stroke-dasharray="2 7" stroke-linecap="round"/>`);
  const entree = esc === "D" ? 0 : W; // on arrive par l'escalier de la rangée du dessous, de l'autre côté
  const premier = esc === "D" ? xs[0] : xs[1], second = esc === "D" ? xs[1] : xs[0], nPremier = esc === "D" ? g : d, nSecond = esc === "D" ? d : g;
  // décor de rue
  const R = 3 - i;
  if (R === 0) { poubelles(esc === "D" ? 170 : 200, sol + 12); poubelles(esc === "D" ? 40 : 340, sol + RUE - 4); scooter(esc === "D" ? 300 : 90, sol + RUE - 4); }
  else if (R === 3) { [60, 150, 240, 330].forEach((x) => buis(x, sol + RUE - 4)); reverbere(esc === "D" ? 300 : 90, sol + RUE - 14, true); }
  else { terrasse(esc === "D" ? 160 : 210, sol + RUE - 22); arbre(esc === "D" ? 60 : 330, sol + RUE - 14); reverbere(esc === "D" ? 300 : 90, sol + RUE - 14); }
  passant(sol + RUE - 2, 22 + i * 3, i * 7, ["#7A3B5C", "#2A9D8F", "#E8A93A", "#3F7A5E"][i], 1);
  passant(sol + RUE - 2, 26 + i * 2, i * 11 + 5, ["#2F4B8C", "#C8553D", "#2A9D8F", "#7A3B5C"][i], -1);
  passant(sol + RUE - 4, 30, i * 9 + 2, "#E8A93A", 1);
}
ciel();
RANGS.forEach(rangee);
// en bas de la butte : le boulevard, le moulin de la Galette, et le niveau 1
add(`<rect x="0" y="1250" width="${W}" height="${H - 1250}" fill="#E2D6BF"/><rect x="0" y="1290" width="${W}" height="44" fill="url(#cp-paves)"/><path d="M0 1290 H${W} M0 1334 H${W}" stroke="${INK}" stroke-width="2"/>`);
add(`<g transform="translate(300 1286)"><rect x="-14" y="-44" width="28" height="44" fill="#B88A5A" stroke="${TR}" stroke-width="1.6"/><path d="M-17 -44 L0 -60 L17 -44Z" fill="#8C5A3C" stroke="${TR}" stroke-width="1.6"/><rect x="-5" y="-16" width="10" height="16" fill="#4B4560"/>
  <g transform="translate(0 -48)"><g class="cr-moulin"><path transform="translate(0 48)" d="M0 -48 L-34 -82 L-28 -88 L0 -52 M0 -48 L34 -82 L28 -88 L0 -52 M0 -48 L-34 -14 L-28 -8 L0 -44 M0 -48 L34 -14 L28 -8 L0 -44" fill="#F3EEE3" stroke="${TR}" stroke-width="1.4"/></g></g><circle cx="0" cy="-48" r="3" fill="${INK}"/></g>`);
arbre(200, 1272); reverbere(140, 1276); terrasse(30, 1262);

const nDecor = out.length;
// ---------- le chemin et les ronds, par-dessus la ville ----------
const RY = 40; // le chemin suit le milieu de la chaussée
const pos = {}, PTS = [];
RANGS.forEach(({ sol, esc, g, d }) => {
  const xG = esc === "D" ? 83 : 129, xD = esc === "D" ? 260 : 307, xE = esc === "D" ? 347 : 43, y = sol + RY;
  pos[g] = [xG, y]; pos[d] = [xD, y]; pos["e" + sol] = [xE, y];
});
// ordre de parcours, du bas vers le haut : 2 3 | escalier | 4 5 | escalier | 6 7 | escalier | 8 9 | escalier | 10
const r = RANGS.slice().reverse(); // D, C, B, A
pos[1] = [83, 1310];
const ordre = [[-30, 1310], pos[1]];
r.forEach((rg, k) => { const premier = rg.esc === "D" ? rg.g : rg.d, second = rg.esc === "D" ? rg.d : rg.g;
  ordre.push(pos[premier], pos[second], pos["e" + rg.sol]);
  const yHaut = k < 3 ? r[k + 1].sol + RY : 226; ordre.push([pos["e" + rg.sol][0], yHaut]); });
const N10 = [195, 214]; ordre.push(N10);
// le chemin ondule un peu sur la chaussée au lieu d'aller tout droit
for (let k = ordre.length - 2, sgn = 1; k >= 0; k--) { const [a, b] = [ordre[k], ordre[k + 1]];
  if (a[1] === b[1] && Math.abs(b[0] - a[0]) > 90) { const m = (b[0] - a[0]) / 3; sgn = -sgn;
    ordre.splice(k + 1, 0, [a[0] + m, a[1] + 11 * sgn], [a[0] + 2 * m, a[1] - 11 * sgn]); } }
const ICI = [1,2,3,4,5,6,7,8,9,10].find((n) => ETAT[n] === "actuel"), faits = (n) => typeof ETAT[n] === "number";
// la partie faite s'arrête au niveau en cours
const iIci = ordre.findIndex((p) => p === pos[ICI]);
// coins arrondis : le chemin tourne en douceur, comme une route
const d = (pts, R = 64) => { let s = "M" + pts[0][0] + " " + pts[0][1];
  for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i];
    if (i === pts.length - 1) { s += " L" + x + " " + y; break; }
    const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), r = Math.min(R, l1 / 2, l2 / 2);
    if (r < 1) { s += " L" + x + " " + y; continue; }
    s += ` L${(x - (x - px) / l1 * r).toFixed(1)} ${(y - (y - py) / l1 * r).toFixed(1)} Q${x} ${y} ${(x + (nx - x) / l2 * r).toFixed(1)} ${(y + (ny - y) / l2 * r).toFixed(1)}`; }
  return s; };
const trace = (pts, fait) => add(`<g><path d="${d(pts)}" fill="none" stroke="${INK}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round" opacity="${fait ? 1 : .55}"/>
  <path d="${d(pts)}" fill="none" stroke="${fait ? "#F6D78B" : "#EDE6DA"}" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="${d(pts)}" fill="none" stroke="${fait ? "#E8B54A" : "#CFC6B6"}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="1 10"/></g>`);
if (iIci >= 0) { trace(ordre.slice(iIci), false); trace(ordre.slice(0, iIci + 1), true); } else trace(ordre, faits(10));
const arc = (x, y, n) => [-.55, 0, .55].map((a, k) => etoile(x + 30 * Math.cos(-Math.PI / 2 + a), y + 30 * Math.sin(-Math.PI / 2 + a), 8, k < n)).join("");
function noeud(n, [x, y], etat, boss) {
  const cour = boss && etat !== "verrou" ? `<path d="M${x - 13} ${y - (etat === "actuel" ? 34 : 30)} l5 9 l8 -11 l8 11 l5 -9 v12 h-26z" fill="#F2B134" stroke="${INK}" stroke-width="2"/>` : "";
  if (etat === "actuel") return add(`<g data-n="${n}" class="cr-n"><circle cx="${x}" cy="${y}" r="46" fill="#F2B134" opacity=".3" class="cr-halo"/>
    <circle cx="${x}" cy="${y + 5}" r="30" fill="${INK}"/><circle cx="${x}" cy="${y}" r="30" fill="#C8553D" stroke="${INK}" stroke-width="3.5"/>
    <text x="${x}" y="${y + 9}" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="${n > 9 ? 23 : 26}" fill="#fff">${n}</text>${cour}
</g>`);
  if (etat === "verrou") { const rr = boss ? 26 : 21; return add(`<g data-n="${n}" class="cr-n"><circle cx="${x}" cy="${y + 4}" r="${rr}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${rr}" fill="${boss ? "#E8D9A8" : "#D9CFC1"}" stroke="${INK}" stroke-width="3"/>
    ${boss ? `<path d="M${x - 13} ${y - 26} l5 9 l8 -11 l8 11 l5 -9 v12 h-26z" fill="#F2B134" stroke="${INK}" stroke-width="2"/>` : ""}
    <text x="${x}" y="${y + 6.5}" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="${boss ? 19 : 17}" fill="#8E889A">${n}</text>
    <g transform="translate(${x + rr * .72} ${y + rr * .72})"><circle r="9" fill="#8E889A" stroke="${INK}" stroke-width="2"/><rect x="-4" y="-1" width="8" height="6" rx="1.2" fill="#fff"/><path d="M-2.3 -1 v-2 a2.3 2.3 0 0 1 4.6 0 v2" fill="none" stroke="#fff" stroke-width="1.6"/></g></g>`); }
  add(`<g data-n="${n}" class="cr-n"><circle cx="${x}" cy="${y + 4}" r="24" fill="${INK}"/><circle cx="${x}" cy="${y}" r="24" fill="#FFF8EE" stroke="${INK}" stroke-width="3"/>
    <text x="${x}" y="${y + 7}" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="20" fill="${INK}">${n}</text>${arc(x, y, etat)}${cour}</g>`);
}
pos[10] = N10;
[1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((n) => noeud(n, pos[n], ETAT[n]));
noeud(10, N10, ETAT[10], true);


  return { svg: NUIT ? deNuit(out.slice(0, nDecor).join(""), [[320, 64], [70, 70]][ETAT.__ch] || [320, 64]) + out.slice(nDecor).join("") : out.join(""), pos, H };
}
function marseille(ETAT, TITRES) {
  const out = [];
const INK = "#1E1B2E", TR = "#5A5368", VITRE = "#B9D4E4", LUM = "#FFD98A";
const W = 390, H = 1460, BAND = 170, RUE = 80;
const add = (s) => out.push(s);
const etoile = (x, y, t, on) => { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? t * .45 : t; p.push((x + r * Math.cos(a)).toFixed(1) + " " + (y + r * Math.sin(a)).toFixed(1)); }
  return `<path d="M${p.join(" L")}Z" fill="${on ? "#F2B134" : "#E2D8C6"}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`; };

// ---------- ciel, mer, îles, Notre-Dame-de-la-Garde ----------
function ciel() {
  add(`<defs><linearGradient id="cm-cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FCDEB"/><stop offset=".55" stop-color="#D4EEF7"/><stop offset="1" stop-color="#D4EEF7"/></linearGradient>
    <pattern id="cm-dalles" width="18" height="10" patternUnits="userSpaceOnUse"><rect width="18" height="10" fill="#CFC4AE"/><path d="M0 9.5 H18 M9 0 V5 M0 5 H18 M4 5 V10 M13 5 V10" stroke="#BCB09A" stroke-width="1"/></pattern>
    <pattern id="cm-tuiles" width="5" height="6" patternUnits="userSpaceOnUse"><rect width="5" height="6" fill="#C8643F"/><path d="M2.5 0 V6" stroke="#A84F30" stroke-width="1.4"/></pattern>
    <pattern id="cm-rideau" width="6" height="5" patternUnits="userSpaceOnUse"><rect width="6" height="5" fill="#A7A9B2"/><path d="M0 4.5 H6" stroke="#868896" stroke-width="1.2"/></pattern>
    <radialGradient id="cm-spot"><stop offset="0" stop-color="#FFE7A3" stop-opacity=".95"/><stop offset="1" stop-color="#FFE7A3" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#cm-cg)"/>`);
  if (!NUIT) add(`<circle cx="70" cy="70" r="20" fill="#FFD166"/><circle cx="70" cy="70" r="30" fill="#FFD166" opacity=".25"/>`);
  // la mer à l'horizon et les îles du Frioul, le château d'If
  add(`<rect x="0" y="150" width="${W}" height="100" fill="#4FA3C7"/><path d="M0 150 H${W}" stroke="#3E8CB0" stroke-width="2"/>`);
  add(`<path d="M10 160 q14 -12 30 -4 q12 -8 24 2 q10 4 20 2 v6 H10Z" fill="#D8CDB8" stroke="${TR}" stroke-width="1.2"/><path d="M300 158 q18 -14 40 -4 q16 -6 30 4 v6 H300Z" fill="#D8CDB8" stroke="${TR}" stroke-width="1.2"/>`);
  add(`<g transform="translate(110 162)"><path d="M-14 0 q14 -10 28 0Z" fill="#D8CDB8" stroke="${TR}" stroke-width="1"/><rect x="-8" y="-12" width="16" height="9" fill="#EFE6D3" stroke="${TR}" stroke-width="1"/><rect x="-3" y="-18" width="6" height="7" fill="#EFE6D3" stroke="${TR}" stroke-width="1"/></g>`);
  [[40, 200], [250, 190], [330, 215]].forEach(([x, y], i) => add(`<g class="cr-vogue" style="animation-delay:-${i * 1.3}s"><path d="M${x} ${y} h16 l-3 4 h-10z" fill="#fff" stroke="${TR}" stroke-width="1"/><path d="M${x + 7} ${y} V${y - 14} L${x + 15} ${y - 2}Z" fill="#fff" stroke="${TR}" stroke-width="1"/></g>`));
  // la colline calcaire et la Bonne Mère (niveau 20)
  add(`<path d="M120 250 C 160 200, 190 168, 230 165 C 280 162, 330 190, 400 240 V250Z" fill="#D8CDB8" stroke="${INK}" stroke-width="2.2"/>
    ${[[160, 225], [205, 205], [300, 200], [350, 230], [250, 228]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="6" fill="#8DAE6E" stroke="${TR}" stroke-width="1"/>`).join("")}`);
  const B = "#F3EEE3", V = "#8FA39A", cx = 262;
  const bandes = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${B}" stroke="${INK}" stroke-width="1.8"/>` + Array.from({ length: Math.floor(h / 6) }, (_, k) => k % 2 ? `<rect x="${x + 1}" y="${y + k * 6}" width="${w - 2}" height="3" fill="${V}" opacity=".7"/>` : "").join("");
  add(`<g>
    <path d="M${cx - 62} 186 H${cx + 58} V200 H${cx - 62}Z" fill="#E4DACA" stroke="${INK}" stroke-width="1.8"/>${Array.from({ length: 10 }, (_, k) => `<rect x="${cx - 60 + k * 12}" y="180" width="7" height="6" fill="#E4DACA" stroke="${INK}" stroke-width="1"/>`).join("")}
    ${bandes(cx - 44, 140, 60, 46)}
    ${[cx - 36, cx - 18, cx].map((x) => `<path d="M${x} 180 V164 Q${x + 5} 157 ${x + 10} 164 V180Z" fill="#5E5870" stroke="${INK}" stroke-width="1.2"/>`).join("")}
    <path d="M${cx - 30} 140 Q${cx - 14} 112 ${cx + 2} 140Z" fill="${B}" stroke="${INK}" stroke-width="1.8"/><path d="M${cx - 14} 118 V110" stroke="${INK}" stroke-width="1.4"/>
    ${bandes(cx + 16, 92, 24, 94)}
    <rect x="${cx + 20}" y="104" width="16" height="16" fill="#5E5870" stroke="${INK}" stroke-width="1"/><path d="M${cx + 20} 120 Q${cx + 28} 108 ${cx + 36} 120" fill="${B}" stroke="${INK}" stroke-width="1"/>
    <path d="M${cx + 14} 92 H${cx + 42} L${cx + 36} 80 H${cx + 20}Z" fill="${B}" stroke="${INK}" stroke-width="1.6"/>
    <rect x="${cx + 23}" y="66" width="10" height="14" fill="${B}" stroke="${INK}" stroke-width="1.4"/>
    <g class="cr-lum"><path d="M${cx + 28} 40 q-4 6 -3 14 l-3 12 h12 l-3 -12 q1 -8 -3 -14Z" fill="#F2B134" stroke="${INK}" stroke-width="1.3"/><circle cx="${cx + 28}" cy="40" r="3" fill="#F2B134" stroke="${INK}" stroke-width="1"/></g>
  </g>`);
  // mouettes
  [[150, 90, 30], [210, 60, 42], [320, 120, 36]].forEach(([x, y, d], i) => add(`<g class="cr-nuage" style="animation-duration:${d}s;animation-delay:-${i * 9}s"><path d="M${x - 7} ${y} q4 -5 7 0 q3 -5 7 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g>`));
}

// ---------- façades provençales ----------
// riche : 0 = le Panier (crépi fatigué, linge), 1 = ocres vifs, 2 = pierre et fer forgé, 3 = villas blanches de la Corniche
const MURS = [["#E3B58A", "#D99A7A", "#E8C48E", "#C98F6E"], ["#F0C98A", "#EBB38F", "#F2D49B"], ["#EFE4CF", "#E8DBC2", "#F1E6D2"], ["#FBF6EC", "#F7F0E2", "#FBF6EC"]];
const VOLETS = [["#7F9C9A", "#8FA37A", "#9AA6B4"], ["#3E7CB1", "#5E8C6A", "#8C7BB0"], ["#6F8196", "#5E8C6A", "#6F8196"], ["#7FB3D5", "#7FB3D5", "#5FA0C8"]];
function facade(x, sol, w, et, R, k) {
  const rdc = 56, eh = 30, haut = sol - rdc - et * eh, cols = Math.max(1, Math.round((w - 8) / (R === 3 ? 40 : 34))), pas = (w - 8) / cols;
  const mur = MURS[R][k % MURS[R].length], vol = VOLETS[R][k % 3];
  let s = `<g>`;
  // toit de tuiles, peu pentu, avec génoise
  s += `<path d="M${x - 5} ${haut} L${x + 8} ${haut - 13} H${x + w - 8} L${x + w + 5} ${haut}Z" fill="url(#cm-tuiles)" stroke="${TR}" stroke-width="1.5" stroke-linejoin="round"/>`;
  s += `<rect x="${x}" y="${haut}" width="${w}" height="${sol - haut}" fill="${mur}" stroke="${TR}" stroke-width="1.6"/><path d="M${x} ${haut + 3} H${x + w}" stroke="${TR}" stroke-width="1" stroke-dasharray="3 2"/>`;
  if (R === 0) s += `<ellipse cx="${x + w * .35}" cy="${haut + 30}" rx="${w * .14}" ry="9" fill="#000" opacity=".06"/><ellipse cx="${x + w * .7}" cy="${sol - 75}" rx="${w * .1}" ry="7" fill="#000" opacity=".05"/>`;
  for (let r = 0; r < et; r++) { const y = haut + 7 + r * eh;
    for (let c = 0; c < cols; c++) { const cx = x + 4 + c * pas + pas / 2, lit = (r * 3 + c * 7 + x) % (NUIT ? 4 : 13) === 0;
      const ouvert = (r + c + k) % 3 !== 0, fw = R === 3 ? 12 : 9;
      s += `<rect x="${cx - fw / 2}" y="${y}" width="${fw}" height="${eh - 10}" fill="${lit ? LUM : VITRE}" stroke="${TR}" stroke-width="1" ${lit ? 'class="cr-lum"' : ""}/>`;
      s += ouvert ? `<rect x="${cx - fw / 2 - 5}" y="${y}" width="5" height="${eh - 10}" fill="${vol}" stroke="${TR}" stroke-width=".8"/><rect x="${cx + fw / 2}" y="${y}" width="5" height="${eh - 10}" fill="${vol}" stroke="${TR}" stroke-width=".8"/>`
        : `<rect x="${cx - fw / 2}" y="${y}" width="${fw}" height="${eh - 10}" fill="${vol}" stroke="${TR}" stroke-width=".8"/><path d="M${cx} ${y} V${y + eh - 10}" stroke="${TR}" stroke-width=".6"/>`;
      if (R === 3 && r === 0) s += `${[-6, -1, 4].map((d, j) => `<circle cx="${cx + d}" cy="${y + eh - 12 - (j % 2) * 2}" r="3" fill="${j === 1 ? "#C2378C" : "#D9539E"}"/>`).join("")}`;
      if (R === 0 && r === 0 && c % 2 === 0) s += `<rect x="${cx - 5}" y="${y + eh - 11}" width="10" height="4" fill="#B5654A"/><circle cx="${cx - 2}" cy="${y + eh - 12}" r="2" fill="#7FAE7A"/><circle cx="${cx + 2}" cy="${y + eh - 12}" r="2" fill="#E8A93A"/>`;
    }
    // balcons en fer forgé
    if ((R === 1 && r === 1) || (R >= 2 && r === 1) || (R === 3 && r === et - 1)) { const by = y + eh - 10; s += `<path d="M${x + 4} ${by} H${x + w - 4}" stroke="${TR}" stroke-width="2"/><path d="M${x + 4} ${by - 5} H${x + w - 4}" stroke="${R === 3 ? "#C9951F" : TR}" stroke-width="1"/>` + Array.from({ length: Math.floor((w - 8) / 5) }, (_, j) => `<path d="M${x + 5 + j * 5} ${by} q2 -2.5 0 -5" fill="none" stroke="${TR}" stroke-width=".7"/>`).join(""); }
  }
  // linge entre les fenêtres, au Panier
  if (R === 0 && w > 80) { const ly = haut + 7 + eh - 3; s += `<path d="M${x + 6} ${ly} Q${x + w / 2} ${ly + 7} ${x + w - 6} ${ly}" fill="none" stroke="${TR}" stroke-width=".8"/>` + [0, 1, 2, 3, 4].map((j) => `<rect x="${x + 12 + j * (w - 24) / 5}" y="${ly + 2 + (j === 2 ? 2 : 0)}" width="7" height="${j % 2 ? 10 : 7}" fill="${["#E8A93A", "#FFF8EE", "#3E7CB1", "#E07A8F", "#FFF8EE"][j]}" stroke="${TR}" stroke-width=".6"/>`).join(""); }
  s += `<rect x="${x}" y="${sol - rdc}" width="${w}" height="${rdc}" fill="${R === 2 ? "#E1D3B8" : mur}" stroke="${TR}" stroke-width="1.6"/>`;
  s += `</g>`; add(s);
}
function auvent(x, y, w, c1, c2 = "#FFF8EE") { const n = Math.max(3, Math.round(w / 12)), p = w / n; let s = `<path d="M${x - 3} ${y} H${x + w + 3} L${x + w + 7} ${y + 13} H${x - 7}Z" fill="${c1}" stroke="${TR}" stroke-width="2" stroke-linejoin="round"/>`;
  for (let k = 0; k < n; k += 2) s += `<path d="M${x - 3 + k * p} ${y} h${p} l${p * .3} 13 h-${p * 1.05}z" fill="${c2}" opacity=".95"/>`;
  s += `<path d="M${x - 7} ${y + 13} ` + Array.from({ length: n }, () => `q${(w + 14) / n / 2} 7 ${(w + 14) / n} 0`).join(" ") + `" fill="${c1}" stroke="${TR}" stroke-width="2"/>`; add(s); }
const ENSEIGNES = [[["POISSONNERIE", "#3F6E8C"], ["BAZAR", "#A86B52"], ["PRIMEUR", "#6E8B5A"]],
  [["BOULANGERIE", "#E8A93A"], ["SAVONNERIE", "#7A9C5A"], ["PRESSE", "#3E7CB1"]],
  [["GLACIER", "#E07A8F"], ["CAFÉ", "#2A9D8F"], ["NAVETTES", "#C8553D"]],
  [["YACHTING", "#14304A"], ["GALERIE", "#14121C"], ["JOAILLIER", "#14304A"]]];
function boutique(x, sol, w, k, R) { const [nom, c] = ENSEIGNES[R][k % 3], luxe = R === 3;
  add(`<rect x="${x + 3}" y="${sol - 52}" width="${w - 6}" height="12" fill="${c}" stroke="${luxe ? "#C9951F" : TR}" stroke-width="1.6"/><text x="${x + w / 2}" y="${sol - 43}" text-anchor="middle" font-family="${luxe ? "Georgia,serif" : "Inter,sans-serif"}" font-weight="800" font-size="${Math.min(7.5, (w - 10) / nom.length * 1.6)}" fill="${luxe ? "#E8C35A" : "#FFF8EE"}" letter-spacing=".4">${nom}</text>`);
  auvent(x + 6, sol - 39, w - 12, c, luxe ? "#C9951F" : "#FFF8EE");
  add(`<rect x="${x + 6}" y="${sol - 24}" width="${w * .55}" height="22" fill="${LUM}" stroke="${TR}" stroke-width="1.6"/><rect x="${x + 8 + w * .58}" y="${sol - 26}" width="${w * .28}" height="26" fill="#4B4560" stroke="${TR}" stroke-width="1.6"/>`);
  if (R === 0) add(`<g>${[0, 1, 2].map((j) => `<rect x="${x + 8 + j * 11}" y="${sol - 9}" width="9" height="7" fill="#E9D7B0" stroke="${TR}" stroke-width=".8"/><circle cx="${x + 12.5 + j * 11}" cy="${sol - 10}" r="2.6" fill="${["#E8A93A", "#C8553D", "#7FAE7A"][j]}"/>`).join("")}</g>`);
}
// ta boutique, selon l'état du niveau et la richesse du quartier
function boutiqueNiveau(x, sol, w, n, etat, titre, R) {
  const g = x + w / 2;
  if (etat === "actuel") {
    add(`<ellipse cx="${g}" cy="${sol - 30}" rx="${w * .75}" ry="58" fill="url(#cm-spot)" class="cr-halo"/>`);
    add(`<rect x="${x + 4}" y="${sol - 52}" width="${w - 8}" height="13" fill="#FFF8EE" stroke="${INK}" stroke-width="1.8"/><text x="${g}" y="${sol - 42.5}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="8" fill="${INK}" letter-spacing=".5">${titre.toUpperCase()}</text>`);
    add(`<rect x="${x + 8}" y="${sol - 36}" width="${w * .6}" height="34" fill="#F4EEE2" stroke="${INK}" stroke-width="1.8"/>`);
    add(`<g transform="translate(${x + 8 + w * .3} ${sol - 19}) rotate(-6)"><rect x="-24" y="-9" width="48" height="18" rx="2" fill="#fff" stroke="#C8553D" stroke-width="2.2"/><text y="4" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="8.5" fill="#C8553D">À LOUER</text></g>`);
    add(`<rect x="${x + 14 + w * .6}" y="${sol - 38}" width="${w * .28}" height="38" fill="#4B4560" stroke="${INK}" stroke-width="1.8"/>`);
  } else if (etat === "verrou") {
    add(`<rect x="${x + 4}" y="${sol - 52}" width="${w - 8}" height="13" fill="#8E889A" stroke="${INK}" stroke-width="1.8"/><text x="${g}" y="${sol - 42.5}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="${Math.min(8, (w - 14) / titre.length * 1.5)}" fill="#D9D3E2" letter-spacing=".4">${titre.toUpperCase()}</text>`);
    add(`<rect x="${x + 6}" y="${sol - 39}" width="${w - 12}" height="37" fill="url(#cm-rideau)" stroke="${INK}" stroke-width="1.8"/><rect x="${x + 6}" y="${sol - 41}" width="${w - 12}" height="5" fill="#7D7F8C" stroke="${INK}" stroke-width="1.4"/>`);
  } else {
    const st = [{ fond: "#8C7B6B", txt: "#FFF8EE", a1: "#B9A58C", a2: "#B9A58C", cadre: INK, police: "Inter,sans-serif" },
      { fond: "#1D5A8C", txt: "#FFF8EE", a1: "#3E8CC8", a2: "#FFF8EE", cadre: INK, police: "Bricolage Grotesque,sans-serif" },
      { fond: "#1F3B2E", txt: "#F2D49B", a1: "#2A6F57", a2: "#FFF8EE", cadre: INK, police: "Bricolage Grotesque,sans-serif" },
      { fond: "#0F2740", txt: "#E8C35A", a1: "#0F2740", a2: "#C9951F", cadre: "#C9951F", police: "Georgia,serif" }][R];
    add(`<rect x="${x + 4}" y="${sol - 54}" width="${w - 8}" height="15" fill="${st.fond}" stroke="${st.cadre}" stroke-width="1.8"/><text x="${g}" y="${sol - 43}" text-anchor="middle" font-family="${st.police}" font-weight="800" font-size="${Math.min(10, (w - 14) / titre.length * 1.55)}" fill="${st.txt}" letter-spacing=".3">${titre.toUpperCase()}</text>`);
    auvent(x + 8, sol - 39, w - 16, st.a1, st.a2);
    add(`<rect x="${x + 8}" y="${sol - 24}" width="${w * .62}" height="22" fill="${LUM}" stroke="${st.cadre}" stroke-width="${R === 3 ? 2.4 : 1.8}"/>`);
    if (R === 3) add(`<rect x="${x + 2}" y="${sol - 56}" width="${w - 4}" height="56" fill="none" stroke="#C9951F" stroke-width="1.4"/>`);
    [0, 1, 2].forEach((k) => add(`<circle cx="${x + 18 + k * 16}" cy="${sol - 15}" r="3.6" fill="${["#C8553D", "#2A9D8F", "#7A3B5C"][k]}"/><rect x="${x + 14.5 + k * 16}" y="${sol - 11}" width="7" height="9" rx="3" fill="${["#C8553D", "#2A9D8F", "#7A3B5C"][k]}"/>`));
    add(`<rect x="${x + 14 + w * .62}" y="${sol - 27}" width="${w * .26}" height="27" fill="#4B4560" stroke="${INK}" stroke-width="1.8"/>`);
  }
}
// ---------- éléments de rue ----------
function escalier(x, w, bas, haut, R) {
  add(`<rect x="${x}" y="${haut}" width="${w}" height="${bas - haut}" fill="#E4D6BC" stroke="${TR}" stroke-width="1.6"/>`);
  add(`<rect x="${x}" y="${haut}" width="7" height="${bas - haut}" fill="${MURS[R][0]}" stroke="${TR}" stroke-width="1.3"/><rect x="${x + w - 7}" y="${haut}" width="7" height="${bas - haut}" fill="${MURS[R][1]}" stroke="${TR}" stroke-width="1.3"/>`);
  const n = Math.floor((bas - haut - 6) / 9);
  for (let k = 0; k < n; k++) add(`<rect x="${x + 7}" y="${bas - 9 - k * 9}" width="${w - 14}" height="9" fill="${k % 2 ? "#EFE6D5" : "#E7DCC6"}" stroke="${TR}" stroke-width=".9"/>`);
  // bougainvillier qui déborde du mur
  if (R >= 2) add(`<g>${[[x + 4, haut + 20], [x + 8, haut + 30], [x + 2, haut + 36], [x + w - 4, haut + 90], [x + w - 8, haut + 100]].map(([cx, cy], j) => `<circle cx="${cx}" cy="${cy}" r="${6 - j % 2}" fill="${j % 2 ? "#C2378C" : "#D9539E"}"/>`).join("")}</g>`);
  else add(`<circle cx="${x + 4}" cy="${haut + 40}" r="6" fill="#8DAE6E" stroke="${TR}" stroke-width="1"/>`);
}
function rue(sol, R) {
  const trot = ["#D9CDB6", "#E4D8C1", "#EDE3CE", "#F4ECDC"][R];
  add(`<rect x="0" y="${sol}" width="${W}" height="14" fill="${trot}"/><path d="M0 ${sol + 14} H${W}" stroke="${INK}" stroke-width="2"/>`);
  add(`<rect x="0" y="${sol + 14}" width="${W}" height="${RUE - 30}" fill="url(#cm-dalles)"/>`);
  add(`<rect x="0" y="${sol + RUE - 16}" width="${W}" height="16" fill="${trot}"/><path d="M0 ${sol + RUE - 16} H${W}" stroke="${INK}" stroke-width="2"/>`);
}
function palmier(x, sol) { add(`<g><path d="M${x} ${sol + 12} q-3 -26 2 -52" fill="none" stroke="#9A7A55" stroke-width="5" stroke-linecap="round"/><path d="M${x} ${sol + 12} q-3 -26 2 -52" fill="none" stroke="${TR}" stroke-width="1" stroke-dasharray="2 4"/>
  ${[[-22, 6], [-16, -6], [0, -12], [16, -6], [22, 6]].map(([dx, dy]) => `<path d="M${x + 2} ${sol - 40} q${dx / 2} ${dy - 10} ${dx} ${dy}" fill="none" stroke="#5E8C4A" stroke-width="5" stroke-linecap="round"/>`).join("")}<circle cx="${x + 2}" cy="${sol - 40}" r="3" fill="#7A5A44"/></g>`); }
function platane(x, sol, r = 18) { add(`<g><rect x="${x - 2.5}" y="${sol - 40}" width="5" height="40" fill="#B8A88A" stroke="${TR}" stroke-width="1.1"/><ellipse cx="${x}" cy="${sol - 54}" rx="${r}" ry="${r * .9}" fill="#8DAE6E" stroke="${TR}" stroke-width="1.5"/><ellipse cx="${x - 6}" cy="${sol - 60}" rx="6" ry="5" fill="#A9C88C"/></g>`); }
function petanque(x, w, sol) {
  add(`<rect x="${x}" y="${sol - 8}" width="${w}" height="8" fill="#E2C99A" stroke="${TR}" stroke-width="1"/>`);
  platane(x + w * .5, sol - 6, 24);
  [[x + 14, 1], [x + w - 14, -1]].forEach(([px, sens]) => add(`<g><circle cx="${px}" cy="${sol - 26}" r="3.6" fill="#E9B48F" stroke="${INK}" stroke-width="1.1"/><rect x="${px - 4}" y="${sol - 22}" width="8" height="11" rx="3" fill="${sens > 0 ? "#3E7CB1" : "#FFF8EE"}" stroke="${INK}" stroke-width="1.1"/><path d="M${px - 2} ${sol - 11} V${sol - 6} M${px + 2} ${sol - 11} V${sol - 6}" stroke="${INK}" stroke-width="1.6"/></g>`));
  [[x + w * .35, "#8E889A"], [x + w * .45, "#8E889A"], [x + w * .6, "#8E889A"], [x + w * .52, "#C8553D"]].forEach(([bx, c], j) => add(`<circle cx="${bx}" cy="${sol - 4 + (j === 3 ? 1 : 0)}" r="${j === 3 ? 1.6 : 2.6}" fill="${c}" stroke="${INK}" stroke-width=".8"/>`));
}
function marche(x, w, sol) {
  add(`<rect x="${x}" y="${sol - 6}" width="${w}" height="6" fill="#E2C99A"/>`);
  platane(x + w * .2, sol - 4, 16);
  const s = x + w * .55; add(`<g><path d="M${s - 22} ${sol - 34} L${s - 18} ${sol - 44} H${s + 18} L${s + 22} ${sol - 34}Z" fill="#FFF8EE" stroke="${TR}" stroke-width="1.2"/>${[0, 2].map((k) => `<path d="M${s - 22 + k * 11} ${sol - 34} L${s - 18 + k * 9} ${sol - 44} h9 L${s - 11 + k * 11} ${sol - 34}Z" fill="#3E8CC8"/>`).join("")}<rect x="${s - 20}" y="${sol - 18}" width="40" height="10" fill="#B88A5A" stroke="${TR}" stroke-width="1.1"/>${[0, 1, 2, 3, 4].map((k) => `<circle cx="${s - 15 + k * 7.5}" cy="${sol - 20}" r="3" fill="${["#C8553D", "#E8A93A", "#7FAE7A", "#C8553D", "#E8A93A"][k]}"/>`).join("")}<path d="M${s - 20} ${sol - 34} V${sol - 8} M${s + 20} ${sol - 34} V${sol - 8}" stroke="${TR}" stroke-width="1.2"/></g>`);
}
function passant(sol, d, delai, c, sens = 1) {
  add(`<g class="${sens > 0 ? "cr-pd" : "cr-pg"}" style="animation-duration:${d}s;animation-delay:-${delai}s"><g class="cr-pas"><g transform="translate(0 ${sol})"><circle cx="0" cy="-17" r="3.6" fill="#D9A27C" stroke="${INK}" stroke-width="1.2"/><rect x="-4" y="-13.5" width="8" height="10" rx="3" fill="${c}" stroke="${INK}" stroke-width="1.2"/><path d="M-2 -4 V0 M2 -4 V0" stroke="${INK}" stroke-width="1.8"/></g></g></g>`);
}
function scooter(x, y) { add(`<g><circle cx="${x}" cy="${y - 3}" r="3.5" fill="${INK}"/><circle cx="${x + 18}" cy="${y - 3}" r="3.5" fill="${INK}"/><path d="M${x} ${y - 6} h14 l4 -8 h-4" fill="#3E7CB1" stroke="${TR}" stroke-width="1.2"/><path d="M${x + 2} ${y - 9} h9" stroke="${TR}" stroke-width="3" stroke-linecap="round"/></g>`); }
function reverbere(x, sol, dore) { add(`<g><rect x="${x - 1.4}" y="${sol - 30}" width="2.8" height="44" fill="${dore ? "#C9951F" : INK}"/><path d="M${x - 5} ${sol - 30} h10 l-2 -9 h-6z" fill="${LUM}" stroke="${INK}" stroke-width="1.3"/></g>`); }

// ---------- le port, tout en bas : départ du chapitre ----------
function port(y) {
  add(`<rect x="0" y="${y}" width="${W}" height="70" fill="#D8CDB8"/><path d="M0 ${y + 70} H${W}" stroke="${INK}" stroke-width="2.5"/>${Array.from({ length: 13 }, (_, k) => `<path d="M${k * 30} ${y + 52} v18" stroke="#BCB09A" stroke-width="1"/>`).join("")}<path d="M0 ${y + 52} H${W}" stroke="#BCB09A" stroke-width="1"/>`);
  [30, 120, 230, 360].forEach((x) => add(`<rect x="${x - 4}" y="${y + 56}" width="8" height="10" rx="3" fill="#5A5368"/>`));
  // le marché aux poissons du quai
  const s = 70; add(`<g><rect x="${s - 26}" y="${y + 26}" width="52" height="12" fill="#3F6E8C" stroke="${TR}" stroke-width="1.2"/>${[0, 1, 2, 3].map((k) => `<path d="M${s - 20 + k * 12} ${y + 30} q4 -3 8 0 q-4 3 -8 0" fill="#B9D4E4" stroke="${TR}" stroke-width=".7"/>`).join("")}<path d="M${s - 26} ${y + 38} V${y + 50} M${s + 26} ${y + 38} V${y + 50}" stroke="${TR}" stroke-width="1.4"/><path d="M${s - 30} ${y + 26} L${s - 24} ${y + 14} H${s + 24} L${s + 30} ${y + 26}Z" fill="#FFF8EE" stroke="${TR}" stroke-width="1.2"/></g>`);
  add(`<rect x="0" y="${y + 70}" width="${W}" height="${H - y - 70}" fill="#3E8CB0"/>`);
  [[20, y + 95], [200, y + 120], [300, y + 100], [120, y + 150]].forEach(([x, yy]) => add(`<path d="M${x} ${yy} q6 -4 12 0 t12 0" stroke="#fff" stroke-width="1.8" fill="none" opacity=".6" stroke-linecap="round"/>`));
  // les pointus, bateaux colorés de Marseille, qui se balancent
  [[40, y + 112, "#C8553D"], [140, y + 100, "#3E7CB1"], [240, y + 118, "#E8A93A"], [330, y + 104, "#2A9D8F"]].forEach(([x, yy, c], i) => add(`<g class="cr-vogue" style="animation-delay:-${i * .9}s"><path d="M${x} ${yy} h40 q-4 12 -18 12 h-6 q-14 0 -16 -12z" fill="${c}" stroke="${INK}" stroke-width="1.6"/><path d="M${x + 2} ${yy + 3} h36" stroke="#FFF8EE" stroke-width="2"/><rect x="${x + 14}" y="${yy - 8}" width="12" height="8" fill="#FFF8EE" stroke="${INK}" stroke-width="1.2"/>${i % 2 ? `<path d="M${x + 30} ${yy} V${yy - 30} L${x + 42} ${yy - 4}Z" fill="#fff" stroke="${INK}" stroke-width="1.2"/>` : ""}</g>`));
}

// ---------- les rangées ----------
const RANGS = [
  { sol: 420, esc: "D", g: 18, d: 19 },
  { sol: 670, esc: "G", g: 17, d: 16 },
  { sol: 920, esc: "D", g: 14, d: 15 },
  { sol: 1170, esc: "G", g: 13, d: 12 },
];
function rangee({ sol, esc, g, d }, i) {
  const haut = sol - BAND, R = 3 - i;
  // collines et toits plus loin derrière la rangée
  if (i > 0) { let p = `M0 ${haut + 40}`; for (let x = 0; x <= W; x += 30) p += ` L${x} ${haut + 10 + ((x * 7 + i * 13) % 15)} L${x + 15} ${haut + 4 + ((x * 3 + i * 5) % 11)}`; add(`<path d="${p} L${W} ${haut + 60} L0 ${haut + 60}Z" fill="${["#E8C9A0", "#E3C2A0", "#D9B79A", "#D2AE92"][i]}"/>`); }
  const L = esc === "D" ? [[0, 22, "f"], [22, 122, "n", g], [144, 56, "f"], [200, 120, "n", d], [320, 54, "e"], [374, 16, "f"]]
    : [[0, 16, "f"], [16, 54, "e"], [70, 118, "n", g], [188, 58, "f"], [246, 122, "n", d], [368, 22, "f"]];
  L.forEach(([x, w, t, n], k) => {
    if (t === "e") { escalier(x, w, sol, haut, R); return; }
    if (t === "f" && w < 30) { if (R >= 2) palmier(x + w / 2, sol - 4); else platane(x + w / 2, sol - 4, 11); return; }
    if (t === "f" && R === 2) { petanque(x, w, sol); return; }
    if (t === "f" && R === 1) { marche(x, w, sol); return; }
    const et = (t === "n" ? 3 : 2 + ((k + i) % 2)) - (R === 0 ? 1 : 0);
    facade(x, sol, w, et, R, k + i);
    if (t === "n") boutiqueNiveau(x, sol, w, n, ETAT[n], TITRES[n], R); else boutique(x, sol, w, k + i, R);
  });
  rue(sol, R);
  if (R === 0) scooter(esc === "D" ? 300 : 90, sol + RUE - 4);
  else if (R === 3) { [60, 330].forEach((x) => palmier(x, sol + RUE - 16)); reverbere(esc === "D" ? 300 : 90, sol + RUE - 14, true); }
  else reverbere(esc === "D" ? 300 : 90, sol + RUE - 14);
  passant(sol + RUE - 2, 22 + i * 3, i * 7, ["#3E7CB1", "#2A9D8F", "#E8A93A", "#C8553D"][i], 1);
  passant(sol + RUE - 2, 26 + i * 2, i * 11 + 5, ["#FFF8EE", "#C8553D", "#3E7CB1", "#7A3B5C"][i], -1);
}
ciel();
RANGS.forEach(rangee);
port(1250);

const nDecor = out.length;
// ---------- le chemin et les ronds ----------
const RY = 40, pos = {};
RANGS.forEach(({ sol, esc, g, d }) => { const xG = esc === "D" ? 83 : 129, xD = esc === "D" ? 260 : 307, xE = esc === "D" ? 347 : 43, y = sol + RY; pos[g] = [xG, y]; pos[d] = [xD, y]; pos["e" + sol] = [xE, y]; });
pos[11] = [307, 1290];
const r = RANGS.slice().reverse();
const ordre = [[307, 1330], pos[11]];
r.forEach((rg, k) => { const premier = rg.esc === "D" ? rg.g : rg.d, second = rg.esc === "D" ? rg.d : rg.g;
  ordre.push(pos[premier], pos[second], pos["e" + rg.sol]); ordre.push([pos["e" + rg.sol][0], k < 3 ? r[k + 1].sol + RY : 226]); });
const N20 = [250, 222]; ordre.push(N20);
for (let k = ordre.length - 2, sgn = 1; k >= 0; k--) { const [a, b] = [ordre[k], ordre[k + 1]];
  if (a[1] === b[1] && Math.abs(b[0] - a[0]) > 90) { const m = (b[0] - a[0]) / 3; sgn = -sgn; ordre.splice(k + 1, 0, [a[0] + m, a[1] + 11 * sgn], [a[0] + 2 * m, a[1] - 11 * sgn]); } }
const ICI = [11,12,13,14,15,16,17,18,19,20].find((n) => ETAT[n] === "actuel"), faits = (n) => typeof ETAT[n] === "number", iIci = ordre.findIndex((p) => p === pos[ICI]);
const dd = (pts, R = 64) => { let s = "M" + pts[0][0] + " " + pts[0][1];
  for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i];
    if (i === pts.length - 1) { s += " L" + x + " " + y; break; }
    const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1], l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), rr = Math.min(R, l1 / 2, l2 / 2);
    if (rr < 1) { s += " L" + x + " " + y; continue; }
    s += ` L${(x - (x - px) / l1 * rr).toFixed(1)} ${(y - (y - py) / l1 * rr).toFixed(1)} Q${x} ${y} ${(x + (nx - x) / l2 * rr).toFixed(1)} ${(y + (ny - y) / l2 * rr).toFixed(1)}`; }
  return s; };
const trace = (pts, fait) => add(`<path d="${dd(pts)}" fill="none" stroke="${INK}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round" opacity="${fait ? 1 : .55}"/>
  <path d="${dd(pts)}" fill="none" stroke="${fait ? "#F6D78B" : "#EDE6DA"}" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="${dd(pts)}" fill="none" stroke="${fait ? "#E8B54A" : "#CFC6B6"}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="1 10"/>`);
if (iIci >= 0) { trace(ordre.slice(iIci), false); trace(ordre.slice(0, iIci + 1), true); } else trace(ordre, faits(20));
const arc = (x, y, n) => [-.55, 0, .55].map((a, k) => etoile(x + 30 * Math.cos(-Math.PI / 2 + a), y + 30 * Math.sin(-Math.PI / 2 + a), 8, k < n)).join("");
function noeud(n, [x, y], etat, boss) {
  const cour = boss && etat !== "verrou" ? `<path d="M${x - 13} ${y - (etat === "actuel" ? 34 : 30)} l5 9 l8 -11 l8 11 l5 -9 v12 h-26z" fill="#F2B134" stroke="${INK}" stroke-width="2"/>` : "";
  if (etat === "actuel") return add(`<g data-n="${n}" class="cr-n"><circle cx="${x}" cy="${y}" r="46" fill="#F2B134" opacity=".3" class="cr-halo"/><circle cx="${x}" cy="${y + 5}" r="30" fill="${INK}"/><circle cx="${x}" cy="${y}" r="30" fill="#C8553D" stroke="${INK}" stroke-width="3.5"/>
    <text x="${x}" y="${y + 9}" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="24" fill="#fff">${n}</text>${cour}</g>`);
  if (etat === "verrou") { const rr = boss ? 26 : 21; return add(`<g data-n="${n}" class="cr-n"><circle cx="${x}" cy="${y + 4}" r="${rr}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${rr}" fill="${boss ? "#E8D9A8" : "#D9CFC1"}" stroke="${INK}" stroke-width="3"/>
    ${boss ? `<path d="M${x - 13} ${y - 26} l5 9 l8 -11 l8 11 l5 -9 v12 h-26z" fill="#F2B134" stroke="${INK}" stroke-width="2"/>` : ""}
    <text x="${x}" y="${y + 6.5}" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="${boss ? 19 : 17}" fill="#8E889A">${n}</text>
    <g transform="translate(${x + rr * .72} ${y + rr * .72})"><circle r="9" fill="#8E889A" stroke="${INK}" stroke-width="2"/><rect x="-4" y="-1" width="8" height="6" rx="1.2" fill="#fff"/><path d="M-2.3 -1 v-2 a2.3 2.3 0 0 1 4.6 0 v2" fill="none" stroke="#fff" stroke-width="1.6"/></g></g>`); }
  add(`<g data-n="${n}" class="cr-n"><circle cx="${x}" cy="${y + 4}" r="24" fill="${INK}"/><circle cx="${x}" cy="${y}" r="24" fill="#FFF8EE" stroke="${INK}" stroke-width="3"/>
    <text x="${x}" y="${y + 7}" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="19" fill="${INK}">${n}</text>${arc(x, y, etat)}${cour}</g>`);
}
pos[20] = N20;
[11, 12, 13, 14, 15, 16, 17, 18, 19].forEach((n) => noeud(n, pos[n], ETAT[n]));
noeud(20, N20, ETAT[20], true);

  return { svg: NUIT ? deNuit(out.slice(0, nDecor).join(""), [[320, 64], [70, 70]][ETAT.__ch] || [320, 64]) + out.slice(nDecor).join("") : out.join(""), pos, H };
}
// le passage d'un chapitre à l'autre : le train de Paris à Marseille
function passage(y, ouvert, seuil) {
  const INK = "#1E1B2E";
  return `<g transform="translate(0 ${y})"><rect width="390" height="110" fill="#CFE6F0"/><rect y="0" width="390" height="20" fill="#3E8CB0"/>
    <path d="M0 78 H390" stroke="${INK}" stroke-width="3"/><path d="M0 84 H390" stroke="#8E889A" stroke-width="2"/>${Array.from({ length: 20 }, (_, k) => `<rect x="${k * 20}" y="84" width="10" height="4" fill="#7A5A44"/>`).join("")}
    ${Array.from({ length: 6 }, (_, k) => `<path d="M${k * 70 - 10} 110 V96 Q${k * 70 + 25} 80 ${k * 70 + 60} 96 V110" fill="#E4D6BC" stroke="${INK}" stroke-width="1.6"/>`).join("")}
    <g class="cr-train"><g transform="translate(0 52)"><path d="M0 26 V8 Q0 0 14 0 H120 V26Z" fill="#F3EEE3" stroke="${INK}" stroke-width="2"/><path d="M0 18 H120" stroke="#2F4B8C" stroke-width="4"/>${[22, 46, 70, 94].map((x) => `<rect x="${x}" y="5" width="16" height="8" rx="2" fill="#B9CCDA" stroke="${INK}" stroke-width="1"/>`).join("")}<path d="M124 26 V0 H240 V26Z" fill="#F3EEE3" stroke="${INK}" stroke-width="2"/><path d="M124 18 H240" stroke="#2F4B8C" stroke-width="4"/>${[134, 158, 182, 206].map((x) => `<rect x="${x}" y="5" width="16" height="8" rx="2" fill="#B9CCDA" stroke="${INK}" stroke-width="1"/>`).join("")}</g></g>
    <g transform="translate(195 32)"><rect x="-92" y="-14" width="184" height="30" rx="10" fill="#2A9D8F" stroke="${INK}" stroke-width="2.5"/><text y="0" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="9" fill="#DFF3EF" letter-spacing="1">CHAPITRE 2 · MARSEILLE</text>
      <text y="12" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="10" fill="#fff">${ouvert ? "Ouvert : en voiture !" : "Fermé : " + seuil + " ★ au chapitre 1 pour y aller"}</text></g></g>`;
}
export function dessinerCarte({ etats, titres, seuil, ouvert2, nuit }) {
  NUIT = !!nuit;
  const E = {}; etats.forEach((e, i) => { E[i + 1] = e; });
  const T = (n) => titres[n] || "Niveau " + n;
  const TT = new Proxy({}, { get: (_, n) => T(+n) });
  const Em = Object.assign({}, E, { __ch: 1 }), m = marseille(Em, TT), p = paris(E, TT), BANDE = 110, oP = m.H + BANDE, H = oP + p.H;
  const pos = {};
  Object.entries(m.pos).forEach(([n, [x, y]]) => { if (/^\d+$/.test(n)) pos[n] = [x, y]; });
  Object.entries(p.pos).forEach(([n, [x, y]]) => { if (/^\d+$/.test(n)) pos[n] = [x, y + oP]; });
  const svg = `<svg class="carte-rue" viewBox="0 0 390 ${H}" role="img" aria-label="Carte de la campagne">${m.svg}${NUIT ? passage(m.H, ouvert2, seuil).replace(/#[0-9A-Fa-f]{6}\b/g, (c) => ["#FFF8EE", "#DFF3EF", "#2A9D8F"].includes(c.toUpperCase()) ? c : teinte(c)) : passage(m.H, ouvert2, seuil)}<g transform="translate(0 ${oP})">${p.svg}</g></svg>`;
  return { svg, pos, H, debutChap1: oP };
}
