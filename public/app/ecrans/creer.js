// Créer une partie : durée, nombre de joueurs, options.
import { useState } from "preact/hooks";
import { html, EnteteSimple, Icone } from "../composants.js";
import { api } from "../api.js";
import { ChoixAmis } from "./social.js";

const DUREES = [["rapide", "Rapide", 3], ["normale", "Normale", 5], ["longue", "Longue", 8]];

export function Creer({ arg }) {
  // #/creer/classe : partie classée ; #/creer/<id> : partie avec cet ami déjà coché
  const [classe, setClasse] = useState(arg === "classe");
  const [invites, setInvites] = useState(/^\d+$/.test(arg || "") ? [arg] : []);
  const [duree, setDuree] = useState("normale");
  const [max, setMax] = useState(4);
  const [coups, setCoups] = useState(true);
  const [region, setRegion] = useState("paris");
  const [difficulte, setDifficulte] = useState("normal");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  async function creer() {
    setEnvoi(true); setErreur("");
    try {
      const r = await api("/parties", { duree, maxJoueurs: Math.max(max, invites.length + 1), coups, region, difficulte, classe, invites });
      location.hash = "#/partie/" + r.partie.code;
    } catch (e) { setErreur(e.message); setEnvoi(false); }
  }

  return html`<div class="ecran">
    <${EnteteSimple} surtitre="Nouvelle partie" titre="Créer une partie" retour="#/accueil" />
    <main class="contenu">
      <section class="rubrique" aria-labelledby="t-type">
        <h2 id="t-type" class="surtitre" style="color:var(--encre-2);margin:0">Type de partie</h2>
        <div class="choix-3" style="grid-template-columns:1fr 1fr">
          <button type="button" class="choix" aria-pressed=${!classe} onClick=${() => setClasse(false)}>Entre potes<span>Tu choisis tout, sans classement</span></button>
          <button type="button" class="choix" aria-pressed=${classe} onClick=${() => setClasse(true)}>Classée<span>Règles fixes, compte pour ton elo</span></button>
        </div>
        ${classe && html`<p class="aide-petite">Partie classée : toute la France, coups en douce activés, sans bots. Elle compte pour ton elo dès 2 vrais joueurs.</p>`}
      </section>
      <section class="rubrique" aria-labelledby="t-amis">
        <h2 id="t-amis" class="surtitre" style="color:var(--encre-2);margin:0">Inviter des amis${invites.length ? " · " + invites.length : ""}</h2>
        <${ChoixAmis} choisis=${invites} setChoisis=${setInvites} max=${5} />
      </section>
      <section class="rubrique" aria-labelledby="t-duree">
        <h2 id="t-duree" class="surtitre" style="color:var(--encre-2);margin:0">Durée</h2>
        <div class="choix-3">
          ${DUREES.map(([cle, nom, n]) => html`<button type="button" class="choix" aria-pressed=${duree === cle} onClick=${() => setDuree(cle)}>
            ${nom}<span>${n} exercices</span></button>`)}
        </div>
      </section>
      <section class="rubrique" aria-labelledby="t-max">
        <h2 id="t-max" class="surtitre" style="color:var(--encre-2);margin:0">Joueurs au maximum</h2>
        <div class="carte compteur">
          <button type="button" class="moins" aria-label="Un joueur de moins" disabled=${max <= 2} onClick=${() => setMax(max - 1)}>−</button>
          <div class="nombre" aria-live="polite">${max}</div>
          <button type="button" class="plus" aria-label="Un joueur de plus" disabled=${max >= 6} onClick=${() => setMax(max + 1)}>+</button>
        </div>
        <p class="aide-petite">Bots compris : tu pourras compléter avec des bots dans la salle d'attente.</p>
      </section>
      <section class="rubrique" hidden=${classe} aria-labelledby="t-lieux">
        <h2 id="t-lieux" class="surtitre" style="color:var(--encre-2);margin:0">Lieux possibles</h2>
        <div class="choix-3" style="grid-template-columns:1fr 1fr">
          ${[["paris", "Paris seulement", "6 quartiers"], ["france", "Toute la France", "+ Marseille, Nice, Lyon, Lille"]].map(([cle, nom, d]) => html`<button type="button" class="choix" aria-pressed=${region === cle} onClick=${() => setRegion(cle)}>${nom}<span>${d}</span></button>`)}
        </div>
      </section>
      <section class="rubrique" hidden=${classe} aria-labelledby="t-bots">
        <h2 id="t-bots" class="surtitre" style="color:var(--encre-2);margin:0">Niveau des bots</h2>
        <div class="choix-3">
          ${[["facile", "Facile"], ["normal", "Normal"], ["difficile", "Difficile"]].map(([cle, nom]) => html`<button type="button" class="choix" aria-pressed=${difficulte === cle} onClick=${() => setDifficulte(cle)}>${nom}</button>`)}
        </div>
      </section>
      <section class="rubrique" hidden=${classe} aria-labelledby="t-options">
        <h2 id="t-options" class="surtitre" style="color:var(--encre-2);margin:0">Options</h2>
        <div class="carte options">
          <label><div><b>Coups en douce</b><span>Faux avis, débauchage… entre potes seulement</span></div>
            <input type="checkbox" checked=${coups} onChange=${(e) => setCoups(e.currentTarget.checked)} /></label>
        </div>
      </section>
      <div class="carte nuit" style="display:flex;gap:12px;align-items:center">
        <span style="color:var(--or);flex-shrink:0"><${Icone} nom="lieu" taille=${26} /></span>
        <span style="font-size:14px">Le lieu, sa règle, le climat, le budget, ton profil et la façon de gagner seront tirés au sort au lancement.</span>
      </div>
      <p class="erreur" role="alert">${erreur}</p>
    </main>
    <div class="pied">
      <button class="btn btn-plein btn-large" type="button" disabled=${envoi} onClick=${creer}>${envoi ? "Création…" : "Créer et inviter"}</button>
    </div>
  </div>`;
}
