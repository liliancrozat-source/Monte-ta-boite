// Accueil : créer ou rejoindre une partie, parties en cours, statistiques.
import { html, Bandeau, Rue, Avatar, Barre } from "../composants.js";
import { ListeParties } from "./liste-parties.js";

export function Accueil({ joueur, stats }) {
  return html`<div class="ecran">
    <header class="entete grand">
      <${Bandeau} />
      <div class="haut">
        <div>
          <div class="bonjour">Salut ${joueur.pseudo}</div>
          <h1 class="logo">Monte ta <span>boîte</span></h1>
        </div>
        <a href="#/profil" aria-label="Mon profil" style="text-decoration:none"><${Avatar} joueur=${joueur} /></a>
      </div>
      <${Rue} />
    </header>
    <main class="contenu">
      <div class="deux">
        <a class="btn btn-plein" href="#/creer" style="text-decoration:none">Créer une partie</a>
        <a class="btn btn-contour" href="#/rejoindre" style="text-decoration:none">Rejoindre</a>
      </div>
      <section class="rubrique" aria-labelledby="t-en-cours">
        <h2 id="t-en-cours" class="surtitre" style="color:var(--encre-2);margin:0">Mes parties en cours</h2>
        <${ListeParties} quoi="actives" vide=${html`Aucune partie en cours.<br />Crée-en une, ou rejoins tes potes avec leur code. Seul ? Ajoute des bots.`} />
      </section>
      <div class="deux">
        <div class="carte stat"><div class="etiq">Parties jouées</div><div class="val">${stats.parties}</div></div>
        <div class="carte stat"><div class="etiq">Victoires</div><div class="val" style="color:var(--vert)">${stats.victoires}</div></div>
      </div>
    </main>
    <${Barre} actif="accueil" />
  </div>`;
}
