// Profil d'un ami : ses stats, ses succès, vos duels ; et l'aperçu d'un joueur qui n'est pas encore ton ami.
import { useState, useEffect } from "preact/hooks";
import { html, Avatar, Barre, toast, Squelette } from "../composants.js";
import { api, enCache, mettreEnCache } from "../api.js";
import { RueAccueil, Glyphe, murDe } from "./vitrine.js";
import { Blason, ligueDe, vuIlYa } from "./social.js";
import { NOMS_SECTEURS } from "./jeu.js";
import { Medaille } from "./succes.js";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const montant = (n) => Math.abs(n) >= 1e6 ? (Math.round(n / 1e4) / 100).toLocaleString("fr-FR") + " M€" : Math.round(n).toLocaleString("fr-FR") + " €";
const ilYa = (d) => { const j = Math.floor((Date.now() - new Date(d)) / 864e5); return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : "il y a " + j + " j"; };
const place = (r) => r + (r === 1 ? "er" : "e");

export function ProfilJoueur({ arg }) {
  const id = String(arg || "").replace(/\D/g, "");
  const [d, setD] = useState(() => enCache("joueur-" + id));
  const [err, setErr] = useState(null);
  const [retirer, setRetirer] = useState(false);
  const [tousSucces, setTousSucces] = useState(false);
  useEffect(() => { api("/joueurs/" + id + "/profil").then((r) => setD(mettreEnCache("joueur-" + id, r))).catch((e) => setErr(e.message)); }, [id]);
  const retour = html`<button type="button" class="retour-flottant" aria-label="Retour" onClick=${() => history.length > 1 ? history.back() : (location.hash = "#/classement")}>‹</button>`;
  if (err && !d) return html`<div class="ecran profil2"><div class="scene"><${RueAccueil} hauteur=${200} />${retour}</div><main class="panneau"><div class="carte vide">${err}</div></main><${Barre} actif="classement" /></div>`;
  if (!d) return html`<div class="ecran profil2"><div class="scene"><${RueAccueil} hauteur=${200} />${retour}</div><main class="panneau"><${Squelette} n=${4} haut=${70} /></main><${Barre} actif="classement" /></div>`;
  const j = d.joueur, cree = new Date(j.creeLe), v = vuIlYa(j.vuLe);
  const vitrine = d.dernieres[0] && d.dernieres[0].secteur ? { secteur: d.dernieres[0].secteur, enseigne: d.dernieres[0].enseigne, gamme: "milieu" } : null;
  const taux = d.classees ? Math.round(100 * d.victoiresClassees / d.classees) : null;
  const obtenus = d.succes.filter((s) => s.obtenu).sort((a, b) => new Date(b.le) - new Date(a.le));
  const du = d.duels;
  async function confirmerRetrait() {
    try { await api("/amis/" + j.id, null, "DELETE"); toast(j.pseudo + " n'est plus dans tes amis"); location.hash = "#/classement"; } catch (e) { toast(e.message); }
  }
  return html`<div class="ecran profil2">
    <div class="scene"><${RueAccueil} vitrine=${vitrine} hauteur=${200} />${retour}</div>
    <main class="panneau">
      <div class="profil-tete">
        <span class="grand-avatar"><${Avatar} joueur=${j} taille=${78} /></span>
        <div class="nom"><h1>${j.pseudo}</h1><span>Joue depuis ${MOIS[cree.getMonth()]} ${cree.getFullYear()}${v === "en ligne" ? html` · <b class="en-ligne">● en ligne</b>` : ""}</span></div>
      </div>
      <div class="ligue-profil"><${Blason} elo=${d.elo} taille=${40} />
        <div style="flex:1"><small>LIGUE ${ligueDe(d.elo).nom.toUpperCase()}</small><b>${d.elo.toLocaleString("fr-FR")} <span>elo</span></b></div>
        <div class="droite">${d.classees} partie${d.classees > 1 ? "s" : ""} classée${d.classees > 1 ? "s" : ""}<b>${d.rangMondial ? "#" + d.rangMondial + " mondial" : "pas encore classé"}</b></div></div>

      ${du && html`<div class="duels">
        <div class="etiq">VOS DUELS · ${du.total} partie${du.total > 1 ? "s" : ""} ensemble</div>
        ${du.total ? html`<div class="score-duel"><div><b>${du.moi}</b><span>toi devant</span></div><i>–</i><div><b>${du.lui}</b><span>${j.pseudo} devant</span></div></div>
          ${du.dernieres.map((x) => html`<a class="partie-profil" href=${"#/partie/" + x.code}>
            <span class=${"rang " + (x.moi.rang < x.lui.rang ? "gagne" : x.moi.rang > x.lui.rang ? "perdu" : "")}>${x.moi.rang < x.lui.rang ? "V" : x.moi.rang > x.lui.rang ? "D" : "="}</span>
            <div style="flex:1;min-width:0"><b>Toi ${place(x.moi.rang)} · ${j.pseudo} ${place(x.lui.rang)}</b><span>${[x.lieu, x.duree + " années", x.classe ? "classée" : null, ilYa(x.finiLe)].filter(Boolean).join(" · ")}</span></div></a>`)}`
          : html`<div class="carte vide">Pas encore de partie ensemble. Invite-le !</div>`}
      </div>`}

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

      <div class="titre-section"><span class="etiq">SUCCÈS · ${obtenus.length} / ${d.succes.length}</span>${obtenus.length > 8 && html`<button type="button" class="lien-mod" onClick=${() => setTousSucces(!tousSucces)}>${tousSucces ? "Moins" : "Tout voir"}</button>`}</div>
      ${obtenus.length ? html`<div class="succes-vitrine">${(tousSucces ? obtenus : obtenus.slice(0, 8)).map((s) => html`<div class="succes-case on" title=${s.desc}><${Medaille} s=${s} taille=${50} /><b>${s.nom}</b></div>`)}</div>`
        : html`<div class="carte vide">Pas encore de succès.</div>`}

      ${du && html`<div class="actions-ami">
        <a class="btn btn-plein btn-large" href=${"#/creer/" + j.id} style="text-decoration:none">Inviter ${j.pseudo} à une partie</a>
        ${retirer ? html`<div class="confirmer-retrait"><span>Retirer ${j.pseudo} de tes amis ?</span><button type="button" class="mini" onClick=${() => setRetirer(false)}>Non</button><button type="button" class="mini danger" onClick=${confirmerRetrait}>Oui, retirer</button></div>`
          : html`<button type="button" class="lien-mod discret" onClick=${() => setRetirer(true)}>Retirer de mes amis</button>`}
      </div>`}
    </main>
    <${Barre} actif="classement" />
  </div>`;
}

// Fenêtre pour un joueur qui n'est pas ton ami (classement mondial)
export function ApercuJoueur({ id, fermer }) {
  const [d, setD] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { api("/joueurs/" + id + "/apercu").then(setD).catch((e) => { toast(e.message); fermer(); });
    const f = (e) => e.key === "Escape" && fermer(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, [id]);
  async function ajouter() {
    setEnvoi(true);
    try { const r = await api("/amis", { pseudo: d.pseudo }); toast(r.statut === "ami" ? d.pseudo + " est maintenant ton ami" : "Demande envoyée à " + d.pseudo); setD({ ...d, statut: r.statut === "ami" ? "ami" : "envoyee" }); }
    catch (e) { toast(e.message); }
    setEnvoi(false);
  }
  return html`<div class="voile" onClick=${fermer}></div>
    <div class="feuille" role="dialog" aria-modal="true" aria-label="Joueur"><span class="poignee" aria-hidden="true"></span>
      ${!d ? html`<${Squelette} n=${2} haut=${60} />` : html`
        <div class="feuille-h"><div style="display:flex;align-items:center;gap:12px"><${Avatar} joueur=${d} taille=${52} /><div><h2 style="margin:0">${d.pseudo}</h2><span class="aide-petite">Ligue ${ligueDe(d.elo).nom} · ${d.elo} elo · ${d.classees} partie${d.classees > 1 ? "s" : ""} classée${d.classees > 1 ? "s" : ""}</span></div></div>
          <button type="button" class="fermer" aria-label="Fermer" onClick=${fermer}>×</button></div>
        <p class="feuille-sous" style="margin:0">${d.statut === "ami" ? "Vous êtes amis." : d.statut === "envoyee" ? "Demande d'ami envoyée, en attente de sa réponse." : d.statut === "recue" ? "Ce joueur t'a demandé en ami : accepte depuis « Mes amis »." : "Ajoute-le en ami pour voir son profil, ses succès et jouer ensemble."}</p>
        ${d.statut === "ami" ? html`<a class="btn btn-plein btn-large" href=${"#/joueur/" + d.id} onClick=${fermer} style="text-decoration:none">Voir son profil</a>`
          : !d.statut ? html`<button type="button" class="btn btn-plein btn-large" disabled=${envoi} onClick=${ajouter}>${envoi ? "Envoi…" : "Ajouter en ami"}</button>` : null}`}
    </div>`;
}
