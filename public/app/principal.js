// Point d'entrée de l'appli : session, navigation entre écrans, installation sur le téléphone.
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";
import { html, Toast, toast } from "./composants.js";
import { api, viderCache } from "./api.js";
import { VERSION } from "./version.js";
import { Connexion } from "./ecrans/connexion.js";
import { Accueil } from "./ecrans/accueil.js";
import { Profil } from "./ecrans/profil.js";
import { Parties, Regles } from "./ecrans/autres.js";
import { Campagne } from "./ecrans/campagne.js";
import { PageDefi } from "./ecrans/defi.js";
import { Classement, AjoutParLien } from "./ecrans/social.js";
import { Creer } from "./ecrans/creer.js";
import { Rejoindre } from "./ecrans/rejoindre.js";
import { Partie } from "./ecrans/partie.js";
import { couper, presence, surEvenement } from "./temps-reel.js";
import { appliquerTheme, themeDuCompte } from "./theme.js";
// l'apparence du dernier compte connecté sur cet appareil, dès le premier affichage (évite un flash clair)
try { themeDuCompte(localStorage.getItem("mtb-dernier-compte")); } catch (e) { appliquerTheme(); }
import { etatNotifs, activerNotifs, rafraichirAbonnement } from "./notifs.js";
import { ListeAvis } from "./ecrans/avis.js";
import { Stats } from "./ecrans/stats.js";
import { ProfilJoueur } from "./ecrans/joueur.js";
import { jouer, changerAmbiance } from "./son.js";

// Petit bruit à chaque toucher de bouton
addEventListener("click", (e) => {
  const t = e.target.closest("button, a.btn");
  if (!t || t.disabled) return;
  jouer(t.closest(".j-choix, .choix, .j-opt, .j-local, .j-tri, .j-rang") ? "choix" : "clic");
}, true);

// Route lue dans l'adresse : #/accueil, #/partie/ABCD…
const ONGLETS_SWIPE = ["accueil", "campagne", "classement", "profil"];
// index de l'onglet du menu affiché, ou -1 ailleurs (partie, fiche de niveau, profil d'un joueur…)
const indexOnglet = (r) => r.arg ? -1 : ONGLETS_SWIPE.indexOf(r.nom);
// Glisser vers le côté dans un onglet du menu passe à l'onglet voisin : l'écran suit le doigt, puis sort, et le voisin entre.
// Ignoré : feuille ouverte, champ de saisie, zone qui défile déjà sur le côté, départ au bord de l'écran, geste surtout vertical.
let swipeEnCours = false;
function activerSwipe() {
  let d = null;
  const defileCote = (el) => { for (; el && el !== document.body; el = el.parentElement) { const o = getComputedStyle(el).overflowX; if ((o === "auto" || o === "scroll") && el.scrollWidth > el.clientWidth + 2) return true; } return false; };
  const pages = () => [...document.querySelectorAll(".ecran > :not(.barre)")];
  const poser = (x, anim) => pages().forEach((el) => { el.style.transition = anim ? `transform ${anim}ms cubic-bezier(.25,.8,.3,1)` : "none"; el.style.transform = x ? `translateX(${x}px)` : ""; });
  addEventListener("touchstart", (e) => {
    d = null;
    if (swipeEnCours || e.touches.length !== 1 || indexOnglet(lireRoute()) < 0) return;
    const t = e.touches[0], el = e.target;
    if (t.clientX < 24 || t.clientX > innerWidth - 24) return;
    if (document.querySelector(".feuille, .voile, [role=dialog]:not(.bulle-install)")) return;
    if (el.closest && el.closest("input, textarea, select, .barre")) return;
    if (defileCote(el)) return;
    d = { x: t.clientX, y: t.clientY, t: Date.now(), sens: null, dx: 0, vx: 0, lt: Date.now(), lx: t.clientX };
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!d) return; const t = e.touches[0], dx = t.clientX - d.x, dy = t.clientY - d.y;
    if (!d.sens) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; d.sens = Math.abs(dx) > Math.abs(dy) * 1.3 ? "h" : "v"; }
    if (d.sens !== "h") { d = null; return; }
    e.preventDefault();
    const i = indexOnglet(lireRoute()), bout = (dx > 0 && i === 0) || (dx < 0 && i === ONGLETS_SWIPE.length - 1);
    const now = Date.now(); d.vx = (t.clientX - d.lx) / Math.max(1, now - d.lt); d.lx = t.clientX; d.lt = now;
    d.dx = bout ? dx * .25 : dx; poser(d.dx);
  }, { passive: false });
  const finir = () => {
    if (!d) return; const x = d; d = null;
    if (x.sens !== "h") return;
    const i = indexOnglet(lireRoute()), j = i + (x.dx < 0 ? 1 : -1);
    const assez = Math.abs(x.dx) > innerWidth * .28 || (Math.abs(x.dx) > 40 && Math.abs(x.vx) > .45 && Math.sign(x.vx) === Math.sign(x.dx));
    if (!assez || j < 0 || j >= ONGLETS_SWIPE.length) { poser(0, 220); setTimeout(() => poser(0), 240); return; }
    swipeEnCours = true;
    poser(x.dx < 0 ? -innerWidth : innerWidth, 170);
    setTimeout(() => { glisser.plein = true; location.hash = "#/" + ONGLETS_SWIPE[j]; setTimeout(() => { swipeEnCours = false; }, 320); }, 160);
  };
  addEventListener("touchend", finir, { passive: true });
  addEventListener("touchcancel", () => { if (d && d.sens === "h") poser(0, 200); d = null; }, { passive: true });
}
// petite entrée glissée quand on passe d'un onglet du menu à un autre (swipe ou barre du bas)
function glisser(avant, apres) {
  const i = indexOnglet(avant), j = indexOnglet(apres);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // d'un onglet vers un écran à part (une partie, la fiche d'un joueur…) : il monte un peu ; au retour, l'onglet revient en fondu
  if ((i < 0) !== (j < 0) && avant.nom + avant.arg !== apres.nom + apres.arg) {
    const b = document.body; b.classList.remove("pousse", "revient"); void b.offsetWidth; b.classList.add(j < 0 ? "pousse" : "revient");
    clearTimeout(glisser.p); glisser.p = setTimeout(() => b.classList.remove("pousse", "revient"), 400); return;
  }
  if (i < 0 || j < 0 || i === j) return;
  const b = document.body, plein = glisser.plein; glisser.plein = false; b.classList.remove("glisse-g", "glisse-d", "plein"); void b.offsetWidth;
  b.classList.add(j > i ? "glisse-d" : "glisse-g"); if (plein) b.classList.add("plein"); clearTimeout(glisser.m); glisser.m = setTimeout(() => b.classList.remove("glisse-g", "glisse-d", "plein"), 420);
}
const lireRoute = () => { const [nom, arg] = location.hash.replace(/^#\/?/, "").split("/"); return { nom: nom || "accueil", arg: arg || "" }; };
// Un lien d'invitation ouvert sans être connecté : on y retourne après la connexion.
const routeVoulue = location.hash;
const STATS_VIDES = { parties: 0, victoires: 0, meilleurScore: null, secteurPrefere: null };

// Écran d'attente : le serveur gratuit s'endort et met jusqu'à une minute à se réveiller.
function Attente({ lent, erreur, reessayer }) {
  return html`<div class="ecran" style="background:var(--nuit);color:var(--sur-nuit);justify-content:center;align-items:center;text-align:center;padding:24px">
    <h1 class="logo" style="font-size:40px">Monte ta <span>boîte</span></h1>
    <p style="color:var(--sur-nuit-2);max-width:30ch;margin:18px auto 0;min-height:3em" role="status">
      ${erreur ? erreur : lent ? "Le serveur se réveille, ça peut prendre jusqu'à une minute…" : ""}
    </p>
    ${erreur && html`<button class="btn btn-or" type="button" onClick=${reessayer} style="margin-top:12px">Réessayer</button>`}
  </div>`;
}

function Appli() {
  const [route, setRoute] = useState(lireRoute());
  const [session, setSession] = useState({ etat: "chargement" });

  const [lent, setLent] = useState(false);

  async function charger() {
    setSession({ etat: "chargement" }); setLent(false);
    const minuteur = setTimeout(() => setLent(true), 2500);
    try {
      const r = await api("/moi");
      setSession({ etat: "connecte", joueur: r.joueur, stats: r.stats });
    } catch (e) {
      if (e.statut === 401) setSession({ etat: "deconnecte" });
      else setSession({ etat: "erreur", message: e.message });
    }
    clearTimeout(minuteur);
  }
  useEffect(() => {
    charger();
    let avant = lireRoute();
    // une seule musique pour tous les onglets du menu, sans coupure en passant de l'un à l'autre ; en partie, c'est la partie qui choisit
    const musique = (r) => { if (r.nom !== "partie") changerAmbiance("menu"); };
    musique(avant);
    const surHash = () => { const r = lireRoute(); glisser(avant, r); avant = r; musique(r); setRoute(r); window.scrollTo(0, 0); };
    activerSwipe();
    addEventListener("hashchange", surHash);
    return () => removeEventListener("hashchange", surHash);
  }, []);

  // connecté : l'appli signale sa présence (pas de notification si tu l'as sous les yeux) et rattache ce téléphone au compte
  useEffect(() => { if (session.etat === "connecte") { presence(); rafraichirAbonnement(); } }, [session.etat, session.joueur && session.joueur.id]);
  // une invitation reçue ailleurs que sur l'accueil : un petit message pour aller la voir
  useEffect(() => {
    if (session.etat !== "connecte") return;
    return surEvenement("invitation", () => { if (!/^#\/(accueil)?$/.test(location.hash || "#/")) toast("📨 Nouvelle invitation : va sur l'accueil pour la rejoindre"); });
  }, [session.etat, session.joueur && session.joueur.id]);
  // apparence : celle du compte connecté ; écran de connexion et nouveaux comptes en clair
  useEffect(() => {
    const id = session.etat === "connecte" && session.joueur ? String(session.joueur.id) : null;
    try { if (id) localStorage.setItem("mtb-dernier-compte", id); else if (session.etat !== "chargement") localStorage.removeItem("mtb-dernier-compte"); } catch (e) {}
    if (session.etat !== "chargement") themeDuCompte(id);
  }, [session.etat, session.joueur && session.joueur.id]);

  async function deconnecter() {
    try { await api("/deconnexion", {}); } catch (e) { toast(e.message); return; }
    couper();
    viderCache();
    setSession({ etat: "deconnecte" });
    location.hash = "#/accueil";
  }

  if (session.etat === "chargement") return html`<${Attente} lent=${lent} />`;
  if (session.etat === "erreur") return html`<${Attente} erreur=${session.message} reessayer=${charger} />`;
  if (session.etat === "deconnecte")
    return html`<${Connexion} connecte=${(joueur) => { viderCache(); setSession({ etat: "connecte", joueur, stats: STATS_VIDES }); location.hash = /^#\/(partie|ami)\//.test(routeVoulue) ? routeVoulue : "#/accueil"; }} />`;

  const majJoueur = (x) => setSession((s) => ({ ...s, joueur: { ...s.joueur, ...x } }));
  const p = { joueur: session.joueur, stats: session.stats || STATS_VIDES, deconnecter, majJoueur };
  const r = route.nom;
  const ecran = r === "profil" ? html`<${Profil} ...${p} />`
    : r === "parties" ? html`<${Parties} ...${p} />`
    : r === "regles" ? html`<${Regles} ...${p} />`
    : r === "campagne" ? html`<${Campagne} ...${p} arg=${route.arg} key=${route.arg || ""} />`
    : r === "classement" ? html`<${Classement} ...${p} />`
    : r === "defi" ? html`<${PageDefi} ...${p} />`
    : r === "creer" ? html`<${Creer} ...${p} arg=${route.arg} key=${route.arg} />`
    : r === "ami" ? html`<${AjoutParLien} ...${p} arg=${route.arg} />`
    : r === "rejoindre" ? html`<${Rejoindre} ...${p} />`
    : r === "avis" ? html`<${ListeAvis} />`
    : r === "stats" ? html`<${Stats} />`
    : r === "joueur" ? html`<${ProfilJoueur} ...${p} arg=${route.arg} key=${route.arg} />`
    : r === "partie" && route.arg ? html`<${Partie} ...${p} code=${route.arg.toUpperCase()} key=${route.arg} />`
    : html`<${Accueil} ...${p} />`;
  return html`${ecran}${r === "accueil" && html`<${BulleInstall} /><${BulleNotifs} />`}<${Toast} />`;
}

// ---------- Installation sur l'écran d'accueil ----------
const installee = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let invite = null; // proposition d'installation d'Android
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invite = e; dispatchEvent(new Event("mtb-installable")); });

function BulleInstall() {
  const vu = () => { try { return localStorage.getItem("mtb-bulle-install") === "1"; } catch (e) { return false; } };
  const premiere = () => { try { return localStorage.getItem("mtb-1re-partie") === "1"; } catch (e) { return false; } };
  // proposée seulement après une première partie finie : à la toute première visite, place au tuto
  const [ouverte, setOuverte] = useState(!installee() && iOS && !vu() && premiere());
  useEffect(() => {
    const f = () => { if (!installee() && !vu() && premiere()) setOuverte(true); };
    addEventListener("mtb-installable", f);
    if (invite) f();
    return () => removeEventListener("mtb-installable", f);
  }, []);
  if (!ouverte) return null;
  const fermer = () => { setOuverte(false); try { localStorage.setItem("mtb-bulle-install", "1"); } catch (e) {} };
  const installer = async () => { if (!invite) return; invite.prompt(); await invite.userChoice; invite = null; fermer(); };
  return html`<div class="bulle-install" role="dialog" aria-label="Installer l'appli">
    <div style="flex:1">
      ${iOS
        ? html`Installe l'appli : touche <b>Partager</b> en bas de Safari, puis <b>Sur l'écran d'accueil</b>.`
        : html`<div>Installe l'appli sur ton téléphone pour l'ouvrir comme une vraie appli.</div>
               <button type="button" class="btn btn-or" style="margin:10px 0 0;min-height:44px;font-size:14px" onClick=${installer}>Installer</button>`}
    </div>
    <button type="button" aria-label="Fermer" onClick=${fermer}>×</button>
  </div>`;
}

// ---------- Proposer les notifications (une fois, quand c'est possible) ----------
function BulleNotifs() {
  const vu = () => { try { return localStorage.getItem("mtb-bulle-notifs") === "1"; } catch (e) { return false; } };
  const [ouverte, setOuverte] = useState(false);
  useEffect(() => { if (!vu() && (installee() || !iOS)) etatNotifs().then((x) => setOuverte(x === "off")); }, []);
  if (!ouverte) return null;
  const fermer = () => { setOuverte(false); try { localStorage.setItem("mtb-bulle-notifs", "1"); } catch (e) {} };
  const activer = async () => { try { await activerNotifs(); toast("Notifications activées"); } catch (e) { toast(e.message); } fermer(); };
  return html`<div class="bulle-install" role="dialog" aria-label="Notifications">
    <div style="flex:1">Active les notifications pour savoir quand un pote t'ajoute ou lance une partie.
      <button type="button" class="btn btn-or" style="margin:10px 0 0;min-height:44px;font-size:14px" onClick=${activer}>Activer</button></div>
    <button type="button" aria-label="Fermer" onClick=${fermer}>×</button>
  </div>`;
}

// Hauteur réelle de l'écran, recalculée quand iOS se corrige (lancement de l'appli installée, rotation, retour au premier plan)
// Bug d'iOS (appli installée, barre d'état transparente) : au lancement, la fenêtre annoncée est plus courte que l'écran
// de la hauteur de la barre d'état, alors que la page est dessinée sur tout l'écran. On mesure l'écart et on le compense.
function majHauteur() {
  const st = document.documentElement.style;
  const installee = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const portrait = innerHeight > innerWidth;
  const ecart = Math.round((portrait ? screen.height : screen.width) - innerHeight);
  const manque = installee && /iPhone|iPad|iPod/.test(navigator.userAgent) && ecart > 10 && ecart < 120 ? ecart : 0;
  st.setProperty("--manque", manque + "px");
  st.setProperty("--hauteur", Math.round(innerHeight + manque) + "px");
}
majHauteur();
for (const ev of ["resize", "orientationchange", "pageshow", "focus"]) addEventListener(ev, majHauteur);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { majHauteur(); setTimeout(majHauteur, 300); } });
if (window.visualViewport) visualViewport.addEventListener("resize", majHauteur);
[100, 400, 1000, 2500].forEach((t) => setTimeout(majHauteur, t));

render(html`<${Appli} />`, document.getElementById("appli"));

if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

// une nouvelle version a été mise en ligne pendant que l'appli restait ouverte : on propose de recharger
let bandeauVersion = false;
async function verifierVersion() {
  if (bandeauVersion) return;
  try {
    const r = await fetch("/api/version", { cache: "no-store" }); const { version } = await r.json();
    if (!(version > VERSION)) return;
    bandeauVersion = true;
    const b = document.createElement("div"); b.className = "bandeau-maj";
    const t = document.createElement("span"); t.textContent = "Une nouvelle version du jeu est disponible.";
    const bt = document.createElement("button"); bt.type = "button"; bt.textContent = "Mettre à jour"; bt.onclick = () => location.reload();
    b.append(t, bt); document.body.append(b);
  } catch (e) { /* hors ligne : on réessaiera */ }
}
verifierVersion();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") verifierVersion(); });
setInterval(verifierVersion, 5 * 60 * 1000);
