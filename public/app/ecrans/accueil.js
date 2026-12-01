// Accueil : créer ou rejoindre une partie, parties en cours, statistiques.
import { html, Bandeau, Rue, Avatar, Barre, toast } from "../composants.js";

export function Accueil({ joueur, stats }) {
  const bientot = () => toast("Créer et rejoindre une partie arrivent à la prochaine étape.");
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
        <button class="btn btn-plein" type="button" onClick=${bientot}>Créer une partie</button>
        <button class="btn btn-contour" type="button" onClick=${bientot}>Rejoindre</button>
      </div>
      <section class="rubrique" aria-labelledby="t-en-cours">
        <h2 id="t-en-cours" class="surtitre" style="color:var(--encre-2);margin:0">Mes parties en cours</h2>
        <div class="carte vide">Aucune partie en cours.<br />Crée-en une, ou rejoins tes potes avec leur code.</div>
      </section>
      <div class="deux">
        <div class="carte stat"><div class="etiq">Parties jouées</div><div class="val">${stats.parties}</div></div>
        <div class="carte stat"><div class="etiq">Victoires</div><div class="val" style="color:var(--vert)">${stats.victoires}</div></div>
      </div>
    </main>
    <${Barre} actif="accueil" />
  </div>`;
}
