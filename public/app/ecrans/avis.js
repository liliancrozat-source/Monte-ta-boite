// Bêta : envoyer un avis ou un bug depuis l'appli, et (pour l'admin) les lire.
import { useState, useEffect } from "preact/hooks";
import { html, toast, EnteteSimple } from "../composants.js";
import { api } from "../api.js";

const TYPES = [["bug", "Un bug"], ["idee", "Une idée"], ["avis", "Un avis"]];

export function FeuilleAvis({ fermer }) {
  const [type, setType] = useState("bug");
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  async function envoyer(e) {
    e.preventDefault(); setEnvoi(true);
    try { await api("/avis", { type, texte, page: location.hash }); toast("Merci ! Ton message est bien arrivé."); fermer(); }
    catch (err) { toast(err.message); setEnvoi(false); }
  }
  return html`<div class="voile" onClick=${fermer}></div>
    <form class="feuille" role="dialog" aria-modal="true" aria-label="Donner mon avis" onSubmit=${envoyer}><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Ton avis compte</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <p class="feuille-sous" style="margin:0 0 12px">C'est la bêta : un bug, un écran pas clair, une idée, tout nous aide.</p>
      <div class="onglets onglets-gros" role="radiogroup" aria-label="Type de message" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">
        ${TYPES.map(([k, n]) => html`<button type="button" role="radio" aria-checked=${type === k} aria-selected=${type === k} onClick=${() => setType(k)}>${n}</button>`)}</div>
      <textarea class="zone-avis" rows="5" maxlength="2000" value=${texte} onInput=${(e) => setTexte(e.currentTarget.value)} aria-label="Ton message"
        placeholder=${type === "bug" ? "Qu'est-ce qui s'est passé ? Sur quel écran ?" : type === "idee" ? "Ton idée pour le jeu…" : "Ce que tu en penses…"}></textarea>
      <button type="submit" class="btn btn-plein btn-large" style="margin-top:12px" disabled=${envoi || texte.trim().length < 3}>${envoi ? "Envoi…" : "Envoyer"}</button>
    </form>`;
}

// Liste des avis reçus, pour l'admin
export function ListeAvis() {
  const [d, setD] = useState(null);
  useEffect(() => { api("/avis").then(setD).catch((e) => toast(e.message)); }, []);
  return html`<div class="ecran"><${EnteteSimple} surtitre="Bêta" titre="Avis reçus" retour="#/profil" />
    <main class="contenu">${!d ? html`<div class="carte vide">Un instant…</div>` : !d.admin ? html`<div class="carte vide">Cette page est réservée à l'admin.</div>`
      : !d.avis.length ? html`<div class="carte vide">Aucun avis pour l'instant.</div>`
      : d.avis.map((a) => html`<div class="carte avis-recu"><div class="h"><b>${a.pseudo}</b><span class=${"tag " + (a.type === "bug" ? "moins" : "plus")}>${(TYPES.find((t) => t[0] === a.type) || [, a.type])[1]}</span><small>${new Date(a.cree_le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</small></div>
        <p>${a.texte}</p><small>${a.page || ""} · ${/iPhone|iPad/.test(a.appareil) ? "iPhone" : /Android/.test(a.appareil) ? "Android" : "ordinateur"}</small></div>`)}</main></div>`;
}
