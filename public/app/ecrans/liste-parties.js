// Liste de mes parties (accueil et onglet Parties).
import { useState, useEffect } from "preact/hooks";
import { html, Icone } from "../composants.js";
import { api } from "../api.js";

const NOM_DUREE = { rapide: "Partie rapide", normale: "Partie normale", longue: "Partie longue" };

function Ligne({ p }) {
  const attente = p.etat === "attente", enCours = p.etat === "en_cours";
  const aToi = attente && p.hote;
  const sous = attente ? "Salle d'attente · " + p.nb + " sur " + p.reglages.maxJoueurs
    : enCours ? "En cours · " + p.reglages.exercices + " exercices" : "Terminée";
  return html`<a class=${"carte ligne-partie" + (aToi ? " a-toi" : "")} href=${"#/partie/" + p.code}>
    <div style="flex:1;min-width:0"><b>${NOM_DUREE[p.reglages.duree]} · ${p.code}</b><div class="sous">${sous}</div></div>
    ${aToi ? html`<span class="pastille nuit">À toi de lancer</span>`
      : enCours ? html`<span class="pastille nuit">Ouvrir</span>`
      : html`<span class="pastille douce"><${Icone} nom="fleche" taille=${18} /></span>`}
  </a>`;
}

// quoi : "actives" (attente + en cours) ou "terminees"
export function ListeParties({ quoi, vide }) {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => { api("/parties").then((r) => setListe(r.parties)).catch((e) => setErreur(e.message)); }, []);
  if (erreur) return html`<div class="carte vide">${erreur}</div>`;
  if (!liste) return html`<div class="carte vide">Chargement…</div>`;
  const l = liste.filter((p) => quoi === "terminees" ? p.etat === "terminee" : p.etat !== "terminee");
  if (!l.length) return html`<div class="carte vide">${vide}</div>`;
  return html`${l.map((p) => html`<${Ligne} p=${p} />`)}`;
}
