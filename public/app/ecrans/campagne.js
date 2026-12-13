// Onglet Campagne : la carte des niveaux, façon Candy Crush. Un chapitre tous les 10 niveaux, chacun avec son décor.
// Les étoiles gagnées restent acquises d'une partie à l'autre ; le chapitre 2 s'ouvre à 15 étoiles.
import { useState, useEffect, useMemo } from "preact/hooks";
import { html, Barre, toast } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { Glyphe, murDe } from "./vitrine.js";
import { NOMS_SECTEURS } from "./jeu.js";
import { dessinerCarte } from "./carte-rue.js";

const NB_NIVEAUX = 20;
const etoilesChap = (progres, c) => Object.entries(progres).filter(([n]) => (c === 1 ? +n <= 10 : +n > 10)).reduce((s, [, p]) => s + p.etoiles, 0);

// état de chaque nœud : nombre d'étoiles (niveau réussi), "actuel" (le prochain à jouer) ou "verrou"
function etatsDe(progres, seuil = 15) {
  const e = []; let ouvert = true;
  for (let n = 1; n <= NB_NIVEAUX; n++) {
    const p = progres[n];
    if (n === 11 && etoilesChap(progres, 1) < seuil) ouvert = false; // le Vieux-Port s'ouvre à 15 étoiles au chapitre 1
    if (p && p.etoiles > 0) e.push(p.etoiles);
    else if (ouvert) { e.push("actuel"); ouvert = false; }
    else e.push("verrou");
  }
  return e;
}
const DIFF = { facile: "Rivaux faciles", normal: "Rivaux normaux", difficile: "Rivaux coriaces" };
const kE = (n) => n >= 1e6 ? String(n / 1e6).replace(".", ",") + " M€" : Math.round(n / 1000) + " k€";
const enChiffre = (m, unite) => m == null ? "" : unite === "note" ? String(Number(m).toFixed(2)).replace(".", ",") + " / 5" : Math.round(m).toLocaleString("fr-FR") + (unite === "€" ? " €" : " " + unite);

function FicheNiveau({ n, d, fermer }) {
  const x = d.niveaux.find((y) => y.n === n), p = d.progres[n] || null, etat = etatsDe(d.progres, d.seuilChapitre2)[n - 1];
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  if (!x) return null;
  const enCours = d.enCours[n];
  async function jouer(nouvelle) {
    setOccupe(true);
    try { const r = await api("/campagne/" + n + "/jouer", nouvelle ? { nouvelle: true } : {}); location.hash = "#/partie/" + r.code; }
    catch (e) { toast(e.message); setOccupe(false); }
  }
  const faites = p ? p.faites : [false, false, false];
  const secteurs = x.secteurs || [];
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label=${"Niveau " + n}><span class="poignee" aria-hidden="true"></span>
      <div class="fiche-niv-h"><span class=${"num" + (x.boss ? " boss" : "")}>${n}</span><div style="flex:1;min-width:0"><small>NIVEAU ${n} · ${n > 10 ? "LE VIEUX-PORT" : "MONTMARTRE"}</small><h2>${x.titre}</h2></div><button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
      <p class="feuille-sous" style="margin:0 0 12px">${x.histoire}</p>
      <div class="tuiles-niv">
        <div><small>SECTEUR</small>${secteurs.length === 1 ? html`<span class="secteur-niv"><svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true"><rect x="-11" y="-11" width="22" height="22" rx="6" fill=${murDe(secteurs[0])} /><${Glyphe} s=${secteurs[0]} e=${.5} /></svg><b>${NOMS_SECTEURS[secteurs[0]] || secteurs[0]}</b></span>`
          : html`<b>Au choix</b><span>${secteurs.length ? secteurs.length + " possibles" : "tous les secteurs"}</span>`}${x.gamme ? html`<span>gamme ${{ entree: "petit prix", milieu: "classique", premium: "chic" }[x.gamme] || x.gamme} imposée</span>` : null}</div>
        <div><small>DURÉE</small><b>${x.duree} années</b><span>${x.nbBots} ${x.nbBots > 1 ? "rivaux" : "rival"} · ${(DIFF[x.difficulte] || "").split(" ")[1]}</span></div>
        <div><small>DÉPART</small><b>${kE(x.budget)}</b><span>ton apport</span></div>
      </div>
      ${x.coups && html`<div class="alerte-niv">Coups bas autorisés dans ce niveau.</div>`}
      <div class="etoiles-niv"><div class="etiq">TA MISSION · ${faites.filter(Boolean).length} / 3 ★</div>
        <b class="mission-niv">${x.mission}</b>
        ${x.etoiles.map((t, k) => html`<div class=${"l" + (faites[k] ? " fait" : "")}><span aria-hidden="true">${faites[k] ? "★" : "☆"}</span><span style="flex:1">${t}</span>${faites[k] ? html`<em>fait</em>` : null}</div>`)}
        ${p && p.record != null && x.unite ? html`<small class="record-niv">Ton record : ${enChiffre(p.record, x.unite)}</small>` : null}
        <small class="record-niv">La 1re étoile ouvre le niveau suivant.</small></div>
      ${etat === "verrou" && d.admin ? html`<button type="button" class="btn btn-plein btn-large" disabled=${occupe} onClick=${() => jouer(false)}>Tester ce niveau (admin)</button>`
        : etat === "verrou" ? html`<button type="button" class="btn btn-plein btn-large" disabled>${n > 10 && etoilesChap(d.progres, 1) < d.seuilChapitre2 ? "Il te faut " + d.seuilChapitre2 + " ★ au chapitre 1" : "Finis d'abord le niveau " + (n - 1)}</button>`
        : enCours ? html`<button type="button" class="btn btn-plein btn-large" disabled=${occupe} onClick=${() => jouer(false)}>Reprendre ma partie</button>
          <button type="button" class="lien-mod" style="display:block;margin:10px auto 0" disabled=${occupe} onClick=${() => jouer(true)}>Abandonner et recommencer</button>`
        : html`<button type="button" class="btn btn-plein btn-large" disabled=${occupe} onClick=${() => jouer(false)}>${p && p.etoiles > 0 ? "Rejouer" : "Jouer"}</button>`}
    </div>`;
}

export function Campagne({ arg }) {
  const [d, setD] = useState(() => enCache("campagne"));
  const [fiche, setFiche] = useState(() => (Number(arg) >= 1 && Number(arg) <= 20 ? Number(arg) : null)); // #/campagne/7 : fiche du niveau 7 ouverte
  useEffect(() => { api("/campagne").then((r) => setD(mettreEnCache("campagne", r))).catch((e) => toast(e.message)); }, []);
  const progres = d ? d.progres : {};
  const seuil = d ? d.seuilChapitre2 : 15;
  const etats = etatsDe(progres, seuil), suivant = etats.indexOf("actuel") + 1;
  const ouvert2 = etoilesChap(progres, 1) >= seuil;
  const titres = useMemo(() => Object.fromEntries(((d && d.niveaux) || []).map((x) => [x.n, x.titre])), [d && d.niveaux]);
  // thème sombre : la carte passe en version de nuit
  const [nuit, setNuit] = useState(() => document.documentElement.dataset.theme === "sombre");
  useEffect(() => { const f = () => setNuit(document.documentElement.dataset.theme === "sombre"); addEventListener("theme", f); return () => removeEventListener("theme", f); }, []);
  const carte = useMemo(() => dessinerCarte({ etats, titres, seuil, ouvert2, nuit }), [etats.join(","), titres, seuil, ouvert2, nuit]);
  const chap = suivant > 10 || (suivant === 0 && ouvert2 && progres[11]) ? 2 : 1;
  const [vue, setVue] = useState(null); // le chapitre affiché en haut : celui où on a fait défiler la carte
  const vueC = vue || chap;
  const etoiles = etoilesChap(progres, vueC);
  const echelle = () => { const el = document.querySelector(".carte-rue"); return el ? [el, el.getBoundingClientRect().width / 390] : [null, 1]; };
  const allerA = (y, ou = .55, doux) => { const [el, k] = echelle(); if (!el) return; scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY + y * k - innerHeight * ou), behavior: doux ? "smooth" : "auto" }); };
  // on peut toujours aller voir l'autre chapitre, même fermé
  const allerChap = () => allerA(vueC === 2 ? carte.pos[1][1] : carte.pos[11][1], vueC === 2 ? .7 : .55, true);
  useEffect(() => { const f = () => { const [el, k] = echelle(); if (!el) return; const milieu = (innerHeight / 2 - el.getBoundingClientRect().top) / k; setVue(milieu < carte.debutChap1 ? 2 : 1); };
    addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [carte]);
  // on ouvre la carte sur le prochain niveau à jouer
  useEffect(() => { const n = suivant > 0 ? suivant : chap === 2 ? 20 : 10; allerA(carte.pos[n][1]); }, [suivant, !!d]);
  const ouvrir = (e) => { const g = e.target.closest && e.target.closest("[data-n]"); if (g && d) setFiche(Number(g.dataset.n)); };
  const sousTitre = vueC === 1 ? (ouvert2 ? "Marseille est ouvert !" : "encore " + (seuil - etoiles) + " ★ pour Marseille") : (!ouvert2 ? "fermé pour l'instant" : etoiles >= 30 ? "chapitre bouclé !" : "chapitre 3 bientôt");
  const titreSuivant = suivant > 0 ? titres[suivant] || "Niveau " + suivant : "";
  return html`<div class="ecran campagne2">
    <div class="chap-entete chap-entete2">
      <div class="g"><div class="l-chap"><small>${vueC === 2 ? "CHAP. 2 · MARSEILLE" : "CHAP. 1 · PARIS"}</small>
        <button type="button" class="chap-saut" onClick=${allerChap} aria-label=${vueC === 2 ? "Descendre à Montmartre" : "Monter au Vieux-Port"}>${vueC === 2 ? "↓ Chap. 1" : "↑ Chap. 2"}</button></div>
        <b>${vueC === 2 ? "Le Vieux-Port" : "Montmartre"}${vueC === 2 && !ouvert2 ? html`<svg class="cadenas" width="15" height="17" viewBox="0 0 15 17" role="img" aria-label="fermé"><rect x="1" y="7" width="13" height="9.5" rx="2" fill="currentColor"/><path d="M4 7 V5 a3.5 3.5 0 0 1 7 0 V7" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>` : null}</b></div>
      <span class="et">${etoiles}<span> / 30</span> <i>★</i><small class="et-sous">${sousTitre}</small></span></div>
    <div class="carte-rue-boite" onClick=${ouvrir} dangerouslySetInnerHTML=${{ __html: carte.svg }}></div>
    <div class="pied pied-campagne">${suivant > 0 ? html`<button type="button" class="jouer-niv" disabled=${!d} onClick=${() => setFiche(suivant)}><span><small>NIVEAU ${suivant} · À TOI</small><b>${titreSuivant}</b></span><i>${d && d.enCours[suivant] ? "Reprendre ›" : "Jouer ›"}</i></button>`
      : html`<div class="chap-fini">${!ouvert2 ? "Chapitre 1 fini. Encore " + (seuil - etoilesChap(progres, 1)) + " ★ pour ouvrir Marseille : rejoue des niveaux pour gagner des étoiles." : "Campagne bouclée, bravo ! D'autres chapitres arrivent."}</div>`}</div>
    ${fiche && d && html`<${FicheNiveau} n=${fiche} d=${d} fermer=${() => setFiche(null)} />`}
    <${Barre} actif="campagne" />
  </div>`;
}
