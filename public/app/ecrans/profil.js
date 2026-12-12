// Profil : ta vitrine, ta ligue, tes statistiques, tes dernières parties, et les réglages (photo, couleur, pseudo, son).
import { useState, useEffect, useRef } from "preact/hooks";
import { html, Squelette, Avatar, Barre, toast, COULEURS } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { lireReglages, regler, jouer } from "../son.js";
import { Glyphe, murDe } from "./vitrine.js";
import { Blason, ligueDe, LIGUES } from "./social.js";
import { NOMS_SECTEURS } from "./jeu.js";
import { SectionSucces } from "./succes.js";
import { FeuilleAvis } from "./avis.js";
import { etatNotifs, activerNotifs, couperNotifs } from "../notifs.js";
import { lireTheme, choisirTheme } from "../theme.js";

function LigneApparence() {
  const [t, setT] = useState(lireTheme);
  const choisir = (x) => { setT(x); setTimeout(() => choisirTheme(x), 0); };
  return html`<div class="ligne-reglage"><b style="flex:1">Apparence</b>
    <div class="choix-theme" role="radiogroup" aria-label="Apparence">${[["clair", "Clair"], ["sombre", "Sombre"], ["auto", "Auto"]].map(([k, n]) => html`<button type="button" role="radio" aria-checked=${t === k} onClick=${() => choisir(k)}>${n}</button>`)}</div></div>`;
}

const TXT_NOTIFS = { ok: "Activées", off: "Désactivées", refusees: "Bloquées dans les réglages du téléphone", installer: "Ajoute d'abord l'appli à ton écran d'accueil", impossible: "Pas disponibles sur ce navigateur" };
function LigneNotifs() {
  const [e, setE] = useState(null);
  useEffect(() => { etatNotifs().then(setE); }, []);
  if (!e) return null;
  const basculer = async () => {
    try { if (e === "ok") { await couperNotifs(); toast("Notifications coupées"); } else { await activerNotifs(); toast("Notifications activées"); } }
    catch (err) { toast(err.message); }
    setE(await etatNotifs());
  };
  return html`<div class="ligne-reglage"><div style="flex:1"><b>Notifications</b><span class="aide-petite" style="display:block">Demande d'ami, partie qui commence. ${TXT_NOTIFS[e]}.</span></div>
    ${(e === "ok" || e === "off") && html`<button type="button" class=${"mini" + (e === "ok" ? "" : " ok")} onClick=${basculer}>${e === "ok" ? "Couper" : "Activer"}</button>`}</div>`;
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const montant = (n) => Math.abs(n) >= 1e6 ? (Math.round(n / 1e4) / 100).toLocaleString("fr-FR") + " M€" : Math.round(n).toLocaleString("fr-FR") + " €";
const ilYa = (d) => { const j = Math.floor((Date.now() - new Date(d)) / 864e5); return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : "il y a " + j + " j"; };

// Recadre la photo en carré et la réduit à 256 px, en JPEG : quelques dizaines de ko
function reduirePhoto(fichier) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => {
      const c = Math.min(img.naturalWidth, img.naturalHeight), t = 256, cv = document.createElement("canvas");
      cv.width = t; cv.height = t;
      cv.getContext("2d").drawImage(img, (img.naturalWidth - c) / 2, (img.naturalHeight - c) / 2, c, c, 0, 0, t, t);
      URL.revokeObjectURL(url);
      ok(cv.toDataURL("image/jpeg", .85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("Cette image ne peut pas être lue. Essaie avec une autre photo.")); };
    img.src = url;
  });
}

function FeuilleReglages({ joueur, majJoueur, deconnecter, fermer, avis }) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => { api("/avis").then((r) => setAdmin(!!r.admin)).catch(() => {}); }, []);
  const [son, setSon] = useState(lireReglages);
  const [pseudo, setPseudo] = useState(joueur.pseudo);
  const [editPseudo, setEditPseudo] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const fichier = useRef(null);
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const changerSon = (nom, v) => { regler(nom, v); setSon({ ...son, [nom]: v }); if (nom === "effets") jouer("choix"); };
  async function couleur(c) { try { await api("/moi/couleur", { couleur: c }); majJoueur({ couleur: c }); } catch (e) { toast(e.message); } }
  async function photo(e) {
    const f = e.currentTarget.files[0]; e.currentTarget.value = ""; if (!f) return;
    setEnvoi(true);
    try { const data = await reduirePhoto(f); const r = await api("/moi/photo", { data }); majJoueur({ photoV: r.photoV }); toast("Photo mise à jour"); }
    catch (err) { toast(err.message); }
    setEnvoi(false);
  }
  async function retirerPhoto() { try { await api("/moi/photo", null, "DELETE"); majJoueur({ photoV: 0 }); } catch (e) { toast(e.message); } }
  async function validerPseudo(e) {
    e.preventDefault();
    try { const r = await api("/moi/pseudo", { pseudo }); majJoueur({ pseudo: r.pseudo }); setEditPseudo(false); toast("Pseudo changé"); } catch (err) { toast(err.message); }
  }
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Réglages"><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Réglages</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <div class="etiq">TON AVATAR</div>
      <div class="avatar-choix">
        <${Avatar} joueur=${joueur} taille=${64} />
        <div style="display:flex;flex-direction:column;gap:8px;flex:1">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="mini ok" disabled=${envoi} onClick=${() => fichier.current.click()}>${envoi ? "Envoi…" : joueur.photoV ? "Changer la photo" : "Mettre une photo"}</button>
            ${joueur.photoV ? html`<button type="button" class="mini" onClick=${retirerPhoto}>Retirer</button>` : null}
          </div>
          <input ref=${fichier} type="file" accept="image/*" hidden onChange=${photo} />
          <span class="aide-petite">Visible par tes amis et dans tes parties. ${joueur.photoV ? "" : "Sinon, choisis une couleur :"}</span>
        </div>
      </div>
      ${!joueur.photoV && html`<div class="couleurs">${COULEURS.map((c, i) => html`<button type="button" class="pastille-couleur" aria-label=${"Couleur " + (i + 1)} aria-pressed=${joueur.couleur === i} style=${"background:" + c} onClick=${() => couleur(i)}></button>`)}</div>`}
      <div class="ligne-reglage"><div style="flex:1"><b>Pseudo</b></div>
        ${editPseudo ? html`<form onSubmit=${validerPseudo} style="display:flex;gap:6px"><input class="champ-pseudo" value=${pseudo} maxlength="16" onInput=${(e) => setPseudo(e.currentTarget.value)} aria-label="Nouveau pseudo" /><button type="submit" class="mini ok">OK</button></form>`
          : html`<span><b>${joueur.pseudo}</b> <button type="button" class="lien-mod" onClick=${() => setEditPseudo(true)}>Modifier</button></span>`}</div>
      <${LigneApparence} />
      <div class="etiq" style="margin-top:6px">SON</div>
      ${[["musique", "Musique"], ["effets", "Effets sonores"]].map(([k, n]) => html`<label class="ligne-reglage"><b style="flex:1">${n}</b><input type="range" min="0" max="1" step=".05" value=${son[k]} onInput=${(e) => changerSon(k, +e.target.value)} aria-label=${n} /></label>`)}
      <div class="etiq" style="margin-top:6px">NOTIFICATIONS</div>
      <${LigneNotifs} />
      <div class="etiq" style="margin-top:6px">AUTRE</div>
      <button type="button" class="ligne-reglage lien" onClick=${avis}><b style="flex:1;text-align:left">Donner mon avis ou signaler un bug</b><span aria-hidden="true">›</span></button>
      ${admin && html`<a class="ligne-reglage lien" href="#/stats"><b style="flex:1">Tableau de bord (admin)</b><span aria-hidden="true">›</span></a>
        <a class="ligne-reglage lien" href="#/avis"><b style="flex:1">Avis reçus (admin)</b><span aria-hidden="true">›</span></a>`}
      <a class="ligne-reglage lien" href="#/regles"><b style="flex:1">Les règles du jeu</b><span aria-hidden="true">›</span></a>
      <button type="button" class="btn btn-contour btn-large deco" onClick=${deconnecter}>Se déconnecter</button>
      <p class="aide-petite version">Version 147 · bêta 4 · écran ${innerWidth} × ${innerHeight}${getComputedStyle(document.documentElement).getPropertyValue("--manque").trim() !== "0px" ? " · corrigé de " + getComputedStyle(document.documentElement).getPropertyValue("--manque").trim() : ""}</p>
    </div>`;
}

// ---------- La scène : ta boutique, la nuit, avec toi derrière la vitrine ----------
const INK = "#0E0C1A", LUM = "#FFD98A";
const lent = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function BoutiquePro({ secteur, enseigne, couleur }) {
  const SOL = 180, bx = 100, bw = 190, ht = 40, ouverte = !!secteur;
  const ciel = Array.from({ length: 30 }, (_, k) => html`<circle cx=${(k * 97 + 11) % 390} cy=${6 + (k * 23) % 70} r=${k % 5 ? .8 : 1.4} fill="#fff" opacity=".6" />`);
  const voisin = (x, w, h) => html`<rect x=${x} y=${SOL - h} width=${w} height=${h} fill="#2B2747" stroke=${INK} stroke-width="2" />
    ${Array.from({ length: 12 }, (_, n) => { const r = Math.floor(n / 3), k = n % 3; return html`<rect x=${x + 12 + k * 26} y=${SOL - h + 12 + r * 24} width="12" height="14" fill=${(r * 3 + k) % 4 === 1 ? LUM : "#3E3960"} stroke=${INK} stroke-width=".8" />`; })}`;
  const nom = (enseigne || "À louer").toUpperCase(), taille = nom.length > 14 ? 11.5 : nom.length > 11 ? 13 : 15;
  return html`<svg class="pro-scene" viewBox="0 0 390 210" role="img" aria-label=${ouverte ? "Ta boutique, " + (enseigne || "") : "Ta future boutique"}>
    <rect width="390" height="210" fill="#141B3D" />${ciel}
    <circle cx="340" cy="34" r="14" fill="#F4EEE4" /><circle cx="347" cy="30" r="12" fill="#141B3D" />
    ${!lent() && html`<path class="pro-filante" d="M0 0 l-46 16" stroke="#fff" stroke-width="1.6" stroke-linecap="round" />`}
    ${voisin(0, 92, 120)}${voisin(298, 92, 110)}
    <rect x=${bx} y=${ht} width=${bw} height=${SOL - ht} fill=${ouverte ? murDe(secteur) : "#3A3557"} stroke=${INK} stroke-width="2.2" />
    <rect x=${bx} y=${ht} width=${bw} height=${SOL - ht} fill="#0E0C1A" opacity=${ouverte ? .45 : 0} />
    <rect x=${bx - 4} y=${ht - 8} width=${bw + 8} height="10" fill="#2A2440" stroke=${INK} stroke-width="1.8" />
    ${[0, 1, 2, 3].map((k) => html`<rect x=${bx + 16 + k * 44} y=${ht + 10} width="26" height="22" rx="3" fill=${ouverte && k % 3 ? LUM : "#4A4566"} stroke=${INK} stroke-width="1.2" />`)}
    <g class=${ouverte ? "pro-neon" : ""}><rect x=${bx + 18} y=${ht + 42} width=${bw - 36} height="26" rx="5" fill=${INK} stroke=${ouverte ? "#F2B134" : "#5E587C"} stroke-width="2" />
      <text x=${bx + bw / 2} y=${ht + 55 + taille * .35} text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size=${taille} fill=${ouverte ? "#F2B134" : "#8E889A"}>${nom}</text></g>
    ${ouverte ? html`
      ${Array.from({ length: 9 }, (_, k) => html`<path d=${`M${bx + k * bw / 9} ${ht + 74} h${bw / 9} v12 q-${bw / 18} 7 -${bw / 9} 0z`} fill=${k % 2 ? "#F4EEE4" : "#C8553D"} stroke=${INK} stroke-width="1" />`)}
      <rect x=${bx + 10} y=${ht + 92} width="110" height=${SOL - ht - 92} fill="#2A2440" stroke=${INK} stroke-width="1.8" />
      <rect x=${bx + 14} y=${ht + 96} width="102" height=${SOL - ht - 100} fill=${LUM} />
      <g class="pro-moi"><rect x=${bx + 49} y=${SOL - 26} width="32" height="24" rx="9" fill=${couleur} stroke=${INK} stroke-width="1.8" />
        <circle cx=${bx + 65} cy=${SOL - 38} r="13" fill="#E9B48F" stroke=${INK} stroke-width="1.8" />
        <path d=${`M${bx + 52} ${SOL - 42} q13 -14 26 0`} fill="#3B2A22" stroke=${INK} stroke-width="1.4" /></g>
      <rect x=${bx + 14} y=${SOL - 14} width="102" height="10" fill="#5C3B2F" stroke=${INK} stroke-width="1.2" />
      <g transform=${`translate(${bx + 154} ${ht + 112})`}><circle r="17" fill="#F4EEE4" stroke=${INK} stroke-width="1.8" /><${Glyphe} s=${secteur} e=${.85} /></g>
      <rect x=${bx + 132} y=${ht + 134} width="44" height=${SOL - ht - 134} fill="#3B2A22" stroke=${INK} stroke-width="1.8" />`
    : html`<rect x=${bx + 10} y=${ht + 80} width=${bw - 20} height=${SOL - ht - 80} fill="#34304E" stroke=${INK} stroke-width="1.6" />
      ${Array.from({ length: 8 }, (_, k) => html`<path d=${`M${bx + 10} ${ht + 80 + (k + 1) * (SOL - ht - 80) / 9} h${bw - 20}`} stroke=${INK} stroke-width=".8" opacity=".5" />`)}`}
    <rect x="0" y=${SOL} width="390" height="30" fill="#24203A" /><rect x="0" y=${SOL} width="390" height="3" fill="#3A3557" />
  </svg>`;
}
// un nombre qui défile jusqu'à sa valeur
function Defile({ n }) {
  const [v, setV] = useState(lent() ? n : 0);
  useEffect(() => { if (lent()) { setV(n); return; } let raf; const t0 = performance.now() + 200;
    const pas = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / 900)); setV(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(pas); };
    raf = requestAnimationFrame(pas); return () => cancelAnimationFrame(raf); }, [n]);
  return v.toLocaleString("fr-FR");
}
// la courbe de l'elo sur les dernières parties classées, avec la limite de la ligue suivante
function Courbe({ pts }) {
  const lig = ligueDe(pts.at(-1)), seuils = LIGUES.map((l) => l[1]).filter((x) => x > 0);
  const vis = seuils.filter((x) => x >= Math.min(...pts) - 40 && x <= Math.max(...pts) + 60);
  const lo = Math.min(...pts, ...vis) - 15, hi = Math.max(...pts, ...vis) + 15;
  const X = (i) => 6 + i * (348 / (pts.length - 1)), Y = (v) => 50 - (v - lo) / Math.max(1, hi - lo) * 44;
  const d = pts.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  return html`<svg class="pro-courbe" viewBox="0 0 360 54" preserveAspectRatio="none" role="img" aria-label=${"Ton elo sur tes " + (pts.length - 1) + " dernières parties classées : " + pts.join(", ")}>
    ${vis.map((v) => html`<path d=${`M0 ${Y(v)} H360`} stroke="#9AA3AE" stroke-width="1" stroke-dasharray="3 4" opacity=".6" vector-effect="non-scaling-stroke" />`)}
    <path class="trait" d=${d} pathLength="1" stroke="#F2B134" stroke-width="2.5" fill="none" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
    ${pts.map((v, i) => html`<circle class="pt" style=${"animation-delay:" + (.3 + i * .12) + "s"} cx=${X(i)} cy=${Y(v)} r=${i === pts.length - 1 ? 4.5 : 2.5} fill=${i === pts.length - 1 ? "#F2B134" : "#141B3D"} stroke="#F2B134" stroke-width="1.6" vector-effect="non-scaling-stroke" />`)}
  </svg>`;
}
function CarteLigue({ d }) {
  const l = ligueDe(d.elo), pts = d.courbe;
  return html`<a class="pro-ligue" href="#/classement">
    <div class="g"><${Blason} elo=${d.elo} taille=${40} /><div><small style=${"color:" + l.c}>LIGUE ${l.nom.toUpperCase()}</small><b class="elo">${d.elo.toLocaleString("fr-FR")} <span>elo</span></b></div></div>
    <div class="dr">${d.classees} partie${d.classees > 1 ? "s" : ""} classée${d.classees > 1 ? "s" : ""}<b>${d.rangMondial ? "#" + d.rangMondial + " mondial" : "pas encore classé"}</b></div>
    ${pts && pts.length > 2 ? html`<${Courbe} pts=${pts} />`
      : pts && pts.length === 2 ? html`<div class="pro-une">Ta première partie classée : ${pts[0].toLocaleString("fr-FR")} → <b>${pts[1].toLocaleString("fr-FR")}</b> <span class=${pts[1] >= pts[0] ? "pos" : "neg"}>${pts[1] >= pts[0] ? "+" : "−"}${Math.abs(pts[1] - pts[0])}</span></div>`
      : html`<div class="pro-une">Ta courbe démarre à ta première partie classée.</div>`}
    <div class="bas"><span>${pts && pts.length > 2 ? (pts.length - 1) + " dernières parties" : d.classees ? "" : "Joue en classé depuis l'onglet Jouer"}</span><span>${l.suivante ? html`Encore <b>${l.manque} points</b> pour ${l.suivante} ›` : "Tu es au sommet ›"}</span></div></a>`;
}
const IcoTrophee = () => html`<svg class="pro-ic" viewBox="0 0 38 38" aria-hidden="true"><rect width="38" height="38" rx="10" fill="#1E3D33" /><path d="M13 9 h12 v6 a6 6 0 0 1 -12 0z M19 21 v5 M13 11 h-3 a3 3 0 0 0 3.2 4.5 M25 11 h3 a3 3 0 0 1 -3.2 4.5" fill="#F2B134" stroke="#0E0C1A" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" /><path d="M14 29 h10" stroke="#F2B134" stroke-width="3.2" stroke-linecap="round" /></svg>`;

export function Profil({ joueur, deconnecter, majJoueur }) {
  const [d, setD] = useState(() => enCache("profil"));
  const [reglages, setReglages] = useState(false);
  const [avis, setAvis] = useState(false);
  useEffect(() => { api("/moi/profil").then((r) => setD(mettreEnCache("profil", r))).catch((e) => toast(e.message)); }, []);
  const cree = new Date(joueur.creeLe);
  const vitrine = d && d.dernieres[0] && d.dernieres[0].secteur ? { secteur: d.dernieres[0].secteur, enseigne: d.dernieres[0].enseigne, gamme: "milieu" } : null;
  const taux = d && d.classees ? Math.round(100 * d.victoiresClassees / d.classees) : null;
  const coul = joueur.photoV ? "#7B4FC0" : COULEURS[(joueur.couleur || 0) % COULEURS.length];
  return html`<div class="ecran profil2 pro">
    <div class="scene"><${BoutiquePro} secteur=${d && d.fetiche ? d.fetiche.secteur : vitrine && vitrine.secteur} enseigne=${vitrine && vitrine.enseigne} couleur=${coul} /></div>
    <main class="panneau">
      <div class="profil-tete">
        <span class="grand-avatar"><${Avatar} joueur=${joueur} taille=${78} /></span>
        <div class="nom"><h1>${joueur.pseudo}</h1><span>Joue depuis ${MOIS[cree.getMonth()]} ${cree.getFullYear()}</span></div>
        <button type="button" class="btn-amis" onClick=${() => setReglages(true)}>⚙ Réglages</button>
      </div>
      ${d ? html`
        <${CarteLigue} d=${d} />
        <div class="tuiles3">
          <div><small>PARTIES</small><b><${Defile} n=${d.parties} /></b><span>toutes confondues</span></div>
          <div><small>VICTOIRES</small><b style="color:var(--vert)"><${Defile} n=${d.victoiresClassees} /></b><span>${taux === null ? "en classé" : taux + " % en classé"}</span></div>
          <div><small>ÉTOILES</small><b style="color:var(--or)"><${Defile} n=${d.etoiles} /></b><span>campagne</span></div>
        </div>
        <div class="tuiles2">
          <div class="t-fetiche">${d.fetiche ? html`<svg class="pro-ic" viewBox="-19 -19 38 38" aria-hidden="true"><rect x="-19" y="-19" width="38" height="38" rx="10" fill=${murDe(d.fetiche.secteur)} /><${Glyphe} s=${d.fetiche.secteur} e=${.8} /></svg>` : null}
            <div><small>SECTEUR FÉTICHE</small><b>${d.fetiche ? (NOMS_SECTEURS[d.fetiche.secteur] || d.fetiche.secteur) + " · " + d.fetiche.n + " partie" + (d.fetiche.n > 1 ? "s" : "") : "–"}</b></div></div>
          <div class="t-fetiche">${d.meilleure ? html`<${IcoTrophee} />` : null}<div style="min-width:0"><small>MEILLEURE PARTIE</small><b>${d.meilleure ? montant(d.meilleure.tresoNette) + " de trésorerie" : "–"}</b>${d.meilleure && html`<span>${[d.meilleure.enseigne, d.meilleure.lieu].filter(Boolean).join(" · ")}</span>`}</div></div>
        </div>
        <${SectionSucces} />
        <div class="titre-section"><span class="etiq">DERNIÈRES PARTIES</span><a href="#/parties">Tout voir</a></div>
        ${d.dernieres.length ? d.dernieres.map((x) => html`<a class="partie-profil" href=${"#/partie/" + x.code}>
          <span class="rang" style=${"background:" + ({ 1: "#E0A526", 2: "#9AA3AE", 3: "#C98B5A" }[x.rang] || "#4A4566")}>${x.rang}</span>
          <div style="flex:1;min-width:0"><b>${x.enseigne || "Partie " + x.code}${x.classe ? " · classée" : ""}</b><span>${[x.lieu, x.duree + " années", ilYa(x.finiLe)].filter(Boolean).join(" · ")}</span></div>
          <b class=${"pro-delta " + (x.elo > 0 ? "pos" : x.elo < 0 ? "neg" : "")}>${x.elo != null ? (x.elo > 0 ? "+" : x.elo < 0 ? "−" : "") + Math.abs(x.elo) + " elo" : x.rang + (x.rang === 1 ? "er" : "e") + " sur " + x.nb}</b></a>`)
          : html`<div class="carte vide">Tes parties terminées apparaîtront ici.</div>`}`
      : html`<${Squelette} n=${3} haut=${74} />`}
    </main>
    ${reglages && html`<${FeuilleReglages} joueur=${joueur} majJoueur=${majJoueur} deconnecter=${deconnecter} fermer=${() => setReglages(false)} avis=${() => { setReglages(false); setAvis(true); }} />`}
    ${avis && html`<${FeuilleAvis} fermer=${() => setAvis(false)} />`}
    <${Barre} actif="profil" />
  </div>`;
}
