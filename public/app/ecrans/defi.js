// Défi du jour : la carte de l'accueil, la situation de départ, le bandeau pendant la partie, et le classement du jour.
// Pendant la partie, ce sont les écrans habituels (jeu-b4.js) : seul le bandeau s'ajoute en haut.
import { useState, useEffect, useRef } from "preact/hooks";
import { html, toast, EnteteSimple } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { euros, couleurJoueur } from "./jeu.js";

const rang = (n) => n === 1 ? "1er" : n + "e";
const MESURE_COURTE = { valeur: "Classé sur la valeur finale", tresorerie: "Classé sur la trésorerie finale", clients: "Classé sur les clients servis",
  nette: "Classé sur la valeur moins la dette", rang: "Classé sur ta place, puis ta valeur", ecart3: "Classé sur ton avance sur le 3e" };
const JOURS = ["D", "L", "M", "M", "J", "V", "S"];
const lettreJour = (j) => JOURS[new Date(j + "T12:00:00Z").getUTCDay()];
const dureeTexte = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : m + " min"; };

async function jouerDefi() {
  try { const r = await api("/defi/jouer", {}); location.hash = "#/partie/" + r.code; }
  catch (e) { toast(e.message); }
}

// la semaine de la série : un carré par jour, vert si le défi a été joué
const Semaine = ({ serie }) => html`<div class="df-semaine" aria-label=${"Série de " + serie.jours + " jour" + (serie.jours > 1 ? "s" : "")}>
  ${serie.semaine.map((x, i) => html`<span><i class=${x.fait ? "fait" : i === 6 ? "auj" : ""}></i>${lettreJour(x.jour)}</span>`)}</div>`;

// ---------- l'accueil ----------
export function CarteDefi() {
  const [d, setD] = useState(() => enCache("defi"));
  useEffect(() => { api("/defi").then((r) => setD(mettreEnCache("defi", r))).catch(() => {}); }, []);
  if (!d) return null;
  const fini = d.etat === "fini", enCours = d.etat === "en_cours";
  const ouvrir = () => fini ? (location.hash = "#/defi") : enCours ? (location.hash = "#/partie/" + d.code) : jouerDefi();
  return html`<h2 class="j2-t">Défi du jour</h2>
    <button type="button" class=${"df-carte" + (fini ? " fini" : "")} onClick=${ouvrir}>
      <span class="df-tete"><small>${d.nb ? d.nb + " joueur" + (d.nb > 1 ? "s" : "") + (d.amis ? " dont " + d.amis + " ami" + (d.amis > 1 ? "s" : "") : "") : "Sois le premier"}</small>
        ${d.serie.jours > 0 && html`<span class="df-serie">Série : ${d.serie.jours} jour${d.serie.jours > 1 ? "s" : ""}</span>`}</span>
      <b class="df-titre">${d.titre}</b>
      <span class="df-accroche">${d.accroche}</span>
      <span class="df-infos">${d.depart > 1 ? "Année " + d.depart + " sur " + d.total + " · " : ""}3 ans à jouer${d.secteur ? " · " + d.secteur.nom : ""}</span>
      ${fini ? html`<span class="df-res">${d.rang ? html`<b>${rang(d.rang)}</b> sur ${d.nb}` : "Défi joué"}<em>Voir le classement ›</em></span>`
        : html`<span class="df-go">${enCours ? "Reprendre le défi" : "Jouer le défi"}</span>`}
      <${Semaine} serie=${d.serie} />
      <span class="df-pied">${fini ? "Nouveau défi dans " + dureeTexte(d.prochainDans) : MESURE_COURTE[d.mesure] + ". Seule ta première partie compte."}</span>
    </button>`;
}

// ---------- pendant la partie : le bandeau ----------
export const BandeauDefi = ({ jeu }) => jeu.defi && jeu.phase !== "fin" && html`<div class="df-bandeau" role="note"><b>Défi du jour</b><span>${jeu.defi.titre}</span><em>An ${jeu.defi.an} sur 3</em></div>`;

// ---------- la situation de départ, avant la première décision ----------
const cleVue = (jeu) => "mtb-defi-vu:" + jeu.defi.jour;
export const situationAMontrer = (jeu) => {
  if (!jeu.defi || !(jeu.phase === "ouverture4" || (jeu.phase === "annee" && jeu.defi.an === 1 && !jeu.mesDecisions))) return false;
  try { return !localStorage.getItem(cleVue(jeu)); } catch (e) { return true; }
};
function Courbes({ x }) {
  const box = useRef(null), [w, setW] = useState(300);
  useEffect(() => { const ro = new ResizeObserver(() => box.current && setW(box.current.clientWidth)); ro.observe(box.current); return () => ro.disconnect(); }, []);
  // les années passées, puis aujourd'hui (après ce qui t'arrive dans ce défi)
  const ids = x.boutiques.map((b) => b.id), maintenant = Object.fromEntries(x.boutiques.map((b) => [b.id, b.valeur || 0]));
  const pts = x.passe.map((h) => h.scores).concat([maintenant]), etiq = x.passe.map((h) => "An " + h.annee).concat(["Aujourd'hui"]);
  const tout = pts.flatMap((s) => ids.map((id) => s[id] || 0)), marge = (Math.max(...tout) - Math.min(...tout)) * .08 || 1000;
  const hi = Math.max(...tout) + marge, lo = Math.min(...tout) - marge;
  const H = 118, ml = 4, mr = 8, mt = 8, mb = 20, n = Math.max(1, pts.length - 1);
  const X = (i) => ml + i * (w - ml - mr) / n, Y = (v) => mt + (hi - v) / (hi - lo) * (H - mt - mb);
  return html`<div class="df-courbes" ref=${box}><svg width=${w} height=${H} aria-hidden="true">
    ${lo < 0 && hi > 0 && html`<line x1=${ml} x2=${w - mr} y1=${Y(0)} y2=${Y(0)} class="df-zero" />`}
    ${x.boutiques.slice().reverse().map((b) => html`<g><polyline points=${pts.map((s, i) => X(i) + "," + Y(s[b.id] || 0)).join(" ")} fill="none" stroke=${couleurJoueur(b.id)} stroke-width=${b.moi ? 3.5 : 2} stroke-linejoin="round" />
      <circle cx=${X(pts.length - 1)} cy=${Y(pts.at(-1)[b.id] || 0)} r=${b.moi ? 4.5 : 3} fill=${couleurJoueur(b.id)} /></g>`)}
    ${etiq.map((t, i) => {
      // pas de chevauchement : on saute une année trop proche de « Aujourd'hui » ou de la précédente
      const pas = (w - ml - mr) / n, dernier = i === etiq.length - 1;
      if (!dernier && i > 0 && (X(etiq.length - 1) - X(i) < 92 || (pas < 46 && i % 2))) return null;
      return html`<text x=${X(i)} y=${H - 4} text-anchor=${i === 0 ? "start" : dernier ? "end" : "middle"}>${t}</text>`; })}
  </svg></div>`;
}
export function SituationDefi({ jeu, suite }) {
  const x = jeu.defi, m = x.moi, r = x.regles;
  const ok = () => { try { localStorage.setItem(cleVue(jeu), "1"); } catch (e) {} suite(); };
  const nivs = m.niv ? [["mkt", "Marketing"], ["salle", "Salle"], ["carte", "Carte"]].filter(([k]) => m.niv[k] > 0).map(([k, n]) => n + " " + m.niv[k]).join(", ") : "";
  return html`<div class="ecran df-situ">
    <header class="df-situ-h"><small>Défi du jour${x.depart > 1 ? " · Année " + x.depart + " sur " + x.total : ""}</small><h1>${x.titre}</h1><p>${x.accroche}</p></header>
    <main class="contenu">
      ${x.passe.length > 0 && x.boutiques.some((b) => b.valeur != null) && html`<section class="df-bloc"><div class="df-lig"><span>La valeur des boutiques</span><span>depuis l'an 1</span></div><${Courbes} x=${x} /></section>`}
      ${x.boutiques.some((b) => b.valeur != null) && html`<section class="df-cl">${x.boutiques.map((b, i) => html`<div class=${"df-r" + (b.moi ? " moi" : "")}>
        <span class="df-n">${i + 1}</span><span class="df-p" style=${"background:" + couleurJoueur(b.id)}></span>
        <span class="df-nom">${b.moi ? "Toi" : b.nom}<small>${b.commerce || ""}</small></span><span class="df-v">${b.valeur != null ? euros(b.valeur) : ""}</span></div>`)}</section>`}
      ${m.surface ? html`<section class="df-stats">
        <div><span>Trésorerie</span><b>${euros(m.caisse)}</b></div><div><span>Dette</span><b>${euros(m.dette)}</b></div><div><span>Équipe</span><b>${m.staff}</b></div>
        <div><span>Réputation</span><b>${String(m.rep).replace(".", ",")} / 5</b></div><div><span>Surface</span><b>${m.surface} m²</b></div><div><span>Améliorations</span><b>${nivs || "aucune"}</b></div></section>`
        : html`<section class="df-stats deux"><div><span>Ton apport</span><b>${euros(m.caisse)}</b></div><div><span>À faire</span><b>Choisis ton local</b></div></section>`}
      <section class="df-bloc df-regles">
        <div><span>Classement</span><span>${MESURE_COURTE[x.mesure].replace("Classé sur ", "")}</span></div>
        <div><span>Banque</span><span>${r.emprunt ? "elle prête" : "aucun prêt"}</span></div>
        <div><span>Affaires</span><span>${r.affaires ? "activées" : "aucune"}</span></div>
        <div><span>Coups en douce</span><span>${r.coups ? "activés" : "aucun"}</span></div>
      </section>
    </main>
    <div class="pied"><button type="button" class="btn btn-plein btn-large" onClick=${ok}>${x.choixLocal ? "Choisir mon local" : "Reprendre la boutique"}</button>
      <div class="aide-petite" style="text-align:center">Seule ta première partie compte au classement du jour.</div></div>
  </div>`;
}

// ---------- le classement du jour (fin du défi, ou depuis l'accueil) ----------
export function ClassementDefi({ jour, res, revoir }) {
  const [c, setC] = useState(null), [vue, setVue] = useState("tous");
  useEffect(() => {
    let essais = 0;
    // à la fin d'une partie, le score arrive en même temps : on relit une fois s'il n'est pas encore là
    const lire = () => api("/defi/classement" + (jour ? "?jour=" + jour : "")).then((r) => { if (!r.rang && res && essais++ < 3) setTimeout(lire, 1200); setC(r); }).catch((e) => toast(e.message));
    lire();
  }, [jour]);
  const lignes = c ? (vue === "tous" ? c.tous : c.amis) : [];
  async function partager() {
    const texte = "Monte ta boîte, défi du jour « " + c.titre + " » : " + (c.rang ? rang(c.rang) + " sur " + c.nb : "joué") + ". Tu fais mieux ?";
    const url = location.origin + "/#/accueil";
    if (navigator.share) { try { await navigator.share({ title: "Monte ta boîte", text: texte, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(texte + "\n" + url); toast("Copié : colle-le à tes potes."); } catch (e) { toast(texte); }
  }
  return html`<div class="ecran df-fin">
    <header class="df-fin-h">
      ${!revoir && html`<a class="icone-btn df-ret" href="#/accueil" aria-label="Retour">‹</a>`}
      <small>Défi du jour${c ? " · " + c.titre : ""}</small>
      <div class="df-rang">${c && c.rang ? html`${rang(c.rang)} <span>sur ${c.nb}</span>` : c ? html`<span>${c.nb} joueur${c.nb > 1 ? "s" : ""}</span>` : "…"}</div>
      ${res && html`<div class="df-lig"><span>Ton score</span><b>${res.texte}</b></div>`}
    </header>
    <main class="contenu">
      <div class="df-choix" role="tablist"><button type="button" role="tab" aria-selected=${vue === "tous"} onClick=${() => setVue("tous")}>Tous les joueurs</button>
        <button type="button" role="tab" aria-selected=${vue === "amis"} onClick=${() => setVue("amis")}>Tes amis</button></div>
      <section class="df-liste">${!c ? html`<div class="df-vide">Chargement…</div>` : !lignes.length ? html`<div class="df-vide">${vue === "amis" ? "Aucun de tes amis n'a encore fait le défi." : "Personne n'a encore fini le défi."}</div>`
        : lignes.map((l, i) => html`${vue === "tous" && i > 0 && l.rang > lignes[i - 1].rang + 1 && html`<div class="df-sep">···</div>`}
          <div class=${"df-l" + (l.moi ? " moi" : "")}><span class="df-n">${rang(l.rang)}</span><span class="df-nom">${l.moi ? "Toi" : l.pseudo}</span><span class="df-v">${l.score}</span></div>`)}</section>
    </main>
    <div class="pied" style="display:flex;flex-direction:column;gap:8px">
      ${c && c.rang && html`<button type="button" class="btn btn-plein btn-large" onClick=${partager}>Envoyer à mes potes</button>`}
      ${revoir ? html`<button type="button" class="btn btn-contour btn-large" onClick=${revoir}>Revoir ma partie</button>` : html`<a class="btn btn-contour btn-large" href="#/accueil">Retour à l'accueil</a>`}
    </div>
  </div>`;
}
export const PageDefi = () => html`<${ClassementDefi} />`;
