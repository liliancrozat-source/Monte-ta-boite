// Onglet Jouer : tes parties en cours (« à toi de jouer » en premier), puis une nouvelle partie en ligne ou en solo.
import { useState, useEffect } from "preact/hooks";
import { html, Squelette, Avatar, Barre, toast } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { Glyphe, murDe } from "./vitrine.js";
import { surEvenement } from "../temps-reel.js";
import { jouer } from "../son.js";
import { RueVivante, ouvertureDuJour, PorteScene, ouvrirEnCercle } from "./accueil-rue.js";
import { CarteDefi } from "./defi.js";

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
  const sect = r && r.vitrine && r.vitrine.secteur;
  const vit = html`<span class="pt-vit" style=${"background:" + (sect ? murDe(sect) : "#E8C9A0")}><svg width="34" height="34" viewBox="-17 -17 34 34" aria-hidden="true"><${Glyphe} s=${sect} e=${.95} /></svg></span>`;
  const toi = r && (r.aJouer || r.pause);
  return html`<a class=${"pt" + (toi ? " toi" : "")} href=${"#/partie/" + p.code}>${vit}
    <span class="pt-t">${toi && html`<small>${r.pause ? "EN PAUSE" + (r.campagne ? " · NIVEAU " + r.campagne : "") : html`À TOI DE JOUER${r.fin ? html` · <${Reste} fin=${r.fin} />` : ""}`}</small>`}
      <b>${titre}${ou ? " · " + ou : ""}</b><span>${toi ? (r.pause ? "Reprends là où tu en étais" : sous) : r ? "Les autres jouent · " + sous.replace(/^Avec .*? · /, "") : "En cours"}</span></span>
    <span class="go">${toi ? (r.pause ? "Reprendre" : "Jouer") : "Ouvrir"}</span></a>`;
}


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
    ${!grand && html`<b>Un code d'ami ?</b>`}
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
  const [camp, setCamp] = useState(() => enCache("campagneSuivant"));
  const [grande] = useState(ouvertureDuJour); // le rideau de fer et le néon, une fois par jour
  const [pret, setPret] = useState(() => !grande);
  useEffect(() => { api("/campagne").then((r) => {
    setTutoFait(mettreEnCache("tutoFait", !!(r.progres && r.progres[1] && r.progres[1].etoiles > 0) || !!(r.enCours && r.enCours.campagne === 1)));
    // la carte « Ta campagne » : le premier niveau pas encore réussi, et les étoiles gagnées
    const pr = r.progres || {}, et = Object.values(pr).reduce((a, x) => a + (x.etoiles || 0), 0);
    const suiv = r.niveaux.find((n) => !(pr[n.n] && pr[n.n].etoiles > 0)) || r.niveaux.at(-1);
    setCamp(mettreEnCache("campagneSuivant", { n: suiv.n, titre: suiv.titre, etoiles: et, total: r.niveaux.length * 3 }));
  }).catch(() => {}); }, []);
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
  // (la partie du défi du jour a sa propre carte)
  const actives = (parties || []).filter((p) => p.etat === "en_cours" && !p.reglages.defi);
  const enCours = actives.filter((p) => p.etat === "en_cours").sort((a, b) => ((b.resume && b.resume.aJouer) ? 1 : 0) - ((a.resume && a.resume.aJouer) ? 1 : 0));
  const cartes = () => html`<div class="modes">
    <button type="button" class="mode porte" style="background:#C8553D" onClick=${(e) => { jouer("choix"); ouvrirEnCercle(e, "#C8553D", () => ouvrir("ligne")); }}><${PorteScene} type="ligne" /><b>En ligne</b><span>Avec tes potes</span><span class="tags"><em>Privée</em><em>Classée</em></span></button>
    <button type="button" class="mode porte" style="background:#2A9D8F" onClick=${(e) => { jouer("choix"); ouvrirEnCercle(e, "#2A9D8F", () => ouvrir("solo")); }}><${PorteScene} type="solo" /><b>Solo</b><span>Contre des bots</span><span class="tags"><em>3 niveaux</em></span></button></div>`;

  return html`<div class="ecran accueil2 jouer2">
    <div class="scene av-scene"><${RueVivante} ouverture=${grande} pret=${() => setPret(true)} />
      <a class="hero-avatar" href="#/profil" aria-label="Mon profil"><${Avatar} joueur=${joueur} taille=${40} /></a></div>
    <main class=${"panneau" + (pret ? " av-pret" : " av-attend")}>
      ${invitations.map((inv) => html`<${Invitation} inv=${inv} retirer=${(c) => setInvitations(invitations.filter((x) => x.code !== c))} />`)}
      <${CarteDefi} />
      ${!parties ? html`<${Squelette} n=${2} haut=${70} />`
        : enCours.length ? html`<h2 class="j2-t">Tes parties</h2>${enCours.slice(0, 2).map((p) => html`<${CarteEnCours} p=${p} />`)}
          ${actives.length > 2 && html`<a class="voir-tout" href="#/parties">Voir toutes tes parties (${actives.length})</a>`}`
        : tutoFait && camp ? html`<h2 class="j2-t">Ta campagne</h2>
          <a class="pt camp" href=${"#/campagne/" + camp.n}><span class="pt-num">${camp.n}</span><span class="pt-t"><b>Niveau ${camp.n} · ${camp.titre}</b><span>Ton prochain niveau · <i class="et">★</i> ${camp.etoiles} sur ${camp.total}</span></span><span class="chev" aria-hidden="true">›</span></a>` : null}
      ${!tutoFait && html`<button type="button" class="pt pt-tuto" onClick=${lancerTuto}><span class="pt-num">1</span><span class="pt-t"><b>Nouveau ? Fais le tuto</b><span>10 minutes pour apprendre en jouant</span></span><span class="chev" aria-hidden="true">›</span></button>`}
      <h2 class="j2-t">Nouvelle partie</h2>
      ${cartes()}
      <${SaisieCode} />
    </main>
    ${rappel && html`<div class="voile-rappel" onClick=${() => setRappel(null)}><div class="feuille-rappel" role="dialog" aria-label="Le tuto" onClick=${(e) => e.stopPropagation()}>
      <span class="ct-ic">🎓</span><b>Tu n'as pas encore fait le tuto</b><p>Le niveau 1 de la campagne explique les règles en jouant, en 10 minutes environ. Tu comprendras mieux tes parties ensuite.</p>
      <button type="button" class="b-ok" onClick=${lancerTuto}>Faire le tuto</button><button type="button" class="b-non" onClick=${() => { const f = rappel; setRappel(null); setFeuille(f); }}>Jouer quand même</button></div></div>`}
    ${feuille === "ligne" && html`<${FeuilleEnLigne} fermer=${() => setFeuille(null)} />`}
    ${feuille === "solo" && html`<${FeuilleSolo} fermer=${() => setFeuille(null)} />`}
    <${Barre} actif="accueil" />
  </div>`;
}
