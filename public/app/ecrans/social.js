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
export const Blason = ({ elo, taille = 26 }) => {
  const l = ligueDe(elo);
  return html`<svg width=${taille} height=${taille} viewBox="0 0 34 34" role="img" aria-label=${"Ligue " + l.nom} style="flex-shrink:0">
    <path d="M17 2 L30 7 V17 C30 25 24 30 17 32 C10 30 4 25 4 17 V7Z" fill=${l.c} stroke="#1E1B2E" stroke-width="2.2" />
    <path d="M17 8 L24 11 V17 C24 22 21 25 17 26 C13 25 10 22 10 17 V11Z" fill=${l.f} />
    <path d="M17 12 l1.6 3.3 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5z" fill=${l.c} /></svg>`;
};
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
  const l = ligueDe(m.elo);
  return html`<div class="carte-moi"><button type="button" class="blason-btn" onClick=${voirLigues} aria-label="Voir les ligues"><${Blason} elo=${m.elo} taille=${58} /><span>Ligues</span></button>
    <div style="flex:1;min-width:0"><small>LIGUE ${l.nom.toUpperCase()}</small><div class="elo">${m.elo} <span>elo</span></div>
      <div class="barre-ligue"><i style=${`width:${Math.round(l.part * 100)}%;background:${l.c}`}></i></div>
      <span class="aide">${l.suivante ? `Il te manque ${l.manque} points pour passer ${l.suivante}` : "Tu es au sommet !"} · <button type="button" class="lien-ligues" onClick=${voirLigues}>voir les ligues</button></span></div>
    <div class="rangs"><span>Mondial</span><b>${m.rangMondial ? "#" + m.rangMondial : "–"}</b><span>Amis</span><b>${m.rangAmis === 1 ? "1er" : m.rangAmis + "e"}</b></div></div>`;
}
function Ligne({ rang, j, moi, valeur, sous, delta, sansPhoto, ouvrir }) {
  const med = { 1: "#E0A526", 2: "#9AA3AE", 3: "#C98B5A" }[rang];
  return html`<button type="button" class=${"ligne-cl" + (moi ? " moi" : "")} onClick=${() => ouvrir && ouvrir(j)} aria-label=${"Voir " + j.pseudo}>
    ${med ? html`<span class="medaille" style=${"background:" + med}>${rang}</span>` : html`<span class="rang">${rang}</span>`}
    <${Pastille} j=${j} sansPhoto=${sansPhoto} /><div style="flex:1;min-width:0"><b>${j.pseudo}${moi ? " (toi)" : ""}</b><span>${sous}</span></div>
    ${valeur === undefined && html`<${Blason} elo=${j.elo} />`}
    <div class="val"><b>${valeur !== undefined ? valeur : j.elo}</b>${delta != null && html`<span class=${delta >= 0 ? "pos" : "neg"}>${delta > 0 ? "+" : ""}${delta}</span>`}</div></button>`;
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
      liste = html`${d.mondial.length ? d.mondial.map((j, i) => html`<${Ligne} rang=${i + 1} j=${j} moi=${j.id === moiId} sansPhoto=${!amisIds.has(j.id)} sous=${ligueDe(j.elo).nom} ouvrir=${ouvrir} />`) : html`<div class="carte vide">Personne n'a encore joué de partie classée. Lance la première !</div>`}
        ${!dedans && html`<div class="points-suite" aria-hidden="true">• • •</div><${Ligne} rang=${d.moi.rangMondial || "–"} j=${d.moi} moi=${true} ouvrir=${ouvrir} sous=${d.moi.rangMondial ? ligueDe(d.moi.elo).nom : "Joue une partie classée pour entrer au classement"} />`}`;
    } else if (vue === "amis") {
      liste = html`${d.amis.map((j, i) => html`<${Ligne} rang=${i + 1} j=${j} moi=${j.id === moiId} sous=${ligueDe(j.elo).nom} delta=${j.delta} ouvrir=${ouvrir} />`)}
        ${d.amis.length === 1 && html`<div class="carte vide">Ajoute des amis pour te comparer à eux.</div>`}
        <p class="aide-petite" style="text-align:center">Chiffre en couleur : ce que chacun a gagné ou perdu à sa dernière partie classée</p>`;
    } else {
      liste = html`${d.campagne.map((j, i) => html`<${Ligne} rang=${i + 1} j=${j} moi=${j.id === moiId} ouvrir=${ouvrir} valeur=${j.etoiles + " ★"} sous=${"Chapitre " + (Math.floor((j.niveau - 1) / 10) + 1) + " · niveau " + j.niveau} />`)}
        <p class="aide-petite" style="text-align:center">Classé par niveau atteint, puis par étoiles</p>`;
    }
  }
  return html`<div class="ecran classement2">
    <main class="contenu" style="gap:12px">
      <div class="cl-haut"><div><small>TON NIVEAU</small><h1>Classement</h1></div>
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
