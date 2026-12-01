// Connexion ou création de compte : pseudo + mot de passe.
import { useState } from "preact/hooks";
import { html, Bandeau } from "../composants.js";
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

  return html`<div class="ecran">
    <header class="entete" style="min-height:calc(300px + var(--haut))">
      <${Bandeau} />
      <div style="position:relative;z-index:1;text-align:center;padding:44px 24px 0">
        <h1 class="logo" style="font-size:40px;line-height:1.05">Monte ta <span>boîte</span></h1>
        <p style="font-size:15px;color:var(--sur-nuit-2);margin:14px 0 0">Ouvre ton commerce à Paris et fais mieux que tes potes, exercice après exercice.</p>
      </div>
      <div class="rue" aria-hidden="true" style="height:96px;padding:0 22px">
        ${[[1, 70, "var(--or)", 26], [1.3, 90, "var(--vert-vif)", 34], [1, 62, "var(--rouge-vif)", 22], [0.9, 78, "var(--or)", 28]].map(([f, ht, c, p]) =>
          html`<div class="boutique" style=${`flex:${f};height:${ht}px;--c:${c}`}><i></i><u style=${`height:${p}px`}></u></div>`)}
      </div>
    </header>
    <form class="contenu" onSubmit=${valider} style="gap:14px" novalidate>
      <div class="onglets" role="tablist" aria-label="Compte">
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
        ? html`<p style="font-size:13px;color:var(--encre-2);margin:4px 0 0;text-align:center">Tu retrouveras tes parties sur n'importe quel téléphone avec ce pseudo et ce mot de passe.</p>`
        : null}
    </form>
  </div>`;
}
