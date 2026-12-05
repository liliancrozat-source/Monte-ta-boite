// Profil : ta vitrine, ta ligue, tes statistiques, tes dernières parties, et les réglages (photo, couleur, pseudo, son).
import { useState, useEffect, useRef } from "preact/hooks";
import { html, Squelette, Avatar, Barre, toast, COULEURS } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { lireReglages, regler, jouer } from "../son.js";
import { RueAccueil, Glyphe, murDe } from "./vitrine.js";
import { Blason, ligueDe } from "./social.js";
import { NOMS_SECTEURS } from "./jeu.js";
import { SectionSucces } from "./succes.js";
import { FeuilleAvis } from "./avis.js";
import { etatNotifs, activerNotifs, couperNotifs } from "../notifs.js";
import { lireTheme, choisirTheme } from "../theme.js";

function LigneApparence() {
  const [t, setT] = useState(lireTheme);
  const choisir = (x) => { setT(x); setTimeout(() => choisirTheme(x), 0); };
  return html`<div class="ligne-reglage"><b style="flex:1">Apparence</b>
    <div class="choix-theme" role="radiogroup" aria-label="Apparence">${[["clair", "Clair"], ["sombre", "Sombre"], ["auto", "Auto"]].map(([k, n]) => html`<button type="button" role="radio" aria-checked=${t === k} onClick=${() => choisir(k)}>${n}</button>`)}</div></div>`;
}

const TXT_NOTIFS = { ok: "Activées", off: "Désactivées", refusees: "Bloquées dans les réglages du téléphone", installer: "Ajoute d'abord l'appli à ton écran d'accueil", impossible: "Pas disponibles sur ce navigateur" };
function LigneNotifs() {
  const [e, setE] = useState(null);
  useEffect(() => { etatNotifs().then(setE); }, []);
  if (!e) return null;
  const basculer = async () => {
    try { if (e === "ok") { await couperNotifs(); toast("Notifications coupées"); } else { await activerNotifs(); toast("Notifications activées"); } }
    catch (err) { toast(err.message); }
    setE(await etatNotifs());
  };
  return html`<div class="ligne-reglage"><div style="flex:1"><b>Notifications</b><span class="aide-petite" style="display:block">Demande d'ami, partie qui commence. ${TXT_NOTIFS[e]}.</span></div>
    ${(e === "ok" || e === "off") && html`<button type="button" class=${"mini" + (e === "ok" ? "" : " ok")} onClick=${basculer}>${e === "ok" ? "Couper" : "Activer"}</button>`}</div>`;
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const montant = (n) => Math.abs(n) >= 1e6 ? (Math.round(n / 1e4) / 100).toLocaleString("fr-FR") + " M€" : Math.round(n).toLocaleString("fr-FR") + " €";
const ilYa = (d) => { const j = Math.floor((Date.now() - new Date(d)) / 864e5); return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : "il y a " + j + " j"; };

// Recadre la photo en carré et la réduit à 256 px, en JPEG : quelques dizaines de ko
function reduirePhoto(fichier) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => {
      const c = Math.min(img.naturalWidth, img.naturalHeight), t = 256, cv = document.createElement("canvas");
      cv.width = t; cv.height = t;
      cv.getContext("2d").drawImage(img, (img.naturalWidth - c) / 2, (img.naturalHeight - c) / 2, c, c, 0, 0, t, t);
      URL.revokeObjectURL(url);
      ok(cv.toDataURL("image/jpeg", .85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("Cette image ne peut pas être lue. Essaie avec une autre photo.")); };
    img.src = url;
  });
}

function FeuilleReglages({ joueur, majJoueur, deconnecter, fermer, avis }) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => { api("/avis").then((r) => setAdmin(!!r.admin)).catch(() => {}); }, []);
  const [son, setSon] = useState(lireReglages);
  const [pseudo, setPseudo] = useState(joueur.pseudo);
  const [editPseudo, setEditPseudo] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const fichier = useRef(null);
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const changerSon = (nom, v) => { regler(nom, v); setSon({ ...son, [nom]: v }); if (nom === "effets") jouer("choix"); };
  async function couleur(c) { try { await api("/moi/couleur", { couleur: c }); majJoueur({ couleur: c }); } catch (e) { toast(e.message); } }
  async function photo(e) {
    const f = e.currentTarget.files[0]; e.currentTarget.value = ""; if (!f) return;
    setEnvoi(true);
    try { const data = await reduirePhoto(f); const r = await api("/moi/photo", { data }); majJoueur({ photoV: r.photoV }); toast("Photo mise à jour"); }
    catch (err) { toast(err.message); }
    setEnvoi(false);
  }
  async function retirerPhoto() { try { await api("/moi/photo", null, "DELETE"); majJoueur({ photoV: 0 }); } catch (e) { toast(e.message); } }
  async function validerPseudo(e) {
    e.preventDefault();
    try { const r = await api("/moi/pseudo", { pseudo }); majJoueur({ pseudo: r.pseudo }); setEditPseudo(false); toast("Pseudo changé"); } catch (err) { toast(err.message); }
  }
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Réglages"><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>Réglages</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <div class="etiq">TON AVATAR</div>
      <div class="avatar-choix">
        <${Avatar} joueur=${joueur} taille=${64} />
        <div style="display:flex;flex-direction:column;gap:8px;flex:1">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="mini ok" disabled=${envoi} onClick=${() => fichier.current.click()}>${envoi ? "Envoi…" : joueur.photoV ? "Changer la photo" : "Mettre une photo"}</button>
            ${joueur.photoV ? html`<button type="button" class="mini" onClick=${retirerPhoto}>Retirer</button>` : null}
          </div>
          <input ref=${fichier} type="file" accept="image/*" hidden onChange=${photo} />
          <span class="aide-petite">Visible par tes amis et dans tes parties. ${joueur.photoV ? "" : "Sinon, choisis une couleur :"}</span>
        </div>
      </div>
      ${!joueur.photoV && html`<div class="couleurs">${COULEURS.map((c, i) => html`<button type="button" class="pastille-couleur" aria-label=${"Couleur " + (i + 1)} aria-pressed=${joueur.couleur === i} style=${"background:" + c} onClick=${() => couleur(i)}></button>`)}</div>`}
      <div class="ligne-reglage"><div style="flex:1"><b>Pseudo</b></div>
        ${editPseudo ? html`<form onSubmit=${validerPseudo} style="display:flex;gap:6px"><input class="champ-pseudo" value=${pseudo} maxlength="16" onInput=${(e) => setPseudo(e.currentTarget.value)} aria-label="Nouveau pseudo" /><button type="submit" class="mini ok">OK</button></form>`
          : html`<span><b>${joueur.pseudo}</b> <button type="button" class="lien-mod" onClick=${() => setEditPseudo(true)}>Modifier</button></span>`}</div>
      <${LigneApparence} />
      <div class="etiq" style="margin-top:6px">SON</div>
      ${[["musique", "Musique"], ["effets", "Effets sonores"]].map(([k, n]) => html`<label class="ligne-reglage"><b style="flex:1">${n}</b><input type="range" min="0" max="1" step=".05" value=${son[k]} onInput=${(e) => changerSon(k, +e.target.value)} aria-label=${n} /></label>`)}
      <div class="etiq" style="margin-top:6px">NOTIFICATIONS</div>
      <${LigneNotifs} />
      <div class="etiq" style="margin-top:6px">AUTRE</div>
      <button type="button" class="ligne-reglage lien" onClick=${avis}><b style="flex:1;text-align:left">Donner mon avis ou signaler un bug</b><span aria-hidden="true">›</span></button>
      ${admin && html`<a class="ligne-reglage lien" href="#/stats"><b style="flex:1">Tableau de bord (admin)</b><span aria-hidden="true">›</span></a>
        <a class="ligne-reglage lien" href="#/avis"><b style="flex:1">Avis reçus (admin)</b><span aria-hidden="true">›</span></a>`}
      <a class="ligne-reglage lien" href="#/regles"><b style="flex:1">Les règles du jeu</b><span aria-hidden="true">›</span></a>
      <button type="button" class="btn btn-contour btn-large deco" onClick=${deconnecter}>Se déconnecter</button>
      <p class="aide-petite version">Version 65 · bêta 3 rapide (test) · écran ${innerWidth} × ${innerHeight}${getComputedStyle(document.documentElement).getPropertyValue("--manque").trim() !== "0px" ? " · corrigé de " + getComputedStyle(document.documentElement).getPropertyValue("--manque").trim() : ""}</p>
    </div>`;
}

export function Profil({ joueur, deconnecter, majJoueur }) {
  const [d, setD] = useState(() => enCache("profil"));
  const [reglages, setReglages] = useState(false);
  const [avis, setAvis] = useState(false);
  useEffect(() => { api("/moi/profil").then((r) => setD(mettreEnCache("profil", r))).catch((e) => toast(e.message)); }, []);
  const cree = new Date(joueur.creeLe);
  const vitrine = d && d.dernieres[0] && d.dernieres[0].secteur ? { secteur: d.dernieres[0].secteur, enseigne: d.dernieres[0].enseigne, gamme: "milieu" } : null;
  const taux = d && d.classees ? Math.round(100 * d.victoiresClassees / d.classees) : null;
  return html`<div class="ecran profil2">
    <div class="scene"><${RueAccueil} vitrine=${vitrine} hauteur=${200} /></div>
    <main class="panneau">
      <div class="profil-tete">
        <span class="grand-avatar"><${Avatar} joueur=${joueur} taille=${78} /></span>
        <div class="nom"><h1>${joueur.pseudo}</h1><span>Joue depuis ${MOIS[cree.getMonth()]} ${cree.getFullYear()}</span></div>
        <button type="button" class="btn-amis" onClick=${() => setReglages(true)}>⚙ Réglages</button>
      </div>
      ${d ? html`
        <a class="ligue-profil" href="#/classement"><${Blason} elo=${d.elo} taille=${40} />
          <div style="flex:1"><small>LIGUE ${ligueDe(d.elo).nom.toUpperCase()}</small><b>${d.elo.toLocaleString("fr-FR")} <span>elo</span></b></div>
          <div class="droite">${d.classees} partie${d.classees > 1 ? "s" : ""} classée${d.classees > 1 ? "s" : ""}<b>${d.rangMondial ? "#" + d.rangMondial + " mondial" : "pas encore classé"}</b></div></a>
        <div class="tuiles3">
          <div><small>PARTIES</small><b>${d.parties}</b><span>toutes confondues</span></div>
          <div><small>VICTOIRES</small><b style="color:var(--vert)">${d.victoiresClassees}</b><span>${taux === null ? "en classé" : taux + " % en classé"}</span></div>
          <div><small>ÉTOILES</small><b style="color:#B07A00">${d.etoiles}</b><span>campagne</span></div>
        </div>
        <div class="tuiles2">
          <div class="t-fetiche">${d.fetiche ? html`<svg width="34" height="34" viewBox="-17 -17 34 34" aria-hidden="true"><rect x="-17" y="-17" width="34" height="34" rx="9" fill=${murDe(d.fetiche.secteur)} /><${Glyphe} s=${d.fetiche.secteur} e=${.75} /></svg>` : null}
            <div><small>SECTEUR FÉTICHE</small><b>${d.fetiche ? (NOMS_SECTEURS[d.fetiche.secteur] || d.fetiche.secteur) + " · " + d.fetiche.n + " partie" + (d.fetiche.n > 1 ? "s" : "") : "–"}</b></div></div>
          <div><small>MEILLEURE PARTIE</small><b>${d.meilleure ? montant(d.meilleure.tresoNette) + " de trésorerie" : "–"}</b>${d.meilleure && html`<span>${[d.meilleure.enseigne, d.meilleure.lieu].filter(Boolean).join(" · ")}</span>`}</div>
        </div>
        <${SectionSucces} />
        <div class="titre-section"><span class="etiq">DERNIÈRES PARTIES</span><a href="#/parties">Tout voir</a></div>
        ${d.dernieres.length ? d.dernieres.map((x) => html`<a class="partie-profil" href=${"#/partie/" + x.code}>
          <span class="rang" style=${"background:" + ({ 1: "#E0A526", 2: "#9AA3AE", 3: "#C98B5A" }[x.rang] || "#E8DED0")}>${x.rang}</span>
          <div style="flex:1;min-width:0"><b>${x.enseigne || "Partie " + x.code}${x.classe ? " · classée" : ""}</b><span>${[x.lieu, x.duree + " années", ilYa(x.finiLe)].filter(Boolean).join(" · ")}</span></div>
          <b class=${x.elo > 0 ? "pos" : x.elo < 0 ? "neg" : ""}>${x.elo != null ? (x.elo > 0 ? "+" : "") + x.elo + " elo" : x.rang + (x.rang === 1 ? "er" : "e") + " sur " + x.nb}</b></a>`)
          : html`<div class="carte vide">Tes parties terminées apparaîtront ici.</div>`}`
      : html`<${Squelette} n=${3} haut=${74} />`}
    </main>
    ${reglages && html`<${FeuilleReglages} joueur=${joueur} majJoueur=${majJoueur} deconnecter=${deconnecter} fermer=${() => setReglages(false)} avis=${() => { setReglages(false); setAvis(true); }} />`}
    ${avis && html`<${FeuilleAvis} fermer=${() => setAvis(false)} />`}
    <${Barre} actif="profil" />
  </div>`;
}
