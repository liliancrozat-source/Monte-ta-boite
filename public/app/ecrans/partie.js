// Une partie : invitation (si on n'en fait pas encore partie), salle d'attente en direct, puis la partie.
import { useState, useEffect, useRef } from "preact/hooks";
import { html, EnteteSimple, Icone, Avatar, toast, COULEURS } from "../composants.js";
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


// ---------- La salle d'attente en rue : chaque joueur ouvre sa boutique ----------
const NS = "http://www.w3.org/2000/svg", INK = "#0E0C1A", LUM = "#FFD98A";
const sel = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
const FACADES = ["#3B2F5C", "#2F4A5C", "#5C3B2F", "#2F5C48", "#4A2F5C", "#5C4E2F"];
const W = 130, H = 200;
const couleurDe = (p) => (p.bot ? "#5B6B8C" : COULEURS[(p.couleur || 0) % COULEURS.length]);
const douce = () => { try { return !matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return true; } };
function dessinerRue(s, liste, max, hote, nouveaux) {
  s.innerHTML = "";
  const rangs = Math.ceil(max / 3); s.setAttribute("viewBox", `0 0 390 ${rangs * H}`);
  for (let r = 0; r < rangs; r++) {
    const y0 = r * H;
    sel("rect", { x: 0, y: y0, width: 390, height: H, fill: "#141B3D" }, s);
    for (let k = 0; k < 14; k++) sel("circle", { cx: (k * 61 + 17 + r * 23) % 390, cy: y0 + 6 + (k * 17) % 34, r: k % 4 ? .8 : 1.3, fill: "#fff", opacity: .55 }, s);
    sel("rect", { x: 0, y: y0 + H - 26, width: 390, height: 26, fill: "#24203A" }, s);
    sel("rect", { x: 0, y: y0 + H - 26, width: 390, height: 3, fill: "#3A3557" }, s);
  }
  const texte = (x, y, t, a, p) => { const e = sel("text", { x, y, "text-anchor": "middle", "font-family": "Inter, sans-serif", "font-weight": 800, ...a }, p); e.textContent = t; return e; };
  for (let i = 0; i < max; i++) {
    const x = (i % 3) * W, y = Math.floor(i / 3) * H, j = liste[i], g = sel("g", {}, s), fx = x + 10, fw = W - 20, top = y + 50, sol = y + H - 26, cx = x + W / 2;
    sel("rect", { x: fx, y: top, width: fw, height: sol - top, fill: j ? FACADES[i % 6] : "#26233D", stroke: INK, "stroke-width": 2 }, g);
    sel("rect", { x: fx - 3, y: top - 6, width: fw + 6, height: 8, fill: "#1B1830", stroke: INK, "stroke-width": 1.6 }, g);
    for (let k = 0; k < 3; k++) sel("rect", { x: fx + 10 + k * 34, y: top + 8, width: 18, height: 18, rx: 2, fill: j && (k + i) % 2 ? LUM : "#4A4566", stroke: INK, "stroke-width": 1 }, g);
    const ens = sel("g", {}, g), c = j ? couleurDe(j) : "#3A3557";
    sel("rect", { x: fx + 6, y: top + 34, width: fw - 12, height: 20, rx: 4, fill: j ? INK : "#1E1B33", stroke: c, "stroke-width": 2 }, ens);
    const nom = j ? (j.moi ? "Toi" : j.pseudo) : "À LOUER";
    texte(cx, top + 48.5, nom.length > 13 ? nom.slice(0, 12) + "…" : nom, { "font-size": 11.5, fill: j ? "#F4EEE4" : "#6E6890" }, ens);
    if (!j) {
      sel("rect", { x: fx + 2, y: top + 60, width: fw - 4, height: sol - top - 60, fill: "#34304E", stroke: INK, "stroke-width": 1.4 }, g);
      for (let k = 1; k < 9; k++) sel("path", { d: `M${fx + 2} ${top + 60 + k * (sol - top - 60) / 9} h${fw - 4}`, stroke: INK, "stroke-width": .8, opacity: .5 }, g);
      texte(cx, sol + 17, "Place libre", { "font-weight": 700, "font-size": 10.5, fill: "#6E6890" }, g);
      continue;
    }
    for (let k = 0; k < 7; k++) sel("path", { d: `M${fx + k * fw / 7} ${top + 60} h${fw / 7} v10 q-${fw / 14} 6 -${fw / 7} 0z`, fill: k % 2 ? "#F4EEE4" : c, stroke: INK, "stroke-width": 1 }, g);
    sel("rect", { x: fx + 6, y: top + 74, width: fw - 12, height: sol - top - 74, fill: "#2A2440", stroke: INK, "stroke-width": 1.6 }, g);
    const vit = sel("rect", { x: fx + 10, y: top + 78, width: fw - 20, height: sol - top - 82, fill: LUM, opacity: .9 }, g);
    const py = sol - 22;
    if (j.bot) {
      sel("rect", { x: cx - 12, y: py - 12, width: 24, height: 20, rx: 5, fill: "#8E9AB8", stroke: INK, "stroke-width": 1.6 }, g);
      sel("circle", { cx: cx - 5, cy: py - 3, r: 2.2, fill: INK }, g); sel("circle", { cx: cx + 5, cy: py - 3, r: 2.2, fill: INK }, g);
      sel("path", { d: `M${cx} ${py - 12} v-5`, stroke: INK, "stroke-width": 1.6 }, g); sel("circle", { cx, cy: py - 18, r: 2.2, fill: "#F2B134", stroke: INK }, g);
      sel("rect", { x: cx - 13, y: py + 8, width: 26, height: 14, rx: 4, fill: "#5B6B8C", stroke: INK, "stroke-width": 1.4 }, g);
    } else {
      sel("rect", { x: cx - 13, y: py + 4, width: 26, height: 18, rx: 7, fill: c, stroke: INK, "stroke-width": 1.6 }, g);
      sel("circle", { cx, cy: py - 6, r: 11, fill: c, stroke: INK, "stroke-width": 1.6 }, g);
      texte(cx, py - 2, j.pseudo.charAt(0).toUpperCase(), { "font-size": 12, fill: "#fff" }, g);
    }
    if (!j.bot && j.joueurId === hote) texte(cx, top - 10, "👑", { "font-size": 16 }, g);
    texte(cx, sol + 17, j.bot ? "Bot" : j.premiere ? "1re partie" : j.joueurId === hote ? "Hôte" : "Joueur", { "font-weight": j.premiere ? 800 : 700, "font-size": 10.5, fill: j.premiere ? "#F2B134" : "#B7AFC6" }, g);
    if (nouveaux.has(j.place + ":" + j.pseudo) && douce()) {
      // il vient d'arriver : le rideau remonte, la vitrine et l'enseigne s'allument, une petite gerbe part
      const rh = sol - top - 60, clip = sel("clipPath", { id: "sa-c" + i }, s); sel("rect", { x: fx, y: top + 60, width: fw, height: rh }, clip);
      const cadre = sel("g", { "clip-path": `url(#sa-c${i})` }, g), rid = sel("g", {}, cadre);
      sel("rect", { x: fx + 2, y: top + 60, width: fw - 4, height: rh, fill: "#5E587C", stroke: INK, "stroke-width": 1.4 }, rid);
      for (let k = 1; k < 9; k++) sel("path", { d: `M${fx + 2} ${top + 60 + k * rh / 9} h${fw - 4}`, stroke: INK, "stroke-width": .8, opacity: .5 }, rid);
      rid.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${rh}px)` }], { duration: 900, delay: 250, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
      vit.animate([{ opacity: 0 }, { opacity: 0 }, { opacity: .25 }, { opacity: .9 }], { duration: 1300, easing: "steps(6, end)" });
      ens.animate([{ opacity: .2 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }], { duration: 700, delay: 1000 });
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, d = sel("circle", { cx, cy: top + 44, r: 2.5, fill: ["#F2B134", c, "#6FD3A2"][k % 3] }, s);
        d.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * 46}px,${Math.sin(a) * 40}px)`, opacity: 0 }], { duration: 900, delay: 1150, easing: "ease-out", fill: "both" }); }
    }
  }
}
// Première partie : l'interrupteur du joueur, la frise de ce qui se débloque, et ceux que l'hôte peut aider
const FRISE = [["Année 1", "Ton prix et ton équipe"], ["Année 2", "+ les affaires et les salaires"], ["Année 3", "+ Grandir, Améliorer, Emprunter et les coups en douce"]];
function Interrupteur({ actif, onChange, label, occupe }) {
  return html`<button type="button" class="pp-inter" role="switch" aria-checked=${actif} aria-label=${label} disabled=${occupe} onClick=${() => onChange(!actif)}></button>`;
}
function PremierePartie({ v, estHote, occupe, agir }) {
  if (v.reglages.classe) return null;
  const moi = v.participants.find((p) => p.moi), autres = estHote ? v.participants.filter((p) => !p.bot && !p.moi) : [];
  if (!moi) return null;
  return html`<section class=${"pp-carte" + (moi.premiere ? " on" : "")}>
    <div class="pp-haut"><div><b>C'est ta première partie ?</b><span>Moins de choix au début, le jeu se débloque année après année. Tes potes jouent normalement.</span></div>
      <${Interrupteur} actif=${!!moi.premiere} occupe=${occupe} label="Première partie" onChange=${(x) => agir("/premiere", { active: x })} /></div>
    <div class="pp-pliable"><div><ol class="pp-frise">${FRISE.map(([a, t]) => html`<li><b>${a}</b><span>${t}</span></li>`)}</ol></div></div>
    ${autres.length > 0 && html`<div class="pp-autres"><small>Tu es l'hôte : tu peux l'activer pour un joueur.</small>
      ${autres.map((p) => html`<div class="pp-ligne"><span>${p.pseudo}</span><${Interrupteur} actif=${!!p.premiere} occupe=${occupe} label=${"Première partie pour " + p.pseudo} onChange=${(x) => agir("/premiere", { place: p.place, active: x })} /></div>`)}</div>`}
  </section>`;
}
function RueSalle({ v, estHote, occupe, agir }) {
  const ref = useRef(null), vus = useRef(null), [fil, setFil] = useState({ t: "", k: 0 });
  const max = v.reglages.maxJoueurs, liste = v.participants, rangs = Math.ceil(max / 3);
  useEffect(() => {
    const cle = (p) => p.place + ":" + p.pseudo, maintenant = new Set(liste.map(cle)), nouveaux = new Set();
    if (vus.current) {
      const arrives = liste.filter((p) => !vus.current.has(cle(p))), partis = [...vus.current].filter((k) => !maintenant.has(k));
      arrives.forEach((p) => nouveaux.add(cle(p)));
      if (arrives.length) setFil((f) => ({ t: arrives.map((p) => p.pseudo).join(", ") + (arrives[0].bot ? " (bot) ouvre sa boutique." : arrives.length > 1 ? " viennent d'ouvrir leur boutique !" : " vient d'ouvrir sa boutique !"), k: f.k + 1 }));
      else if (partis.length) setFil((f) => ({ t: partis.map((k) => k.split(":").slice(1).join(":")).join(", ") + (partis.length > 1 ? " ont quitté la partie." : " a quitté la partie : sa place est libre."), k: f.k + 1 }));
    }
    vus.current = maintenant;
    if (ref.current) dessinerRue(ref.current, liste, max, v.hote, nouveaux);
  }, [liste.map((p) => p.place + ":" + p.pseudo + (p.premiere ? ":1" : "")).join("|"), max]);
  const px = (vx) => (vx / 390 * 100) + "%", py = (vy) => (vy / (rangs * H) * 100) + "%";
  const premiereLibre = liste.length < max ? liste.length : -1;
  return html`<div class="sa-rue"><svg ref=${ref} viewBox=${"0 0 390 " + rangs * H} role="img" aria-label=${"La rue de la partie : " + liste.map((p) => p.pseudo + (p.bot ? " (bot)" : p.joueurId === v.hote ? " (hôte)" : "")).join(", ") + ", " + (max - liste.length) + " places libres"}></svg>
      ${estHote && liste.map((p, i) => p.bot && html`<button type="button" class="sa-retirer" style=${"left:" + px((i % 3) * W + W - 14) + ";top:" + py(Math.floor(i / 3) * H + 54)} aria-label=${"Retirer " + p.pseudo} disabled=${occupe} onClick=${() => agir("/bots/retirer", { place: p.place })}><${Icone} nom="croix" taille=${14} /></button>`)}
      ${estHote && premiereLibre >= 0 && !v.reglages.classe && html`<button type="button" class="sa-ajout" style=${"left:" + px((premiereLibre % 3) * W + W / 2) + ";top:" + py(Math.floor(premiereLibre / 3) * H + 145)} disabled=${occupe} onClick=${() => agir("/bots")}>+ Ajouter un bot</button>`}
    </div>
    <div class="sa-fil" key=${fil.k} role="status">${fil.t || (liste.length < max ? "Les places vides attendent leurs commerçants." : "La rue est pleine.")}</div>`;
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

  // ---------- Salle d'attente : la rue de la partie ----------
  return html`<div class="ecran sa">
    ${bandeauReseau}
    <header class="sa-haut">
      <a class="icone-btn" href="#/accueil" aria-label="Retour"><${Icone} nom="retour" taille=${20} /></a>
      <div style="flex:1;min-width:0"><div class="surtitre">Salle d'attente</div><h1 class="titre-ecran">${NOM_DUREE[v.reglages.duree]} · ${v.reglages.exercices} années</h1></div>
    </header>
    <main class="contenu sa-contenu">
      <section class="sa-code">
        <small>Code de la partie</small>
        <div class="sa-lettres" aria-label=${"Code " + code.split("").join(" ")}>${code.split("").map((l) => html`<span aria-hidden="true">${l}</span>`)}</div>
        <div class="sa-btns"><button type="button" class="sa-btn or" onClick=${() => setInviter(true)}>Inviter mes amis</button>
          <button type="button" class="sa-btn" onClick=${partager}><${Icone} nom="partager" taille=${17} />Partager le code</button></div>
        ${(v.reglages.classe || v.reglages.coups || v.reglages.victoireSurprise) && html`<div class="sa-puces">${v.reglages.classe && html`<span class="or">Partie classée</span>`}${v.reglages.coups && html`<span>Coups en douce</span>`}${v.reglages.victoireSurprise && html`<span>Victoire surprise</span>`}</div>`}
      </section>
      <div class="sa-t"><b>JOUEURS · ${n} SUR ${max}</b><span>Chaque joueur ouvre une boutique</span></div>
      <${RueSalle} v=${v} estHote=${estHote} occupe=${occupe} agir=${agir} />
      <${PremierePartie} v=${v} estHote=${estHote} occupe=${occupe} agir=${agir} />
    </main>
    <div class="pied" style="display:flex;flex-direction:column;gap:8px">
      ${estHote
        ? html`<button class="btn btn-plein btn-large" type="button" disabled=${occupe || n < 2} onClick=${() => agir("/lancer")}>Lancer la partie</button>
               <div class="aide-petite" style="text-align:center">${n < 2 ? (v.reglages.classe ? "Une partie classée se joue à au moins 2 vrais joueurs : invite un ami." : "Il faut au moins 2 joueurs : invite un ami ou ajoute un bot.") : n >= max ? "La rue est pleine : c'est parti quand tu veux." : "Tout le monde est là ? C'est toi qui lances."}</div>`
        : html`<div class="carte sa-attente">En attente du lancement par <b>${hotePseudo}</b><i></i><i></i><i></i></div>`}
      <button type="button" class="lien-discret" disabled=${occupe} onClick=${() => agir("/quitter", {}, () => { location.hash = "#/accueil"; })}>Quitter la partie</button>
    </div>
    ${inviter && html`<${FeuilleInviter} code=${code} fermer=${() => setInviter(false)} />`}
  </div>`;
}
