// Rejoindre une partie avec son code à 4 caractères.
import { useState } from "preact/hooks";
import { html, EnteteSimple } from "../composants.js";
import { api } from "../api.js";

export function Rejoindre() {
  const [code, setCode] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  async function valider(e) {
    e.preventDefault();
    if (code.length !== 4) { setErreur("Le code fait 4 caractères."); return; }
    setEnvoi(true); setErreur("");
    try {
      await api("/parties/" + code + "/rejoindre", {});
      location.hash = "#/partie/" + code;
    } catch (err) { setErreur(err.message); setEnvoi(false); }
  }
  const saisir = (v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4));

  return html`<div class="ecran">
    <${EnteteSimple} surtitre="Partie d'un ami" titre="Rejoindre" retour="#/accueil" />
    <form class="contenu" onSubmit=${valider} novalidate>
      <div class="champ">
        <label for="code">Code de la partie</label>
        <input id="code" class="code-saisie" inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"
          maxlength="4" placeholder="XXXX" value=${code} onInput=${(e) => saisir(e.currentTarget.value)} />
        <span class="aide">Demande-le à celui qui a créé la partie, ou ouvre directement le lien qu'il t'a envoyé.</span>
      </div>
      <p class="erreur" role="alert">${erreur}</p>
      <button class="btn btn-plein btn-large" type="submit" disabled=${envoi || code.length !== 4}>${envoi ? "Un instant…" : "Rejoindre la partie"}</button>
    </form>
  </div>`;
}
