// Tableau de bord de l'admin : qui joue, combien de temps, où l'on décroche, et l'équilibrage du jeu.
import { useState, useEffect } from "preact/hooks";
import { html, toast, EnteteSimple, Squelette } from "../composants.js";
import { api } from "../api.js";

const duree = (min) => min >= 60 ? Math.floor(min / 60) + " h " + String(min % 60).padStart(2, "0") : min + " min";
const ilYa = (d) => { if (!d) return "jamais"; const m = Math.floor((Date.now() - new Date(d)) / 60000); return m < 5 ? "en ligne" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "il y a " + Math.floor(m / 60) + " h" : "il y a " + Math.floor(m / 1440) + " j"; };
const JOURS = ["di", "lu", "ma", "me", "je", "ve", "sa"];
const JOURS_LONGS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const pc = (a, b) => b ? Math.round(100 * a / b) + " %" : "–";
const NOMS_MODES = { solo: "Solo", potes: "Entre potes", classe: "Classé", campagne: "Campagne" };
const NOMS_GAMMES = { entree: "Petit prix", milieu: "Classique", premium: "Chic" };

const Barre = ({ x, max, c = "var(--or)" }) => html`<div class="st-barre"><i style=${"width:" + (max ? Math.max(2, Math.round(100 * x / max)) : 0) + "%;background:" + c}></i></div>`;
const Section = ({ titre, sous, children }) => html`<section class="st-section"><h2>${titre}</h2>${sous && html`<p class="aide-petite" style="margin:-4px 0 10px">${sous}</p>`}${children}</section>`;

export function Stats() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [tous, setTous] = useState(false);
  const [sel, setSel] = useState(13);
  useEffect(() => { api("/stats").then(setD).catch((e) => { setErr(e.message); toast(e.message); }); }, []);
  const entete = html`<${EnteteSimple} surtitre="Admin" titre="Tableau de bord" retour="#/profil" />`;
  if (err) return html`<div class="ecran">${entete}<main class="contenu"><div class="carte vide">${err}</div></main></div>`;
  if (!d) return html`<div class="ecran">${entete}<main class="contenu"><${Squelette} n=${5} /></main></div>`;
  const a = d.activite, maxJ = Math.max(1, ...a.jours.map((j) => j.joueurs));
  // les 14 derniers jours, même ceux sans activité
  const jours = Array.from({ length: 14 }, (_, k) => { const t = new Date(Date.now() - (13 - k) * 864e5); const iso = t.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    const x = a.jours.find((j) => String(j.jour).slice(0, 10) === iso) || { joueurs: 0, minutes: 0 }; return { ...x, label: t.getDate(), jour: JOURS[t.getDay()] }; });
  const ab = d.decrochage.abandons.slice().sort((x, y) => y.n - x.n), maxAb = Math.max(1, ...ab.map((x) => x.n));
  const gTot = Object.values(d.equilibrage.gammes).reduce((s, n) => s + n, 0);
  return html`<div class="ecran stats">${entete}
    <main class="contenu">
      <div class="st-cartes">
        <div><small>AUJOURD'HUI</small><b>${a.aujourdhui}</b><span>joueur${a.aujourdhui > 1 ? "s" : ""} actif${a.aujourdhui > 1 ? "s" : ""}</span></div>
        <div><small>7 DERNIERS JOURS</small><b>${a.sept}</b><span>joueur${a.sept > 1 ? "s" : ""} actif${a.sept > 1 ? "s" : ""}</span></div>
        <div><small>TEMPS DE JEU · 7 J</small><b>${duree(a.minutesSept)}</b><span>${a.sept ? duree(Math.round(a.minutesSept / a.sept)) + " par joueur" : "–"}</span></div>
        <div><small>COMPTES</small><b>${a.comptes}</b><span>+${a.nouveaux} cette semaine</span></div>
      </div>

      <${Section} titre="Joueurs actifs par jour" sous="Les 14 derniers jours. Touche une barre pour le détail du jour.">
        <div class="st-jours">${jours.map((j, k) => html`<button type="button" class=${sel === k ? "on" : ""} onClick=${() => setSel(k)} aria-label=${j.jour + " " + j.label + " : " + j.joueurs + " joueur(s), " + duree(j.minutes)}><b>${j.joueurs || ""}</b><i style=${"height:" + Math.round(70 * j.joueurs / maxJ) + "px"}></i><span>${j.label}</span><span class="js">${j.jour}</span></button>`)}</div>
        <p class="aide-petite" style="margin:8px 0 0">${JOURS_LONGS[JOURS.indexOf(jours[sel].jour)]} ${jours[sel].label} : <b>${jours[sel].joueurs} joueur${jours[sel].joueurs > 1 ? "s" : ""}</b>, ${duree(jours[sel].minutes)} de jeu au total</p>
      </${Section}>

      <${Section} titre="Parties des 7 derniers jours" sous="Sans tes parties de test (celles où tu étais le seul vrai joueur).">
        <table class="st-table"><thead><tr><th>Mode</th><th>Lancées</th><th>Terminées</th></tr></thead>
          <tbody>${Object.entries(a.modes).map(([k, m]) => html`<tr><td>${NOMS_MODES[k]}</td><td>${m.lancees}</td><td>${m.terminees} <small>${m.lancees ? "(" + pc(m.terminees, m.lancees) + ")" : ""}</small></td></tr>`)}</tbody></table>
      </${Section}>

      <${Section} titre="Joueurs" sous="Parties : terminées / abandonnées. Campagne : niveaux réussis et étoiles.">
        <div class="st-defile"><table class="st-table"><thead><tr><th>Pseudo</th><th>Vu</th><th>Temps</th><th>Parties</th><th>Campagne</th></tr></thead>
          <tbody>${(tous ? d.joueurs : d.joueurs.slice(0, 15)).map((j) => html`<tr><td><b>${j.pseudo}</b>${j.admin ? html`<small> (toi)</small>` : null}</td><td>${ilYa(j.vuLe)}</td><td>${duree(j.minutes)}</td>${j.admin ? html`<td colspan="2"><small>tests exclus</small></td>` : html`<td>${j.terminees} / <span class=${j.abandonnees ? "neg" : ""}>${j.abandonnees}</span></td><td>${j.niveau ? "niv. " + j.niveau + " · " + j.etoiles + " ★" : "–"}</td>`}</tr>`)}</tbody></table></div>
        ${d.joueurs.length > 15 && !tous ? html`<button type="button" class="lien-mod" style="margin-top:8px" onClick=${() => setTous(true)}>Voir les ${d.joueurs.length} joueurs</button>` : null}
      </${Section}>

      <${Section} titre="Campagne : où ça bloque" sous="Essais terminés et réussites (1re étoile) par niveau.">
        ${d.decrochage.campagne.every((c) => !c.essais) ? html`<p class="aide-petite">Personne n'a encore terminé de niveau.</p>`
          : d.decrochage.campagne.filter((c) => c.essais).map((c) => html`<div class="st-ligne"><span class="n">${c.n}</span><span class="t">${c.titre}<small>${c.reussites} réussite${c.reussites > 1 ? "s" : ""} sur ${c.essais} essai${c.essais > 1 ? "s" : ""}</small></span>
            <${Barre} x=${c.reussites} max=${c.essais} c=${c.reussites / c.essais < .4 ? "#C8553D" : "var(--vert)"} /><b>${pc(c.reussites, c.essais)}</b></div>`)}
      </${Section}>

      <${Section} titre="Parties : où l'on abandonne" sous="Parties arrêtées, ou laissées sans jouer depuis plus de 2 jours.">
        ${ab.length ? ab.map((x) => html`<div class="st-ligne"><span class="t">${x.etape}</span><${Barre} x=${x.n} max=${maxAb} c="#C8553D" /><b>${x.n}</b></div>`) : html`<p class="aide-petite">Aucun abandon pour l'instant.</p>`}
        ${d.decrochage.durees.length ? html`<p class="aide-petite" style="margin-top:10px">Durée réelle d'une partie (médiane) : ${d.decrochage.durees.sort((x, y) => x.annees - y.annees).map((x) => x.annees + " ans : " + duree(x.minutes) + " (" + x.parties + " partie" + (x.parties > 1 ? "s" : "") + ")").join(" · ")}</p>` : null}
      </${Section}>

      <${Section} titre="Équilibrage : secteurs" sous="Parties de vrais joueurs allées au bout, 60 derniers jours.">
        ${d.equilibrage.secteurs.length ? d.equilibrage.secteurs.map((s) => html`<div class="st-ligne"><span class="t">${s.nom}<small>${s.parties} partie${s.parties > 1 ? "s" : ""}</small></span><${Barre} x=${s.victoires} max=${s.parties} /><b>${pc(s.victoires, s.parties)}</b></div>`)
          : html`<p class="aide-petite">Pas encore de partie terminée.</p>`}
        ${gTot ? html`<p class="aide-petite" style="margin-top:10px">Gammes : ${Object.entries(d.equilibrage.gammes).map(([g, n]) => (NOMS_GAMMES[g] || g) + " " + pc(n, gTot)).join(" · ")}</p>` : null}
      </${Section}>

      <${Section} titre="Équilibrage : actions de l'année" sous="Combien de fois chaque action a été choisie quand elle était proposée.">
        ${d.equilibrage.actions.length ? d.equilibrage.actions.map((x) => html`<div class="st-ligne"><span class="t">${x.nom}<small>${x.prise} sur ${x.proposee}</small></span><${Barre} x=${x.prise} max=${x.proposee} c=${x.proposee >= 3 && !x.prise ? "#C8553D" : "var(--or)"} /><b>${pc(x.prise, x.proposee)}</b></div>`)
          : html`<p class="aide-petite">Pas encore de données (suivies depuis aujourd'hui).</p>`}
      </${Section}>

      <a class="carte st-avis" href="#/avis"><b>Avis reçus</b><span>${d.avis.total} au total, dont ${d.avis.recents} cette semaine</span><span aria-hidden="true">›</span></a>
    </main></div>`;
}
