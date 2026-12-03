// Profil : statistiques, succès, dernières parties, déconnexion.
import { useState } from "preact/hooks";
import { html, Avatar, Barre, Icone } from "../composants.js";
import { ListeParties } from "./liste-parties.js";
import { lireReglages, regler, jouer } from "../son.js";

function ReglagesSon() {
  const [r, setR] = useState(lireReglages);
  const changer = (nom, v) => { regler(nom, v); setR({ ...r, [nom]: v }); if (nom === "effets") jouer("choix"); };
  return html`<section class="rubrique" aria-labelledby="t-son"><h2 id="t-son" class="surtitre" style="color:var(--encre-2);margin:0">Son</h2>
    <div class="carte" style="display:flex;flex-direction:column;gap:6px">
      ${[["musique", "Musique"], ["effets", "Bruitages"]].map(([k, n]) => html`<label style="display:flex;align-items:center;gap:12px;font-weight:600">${n}<input type="range" min="0" max="1" step=".05" value=${r[k]} style="flex:1;accent-color:var(--nuit);height:32px" onInput=${(e) => changer(k, +e.target.value)} aria-label=${n} /></label>`)}
    </div></section>`;
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function Profil({ joueur, stats, deconnecter }) {
  const d = new Date(joueur.creeLe);
  const euros = (n) => n == null ? "–" : (Math.round(n / 100) / 10).toLocaleString("fr-FR") + " k€";
  return html`<div class="ecran">
    <header class="entete simple" style="padding-bottom:22px">
      <div class="haut" style="gap:16px;padding-top:24px">
        <${Avatar} joueur=${joueur} taille=${68} anneau=${true} />
        <div style="flex:1;min-width:0">
          <h1 class="titre-ecran" style="font-size:24px;overflow-wrap:anywhere">${joueur.pseudo}</h1>
          <div style="font-size:13px;color:var(--sur-nuit-2);margin-top:2px">Entrepreneur depuis ${MOIS[d.getMonth()]} ${d.getFullYear()}</div>
        </div>
      </div>
    </header>
    <main class="contenu">
      <div class="deux">
        <div class="carte stat"><div class="etiq">Parties jouées</div><div class="val">${stats.parties}</div></div>
        <div class="carte stat"><div class="etiq">Victoires</div><div class="val" style="color:var(--vert)">${stats.victoires}</div></div>
        <div class="carte stat"><div class="etiq">Meilleur score</div><div class="val">${euros(stats.meilleurScore)}</div></div>
        <div class="carte stat"><div class="etiq">Secteur préféré</div><div class="val petit">${stats.secteurPrefere || "–"}</div></div>
      </div>
      <${ReglagesSon} />
      <section class="rubrique" aria-labelledby="t-succes">
        <h2 id="t-succes" class="surtitre" style="color:var(--encre-2);margin:0">Succès · bientôt</h2>
        <div class="grille-succes">
          ${[1, 2, 3, 4].map(() => html`<div class="succes" role="img" aria-label="Succès à débloquer"><${Icone} nom="cadenas" /></div>`)}
        </div>
      </section>
      <section class="rubrique" aria-labelledby="t-dernieres">
        <h2 id="t-dernieres" class="surtitre" style="color:var(--encre-2);margin:0">Dernières parties</h2>
        <${ListeParties} quoi="terminees" vide="Tes parties terminées apparaîtront ici." />
      </section>
      <a class="btn btn-contour btn-large" href="#/regles" style="text-decoration:none">Les règles du jeu</a>
      <button class="btn btn-contour btn-large" type="button" onClick=${deconnecter} style="margin-top:4px"><${Icone} nom="sortie" taille=${20} />Se déconnecter</button>
    </main>
    <${Barre} actif="profil" />
  </div>`;
}
