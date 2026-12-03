// Écrans encore simples : la liste des parties et les règles (remplis aux étapes suivantes).
import { html, Barre, EnteteSimple } from "../composants.js";
import { ListeParties } from "./liste-parties.js";

export function Parties() {
  return html`<div class="ecran">
    <${EnteteSimple} surtitre="Mes parties" titre="Parties" retour="#/accueil" />
    <main class="contenu">
      <section class="rubrique" aria-labelledby="t-cours"><h2 id="t-cours" class="surtitre" style="color:var(--encre-2);margin:0">En cours</h2>
        <${ListeParties} quoi="actives" vide="Aucune partie en cours." /></section>
      <section class="rubrique" aria-labelledby="t-finies"><h2 id="t-finies" class="surtitre" style="color:var(--encre-2);margin:0">Terminées</h2>
        <${ListeParties} quoi="terminees" vide="Ton historique apparaîtra ici." /></section>
    </main>
    <${Barre} actif="accueil" />
  </div>`;
}

// Campagne et classement : la place est prise, le contenu arrive aux étapes suivantes
function Bientot({ actif, surtitre, titre, texte }) {
  return html`<div class="ecran">
    <${EnteteSimple} surtitre=${surtitre} titre=${titre} />
    <main class="contenu"><div class="carte vide" style="padding:28px 18px">${texte}</div></main>
    <${Barre} actif=${actif} />
  </div>`;
}
export const Campagne = () => html`<${Bientot} actif="campagne" surtitre="Solo" titre="Campagne" texte="Des niveaux à enchaîner, avec 3 étoiles à gagner sur chacun. Bientôt ici." />`;
export const Classement = () => html`<${Bientot} actif="classement" surtitre="Entre amis" titre="Classement" texte="Tes parties classées et ton rang face à tes potes. Bientôt ici." />`;

export function Regles() {
  return html`<div class="ecran">
    <${EnteteSimple} surtitre="Comment jouer" titre="Règles" retour="#/profil" />
    <main class="contenu texte">
      <div class="carte">
        <p>De 2 à 6 joueurs ouvrent chacun leur commerce dans un quartier de Paris tiré au sort.</p>
        <p>Chaque exercice, tout le monde prend ses décisions en même temps : prix, équipe, local, marketing, et la réponse aux événements de l'année.</p>
        <p style="margin:0">Le bilan tombe quand tout le monde a répondu. À la fin, le meilleur entrepreneur l'emporte.</p>
      </div>
      <div class="carte vide">Les règles détaillées arrivent avec la nouvelle version du jeu.</div>
    </main>
    <${Barre} actif="profil" />
  </div>`;
}
