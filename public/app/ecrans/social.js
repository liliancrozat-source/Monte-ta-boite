// Amis, ligues et classements : l'onglet Classement, la gestion des amis, et la liste d'amis à inviter.
import { ApercuJoueur } from "./joueur.js";
import { useState, useEffect } from "preact/hooks";
import { html, Squelette, Barre, toast, COULEURS } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";

// ---------- Ligues ----------
export const LIGUES = [
  ["Bronze", 0, "#C98B5A", "#F4E0CF"], ["Argent", 1100, "#9AA3AE", "#E9EDF1"], ["Or", 1250, "#E0A526", "#FBEBC4"],
  ["Platine", 1400, "#4FA3A0", "#D9EFEE"], ["Diamant", 1550, "#6D7FD8", "#E2E6FA"],
];
export function ligueDe(elo) {
  let i = 0; while (i + 1 < LIGUES.length && elo >= LIGUES[i + 1][1]) i++;
  const [nom, min, c, f] = LIGUES[i], suivante = LIGUES[i + 1];
  return { nom, c, f, min, suivante: suivante ? suivante[0] : null, manque: suivante ? suivante[1] - elo : 0, part: suivante ? (elo - min) / (suivante[1] - min) : 1 };
}
// Chaque ligue est un commerce qui monte en gamme : échoppe, boutique, magasin, grand magasin, tour.
// Le trait suit --bat-trait (foncé sur fond clair, clair sur les cartes nuit et en thème sombre).
export function BatLigue({ i, taille = 26, eteint }) {
  const [nom, , c, f] = LIGUES[i], T = "currentColor", V = "#BFE0F0", sw = 1.8;
  const store = (x, w, y) => html`<path d=${`M${x} ${y} h${w} l-2 5 h-${w - 4}z`} fill=${c} stroke=${T} stroke-width=${sw} stroke-linejoin="round" />${[0, 1, 2, 3].map((k) => html`<path d=${`M${x + 2 + k * (w - 4) / 4} ${y + .2} v4.6`} stroke=${T} stroke-width=".8" opacity=".6" />`)}`;
  const vit = (x, y, w, h, sw2 = 1.2) => html`<rect x=${x} y=${y} width=${w} height=${h} fill=${V} stroke=${T} stroke-width=${sw2} />`;
  const g = [
    html`<rect x="9" y="20" width="22" height="13" fill=${f} stroke=${T} stroke-width=${sw} />${store(7, 26, 15)}<rect x="17" y="25" width="6" height="8" fill=${c} stroke=${T} stroke-width="1.4" />`,
    html`<rect x="7" y="14" width="26" height="19" fill=${f} stroke=${T} stroke-width=${sw} />${store(5, 30, 17)}${vit(9, 24, 9, 6, 1.3)}<rect x="22" y="23" width="7" height="10" fill=${c} stroke=${T} stroke-width="1.4" /><rect x="11" y="9" width="18" height="5" rx="1" fill=${c} stroke=${T} stroke-width="1.4" />`,
    html`<rect x="7" y="6" width="26" height="27" fill=${f} stroke=${T} stroke-width=${sw} />${vit(10, 9, 6, 5)}${vit(17, 9, 6, 5)}${vit(24, 9, 6, 5)}${store(5, 30, 18)}${vit(9, 25, 9, 6, 1.3)}<rect x="22" y="24" width="7" height="9" fill=${c} stroke=${T} stroke-width="1.4" />`,
    html`<rect x="4" y="5" width="32" height="28" fill=${f} stroke=${T} stroke-width=${sw} /><rect x="4" y="5" width="32" height="5" fill=${c} stroke=${T} stroke-width=${sw} />${[7, 14, 21, 28].map((x) => vit(x, 13, 5, 5, 1.1))}${store(3, 34, 20)}<rect x="16" y="26" width="8" height="7" fill=${c} stroke=${T} stroke-width="1.4" />`,
    html`<rect x="12" y="7" width="16" height="26" fill=${f} stroke=${T} stroke-width=${sw} />${[11, 16, 21].map((y) => html`${vit(15, y, 4, 3, 1)}${vit(21, y, 4, 3, 1)}`)}<rect x="17" y="27" width="6" height="6" fill=${c} stroke=${T} stroke-width="1.3" /><path d="M16 5 L18 2.5 H22 L24 5 L20 9.5Z" fill=${c} stroke=${T} stroke-width="1.3" stroke-linejoin="round" /><rect x="5" y="22" width="7" height="11" fill=${c} stroke=${T} stroke-width="1.5" /><rect x="28" y="19" width="7" height="14" fill=${c} stroke=${T} stroke-width="1.5" />`,
  ][i];
  return html`<svg class="bat-ligue" width=${taille} height=${taille * .9} viewBox="0 0 40 36" role="img" aria-label=${"Ligue " + nom} style=${eteint ? "opacity:.35" : ""}><path d="M1 33.5 H39" stroke=${T} stroke-width="2" stroke-linecap="round" />${g}</svg>`;
}
const indexLigue = (elo) => LIGUES.findIndex((x) => x[0] === ligueDe(elo).nom);
export const Blason = ({ elo, taille = 26 }) => html`<${BatLigue} i=${indexLigue(elo)} taille=${taille} />`;
export const Pastille = ({ j, taille = 36, sansPhoto }) => j.photoV && !sansPhoto
  ? html`<img class="pastille-j" src=${"/api/photo/" + j.id + "?v=" + j.photoV} alt="" style=${`width:${taille}px;height:${taille}px;object-fit:cover`} />`
  : html`<span class="pastille-j" style=${`width:${taille}px;height:${taille}px;background:${COULEURS[(j.couleur || 0) % COULEURS.length]}`} aria-hidden="true">${(j.pseudo || "?")[0].toUpperCase()}</span>`;
export function vuIlYa(d) {
  if (!d) return "jamais vu";
  const m = (Date.now() - new Date(d)) / 60000;
  if (m < 3) return "en ligne";
  if (m < 60) return "vu il y a " + Math.round(m) + " min";
  if (m < 1440) return "vu il y a " + Math.round(m / 60) + " h";
  return "vu il y a " + Math.round(m / 1440) + " j";
}

// ---------- Gestion des amis (panneau qui monte du bas) ----------
export function FeuilleAmis({ fermer, moi, change }) {
  const [d, setD] = useState(null);
  const [pseudo, setPseudo] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const charger = () => api("/amis").then(setD).catch((e) => toast(e.message));
  useEffect(() => { charger(); const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  async function ajouter(e) {
    e.preventDefault(); if (!pseudo.trim()) return;
    setEnvoi(true);
    try { const r = await api("/amis", { pseudo }); toast(r.statut === "ami" ? r.pseudo + " est maintenant ton ami" : "Demande envoyée à " + r.pseudo); setPseudo(""); charger(); change && change(); }
    catch (err) { toast(err.message); }
    setEnvoi(false);
  }
  const repondre = async (id, quoi) => { try { await api("/amis/" + id + "/" + quoi, {}); charger(); change && change(); } catch (e) { toast(e.message); } };
  const lien = location.origin + "/#/ami/" + encodeURIComponent(moi.pseudo);
  async function partager() {
    const texte = "Ajoute-moi sur Monte ta boîte : " + lien;
    try { if (navigator.share) { await navigator.share({ title: "Monte ta boîte", text: texte }); return; } } catch (e) { if (e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(lien); toast("Lien copié"); } catch (e) { toast(lien); }
  }
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Mes amis"><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Mes amis</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <form class="ajout-ami" onSubmit=${ajouter}><input type="text" placeholder="Pseudo de ton ami" value=${pseudo} onInput=${(e) => setPseudo(e.currentTarget.value)} aria-label="Pseudo de ton ami" autocomplete="off" autocapitalize="off" />
        <button type="submit" disabled=${envoi || !pseudo.trim()} aria-label="Ajouter">+</button></form>
      <div class="ligne-lien"><span>Ou envoie-lui ton lien d'invitation</span><button type="button" class="passer" onClick=${partager}><b>Partager mon lien</b></button></div>
      ${!d ? html`<${Squelette} n=${4} haut=${56} />` : html`
        ${d.recues.length > 0 && html`<div class="etiq">DEMANDES REÇUES · ${d.recues.length}</div>
          ${d.recues.map((j) => html`<div class="demande"><${Pastille} j=${j} /><div style="flex:1;min-width:0"><b>${j.pseudo}</b><span>Ligue ${ligueDe(j.elo).nom} · ${j.elo}</span></div>
            <button type="button" class="mini" onClick=${() => repondre(j.id, "refuser")}>Refuser</button><button type="button" class="mini ok" onClick=${() => repondre(j.id, "accepter")}>Accepter</button></div>`)}`}
        <div class="etiq">TES AMIS · ${d.amis.length}</div>
        ${d.amis.length ? d.amis.map((j) => { const v = vuIlYa(j.vuLe); return html`<div class="ami"><a class="ami-lien" href=${"#/joueur/" + j.id} onClick=${fermer}><${Pastille} j=${j} /><div style="flex:1;min-width:0"><b>${j.pseudo}</b><span class=${v === "en ligne" ? "en-ligne" : ""}>${v === "en ligne" ? "● en ligne" : v}</span></div></a>
          <a class="mini" href=${"#/creer/" + j.id}>Inviter</a></div>`; }) : html`<div class="carte vide">Ajoute tes potes avec leur pseudo, ou envoie-leur ton lien.</div>`}
        ${d.envoyees.length > 0 && html`<div class="etiq">EN ATTENTE DE RÉPONSE</div>${d.envoyees.map((j) => html`<div class="ami"><${Pastille} j=${j} taille=${30} /><div style="flex:1"><b>${j.pseudo}</b></div><span class="aide-petite">demande envoyée</span></div>`)}`}`}
    </div>`;
}

// ---------- Choisir des amis à inviter (création de partie, salle d'attente) ----------
export function ChoixAmis({ choisis, setChoisis, max = 5 }) {
  const [amis, setAmis] = useState(null);
  const [tout, setTout] = useState(false), [recherche, setRecherche] = useState("");
  useEffect(() => { api("/amis").then((r) => setAmis(r.amis)).catch(() => setAmis([])); }, []);
  if (!amis) return html`<${Squelette} n=${4} haut=${56} />`;
  if (!amis.length) return html`<div class="carte vide">Tu n'as pas encore d'amis dans le jeu. Ajoute-les depuis l'onglet Classement, ou partage le code de la partie.</div>`;
  const basculer = (id) => setChoisis(choisis.includes(id) ? choisis.filter((x) => x !== id) : choisis.length >= max ? choisis : choisis.concat(id));
  // de base : les 4 derniers connectés (+ ceux déjà cochés) ; le reste en dépliant, avec une recherche par pseudo
  const BASE = 4, beaucoup = amis.length > BASE;
  const cherche = recherche.trim().toLowerCase();
  const vus = !beaucoup ? amis : tout ? amis.filter((j) => !cherche || j.pseudo.toLowerCase().includes(cherche))
    : amis.filter((j, i) => i < BASE || choisis.includes(j.id));
  return html`<div>
    ${beaucoup && tout && html`<input class="recherche-amis" type="search" placeholder="Chercher un pseudo" value=${recherche} onInput=${(e) => setRecherche(e.target.value)} aria-label="Chercher un ami par pseudo" />`}
    <div class="liste-amis">${vus.map((j) => { const on = choisis.includes(j.id), v = vuIlYa(j.vuLe);
    return html`<button type="button" class=${"ami-choix" + (on ? " on" : "")} aria-pressed=${on} onClick=${() => basculer(j.id)}>
      <${Pastille} j=${j} /><span class="t"><b>${j.pseudo}</b><span class=${v === "en ligne" ? "en-ligne" : ""}>${v === "en ligne" ? "● en ligne" : v} · ${ligueDe(j.elo).nom} ${j.elo}</span></span>
      <span class="coche" aria-hidden="true">${on ? "✓" : ""}</span></button>`; })}
    ${tout && cherche && !vus.length && html`<div class="carte vide">Aucun ami avec ce pseudo.</div>`}</div>
    ${beaucoup && html`<button type="button" class="lien-deplier" onClick=${() => { setTout(!tout); setRecherche(""); }}>${tout ? "Réduire la liste" : "Voir tous mes amis (" + amis.length + ")"}</button>`}
  </div>`;
}

// ---------- Les ligues et leurs paliers ----------
function FeuilleLigues({ elo, fermer }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const moi = ligueDe(elo).nom;
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Les ligues"><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Les ligues</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <p class="feuille-sous">Tout le monde démarre à 1 000 elo. Tu gagnes ou perds des points à chaque partie classée.</p>
      <div class="liste-ligues">${LIGUES.slice().reverse().map(([nom, min, c], i, l) => { const max = i > 0 ? l[i - 1][1] - 1 : null, ici = nom === moi;
        return html`<div class=${"ligue-l" + (ici ? " ici" : "")}><${Blason} elo=${min} taille=${44} />
          <div style="flex:1"><b>${nom}</b><span>${max === null ? min.toLocaleString("fr-FR") + " elo et plus" : min === 0 ? "Moins de " + (max + 1).toLocaleString("fr-FR") + " elo" : min.toLocaleString("fr-FR") + " à " + max.toLocaleString("fr-FR") + " elo"}</span></div>
          ${ici && html`<span class="tu-es">Tu es ici · ${elo}</span>`}</div>`; })}</div>
    </div>`;
}

// ---------- L'onglet Classement ----------
function CarteMoi({ m, voirLigues }) {
  const l = ligueDe(m.elo), idx = indexLigue(m.elo), pos = (idx + l.part) / (LIGUES.length - 1) * 100;
  return html`<button type="button" class="carte-moi2" onClick=${voirLigues} aria-label="Voir les ligues">
    <div class="h"><${Blason} elo=${m.elo} taille=${54} /><div style="flex:1;min-width:0"><small>LIGUE ${l.nom.toUpperCase()}</small><div class="elo">${m.elo} <span>elo</span></div></div>
      <div class="rangs">Mondial <b>${m.rangMondial ? "#" + m.rangMondial : "–"}</b><br />Amis <b>${m.rangAmis === 1 ? "1er" : m.rangAmis + "e"}</b></div></div>
    <div class="frise-l"><div class="rail"><i style=${`width:${pos}%`}></i></div><span class="toi" style=${`left:calc(20px + (100% - 40px) * ${pos / 100})`}></span>
      <div class="crans">${LIGUES.map(([n], i) => html`<div class=${i === idx ? "ici" : ""}><${BatLigue} i=${i} taille=${34} eteint=${i > idx} />${n}</div>`)}</div></div>
    <span class="aide">${l.suivante ? `Encore ${l.manque} points pour la ligue ${l.suivante}` : "Tu es au sommet !"}</span></button>`;
}
function Ligne({ rang, j, moi, valeur, sous, delta, sansPhoto, ouvrir, bord }) {
  const top = typeof rang === "number" && rang <= 3 && !moi ? " top" + rang : "";
  return html`<button type="button" class=${"ligne-cl" + (moi ? " moi" : "") + top} style=${bord ? "border-left:6px solid " + bord : ""} onClick=${() => ouvrir && ouvrir(j)} aria-label=${"Voir " + j.pseudo}>
    <span class=${"rang" + (typeof rang === "number" && rang <= 3 ? " fort" : "")}>${rang}</span>
    <${Pastille} j=${j} sansPhoto=${sansPhoto} /><div style="flex:1;min-width:0"><b>${j.pseudo}${moi ? " (toi)" : ""}</b>${delta != null ? html`<span><span class=${delta >= 0 ? "pos" : "neg"}>${delta > 0 ? "+" : ""}${delta}</span> dernière partie</span>` : sous && html`<span>${sous}</span>`}</div>
    <div class="val"><b>${valeur !== undefined ? valeur : j.elo}</b></div></button>`;
}
// Une liste classée par elo, découpée par ligue avec un intercalaire à chaque changement
function ParLigue({ liste, rangDe, ligne }) {
  let prec = null;
  return liste.map((j, i) => { const l = ligueDe(j.elo), nouv = l.nom !== prec; prec = l.nom;
    return html`${nouv && html`<div class="inter-ligue" style=${"color:" + l.c}><${Blason} elo=${j.elo} taille=${24} />LIGUE ${l.nom.toUpperCase()}</div>`}${ligne(j, rangDe(i), l.c)}`; });
}
export function Classement({ joueur }) {
  const [d, setD] = useState(() => enCache("classement"));
  const [vue, setVue] = useState("mondial");
  const [feuille, setFeuille] = useState(false);
  const [ligues, setLigues] = useState(false);
  const [nbAmis, setNbAmis] = useState(() => enCache("nb-amis"));
  const charger = () => {
    api("/classement").then((r) => setD(mettreEnCache("classement", r))).catch((e) => toast(e.message));
    api("/amis").then((r) => setNbAmis(mettreEnCache("nb-amis", { n: r.amis.length, d: r.recues.length }))).catch(() => {});
  };
  useEffect(charger, []);
  const moiId = String(joueur.id);
  const [apercu, setApercu] = useState(null);
  // toucher un joueur : toi → ton profil ; un ami → son profil ; un inconnu → petite fenêtre pour l'ajouter
  const amisIds = new Set(d ? d.amis.map((x) => x.id) : []);
  const ouvrir = (j) => { if (j.id === moiId) location.hash = "#/profil"; else if (amisIds.has(j.id)) location.hash = "#/joueur/" + j.id; else setApercu(j.id); };
  let liste = null;
  if (d) {
    if (vue === "mondial") {
      const dedans = d.mondial.some((j) => j.id === moiId);
      liste = html`${d.mondial.length ? html`<${ParLigue} liste=${d.mondial} rangDe=${(i) => i + 1} ligne=${(j, r, c) => html`<${Ligne} rang=${r} j=${j} moi=${j.id === moiId} sansPhoto=${!amisIds.has(j.id)} bord=${c} ouvrir=${ouvrir} />`} />` : html`<div class="carte vide">Personne n'a encore joué de partie classée. Lance la première !</div>`}
        ${!dedans && html`<div class="points-suite" aria-hidden="true">• • •</div><${Ligne} rang=${d.moi.rangMondial || "–"} j=${d.moi} moi=${true} ouvrir=${ouvrir} bord=${ligueDe(d.moi.elo).c} sous=${d.moi.rangMondial ? "Ligue " + ligueDe(d.moi.elo).nom : "Joue une partie classée pour entrer au classement"} />`}`;
    } else if (vue === "amis") {
      liste = html`<${ParLigue} liste=${d.amis} rangDe=${(i) => i + 1} ligne=${(j, r, c) => html`<${Ligne} rang=${r} j=${j} moi=${j.id === moiId} delta=${j.classees ? j.delta : null} sous=${j.classees ? "" : "Pas encore de partie classée"} bord=${c} ouvrir=${ouvrir} />`} />
        ${d.amis.length === 1 && html`<div class="carte vide">Ajoute des amis pour te comparer à eux.</div>`}`;
    } else {
      liste = html`${d.campagne.map((j, i) => html`<${Ligne} rang=${i + 1} j=${j} moi=${j.id === moiId} ouvrir=${ouvrir} valeur=${j.etoiles + " ★"} sous=${"Chapitre " + (Math.floor((j.niveau - 1) / 10) + 1) + " · niveau " + j.niveau} />`)}
        <p class="aide-petite" style="text-align:center">Classé par niveau atteint, puis par étoiles</p>`;
    }
  }
  return html`<div class="ecran classement2">
    <main class="contenu" style="gap:12px">
      <div class="cl-haut"><h1>Classement</h1>
        <button type="button" class="btn-amis" onClick=${() => setFeuille(true)}>👥 Mes amis${nbAmis ? " · " + nbAmis.n : ""}${nbAmis && nbAmis.d ? html`<span class="pastille-notif">${nbAmis.d}</span>` : ""}</button></div>
      ${d ? html`<${CarteMoi} m=${d.moi} voirLigues=${() => setLigues(true)} />` : html`<${Squelette} n=${4} haut=${56} />`}
      <div class="segments" role="tablist">${[["mondial", "Mondial"], ["amis", "Amis"], ["campagne", "Campagne"]].map(([k, n]) => html`<button type="button" role="tab" aria-selected=${vue === k} onClick=${() => setVue(k)}>${n}</button>`)}</div>
      <div class="liste-cl">${liste}</div>
    </main>
    ${apercu && html`<${ApercuJoueur} id=${apercu} fermer=${() => setApercu(null)} />`}
    ${ligues && d && html`<${FeuilleLigues} elo=${d.moi.elo} fermer=${() => setLigues(false)} />`}
    ${feuille && html`<${FeuilleAmis} moi=${joueur} fermer=${() => { setFeuille(false); charger(); }} change=${charger} />`}
    <${Barre} actif="classement" />
  </div>`;
}

// Lien d'invitation : #/ami/PSEUDO → demande d'ami, puis l'onglet Classement
export function AjoutParLien({ arg }) {
  useEffect(() => {
    api("/amis", { pseudo: decodeURIComponent(arg || "") })
      .then((r) => toast(r.statut === "ami" ? r.pseudo + " est maintenant ton ami" : "Demande d'ami envoyée à " + r.pseudo))
      .catch((e) => toast(e.message))
      .finally(() => { location.hash = "#/classement"; });
  }, []);
  return html`<div class="ecran"><main class="contenu"><div class="carte vide">Un instant…</div></main></div>`;
}
