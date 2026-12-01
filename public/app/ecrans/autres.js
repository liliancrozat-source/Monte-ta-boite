// Écrans encore simples : la liste des parties et les règles (remplis aux étapes suivantes).
import { html, Barre, EnteteSimple } from "../composants.js";
import { ListeParties } from "./liste-parties.js";

export function Parties() {
  return html`<div class="ecran">
    <${EnteteSimple} surtitre="Mes parties" titre="Parties" />
    <main class="contenu">
      <section class="rubrique" aria-labelledby="t-cours"><h2 id="t-cours" class="surtitre" style="color:var(--encre-2);margin:0">En cours</h2>
        <${ListeParties} quoi="actives" vide="Aucune partie en cours." /></section>
      <section class="rubrique" aria-labelledby="t-finies"><h2 id="t-finies" class="surtitre" style="color:var(--encre-2);margin:0">Terminées</h2>
        <${ListeParties} quoi="terminees" vide="Ton historique apparaîtra ici." /></section>
    </main>
    <${Barre} actif="parties" />
  </div>`;
}

export function Regles() {
  return html`<div class="ecran">
    <${EnteteSimple} surtitre="Comment jouer" titre="Règles" />
    <main class="contenu texte">
      <div class="carte">
        <p>De 2 à 6 joueurs ouvrent chacun leur commerce dans un quartier de Paris tiré au sort.</p>
        <p>Chaque exercice, tout le monde prend ses décisions en même temps : prix, équipe, local, marketing, et la réponse aux événements de l'année.</p>
        <p style="margin:0">Le bilan tombe quand tout le monde a répondu. À la fin, le meilleur entrepreneur l'emporte.</p>
      </div>
      <div class="carte vide">Les règles détaillées arrivent avec la nouvelle version du jeu.</div>
    </main>
    <${Barre} actif="regles" />
  </div>`;
}
