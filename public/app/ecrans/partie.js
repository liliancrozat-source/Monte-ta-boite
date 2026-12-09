// Une partie : invitation (si on n'en fait pas encore partie), salle d'attente en direct, puis la partie.
import { useState, useEffect } from "preact/hooks";
import { html, EnteteSimple, Icone, Avatar, toast } from "../composants.js";
import { api } from "../api.js";
import { suivrePartie, estConnecte, surConnexion } from "../temps-reel.js";
import { Jeu } from "./jeu.js";
import { ChoixAmis } from "./social.js";

// Inviter des amis depuis la salle d'attente : ils voient l'invitation en haut de leur onglet Jouer
function FeuilleInviter({ code, fermer }) {
  const [choisis, setChoisis] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  async function envoyer() {
    setEnvoi(true);
    try { await api("/parties/" + code + "/inviter", { invites: choisis }); toast(choisis.length > 1 ? "Invitations envoyées" : "Invitation envoyée"); fermer(); }
    catch (e) { toast(e.message); setEnvoi(false); }
  }
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Inviter mes amis"><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Inviter mes amis</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <${ChoixAmis} choisis=${choisis} setChoisis=${setChoisis} />
      <button type="button" class="btn btn-plein btn-large" disabled=${!choisis.length || envoi} onClick=${envoyer}>Envoyer ${choisis.length > 1 ? "les invitations" : "l'invitation"}</button>
    </div>`;
}

const NOM_DUREE = { rapide: "Partie rapide", normale: "Partie normale", longue: "Partie longue" };

function LigneJoueur({ p, hote, peutRetirer, retirer }) {
  return html`<div class="carte joueur">
    ${p.bot
      ? html`<span class="avatar bot" aria-hidden="true"><${Icone} nom="bot" taille=${22} /></span>`
      : html`<${Avatar} joueur=${p} taille=${40} />`}
    <div style="flex:1;min-width:0">
      <b>${p.pseudo}${p.moi ? " (toi)" : ""}</b>
      <div class="sous">${p.bot ? "Bot" : p.joueurId === hote ? "Hôte" : "Joueur"}</div>
    </div>
    ${peutRetirer && html`<button type="button" class="retirer" aria-label=${"Retirer " + p.pseudo} onClick=${() => retirer(p.place)}><${Icone} nom="croix" taille=${18} /></button>`}
  </div>`;
}

export function Partie({ code, joueur }) {
  const [v, setV] = useState(null);
  const [erreur, setErreur] = useState("");
  const [connecte, setConnecte] = useState(true);
  const [occupe, setOccupe] = useState(false);
  const [inviter, setInviter] = useState(false);

  useEffect(() => {
    setV(null); setErreur("");
    // première version par l'API (rapide et fiable), puis les mises à jour en direct
    api("/parties/" + code).then((r) => setV(r.partie)).catch((e) => setErreur(e.message));
    const arreter = suivrePartie(code, setV);
    const off = surConnexion(setConnecte);
    const t = setTimeout(() => setConnecte(estConnecte()), 4000);
    return () => { arreter(); off(); clearTimeout(t); };
  }, [code]);

  async function agir(chemin, donnees, apres) {
    setOccupe(true);
    try { const r = await api("/parties/" + code + chemin, donnees || {}); if (r.partie) setV(r.partie); if (apres) apres(); }
    catch (e) { toast(e.message); }
    setOccupe(false);
  }
  async function partager() {
    const url = location.origin + "/#/partie/" + code;
    const texte = joueur.pseudo + " t'invite à une partie de Monte ta boîte. Code : " + code;
    if (navigator.share) { try { await navigator.share({ title: "Monte ta boîte", text: texte, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(texte + "\n" + url); toast("Lien copié : colle-le à tes potes."); }
    catch (e) { toast("Le code de la partie : " + code); }
  }

  if (erreur && !v) return html`<div class="ecran"><${EnteteSimple} surtitre="Partie" titre=${code} retour="#/accueil" />
    <main class="contenu"><div class="carte vide">${erreur}</div><a class="btn btn-contour btn-large" href="#/accueil">Retour à l'accueil</a></main></div>`;
  if (!v) return html`<div class="ecran"><${EnteteSimple} surtitre="Partie" titre=${code} retour="#/accueil" /><main class="contenu"><div class="carte vide">Chargement…</div></main></div>`;

  const estHote = v.hote === joueur.id;
  const hotePseudo = (v.participants.find((p) => p.joueurId === v.hote) || {}).pseudo || "l'hôte";
  const max = v.reglages.maxJoueurs, n = v.participants.length;
  const bandeauReseau = !connecte && html`<div class="reseau" role="status">Connexion perdue, reconnexion…</div>`;

  // ---------- Pas encore dans la partie : l'invitation ----------
  if (!v.jeSuisDedans) {
    const ouverte = v.etat === "attente" && n < max;
    return html`<div class="ecran">
      <${EnteteSimple} surtitre="Invitation" titre=${"Partie de " + hotePseudo} retour="#/accueil" />
      <main class="contenu">
        <div class="carte" style="text-align:center">
          <div style="font-size:15px">${ouverte ? html`<b>${hotePseudo}</b> t'invite à une ${NOM_DUREE[v.reglages.duree].toLowerCase()} de ${v.reglages.exercices} exercices.` : v.etat === "attente" ? "Cette partie est complète." : "Cette partie a déjà commencé, ou elle est terminée."}</div>
        </div>
        <section class="rubrique"><h2 class="surtitre" style="color:var(--encre-2);margin:0">Joueurs · ${n} sur ${max}</h2>
          ${v.participants.map((p) => html`<${LigneJoueur} p=${p} hote=${v.hote} />`)}</section>
      </main>
      <div class="pied">${ouverte
        ? html`<button class="btn btn-plein btn-large" type="button" disabled=${occupe} onClick=${() => agir("/rejoindre")}>Rejoindre la partie</button>`
        : html`<a class="btn btn-contour btn-large" href="#/accueil">Retour à l'accueil</a>`}</div>
    </div>`;
  }

  // ---------- La partie a commencé ----------
  if (v.etat !== "attente" && v.jeu) return html`${bandeauReseau}<${Jeu} code=${code} partie=${v} joueur=${joueur} />`;
  if (v.etat !== "attente") {
    return html`<div class="ecran">
      ${bandeauReseau}
      <${EnteteSimple} surtitre=${NOM_DUREE[v.reglages.duree] + " · " + v.reglages.exercices + " exercices"} titre="La partie commence !" retour="#/accueil" />
      <main class="contenu">
        <div class="carte nuit" style="text-align:center;padding:22px 16px">
          <div class="surtitre" style="color:var(--or)">Partie introuvable</div>
          <p style="margin:10px 0 0;font-size:15px">Cette partie vient d'une ancienne version du jeu, ou son lancement a été interrompu : elle ne peut pas être reprise. Elle va disparaître de tes parties.</p>
        </div>
        <section class="rubrique"><h2 class="surtitre" style="color:var(--encre-2);margin:0">Joueurs</h2>
          ${v.participants.map((p) => html`<${LigneJoueur} p=${p} hote=${v.hote} />`)}</section>
      </main>
    </div>`;
  }

  // ---------- Salle d'attente ----------
  
  const libres = Array.from({ length: Math.max(0, max - n) });
  return html`<div class="ecran">
    ${bandeauReseau}
    <header class="entete simple" style="padding-bottom:24px">
      <div class="haut">
        <a class="icone-btn" href="#/accueil" aria-label="Retour"><${Icone} nom="retour" taille=${20} /></a>
        <div style="flex:1;min-width:0"><div class="surtitre">Salle d'attente</div>
          <h1 class="titre-ecran">${NOM_DUREE[v.reglages.duree]} · ${v.reglages.exercices} exercices</h1></div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:18px">
        <div style="font-size:13px;color:var(--sur-nuit-2)">Code de la partie</div>
        <div class="code-lettres" aria-label=${"Code " + code.split("").join(" ")}>${code.split("").map((l) => html`<span aria-hidden="true">${l}</span>`)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button type="button" class="btn btn-or" style="padding:0 16px" onClick=${() => setInviter(true)}>Inviter mes amis</button>
          <button type="button" class="btn btn-contour" style="padding:0 16px" onClick=${partager}><${Icone} nom="partager" taille=${18} />Partager le code</button></div>
        ${v.reglages.classe && html`<span class="badge-classe">Partie classée</span>`}
      </div>
    </header>
    <main class="contenu">
      <section class="rubrique" aria-label="Joueurs">
        <h2 class="surtitre" style="color:var(--encre-2);margin:0">Joueurs · ${n} sur ${max}</h2>
        ${v.participants.map((p) => html`<${LigneJoueur} p=${p} hote=${v.hote} peutRetirer=${estHote && p.bot} retirer=${(place) => agir("/bots/retirer", { place })} />`)}
        ${libres.map((_, i) => estHote && i === 0 && !v.reglages.classe
          ? html`<button type="button" class="place-libre ajout" disabled=${occupe} onClick=${() => agir("/bots")}><${Icone} nom="bot" taille=${20} />Ajouter un bot</button>`
          : html`<div class="place-libre">Place libre</div>`)}
      </section>
      ${v.reglages.coups || v.reglages.victoireSurprise ? html`<p class="aide-petite" style="text-align:center">Options : ${[v.reglages.coups && "coups en douce", v.reglages.victoireSurprise && "victoire surprise"].filter(Boolean).join(", ")}</p>` : null}
    </main>
    <div class="pied" style="display:flex;flex-direction:column;gap:8px">
      ${estHote
        ? html`<button class="btn btn-plein btn-large" type="button" disabled=${occupe || n < 2} onClick=${() => agir("/lancer")}>Lancer la partie</button>
               <div class="aide-petite" style="text-align:center">${n < 2 ? (v.reglages.classe ? "Une partie classée se joue à au moins 2 vrais joueurs : invite un ami." : "Il faut au moins 2 joueurs : invite un ami ou ajoute un bot.") : "Tout le monde est là ? C'est toi qui lances."}</div>`
        : html`<div class="carte" style="text-align:center;font-size:14px">En attente du lancement par <b>${hotePseudo}</b>…</div>`}
      <button type="button" class="lien-discret" disabled=${occupe} onClick=${() => agir("/quitter", {}, () => { location.hash = "#/accueil"; })}>Quitter la partie</button>
    </div>
    ${inviter && html`<${FeuilleInviter} code=${code} fermer=${() => setInviter(false)} />`}
  </div>`;
}
