// Onglet Jouer : tes parties en cours (« à toi de jouer » en premier), puis une nouvelle partie en ligne ou en solo.
import { useState, useEffect } from "preact/hooks";
import { html, Squelette, Avatar, Barre, toast } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { RueAccueil } from "./vitrine.js";
import { surEvenement } from "../temps-reel.js";
import { jouer } from "../son.js";

const NOM_DUREE = { rapide: "Partie rapide", normale: "Partie normale", longue: "Partie longue" };
const DUREES = [["rapide", "Rapide", "3 années"], ["normale", "Normale", "5 années"], ["longue", "Longue", "8 années"]];
const NIVEAUX = [["facile", "Facile"], ["normal", "Normal"], ["difficile", "Difficile"]];
const rang = (n) => n === 1 ? "1er" : n + "e";
const liste = (noms) => noms.length <= 1 ? noms.join("") : noms.slice(0, -1).join(", ") + " et " + noms.at(-1);

// Le temps qui reste, mis à jour chaque seconde
function Reste({ fin }) {
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  return html`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function CarteEnCours({ p }) {
  const r = p.resume;
  const titre = r && r.vitrine && r.vitrine.enseigne ? r.vitrine.enseigne : "Partie " + p.code;
  const ou = r ? (r.phase === "annee" || r.phase === "bilan" ? `année ${r.annee} sur ${r.duree}` : r.phase === "fin" ? "partie terminée" : "lancement") : "";
  const sous = r ? "Avec " + liste(r.autres) + (r.rang ? " · tu es " + rang(r.rang) : "") : "";
  if (r && r.pause) return html`<a class="a-toi" href=${"#/partie/" + p.code}>
    <div style="flex:1;min-width:0"><small>EN PAUSE${r.campagne ? " · CAMPAGNE, NIVEAU " + r.campagne : ""}</small><b>${titre} · ${ou}</b><span>Reprends là où tu en étais</span></div>
    <span class="go">Reprendre</span></a>`;
  if (r && r.aJouer) return html`<a class="a-toi" href=${"#/partie/" + p.code}>
    <div style="flex:1;min-width:0"><small>À TOI DE JOUER${r.fin ? html` · <${Reste} fin=${r.fin} />` : ""}</small><b>${titre} · ${ou}</b><span>${sous}</span></div>
    <span class="go">Reprendre</span></a>`;
  return html`<a class="ligne-partie2" href=${"#/partie/" + p.code}>
    <div style="flex:1;min-width:0"><b>${titre}${ou ? " · " + ou : ""}</b><span>${r ? "Les autres jouent · " + sous.toLowerCase() : "En cours"}</span></div><span class="go">Ouvrir</span></a>`;
}

const ILL_LIGNE = html`<svg width="90" height="60" viewBox="0 0 120 80" aria-hidden="true" class="ill"><g stroke="#1E1B2E" stroke-width="2.5"><circle cx="30" cy="30" r="13" fill="#FFCDB2" /><circle cx="60" cy="24" r="15" fill="#F4C7A1" /><circle cx="90" cy="30" r="13" fill="#E8B48F" /><path d="M14 70 q16 -26 32 0z" fill="#2A9D8F" /><path d="M40 72 q20 -32 40 0z" fill="#F2B134" /><path d="M74 70 q16 -26 32 0z" fill="#FFF8EE" /></g></svg>`;
const ILL_SOLO = html`<svg width="80" height="61" viewBox="0 0 110 84" aria-hidden="true" class="ill"><g stroke="#1E1B2E" stroke-width="2.5"><circle cx="38" cy="30" r="14" fill="#FFCDB2" /><path d="M20 74 q18 -30 36 0z" fill="#C8553D" /><rect x="64" y="18" width="30" height="26" rx="7" fill="#CFC8D8" /><circle cx="74" cy="31" r="3" fill="#1E1B2E" /><circle cx="85" cy="31" r="3" fill="#1E1B2E" /><path d="M79 18 v-7" /><circle cx="79" cy="9" r="3" fill="#F2B134" /><path d="M62 74 q17 -28 34 0z" fill="#CFC8D8" /></g></svg>`;

// Rejoindre avec un code : 4 cases
function SaisieCode({ grand }) {
  const [code, setCode] = useState("");
  const [envoi, setEnvoi] = useState(false);
  async function valider(e) {
    e.preventDefault(); if (code.length !== 4) return;
    setEnvoi(true);
    try { await api("/parties/" + code + "/rejoindre", {}); location.hash = "#/partie/" + code; }
    catch (err) { toast(err.message); setEnvoi(false); }
  }
  return html`<form class=${"saisie-code" + (grand ? " grand" : "")} onSubmit=${valider} novalidate>
    ${!grand && html`<b>Rejoindre avec un code</b>`}
    <label class="cases"><span class="sr">Code de la partie</span>
      <input inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="4" value=${code}
        onInput=${(e) => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4))} aria-label="Code de la partie" />
      ${[0, 1, 2, 3].map((i) => html`<span class=${"case" + (i === code.length ? " curseur" : "")} aria-hidden="true">${code[i] || ""}</span>`)}</label>
    <button type="submit" class="ok" disabled=${code.length !== 4 || envoi} aria-label="Rejoindre">›</button>
  </form>`;
}

function Feuille({ titre, fermer, children }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label=${titre}><span class="poignee" aria-hidden="true"></span>
      <div class="feuille-h"><h2>${titre}</h2><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>${children}</div>`;
}

function FeuilleEnLigne({ fermer }) {
  return html`<${Feuille} titre="Jouer en ligne" fermer=${fermer}>
    <a class="option-ligne" href="#/creer"><span class="pic" style="background:#FFE7B8"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="9" cy="9" r="4.5" fill="#1E1B2E" /><circle cx="18" cy="9" r="4.5" fill="#1E1B2E" /><path d="M1 24 q8 -12 16 0z M10 24 q8 -12 16 0z" fill="#1E1B2E" /></svg></span>
      <span class="t"><b>Partie entre potes</b><span>Tu choisis tout : durée, lieux, coups en douce. Ne compte pas au classement.</span></span><span class="fl">›</span></a>
    <a class="option-ligne" href="#/creer/classe"><span class="pic" style="background:#F2B134"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M6 3 h14 v6 a7 7 0 0 1 -14 0z" fill="#1E1B2E" /><path d="M6 5 h-3 a4 4 0 0 0 4 6 M20 5 h3 a4 4 0 0 1 -4 6" fill="none" stroke="#1E1B2E" stroke-width="2" /><rect x="11" y="15" width="4" height="5" fill="#1E1B2E" /><rect x="7" y="20" width="12" height="3" rx="1" fill="#1E1B2E" /></svg></span>
      <span class="t"><b>Partie classée</b><span>Règles fixes, compte pour ton elo et ta ligue. 3, 5 ou 8 années.</span></span><span class="fl">›</span></a>
    <div class="bloc-code"><b>Rejoindre avec un code</b><${SaisieCode} grand=${true} /></div>
  </${Feuille}>`;
}

function FeuilleSolo({ fermer }) {
  const [duree, setDuree] = useState("normale");
  const [niveau, setNiveau] = useState("normal");
  const [envoi, setEnvoi] = useState(false);
  async function lancer() {
    setEnvoi(true);
    try {
      const r = await api("/parties", { duree, maxJoueurs: 4, coups: true, region: "france", difficulte: niveau });
      const code = r.partie.code;
      for (let i = 0; i < 3; i++) await api("/parties/" + code + "/bots", {});
      await api("/parties/" + code + "/lancer", {});
      location.hash = "#/partie/" + code;
    } catch (e) { toast(e.message); setEnvoi(false); }
  }
  return html`<${Feuille} titre="Jouer en solo" fermer=${fermer}>
    <p class="feuille-sous">Toi contre 3 bots, partout en France.</p>
    <div class="etiq">DURÉE</div>
    <div class="choix-3">${DUREES.map(([k, n, d]) => html`<button type="button" class="choix" aria-pressed=${duree === k} onClick=${() => setDuree(k)}>${n}<span>${d}</span></button>`)}</div>
    <div class="etiq">NIVEAU DES BOTS</div>
    <div class="choix-3">${NIVEAUX.map(([k, n]) => html`<button type="button" class="choix" aria-pressed=${niveau === k} onClick=${() => setNiveau(k)}>${n}</button>`)}</div>
    <button type="button" class="btn btn-plein btn-large" style="margin-top:6px" disabled=${envoi} onClick=${lancer}>${envoi ? "On prépare le quartier…" : "Lancer la partie"}</button>
  </${Feuille}>`;
}

// Les invitations de tes amis, en tête de l'accueil
function Invitation({ inv, retirer }) {
  const [envoi, setEnvoi] = useState(false);
  async function rejoindre() { setEnvoi(true); try { await api("/parties/" + inv.code + "/rejoindre", {}); location.hash = "#/partie/" + inv.code; } catch (e) { toast(e.message); setEnvoi(false); } }
  async function decliner() { try { await api("/parties/" + inv.code + "/decliner", {}); } catch (e) {} retirer(inv.code); }
  return html`<div class="invitation"><div style="flex:1;min-width:0"><small>INVITATION${inv.reglages.classe ? " · CLASSÉE" : ""}</small>
    <b>${inv.de || "Un ami"} t'invite</b><span>${NOM_DUREE[inv.reglages.duree] || "Partie"} · ${inv.nb} joueur${inv.nb > 1 ? "s" : ""} sur ${inv.reglages.maxJoueurs}</span></div>
    <button type="button" class="mini" onClick=${decliner}>Non</button><button type="button" class="mini ok" disabled=${envoi} onClick=${rejoindre}>Rejoindre</button></div>`;
}

export function Accueil({ joueur }) {
  const [parties, setParties] = useState(() => enCache("parties"));
  const [invitations, setInvitations] = useState(() => enCache("invitations") || []);
  const [feuille, setFeuille] = useState(null);
  // le niveau 1 de la campagne sert de tuto : on y pousse les nouveaux, sans les obliger
  const [tutoFait, setTutoFait] = useState(() => { const c = enCache("tutoFait"); return c === null || c === undefined ? true : c; });
  const [rappel, setRappel] = useState(null);
  useEffect(() => { api("/campagne").then((r) => setTutoFait(mettreEnCache("tutoFait", !!(r.progres && r.progres[1] && r.progres[1].etoiles > 0) || !!(r.enCours && r.enCours.campagne === 1)))).catch(() => {}); }, []);
  const lancerTuto = async () => { try { const r = await api("/campagne/1/jouer", {}); location.hash = "#/partie/" + r.code; } catch (e) { toast(e.message || "Impossible de lancer le tuto"); } };
  const ouvrir = (f) => (tutoFait ? setFeuille(f) : setRappel(f));
  useEffect(() => {
    api("/parties").then((r) => setParties(mettreEnCache("parties", r.parties))).catch(() => setParties((x) => x || []));
    // les invitations arrivent en direct, et on revérifie quand l'appli revient au premier plan
    const majInvit = () => api("/parties/invitations").then((r) => setInvitations(mettreEnCache("invitations", r.invitations))).catch(() => {});
    majInvit();
    const arret = surEvenement("invitation", () => { majInvit(); jouer("notification"); });
    const auPremierPlan = () => { if (document.visibilityState === "visible") majInvit(); };
    document.addEventListener("visibilitychange", auPremierPlan);
    return () => { arret(); document.removeEventListener("visibilitychange", auPremierPlan); };
  }, []);
  // l'accueil ne montre que les parties lancées (en ligne ou solo) ; les salles d'attente restent dans « toutes tes parties »
  const actives = (parties || []).filter((p) => p.etat === "en_cours");
  const enCours = actives.filter((p) => p.etat === "en_cours").sort((a, b) => ((b.resume && b.resume.aJouer) ? 1 : 0) - ((a.resume && a.resume.aJouer) ? 1 : 0));
  // la vitrine en haut : ta partie en cours la plus récente, sinon ta dernière partie terminée
  const avecVitrine = (parties || []).find((p) => p.resume && p.resume.vitrine && p.resume.vitrine.enseigne);
  const vitrine = avecVitrine ? avecVitrine.resume.vitrine : null;
  const vide = false; // toujours la même disposition ; sans partie en cours, un cadre en pointillés
  const cartes = (grand) => html`<div class=${"modes" + (grand ? " grand" : "")}>
    <button type="button" class="mode" style="background:#C8553D" onClick=${() => ouvrir("ligne")}>${ILL_LIGNE}<b>${grand ? "Jouer en ligne" : "En ligne"}</b><span>${grand ? "Crée une partie privée ou classée, ou rejoins tes potes" : "Avec tes potes, privée ou classée"}</span></button>
    <button type="button" class="mode" style="background:#2A9D8F" onClick=${() => ouvrir("solo")}>${ILL_SOLO}<b>${grand ? "Jouer en solo" : "Solo"}</b><span>${grand ? "Une partie contre des bots, à ton rythme" : "Contre des bots, 3 niveaux"}</span></button></div>`;

  return html`<div class="ecran accueil2">
    ${vide ? html`<div class="scene hero-nuit"><${RueAccueil} vitrine=${vitrine} nuit=${true} hauteur=${350} />
        <div class="hero-titre"><small>Salut ${joueur.pseudo}</small><h1>Monte ta boîte</h1><span>Ouvre ton commerce et fais mieux que tes potes.</span></div>
        <a class="hero-avatar" href="#/profil" aria-label="Mon profil"><${Avatar} joueur=${joueur} taille=${42} /></a></div>
      <main class="panneau">${cartes(true)}
        <div class="liens-bas"><button type="button" class="passer" onClick=${() => setFeuille("ligne")}>Un code d'un ami ? <b>Rejoindre</b></button><a class="passer" href="#/regles">Comment on joue ?</a></div></main>`
    : html`<div class="scene"><${RueAccueil} vitrine=${vitrine} hauteur=${220} />
        <div class="logo-carte"><small>Salut ${joueur.pseudo}</small><b>Monte ta boîte</b></div>
        <a class="hero-avatar" href="#/profil" aria-label="Mon profil"><${Avatar} joueur=${joueur} taille=${42} /></a></div>
      <main class="panneau">
        ${invitations.map((inv) => html`<${Invitation} inv=${inv} retirer=${(c) => setInvitations(invitations.filter((x) => x.code !== c))} />`)}
        <div class="etiq">TES PARTIES</div>
        ${!parties ? html`<${Squelette} n=${2} haut=${86} />` : html`${enCours.length ? enCours.slice(0, 2).map((p) => html`<${CarteEnCours} p=${p} />`) : html`<div class="carte vide">Aucune partie en cours pour l'instant.</div>`}
          ${actives.length > 2 && html`<a class="voir-tout" href="#/parties">Voir toutes tes parties (${actives.length})</a>`}`}
        ${!tutoFait && html`<button type="button" class="carte-tuto" onClick=${lancerTuto}><span class="ct-ic">🎓</span><span><small>NOUVEAU ? COMMENCE ICI</small><b>Le tuto : niveau 1 de la campagne</b><span>Environ 10 minutes pour comprendre les règles en jouant.</span></span><b class="ct-go">›</b></button>`}
        <div class="etiq" style="margin-top:4px">NOUVELLE PARTIE</div>
        ${cartes(false)}
        <${SaisieCode} />
      </main>`}
    ${rappel && html`<div class="voile-rappel" onClick=${() => setRappel(null)}><div class="feuille-rappel" role="dialog" aria-label="Le tuto" onClick=${(e) => e.stopPropagation()}>
      <span class="ct-ic">🎓</span><b>Tu n'as pas encore fait le tuto</b><p>Le niveau 1 de la campagne explique les règles en jouant, en 10 minutes environ. Tu comprendras mieux tes parties ensuite.</p>
      <button type="button" class="b-ok" onClick=${lancerTuto}>Faire le tuto</button><button type="button" class="b-non" onClick=${() => { const f = rappel; setRappel(null); setFeuille(f); }}>Jouer quand même</button></div></div>`}
    ${feuille === "ligne" && html`<${FeuilleEnLigne} fermer=${() => setFeuille(null)} />`}
    ${feuille === "solo" && html`<${FeuilleSolo} fermer=${() => setFeuille(null)} />`}
    <${Barre} actif="accueil" />
  </div>`;
}
