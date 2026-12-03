// Connexion ou création de compte : pseudo + mot de passe.
import { useState } from "preact/hooks";
import { html } from "../composants.js";
import { RueJoueurs } from "./vitrine.js";

// La rue de nuit de l'écran d'accueil : quatre commerces allumés, comme sur l'icône de l'appli
const RUE = [
  { secteur: "boulangerie", enseigne: "La Fournée", m2: 70 },
  { secteur: "bar", enseigne: "Le Comptoir", m2: 140, moi: true },
  { secteur: "vetements", enseigne: "Fil Rouge", m2: 60 },
  { secteur: "restaurant", enseigne: "La Fourchette", m2: 110 },
];
import { api } from "../api.js";

export function Connexion({ connecte }) {
  const [mode, setMode] = useState("creer"); // "creer" | "connexion"
  const [pseudo, setPseudo] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setErreur(""); setEnvoi(true);
    try {
      const r = await api(mode === "creer" ? "/inscription" : "/connexion", { pseudo: pseudo.trim(), mdp });
      connecte(r.joueur);
    } catch (err) { setErreur(err.message); }
    setEnvoi(false);
  }
  const changer = (m) => { setMode(m); setErreur(""); };

  return html`<div class="ecran connexion">
    <div class="scene nuit connexion-scene">
      <div class="connexion-titre">
        <h1>Monte ta <span>boîte</span></h1>
        <p>Ouvre ton commerce, fais tourner la boutique, et finis plus riche que tes potes.</p>
      </div>
      <${RueJoueurs} joueurs=${RUE} nuit=${true} hauteur=${215} />
    </div>
    <form class="panneau connexion-form" onSubmit=${valider} novalidate>
      <div class="onglets onglets-gros" role="tablist" aria-label="Compte">
        <button type="button" role="tab" aria-selected=${mode === "creer"} onClick=${() => changer("creer")}>Créer un compte</button>
        <button type="button" role="tab" aria-selected=${mode === "connexion"} onClick=${() => changer("connexion")}>Se connecter</button>
      </div>
      <div class="champ">
        <label for="pseudo">Pseudo</label>
        <input id="pseudo" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="16"
          value=${pseudo} onInput=${(e) => setPseudo(e.currentTarget.value)} placeholder="Ton pseudo" />
        ${mode === "creer" && html`<span class="aide">3 à 16 caractères, c'est ce que verront les autres joueurs.</span>`}
      </div>
      <div class="champ">
        <label for="mdp">Mot de passe</label>
        <div class="mdp">
          <input id="mdp" type=${voir ? "text" : "password"} autocomplete=${mode === "creer" ? "new-password" : "current-password"}
            value=${mdp} onInput=${(e) => setMdp(e.currentTarget.value)} placeholder=${mode === "creer" ? "6 caractères minimum" : "Ton mot de passe"} />
          <button type="button" onClick=${() => setVoir(!voir)} aria-pressed=${voir}>${voir ? "Cacher" : "Voir"}</button>
        </div>
      </div>
      <p class="erreur" role="alert">${erreur}</p>
      <button class="btn btn-plein btn-large" type="submit" disabled=${envoi}>${envoi ? "Un instant…" : mode === "creer" ? "Créer mon compte" : "Me connecter"}</button>
      ${mode === "creer"
        ? html`<p class="aide-petite" style="margin:2px 0 0;text-align:center">Tu retrouveras tes parties sur n'importe quel téléphone avec ce pseudo et ce mot de passe.</p>`
        : null}
    </form>
  </div>`;
}
