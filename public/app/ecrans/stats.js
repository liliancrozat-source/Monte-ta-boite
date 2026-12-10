// Tableau de bord de l'admin : qui joue, combien de temps, où l'on décroche, et l'équilibrage du jeu.
import { useState, useEffect } from "preact/hooks";
import { html, toast, EnteteSimple, Squelette } from "../composants.js";
import { api } from "../api.js";

const duree = (min) => min >= 60 ? Math.floor(min / 60) + " h " + String(min % 60).padStart(2, "0") : min + " min";
const ilYa = (d) => { if (!d) return "jamais"; const m = Math.floor((Date.now() - new Date(d)) / 60000); return m < 5 ? "en ligne" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "il y a " + Math.floor(m / 60) + " h" : "il y a " + Math.floor(m / 1440) + " j"; };
const inscrit = (d) => { const j = Math.floor((Date.now() - new Date(d)) / 864e5); return j < 1 ? "aujourd'hui" : j < 2 ? "hier" : "il y a " + j + " jours"; };
const eurosFins = (e) => e.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " €";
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
  const [filtre, setFiltre] = useState("recents");
  const [cherche, setCherche] = useState("");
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
  return html`<div class="ecran stats">${entete}
    <main class="contenu">
      <h2 class="st-titre">Joueurs actifs</h2>
      <div class="st-cartes trois">
        <div><small>AUJOURD'HUI</small><b>${a.aujourdhui}</b></div>
        <div><small>7 JOURS</small><b>${a.sept}</b></div>
        <div><small>DEPUIS LE DÉBUT</small><b>${a.deja}</b><span>ont joué au moins 1 fois</span></div>
      </div>
      <h2 class="st-titre">Temps de jeu</h2>
      <div class="st-cartes trois">
        <div><small>AUJOURD'HUI</small><b>${duree(a.minutes.aujourdhui)}</b>${a.aujourdhui ? html`<span>${duree(Math.round(a.minutes.aujourdhui / a.aujourdhui))} / joueur</span>` : null}</div>
        <div><small>7 JOURS</small><b>${duree(a.minutes.sept)}</b>${a.sept ? html`<span>${duree(Math.round(a.minutes.sept / a.sept))} / joueur</span>` : null}</div>
        <div><small>DEPUIS LE DÉBUT</small><b>${duree(a.minutes.tout)}</b></div>
      </div>

      <${Section} titre="Joueurs actifs par jour" sous="Les 14 derniers jours. Touche une barre pour le détail du jour.">
        <div class="st-jours">${jours.map((j, k) => html`<button type="button" class=${sel === k ? "on" : ""} onClick=${() => setSel(k)} aria-label=${j.jour + " " + j.label + " : " + j.joueurs + " joueur(s), " + duree(j.minutes)}><b>${j.joueurs || ""}</b><i style=${"height:" + Math.round(70 * j.joueurs / maxJ) + "px"}></i><span>${j.label}</span><span class="js">${j.jour}</span></button>`)}</div>
        <p class="aide-petite" style="margin:8px 0 0">${JOURS_LONGS[JOURS.indexOf(jours[sel].jour)]} ${jours[sel].label} : <b>${jours[sel].joueurs} joueur${jours[sel].joueurs > 1 ? "s" : ""}</b>, ${duree(jours[sel].minutes)} de jeu au total</p>
      </${Section}>

      <${Section} titre="Joueurs" sous="Temps de jeu, parties lancées (terminées · abandonnées), et où ils en sont de la campagne.">
        ${(() => {
          const maintenant = Date.now(), semaine = maintenant - 7 * 864e5;
          const FILTRES = { recents: "Derniers connectés", nouveaux: "Nouveaux (7 j)", actifs: "Les plus actifs", decroches: "Décrochés" };
          let l = d.joueurs.filter((j) => !cherche || j.pseudo.toLowerCase().includes(cherche.toLowerCase()));
          if (filtre === "nouveaux") l = l.filter((j) => new Date(j.creeLe) > semaine).sort((x, y) => new Date(y.creeLe) - new Date(x.creeLe));
          if (filtre === "actifs") l = l.slice().sort((x, y) => y.minutes - x.minutes);
          if (filtre === "decroches") l = l.filter((j) => !j.admin && !j.terminees && new Date(j.vuLe) < maintenant - 2 * 864e5);
          const nb = l.length, montres = tous ? l : l.slice(0, 8);
          return html`<div class="st-onglets">${Object.entries(FILTRES).map(([k, t]) => html`<button type="button" class=${filtre === k ? "on" : ""} onClick=${() => { setFiltre(k); setTous(false); }}>${t}</button>`)}</div>
            <input class="st-cherche" type="search" placeholder="Chercher un pseudo" value=${cherche} onInput=${(e) => setCherche(e.target.value)} aria-label="Chercher un pseudo" />
            ${filtre === "decroches" && html`<p class="aide-petite" style="margin:0 0 8px">Inscrits qui n'ont jamais terminé de partie et ne sont pas revenus depuis 2 jours.</p>`}
            <div class="st-joueurs">${montres.map((j) => html`<div class="st-joueur">
              <div class="st-j1"><b>${j.pseudo}</b>${j.admin ? html`<small> (toi)</small>` : null}<span>${ilYa(j.vuLe)}</span></div>
              <div class="st-j2"><span>⏱ ${duree(j.minutes)}${j.jours > 1 ? " · " + j.jours + " jours" : ""}</span>
                ${j.admin ? html`<span>tests exclus</span>` : html`<span>🎮 ${j.lancees} lancée${j.lancees > 1 ? "s" : ""} <small>(${j.terminees} finie${j.terminees > 1 ? "s" : ""}${j.abandonnees ? " · " + j.abandonnees + " abandon" + (j.abandonnees > 1 ? "s" : "") : ""})</small></span>
                <span>🗺️ ${j.niveauMax ? "niveau " + j.niveauMax + " · " + j.etoiles + " ★" : "pas commencée"}</span>`}</div>
              <div class="st-j3">inscrit ${inscrit(j.creeLe)}${!j.admin && !j.tuto ? " · tuto pas fait" : ""}</div>
            </div>`)}</div>
            ${!nb ? html`<p class="aide-petite">Personne ici.</p>` : null}
            ${nb > 8 ? html`<button type="button" class="lien-mod" style="margin-top:8px" onClick=${() => setTous(!tous)}>${tous ? "Réduire au top 8" : "Voir les " + nb + " joueurs"}</button>` : null}`;
        })()}
      </${Section}>

      <${Section} titre="Si l'appli avait un bandeau de pub" sous="Estimation à partir du temps passé dans les menus (hors parties). Ton compte n'est pas compté.">
        ${(() => { const r = d.revenus, h = r.hypotheses;
          const carte = (t, x, sous) => html`<div><small>${t}</small><b>${eurosFins(x.euros)}</b><span>${duree(Math.round(x.minutes))} de menus${x.estime ? " (en partie estimé)" : ""}${sous ? " · " + sous : ""}</span></div>`;
          return html`<div class="st-cartes trois st-pub">${carte("AUJOURD'HUI", r.aujourdhui, "hier : " + eurosFins(r.hier.euros))}${carte("7 JOURS", r.sept)}${carte("DEPUIS LE DÉBUT", r.tout)}</div>
            <p class="aide-petite" style="margin:10px 0 0">Scénario moyen : ${String(h.ecpm).replace(".", ",")} € pour 1 000 affichages, bandeau renouvelé toutes les ${60 / h.parMinute} s, ${Math.round(h.remplissage * 100)} % des affichages remplis.
              Temps dans les menus mesuré depuis le ${r.depuis ? new Date(r.depuis).toLocaleDateString("fr-FR") : "–"}${r.part !== null ? html`, soit <b>${Math.round(r.part * 100)} %</b> du temps passé sur l'appli. Avant, il est estimé avec cette part.` : ". Avant, pas encore assez de recul pour l'estimer."}</p>`; })()}
      </${Section}>

      <${Section} titre="Campagne : où ça bloque" sous="Par niveau : combien de joueurs l'ont réussi (la barre se compare au niveau 1), et les réussites sur les essais des 60 derniers jours.">
        ${d.decrochage.campagne.every((c) => !c.essais && !c.joueursReussi) ? html`<p class="aide-petite">Personne n'a encore terminé de niveau.</p>`
          : d.decrochage.campagne.filter((c) => c.essais || c.joueursReussi).map((c) => html`<div class="st-ligne"><span class="n">${c.n}</span><span class="t">${c.titre}<small>${c.joueursReussi || 0} joueur${c.joueursReussi > 1 ? "s l'ont" : " l'a"} réussi · ${c.reussites} sur ${c.essais} essai${c.essais > 1 ? "s" : ""}</small></span>
            <${Barre} x=${c.joueursReussi || 0} max=${Math.max(1, d.decrochage.campagne[0].joueursReussi || 0)} c="var(--vert)" /><b>${c.joueursReussi || 0}</b></div>`)}
      </${Section}>

      <${Section} titre="Parties : où l'on abandonne" sous="Parties arrêtées, ou laissées sans jouer depuis plus de 2 jours.">
        ${ab.length ? ab.map((x) => html`<div class="st-ligne"><span class="t">${x.etape}</span><${Barre} x=${x.n} max=${maxAb} c="#C8553D" /><b>${x.n}</b></div>`) : html`<p class="aide-petite">Aucun abandon pour l'instant.</p>`}
        ${d.decrochage.durees.length ? html`<p class="aide-petite" style="margin-top:10px">Durée réelle d'une partie (médiane) : ${d.decrochage.durees.sort((x, y) => x.annees - y.annees).map((x) => x.annees + " ans : " + duree(x.minutes) + " (" + x.parties + " partie" + (x.parties > 1 ? "s" : "") + ")").join(" · ")}</p>` : null}
      </${Section}>

      <${Section} titre="Équilibrage" sous="Vrais joueurs, parties allées au bout, 60 derniers jours.">
        ${(() => { const e = d.equilibrage; if (!e.joueurs) return html`<p class="aide-petite">Pas encore de partie terminée.</p>`;
          return html`${Object.entries(e.gammes).map(([g, x]) => html`<div class="st-ligne"><span class="t">Gamme ${(NOMS_GAMMES[g] || g).toLowerCase()}<small>choisie ${x.joueurs} fois (${pc(x.joueurs, e.joueurs)}) · gagne</small></span><${Barre} x=${x.victoires} max=${x.joueurs} /><b>${pc(x.victoires, x.joueurs)}</b></div>`)}
            ${[["Ont emprunté", e.emprunt, e.joueurs], ["Ont ouvert une 2e boutique", e.b2, e.joueurs], ["Ont fait une grande rénovation", e.renov, e.joueurs]].map(([t, n, m]) => html`<div class="st-ligne"><span class="t">${t}<small>${n} sur ${m}</small></span><${Barre} x=${n} max=${m} c="var(--vert)" /><b>${pc(n, m)}</b></div>`)}
            <div class="st-ligne"><span class="t">Coups en douce démasqués<small>${e.coups} coup${e.coups > 1 ? "s" : ""} tenté${e.coups > 1 ? "s" : ""}, normalement 1 sur 3</small></span><${Barre} x=${e.demasques} max=${e.coups} c="#C8553D" /><b>${pc(e.demasques, e.coups)}</b></div>
            ${e.parties ? html`<div class="st-ligne"><span class="t">Le 1er après l'année 2 gagne<small>${e.leaderGagne} sur ${e.parties} partie${e.parties > 1 ? "s" : ""} · trop haut = partie jouée d'avance</small></span><${Barre} x=${e.leaderGagne} max=${e.parties} c=${e.leaderGagne / e.parties > .6 ? "#C8553D" : "var(--or)"} /><b>${pc(e.leaderGagne, e.parties)}</b></div>` : null}`; })()}
      </${Section}>

      <a class="carte st-avis" href="#/avis"><b>Avis reçus</b><span>${d.avis.total} au total, dont ${d.avis.recents} cette semaine</span><span aria-hidden="true">›</span></a>
    </main></div>`;
}
