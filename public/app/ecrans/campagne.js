// Onglet Campagne : la carte des niveaux, façon Candy Crush. Un chapitre tous les 10 niveaux, chacun avec son décor.
// Les étoiles gagnées restent acquises d'une partie à l'autre ; le chapitre 2 s'ouvre à 15 étoiles.
import { useState, useEffect } from "preact/hooks";
import { html, Barre, toast } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { Glyphe, murDe } from "./vitrine.js";
import { NOMS_SECTEURS } from "./jeu.js";
import { PORT_SVG } from "./carte-port.js";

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

// Les niveaux, de bas en haut : le chapitre 1 (le Marais) en bas, le chapitre 2 (le Vieux-Port) au-dessus
const OFF = 940, H = 1500 + OFF;
const CHAP1 = [[200, 1390], [110, 1290], [265, 1190], [235, 1060], [115, 960], [255, 860], [300, 740], [165, 640], [250, 530], [180, 430]].map(([x, y]) => [x, y + OFF]);
// le chapitre 2 suit les quais : la Canebière (11), le quai de gauche (12 à 15), le ferry-boat, le quai de droite (16 à 19), la Bonne Mère (20)
const CHAP2 = [[195, 1180], [70, 1040], [60, 900], [75, 760], [60, 620], [330, 560], [320, 445], [330, 340], [320, 250], [322, 160]];
const FERRY = 14; // entre le niveau 15 (index 14) et le 16, on traverse le bassin en ferry : pas de route sur l'eau
const NIVEAUX = CHAP1.concat(CHAP2);
const etoilesChap = (progres, c) => Object.entries(progres).filter(([n]) => (c === 1 ? +n <= 10 : +n > 10)).reduce((s, [, p]) => s + p.etoiles, 0);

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

// état de chaque nœud : nombre d'étoiles (niveau réussi), "actuel" (le prochain à jouer) ou "verrou"
function etatsDe(progres, seuil = 15) {
  const e = []; let ouvert = true;
  for (let n = 1; n <= NIVEAUX.length; n++) {
    const p = progres[n];
    if (n === 11 && etoilesChap(progres, 1) < seuil) ouvert = false; // le Vieux-Port s'ouvre à 15 étoiles au chapitre 1
    if (p && p.etoiles > 0) e.push(p.etoiles);
    else if (ouvert) { e.push("actuel"); ouvert = false; }
    else e.push("verrou");
  }
  return e;
}
// le chemin, fait ou à faire, coupé au ferry-boat
function routes(pts, iActuel) {
  const morceaux = (a, b) => (a <= FERRY && b > FERRY + 1 ? [pts.slice(a, FERRY + 1), pts.slice(FERRY + 1, b)] : [pts.slice(a, b)]);
  const trace = (a, b, fait) => morceaux(a, b).filter((m) => m.length > 1).map((m) => route(chemin(m), fait));
  return [trace(iActuel, pts.length, false), trace(0, iActuel + 1, true)];
}
function Carte({ progres, choisir, seuil }) {
  const etats = etatsDe(progres, seuil), ouvert2 = etoilesChap(progres, 1) >= seuil;
  const iActuel = etats.indexOf("actuel") < 0 ? NIVEAUX.length - 1 : etats.indexOf("actuel");
  const pts = NIVEAUX;
  return html`<svg class="carte-campagne" viewBox=${"0 0 390 " + H} aria-hidden="true">
    <g transform=${"translate(0 " + OFF + ")"}>
    <rect width="390" height="1500" fill="#EFE3CC" />
    <!-- le Marais -->
    <path d="M-10 1100 C 80 1086, 170 1114, 260 1100 S 380 1088, 400 1100 L400 1144 C 320 1132, 240 1156, 150 1144 S 30 1134, -10 1144 Z" fill="#8EC3DD" stroke=${INK} stroke-width="2.5" />
    ${immeuble(8, 1010, 84, 46, "#E8C9A0")}${immeuble(300, 1250, 84, 50, "#C9A3B4")}${immeuble(18, 820, 80, 46, "#9EB89A")}${immeuble(306, 950, 76, 50, "#F2D49B")}
    ${immeuble(10, 1330, 80, 46, "#9EB89A")}${immeuble(300, 620, 80, 44, "#E8C9A0", "#7D8FA3")}${immeuble(10, 560, 90, 46, "#C9A3B4")}${immeuble(300, 420, 80, 46, "#9EB89A")}
    ${[[40, 1220], [70, 1190], [330, 1060], [355, 1170], [40, 930], [80, 900], [345, 850], [345, 800], [30, 700], [60, 470], [350, 560]].map(([x, y]) => arbre(x, y))}
    ${terrasse(170, 1290)}${terrasse(320, 1370, "#2A9D8F")}${terrasse(150, 780, "#2A9D8F")}
    </g>
    <g dangerouslySetInnerHTML=${{ __html: PORT_SVG }} />
    <g transform=${"translate(195 1300)"}><rect x="-66" y="-11" width="132" height="22" rx="11" fill=${INK} /><text y="5" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="11.5" fill="#F2B134">${ouvert2 ? "Ouvert !" : seuil + " ★ pour entrer"}</text></g>
    ${routes(pts, iActuel)}
    <g transform=${"translate(0 " + OFF + ")"}>
    ${[-21, 21].map((dx) => html`<g><rect x=${242 + dx - 3} y="1096" width="6" height="52" rx="2" fill="#D8C9A8" stroke=${INK} stroke-width="2" /></g>`)}
    ${[[165, 1270], [300, 1130], [185, 1010], [170, 900], [285, 800], [210, 600]].map(([x, y]) => reverbere(x, y))}
    </g>
    ${pts.map(([x, y], i) => html`<${Noeud} x=${x} y=${y} n=${i + 1} etat=${etats[i]} choisir=${choisir} />`)}
  </svg>`;
}

const DIFF = { facile: "Rivaux faciles", normal: "Rivaux normaux", difficile: "Rivaux coriaces" };
const kE = (n) => n >= 1e6 ? String(n / 1e6).replace(".", ",") + " M€" : Math.round(n / 1000) + " k€";
const enChiffre = (m, unite) => m == null ? "" : unite === "note" ? String(Number(m).toFixed(2)).replace(".", ",") + " / 5" : Math.round(m).toLocaleString("fr-FR") + (unite === "€" ? " €" : " " + unite);

function FicheNiveau({ n, d, fermer }) {
  const x = d.niveaux.find((y) => y.n === n), p = d.progres[n] || null, etat = etatsDe(d.progres, d.seuilChapitre2)[n - 1];
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  if (!x) return null;
  const enCours = d.enCours[n];
  async function jouer(nouvelle) {
    setOccupe(true);
    try { const r = await api("/campagne/" + n + "/jouer", nouvelle ? { nouvelle: true } : {}); location.hash = "#/partie/" + r.code; }
    catch (e) { toast(e.message); setOccupe(false); }
  }
  const faites = p ? p.faites : [false, false, false];
  const secteurs = x.secteurs || [];
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label=${"Niveau " + n}><span class="poignee" aria-hidden="true"></span>
      <div class="fiche-niv-h"><span class=${"num" + (x.boss ? " boss" : "")}>${n}</span><div style="flex:1;min-width:0"><small>NIVEAU ${n} · ${n > 10 ? "LE VIEUX-PORT" : "LE MARAIS"}</small><h2>${x.titre}</h2></div><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <p class="feuille-sous" style="margin:0 0 12px">${x.histoire}</p>
      <div class="tuiles-niv">
        <div><small>SECTEUR</small>${secteurs.length === 1 ? html`<span class="secteur-niv"><svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true"><rect x="-11" y="-11" width="22" height="22" rx="6" fill=${murDe(secteurs[0])} /><${Glyphe} s=${secteurs[0]} e=${.5} /></svg><b>${NOMS_SECTEURS[secteurs[0]] || secteurs[0]}</b></span>`
          : html`<b>Au choix</b><span>${secteurs.length ? secteurs.length + " possibles" : "tous les secteurs"}</span>`}${x.gamme ? html`<span>gamme ${{ entree: "petit prix", milieu: "classique", premium: "chic" }[x.gamme] || x.gamme} imposée</span>` : null}</div>
        <div><small>DURÉE</small><b>${x.duree} années</b><span>${x.nbBots} ${x.nbBots > 1 ? "rivaux" : "rival"} · ${(DIFF[x.difficulte] || "").split(" ")[1]}</span></div>
        <div><small>DÉPART</small><b>${kE(x.budget)}</b><span>ton apport</span></div>
      </div>
      ${x.coups && html`<div class="alerte-niv">Coups bas autorisés dans ce niveau.</div>`}
      <div class="etoiles-niv"><div class="etiq">TA MISSION · ${faites.filter(Boolean).length} / 3 ★</div>
        <b class="mission-niv">${x.mission}</b>
        ${x.etoiles.map((t, k) => html`<div class=${"l" + (faites[k] ? " fait" : "")}><span aria-hidden="true">${faites[k] ? "★" : "☆"}</span><span style="flex:1">${t}</span>${faites[k] ? html`<em>fait</em>` : null}</div>`)}
        ${p && p.record != null && x.unite ? html`<small class="record-niv">Ton record : ${enChiffre(p.record, x.unite)}</small>` : null}
        <small class="record-niv">La 1re étoile ouvre le niveau suivant.</small></div>
      ${etat === "verrou" && d.admin ? html`<button type="button" class="btn btn-plein btn-large" disabled=${occupe} onClick=${() => jouer(false)}>Tester ce niveau (admin)</button>`
        : etat === "verrou" ? html`<button type="button" class="btn btn-plein btn-large" disabled>${n > 10 && etoilesChap(d.progres, 1) < d.seuilChapitre2 ? "Il te faut " + d.seuilChapitre2 + " ★ au chapitre 1" : "Finis d'abord le niveau " + (n - 1)}</button>`
        : enCours ? html`<button type="button" class="btn btn-plein btn-large" disabled=${occupe} onClick=${() => jouer(false)}>Reprendre ma partie</button>
          <button type="button" class="lien-mod" style="display:block;margin:10px auto 0" disabled=${occupe} onClick=${() => jouer(true)}>Abandonner et recommencer</button>`
        : html`<button type="button" class="btn btn-plein btn-large" disabled=${occupe} onClick=${() => jouer(false)}>${p && p.etoiles > 0 ? "Rejouer" : "Jouer"}</button>`}
    </div>`;
}

export function Campagne({ arg }) {
  const [d, setD] = useState(() => enCache("campagne"));
  const [fiche, setFiche] = useState(() => (Number(arg) >= 1 && Number(arg) <= 20 ? Number(arg) : null)); // #/campagne/7 : fiche du niveau 7 ouverte
  useEffect(() => { api("/campagne").then((r) => setD(mettreEnCache("campagne", r))).catch((e) => toast(e.message)); }, []);
  const progres = d ? d.progres : {};
  const seuil = d ? d.seuilChapitre2 : 15;
  const etats = etatsDe(progres, seuil), suivant = etats.indexOf("actuel") + 1;
  const chap = suivant > 10 || (suivant === 0 && etoilesChap(progres, 1) >= seuil && progres[11]) ? 2 : 1;
  const [vue, setVue] = useState(null); // le chapitre affiché en haut : celui où on a fait défiler la carte
  const vueC = vue || chap;
  const etoiles = etoilesChap(progres, vueC);
  // on peut toujours aller voir l'autre chapitre, même fermé
  const allerChap = () => { const el = document.querySelector(".carte-campagne"); if (!el) return; const k = el.getBoundingClientRect().width / 390;
    const y = vueC === 2 ? NIVEAUX[0][1] : NIVEAUX[19][1]; scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY + y * k - innerHeight * (vueC === 2 ? .7 : .25)), behavior: "smooth" }); };
  useEffect(() => { const f = () => { const el = document.querySelector(".carte-campagne"); if (!el) return; const k = el.getBoundingClientRect().width / 390;
    const milieu = (innerHeight / 2 - el.getBoundingClientRect().top) / k; setVue(milieu < OFF + 380 ? 2 : 1); };
    addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  // on ouvre la carte sur le prochain niveau à jouer
  useEffect(() => { const el = document.querySelector(".carte-campagne"); if (!el) return;
    const i = suivant > 0 ? suivant - 1 : chap === 2 ? 19 : 9, k = el.getBoundingClientRect().width / 390;
    scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY + NIVEAUX[i][1] * k - innerHeight * .55)); }, [suivant, !!d]);
  return html`<div class="ecran campagne2">
    <div class="chap-entete"><div class="l1"><div style="flex:1;min-width:0"><small>${vueC === 2 ? "CHAPITRE 2 · MARSEILLE" : "CHAPITRE 1 · PARIS"}</small><b>${vueC === 2 ? "Le Vieux-Port" : "Le Marais"}${vueC === 2 && etoilesChap(progres, 1) < seuil ? " 🔒" : ""}</b></div><button type="button" class="chap-saut" onClick=${allerChap} aria-label=${vueC === 2 ? "Descendre au Marais" : "Monter au Vieux-Port"}>${vueC === 2 ? "↓ Chap. 1" : "↑ Chap. 2"}</button><span class="et">${etoiles}<span> / 30</span> <i>★</i></span></div>
      <div class="jauge-et"><i style=${"width:" + Math.round(etoiles / 30 * 100) + "%"}></i>${vueC === 1 && html`<b class="cran" style=${"left:" + Math.round(seuil / 30 * 100) + "%"} title=${seuil + " étoiles pour le chapitre 2"}></b>`}</div></div>
    <${Carte} progres=${progres} choisir=${(n) => d && setFiche(n)} seuil=${seuil} />
    <div class="pied pied-campagne">${suivant > 0 ? html`<button type="button" class="btn btn-plein btn-large" disabled=${!d} onClick=${() => setFiche(suivant)}>Niveau ${suivant} · ${d && d.enCours[suivant] ? "Reprendre" : "Jouer"}</button>`
      : html`<div class="chap-fini">${etoilesChap(progres, 1) < seuil ? "Chapitre 1 fini. Encore " + (seuil - etoilesChap(progres, 1)) + " ★ pour ouvrir le Vieux-Port : rejoue des niveaux pour gagner des étoiles." : "Campagne bouclée, bravo ! D'autres chapitres arrivent."}</div>`}</div>
    ${fiche && d && html`<${FicheNiveau} n=${fiche} d=${d} fermer=${() => setFiche(null)} />`}
    <${Barre} actif="campagne" />
  </div>`;
}
