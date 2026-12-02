// La partie en cours : un écran par phase (lancement, enchères, création, années, bilans, fin).
// Le serveur envoie à chaque changement la vue du joueur (v.jeu) ; ici on l'affiche et on envoie les choix.
import { useState, useEffect, useMemo, useRef } from "preact/hooks";
import { html, toast } from "../composants.js";
import { agirJeu } from "../temps-reel.js";
import { jouer, changerAmbiance, lireReglages, couperTout } from "../son.js";
import { EcranAnnee, EcranBilan, EcranFin } from "./jeu-annee.js";

export const euros = (n) => (n < 0 ? "−" : "") + new Intl.NumberFormat("fr-FR").format(Math.abs(Math.round(n))).replace(/\s/g, " ") + " €";
export const COUL = ["#14213D", "#C23B46", "#1F8A57", "#7A5AF8", "#E07A2E", "#2E86AB"];
export const Pastille = ({ j, petit, eteint }) => html`<span class=${"j-av" + (petit ? " petit" : "") + (eteint ? " eteint" : "")} style=${"background:" + COUL[+j.id % COUL.length]} title=${j.nom}>${(j.nom || "?")[0].toUpperCase()}</span>`;
const SECTEUR_IC = { restaurant: "🍽️", boulangerie: "🥐", bar: "🍸", coiffeur: "✂️", vetements: "👕", sport: "🏋️", boite: "🪩", bateaux: "⛵", casino: "🎰", tacos: "🌯", brasserie: "🍺" };
export const icSecteur = (s) => SECTEUR_IC[s] || "🏪";
export const NOMS_SECTEURS = { restaurant: "Restaurant", boulangerie: "Boulangerie-café", bar: "Bar", coiffeur: "Coiffeur", vetements: "Boutique de vêtements", sport: "Salle de sport", boite: "Boîte de nuit", bateaux: "Location de bateaux", casino: "Casino", tacos: "French tacos", brasserie: "Micro-brasserie" };

// Compte à rebours calé sur l'heure du serveur.
export function Chrono({ jeu, rouge = 30 }) {
  const decalage = useMemo(() => jeu.maintenant - Date.now(), [jeu.maintenant]);
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 500); return () => clearInterval(t); }, []);
  const s = jeu.fin ? Math.max(0, Math.ceil((jeu.fin - (Date.now() + decalage)) / 1000)) : null;
  const dernier = useRef(null);
  useEffect(() => { if (s !== null && s !== dernier.current && s > 0 && s <= 10) jouer(s <= 5 ? "ticUrgent" : "tic"); dernier.current = s; }, [s]);
  if (s === null) return null;
  return html`<div class=${"j-chrono" + (s <= rouge ? " urgent" : "")} role="timer" aria-label="Temps restant">⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</div>`;
}
// Menu de la partie : son, et arrêter la partie (tout de suite en solo, par un vote entre humains sinon).
let codeCourant = null;
function MenuPartie({ jeu }) {
  const [ouvert, setOuvert] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [coupe, setCoupe] = useState(() => { const r = lireReglages(); return !r.musique && !r.effets; });
  const [agir, occupe] = useAgir(codeCourant);
  const fini = jeu.phase === "fin";
  return html`<div class="j-menu">
    <button type="button" class="j-son" aria-label="Menu de la partie" aria-expanded=${ouvert} onClick=${() => { setOuvert(!ouvert); setConfirmer(false); }}>⋯</button>
    ${ouvert && html`<div class="j-menu-liste">
      <button type="button" onClick=${() => { couperTout(!coupe); setCoupe(!coupe); }}>${coupe ? "🔊 Remettre le son" : "🔇 Couper le son"}</button>
      ${!fini && (!confirmer
        ? html`<button type="button" disabled=${!jeu.seulHumain && (!!jeu.arret || !jeu.peutProposerArret)} onClick=${() => setConfirmer(true)}>${jeu.seulHumain ? "⏹ Arrêter la partie" : "🏳️ Déclarer forfait"}</button>`
        : html`<div class="j-confirmer"><p>${jeu.seulHumain ? "La partie s'arrête tout de suite. Tu es compté comme ayant abandonné." : "Tu seras classé dernier. Les autres joueurs doivent tous accepter d'arrêter la partie ; les autres places suivent le classement actuel."}</p>
            <div class="j-deux"><button type="button" class="btn btn-contour" onClick=${() => setConfirmer(false)}>Annuler</button>
            <button type="button" class="btn btn-plein" disabled=${occupe} onClick=${async () => { await agir("arreter"); setOuvert(false); setConfirmer(false); }}>${jeu.seulHumain ? "Arrêter" : "Déclarer forfait"}</button></div></div>`)}
    </div>`}
  </div>`;
}
// Bandeau de vote quand quelqu'un propose d'arrêter
function BandeauArret({ jeu }) {
  const [agir, occupe] = useAgir(codeCourant);
  const nom = (id) => (jeu.joueurs.find((j) => j.id === id) || {}).nom;
  if (jeu.arret) {
    if (jeu.arret.par === jeu.moi.id || jeu.arret.oui.includes(jeu.moi.id)) return html`<div class="j-bandeau">Forfait déclaré : en attente de l'accord de ${jeu.arret.attendus.map(nom).join(", ")}…</div>`;
    return html`<div class="j-bandeau"><span><b>${nom(jeu.arret.par)}</b> déclare forfait et propose d'arrêter la partie. Il serait classé dernier, les autres places suivant le classement actuel.</span>
      <div class="j-deux"><button type="button" class="btn btn-contour" disabled=${occupe} onClick=${() => agir("voteArret", { accepte: false })}>Refuser</button>
      <button type="button" class="btn btn-plein" disabled=${occupe} onClick=${() => agir("voteArret", { accepte: true })}>Accepter</button></div></div>`;
  }
  if (jeu.arretRefuse && jeu.arretRefuse.par === jeu.moi.id) return html`<div class="j-bandeau">${nom(jeu.arretRefuse.refusePar)} a refusé ton forfait : la partie continue.</div>`;
  return null;
}
export const Entete = ({ jeu, surtitre, titre, sous, etape, chrono = true }) => html`<header class="j-entete">
  <div class="surtitre">${surtitre}</div><${MenuPartie} jeu=${jeu} />${chrono && html`<${Chrono} jeu=${jeu} />`}
  <h1>${titre}</h1>${sous && html`<p>${sous}</p>`}
  ${etape && html`<div class="j-etapes">${[1, 2, 3, 4].map((i) => html`<i class=${i <= etape ? "fait" : ""}></i>`)}</div>`}
</header>`;
export function Attente({ jeu, texte = "En attente des autres joueurs" }) {
  return html`<div class="j-attente"><div><div class="points">${texte}</div>
    <div class="j-joueurs">${jeu.joueurs.map((j) => html`<${Pastille} j=${j} eteint=${!j.pret} />`)}</div></div></div>`;
}
// Envoie une action et affiche le refus éventuel.
export function useAgir(code) {
  const [occupe, setOccupe] = useState(false);
  const agir = async (type, data) => {
    setOccupe(true);
    try { await agirJeu(code, type, data); if (type === "creation") jouer("caisse"); else if (!["monter", "lacher", "pret"].includes(type)) jouer("valider"); }
    catch (e) { jouer("echec"); toast(e.message); }
    setOccupe(false);
  };
  return [agir, occupe];
}

export function Jeu({ code, partie, joueur }) {
  const jeu = partie.jeu;
  const phase = jeu && jeu.phase;
  useEffect(() => {
    if (!phase) return;
    changerAmbiance(["attribution", "enchere", "repli"].includes(phase) ? "tension" : "calme");
    const s = { attribution: "notification", revelation: "revelation", annee: "notification", fin: "fanfare" }[phase];
    if (s) jouer(s);
  }, [phase]);
  if (!jeu) return html`<div class="ecran"><main class="contenu"><div class="carte vide">Chargement de la partie…</div></main></div>`;
  codeCourant = code;
  const p = { code, jeu, joueur };
  return html`<${BandeauArret} jeu=${jeu} />${ecranPhase(jeu, p)}`;
}
function ecranPhase(jeu, p) {
  switch (jeu.phase) {
    case "secteur": return html`<${Secteur} ...${p} />`;
    case "local": return html`<${Locaux} ...${p} />`;
    case "attribution": case "enchere": return html`<${Encheres} ...${p} />`;
    case "repli": return html`<${Repli} ...${p} />`;
    case "revelation": return html`<${Revelation} ...${p} />`;
    case "creation": return html`<${Creation} ...${p} />`;
    case "annee": return html`<${EcranAnnee} ...${p} />`;
    case "bilan": return html`<${EcranBilan} ...${p} />`;
    case "fin": return html`<${EcranFin} ...${p} />`;
  }
  return null;
}

// ---------------- Lancement : la partie, puis le secteur ----------------
function Contexte({ jeu, suite }) {
  const c = jeu.contexte, m = jeu.moi;
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre=${jeu.duree + " exercices · " + jeu.joueurs.length + " joueurs · " + c.budget.nom.toLowerCase()} titre=${html`Objectif : <span>${c.victoire.nom.toLowerCase()}</span>`} etape=${1} />
    <main class="contenu j-contenu">
      <div class="j-ligne"><span class="ic">📍</span><div style="flex:1"><div class="et">Lieu</div><b>${c.lieu.nom}</b><div class="de">${c.lieu.desc}</div>
        <div class="j-jauges-lieu">${c.lieu.jauges.map(([n, v]) => html`<span>${n}</span><${Points} n=${v} />`)}</div></div></div>
      <div class="j-ligne"><span class="ic">${c.regle.ic}</span><div><div class="et">Règle du quartier</div><b>${c.regle.nom}</b><div class="de">${c.regle.desc}</div></div></div>
      <div class="j-ligne"><span class="ic">${c.climat.ic}</span><div><div class="et">Climat économique</div><b>${c.climat.nom}</b><div class="de">${c.climat.desc}</div></div></div>
      <div class="j-ligne moi"><span class="ic">🎭</span><div><div class="et">Ton profil (tiré au sort)</div><b>${m.profil.nom}</b><div class="de">✅ ${m.profil.force}<br />⚠️ ${m.profil.faiblesse}</div></div></div>
      <div class="j-ligne"><span class="ic">🏦</span><div><div class="et">Trésorerie de départ</div><b>${euros(c.budget.montant)} pour chaque joueur</b>
        <div class="de">${m.treso !== c.budget.montant ? html`Toi : <b>${euros(m.treso)}</b> avec ton profil.<br />` : ""}Banque ${c.banque.nom} : jusqu'à ${euros(m.pretMax)} de prêt à ${String(Math.round(m.taux * 1000) / 10).replace(".", ",")} %</div></div></div>
      <div class="j-ligne"><span class="ic">👥</span><div style="flex:1"><div class="et">Joueurs</div><div class="j-noms">${jeu.joueurs.map((j) => html`<span><${Pastille} j=${j} petit />${j.nom}${j.id === m.id ? " (toi)" : j.bot ? " · bot" : ""}</span>`)}</div></div></div>
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" onClick=${suite}>Choisir mon commerce</button></div>
  </div>`;
}

function Secteur({ code, jeu }) {
  const [vu, setVu] = useState(false);
  const [choix, setChoix] = useState(null);
  const [agir, occupe] = useAgir(code);
  if (jeu.moi.secteur) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Choix secret" titre="Choix des secteurs" etape=${2} /><${Attente} jeu=${jeu} /></div>`;
  if (!vu) return html`<${Contexte} jeu=${jeu} suite=${() => setVu(true)} />`;
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Étape 1 sur 2 · en secret" titre=${html`Qu'est-ce que tu <span>ouvres</span> ?`} sous="Les autres ne verront ton choix qu'à la fin." etape=${2} />
    <main class="contenu j-contenu">
      <div class="j-rappel"><span>📍 ${jeu.contexte.lieu.nom}</span><span>${jeu.contexte.regle.ic} ${jeu.contexte.regle.nom}</span><span>${jeu.contexte.climat.ic} ${jeu.contexte.climat.nom}</span><span>🎭 ${jeu.moi.profil.nom}</span></div>
      <div class="j-grille">${jeu.secteurs.map((s) => html`<button type="button" class=${"j-choix" + (choix === s.id ? " sel" : "")} aria-pressed=${choix === s.id} onClick=${() => setChoix(s.id)}>
        <span class="ic">${s.ic}</span><b>${s.nom}</b><span>${s.desc}</span><span class="min">${s.min} m² minimum</span></button>`)}</div>
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${!choix || occupe} onClick=${() => agir("secteur", { secteur: choix })}>Valider mon secteur</button></div>
  </div>`;
}

// ---------------- Les locaux ----------------
function CarteLocal({ l, sel, onClick, jeu, desactive }) {
  const emprunt = l.pdp > jeu.moi.treso;
  return html`<button type="button" class=${"j-local" + (sel ? " sel" : "") + (!l.compatible ? " hors" : "") + (desactive ? " pris" : "")} disabled=${desactive} aria-pressed=${!!sel} onClick=${onClick}>
    <div class="h"><b>${l.rue}</b><span class="m2">${l.m2} m²</span></div>
    <div class="j-chiffres"><span>Pas-de-porte <b>${euros(l.pdp)}</b></span><span>Loyer <b>${euros(l.loyerMois)}</b>/mois</span>
      <span>Passage <span class="passage">${"●".repeat(l.passage)}${"○".repeat(3 - l.passage)}</span></span></div>
    ${(l.atout || l.defaut || emprunt) && html`<div class="j-tags">${emprunt && html`<span class="tag emp">Emprunt nécessaire</span>`}${l.atout && html`<span class="tag plus">+ ${l.atout}</span>`}${l.defaut && html`<span class="tag moins">− ${l.defaut}</span>`}</div>`}
    ${!l.compatible && html`<div class="alerte">⚠️ Ne convient pas à ton secteur</div>`}
  </button>`;
}
function listeTriee(locaux, tri) {
  const o = locaux.slice().sort((a, b) => tri === "taille" ? b.m2 - a.m2 || b.pdp - a.pdp : b.pdp - a.pdp);
  return [o.filter((l) => l.compatible), o.filter((l) => !l.compatible)];
}
function Locaux({ code, jeu }) {
  const [choix, setChoix] = useState(null);
  const [tri, setTri] = useState("prix");
  const [agir, occupe] = useAgir(code);
  if (jeu.monChoix !== undefined && jeu.monChoix !== null) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Choix secret" titre="Choix des locaux" etape=${3} /><${Attente} jeu=${jeu} /></div>`;
  const [ok, non] = listeTriee(jeu.locaux, tri);
  const l = jeu.locaux.find((x) => x.id === choix);
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Étape 2 sur 2 · en secret" titre=${html`Choisis ton <span>local</span>`} sous="Seul sur un local, tu l'as au prix affiché. À plusieurs, enchère en direct." etape=${3} />
    <main class="contenu j-contenu">
      <div class="j-rappel"><span>${icSecteur(jeu.moi.secteur)} ${NOMS_SECTEURS[jeu.moi.secteur] || ""}</span><span>🏦 ${euros(jeu.moi.treso)} + prêt ${euros(jeu.moi.pretMax)}</span></div>
      <div class="j-tri">Trier :
        <button type="button" class=${tri === "prix" ? "on" : ""} onClick=${() => setTri("prix")}>Prix, du plus cher</button>
        <button type="button" class=${tri === "taille" ? "on" : ""} onClick=${() => setTri("taille")}>Surface, du plus grand</button></div>
      ${ok.map((x) => html`<${CarteLocal} l=${x} jeu=${jeu} sel=${choix === x.id} onClick=${() => setChoix(x.id)} />`)}
      ${non.length > 0 && html`<div class="j-sep">Pas adaptés à ton secteur</div>`}
      ${non.map((x) => html`<${CarteLocal} l=${x} jeu=${jeu} desactive=${true} />`)}
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${!l || occupe} onClick=${() => agir("local", { local: choix })}>Valider ce local</button></div>
  </div>`;
}

// ---------------- Attribution et enchères en direct ----------------
function Encheres({ code, jeu }) {
  const [agir, occupe] = useAgir(code);
  const nom = (id) => (jeu.joueurs.find((j) => j.id === id) || {}).nom;
  const jr = (id) => jeu.joueurs.find((j) => j.id === id);
  const e = jeu.phase === "enchere" ? jeu.enchere : null;
  const dernier = jeu.enchere && jeu.enchere.journal.at(-1);
  const cle = jeu.enchere ? jeu.enchere.local + "-" + jeu.enchere.journal.length + "-" + (dernier ? dernier.t : "") : "";
  useEffect(() => { if (!dernier) return; if (dernier.t === "monte") jouer("mise"); if (dernier.t === "gagne") jouer("adjuge"); }, [cle]);
  const lignes = html`<div class="j-liste">${jeu.locaux.filter((l) => l.choisiPar && l.choisiPar.length).map((l) => {
    const conflit = l.choisiPar.length > 1 && l.attribueA === undefined;
    return html`<div class=${"j-attrib" + (conflit ? " conflit" : "")}><div><b>${l.rue}</b><div class="de">${l.m2} m² · ${euros(l.pdp)}</div></div>
      <div class="qui">${(l.attribueA !== undefined ? [l.attribueA] : l.choisiPar).map((id) => html`<${Pastille} j=${jr(id)} petit />`)}
        ${l.attribueA !== undefined ? html`<span class="badge ok">${nom(l.attribueA)}</span>` : conflit ? html`<span class="badge">Enchère</span>` : null}</div></div>`; })}</div>`;
  if (!e) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Attribution des locaux" titre=${html`Qui a pris <span>quoi</span> ?`} sous="Les secteurs restent secrets jusqu'à la fin." etape=${3} chrono=${false} />
    <main class="contenu j-contenu">${jeu.auto && html`<div class="j-auto">⏱ Temps écoulé : le jeu a choisi pour toi le local le moins cher adapté à ton secteur.</div>`}${lignes}
    ${jeu.enchere && jeu.enchere.finie && html`<div class="j-auto">Dernière enchère : <b>${nom(jeu.enchere.leader)}</b> l'emporte à ${euros(jeu.enchere.prix)}.</div>`}</main></div>`;
  const l = jeu.locaux.find((x) => x.id === e.local);
  const moi = jeu.moi.id, dedans = e.actifs.includes(moi);
  const prochain = e.leader === null ? e.prix : e.prix + e.pas;
  const emprunt = Math.max(0, prochain - e.treso);
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Enchère en direct · tout le monde regarde" titre=${l.rue} sous=${l.m2 + " m² · prix de départ " + euros(l.pdp)} chrono=${false} />
    <main class="contenu j-contenu">
      <div class="j-ench">
        <div class="surtitre">Prix actuel</div>
        <div class="prix">${euros(e.prix)}</div>
        <div class="lead">${e.leader === null ? "Personne n'a encore misé" : html`En tête : <b>${nom(e.leader)}</b>`}</div>
        <div class="j-joueurs" style="justify-content:center;margin-top:10px">${e.part.map((id) => html`<${Pastille} j=${jr(id)} eteint=${!e.actifs.includes(id)} />`)}</div>
        <${Minuteur} jeu=${jeu} fin=${e.fin} />
      </div>
      <div class="j-journal">${e.journal.slice().reverse().map((x) => html`<div><${Pastille} j=${jr(x.id)} petit /><span>${x.t === "monte" ? "mise " + euros(x.prix) : x.t === "lache" ? "lâche" : "remporte le local"}</span></div>`)}</div>
    </main>
    <div class="pied">${dedans ? html`
      <p class="j-budget">Ta trésorerie <b>${euros(e.treso)}</b> · plafond avec prêt <b>${euros(e.plafond)}</b>
        ${emprunt > 0 && prochain <= e.plafond ? html`<br /><span class="emp">Miser ${euros(prochain)} = emprunt de ${euros(emprunt)}</span>` : null}
        ${prochain > e.plafond ? html`<br /><span class="emp">Tu as atteint ton plafond</span>` : null}</p>
      <div class="j-deux"><button class="btn btn-contour" type="button" disabled=${occupe} onClick=${() => agir("lacher")}>Lâcher</button>
        <button class="btn btn-plein" type="button" disabled=${occupe || e.leader === moi || prochain > e.plafond} onClick=${() => agir("monter")}>${e.leader === moi ? "Tu mènes" : "Miser " + euros(prochain)}</button></div>`
      : html`<div class="carte" style="text-align:center;font-size:14px">Tu regardes l'enchère. ${e.part.includes(moi) ? "Tu as lâché." : ""}</div>`}</div>
  </div>`;
}
function Minuteur({ jeu, fin }) {
  const decalage = useMemo(() => jeu.maintenant - Date.now(), [jeu.maintenant]);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const reste = Math.max(0, fin - (Date.now() + decalage));
    el.style.transition = "none"; el.style.transform = `scaleX(${Math.min(1, reste / 6000)})`;
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = `transform ${reste}ms linear`; el.style.transform = "scaleX(0)"; }));
  }, [fin]);
  return html`<div class="j-minuteur"><i ref=${ref}></i></div>`;
}

function Repli({ code, jeu }) {
  const [choix, setChoix] = useState(null);
  const [agir, occupe] = useAgir(code);
  if (jeu.moi.local || !jeu.perdants.includes(jeu.moi.id)) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Repli" titre="Les perdants choisissent un autre local" etape=${3} /><${Attente} jeu=${jeu} texte="En attente des joueurs sans local" /></div>`;
  const [ok, non] = listeTriee(jeu.locaux.filter((l) => !l.pris), "prix");
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Repli" titre=${html`Il te faut un <span>autre local</span>`} sous="Seuls les locaux libres restent, au prix affiché. Premier arrivé, premier servi." etape=${3} />
    <main class="contenu j-contenu">${ok.map((x) => html`<${CarteLocal} l=${x} jeu=${jeu} sel=${choix === x.id} onClick=${() => setChoix(x.id)} />`)}
      ${non.length > 0 && html`<div class="j-sep">Pas adaptés à ton secteur</div>`}${non.map((x) => html`<${CarteLocal} l=${x} jeu=${jeu} sel=${choix === x.id} onClick=${() => setChoix(x.id)} />`)}</main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${choix === null || occupe} onClick=${() => agir("repli", { local: choix })}>Prendre ce local</button></div>
  </div>`;
}

// ---------------- Révélation ----------------
function Revelation({ code, jeu }) {
  const [agir, occupe] = useAgir(code);
  const moiPret = jeu.joueurs.find((j) => j.id === jeu.moi.id).pret;
  const ordre = jeu.joueurs.filter((j) => j.id !== jeu.moi.id).concat(jeu.joueurs.filter((j) => j.id === jeu.moi.id));
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre="Révélation" titre=${html`Les commerces <span>ouvrent</span>`} sous=${"Objectif : " + jeu.contexte.victoire.nom.toLowerCase()} etape=${4} />
    <main class="contenu j-contenu">${ordre.map((j, k) => html`<div class=${"j-revel" + (j.id === jeu.moi.id ? " moi" : "")} style=${"animation-delay:" + k * .7 + "s"}>
      <div class="h"><${Pastille} j=${j} /><div><b>${j.nom}</b><small>${j.profil}</small></div><span class="sect">${icSecteur(j.secteur)}</span></div>
      <div>${j.local ? html`${j.local.rue} (${j.local.m2} m²)` : ""}</div>
      <div class="j-chiffres"><span>Payé <b>${euros(j.paye || 0)}</b></span></div></div>`)}
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : "Créer mon commerce"}</button></div>
  </div>`;
}

// ---------------- Création du commerce ----------------
const NOMS_GAMMES = { entree: "Entrée de gamme", milieu: "Milieu de gamme", premium: "Premium" };
export function estimer(est, gamme, prix, salaries) {
  const g = est.gammes[gamme];
  let p = g.points[0];
  for (const x of g.points) if (x.prix <= prix + 1e-9) p = x;
  const cap = Math.min(salaries * g.parSalarie, g.capaciteLocal);
  return { min: p.min, max: p.max, capacite: Math.round(cap) };
}
// Jauge de remplissage : verte quand c'est bien rempli sans refuser de monde
export const Jauge = ({ x }) => html`<span class=${"j-jauge" + (x >= .97 ? " plein" : x < .6 ? " vide" : "")} role="img" aria-label=${"Rempli à " + Math.round(x * 100) + " %"}><i style=${"width:" + Math.round(Math.min(1, x) * 100) + "%"}></i></span>`;
export const Points = ({ n }) => html`<span class="j-points" aria-label=${n + " sur 5"}>${[1, 2, 3, 4, 5].map((k) => html`<i class=${k <= n ? "on" : ""}></i>`)}</span>`;
const IDEES = { restaurant: ["Le Petit Gueuleton", "Chez Nous Deux", "Bistrot du Coin"], boulangerie: ["Au Pain Doré", "La Mie Câline", "Le Fournil"], bar: ["Le Comptoir", "Happy Hour", "Le Dernier Verre"], coiffeur: ["Tif'Annie", "Hair Force One", "Coupe du Monde"], vetements: ["Fil Rouge", "Le Dressing", "Sape Comme Jamais"], sport: ["Muscle Factory", "Fit & Furious", "Body Atelier"], boite: ["Le Nuage", "Club Insomnie", "Le Sous-Sol"], bateaux: ["Cap Évasion", "Marin d'Eau Douce"], casino: ["Le Grand Jeu", "Le Tapis Vert"], tacos: ["Tacos Factory", "Gratiné Gang"], brasserie: ["La Mousse du Nord", "Houblon & Ch'ti"] };
function Creation({ code, jeu }) {
  const est = jeu.estimations, s = jeu.moi.secteur;
  const [f, setF] = useState(() => ({ enseigne: (IDEES[s] || ["Mon commerce"])[0], gamme: "milieu", prix: Math.round((est.gammes.milieu.bande[0] + est.gammes.milieu.bande[1]) / 2), salaries: Math.max(1, Math.min(est.maxSalaries, Math.round(est.gammes.milieu.capaciteLocal / Math.max(1, est.gammes.milieu.parSalarie) * .6))), emprunt: 0 }));
  const [agir, occupe] = useAgir(code);
  if (jeu.maCreation) return html`<div class="ecran"><${Entete} jeu=${jeu} surtitre="Création" titre=${jeu.maCreation.enseigne} /><${Attente} jeu=${jeu} /></div>`;
  const g = est.gammes[f.gamme], e = estimer(est, f.gamme, f.prix, f.salaries);
  const maj = (k, x) => setF((o) => ({ ...o, [k]: x }));
  const choisirGamme = (gm) => { const b = est.gammes[gm].bande; setF((o) => ({ ...o, gamme: gm, prix: Math.round((b[0] + b[1]) / 2 / est.gammes[gm].pas) * est.gammes[gm].pas })); };
  return html`<div class="ecran">
    <${Entete} jeu=${jeu} surtitre=${icSecteur(s) + " " + jeu.moi.local.rue + " · " + jeu.moi.local.m2 + " m²"} titre=${html`Monte ta <span>boîte</span>`} sous=${"Trésorerie : " + euros(jeu.moi.treso) + (jeu.moi.dette ? " · dette " + euros(jeu.moi.dette) : "")} />
    <main class="contenu j-contenu">
      <section class="j-bloc"><h2>Ton enseigne</h2>
        <div class="j-enseigne"><input type="text" maxlength="30" value=${f.enseigne} onInput=${(ev) => maj("enseigne", ev.target.value)} aria-label="Nom de ton commerce" />
          <button type="button" onClick=${() => { const l = IDEES[s] || []; maj("enseigne", l[(l.indexOf(f.enseigne) + 1) % l.length] || f.enseigne); }}>💡 Idée</button></div></section>
      <section class="j-bloc"><h2>Ta gamme</h2>
        <div class="choix-3">${Object.keys(est.gammes).map((gm) => html`<button type="button" class="choix" aria-pressed=${f.gamme === gm} onClick=${() => choisirGamme(gm)}>${NOMS_GAMMES[gm]}<span>${euros(est.gammes[gm].bande[0])} à ${euros(est.gammes[gm].bande[1])}</span></button>`)}</div></section>
      <section class="j-bloc"><h2>Ton prix · ${est.unite}</h2>
        <div class="carte j-curseur"><div class="val"><b>${euros(f.prix)}</b><small>entre ${e.min} et ${e.max} ${est.clients} intéressés<br />étude de marché ${est.precision}</small></div>
          <input type="range" min=${g.bande[0]} max=${g.bande[1]} step=${g.pas} value=${f.prix} onInput=${(ev) => maj("prix", +ev.target.value)} aria-label="Prix" /></div></section>
      <section class="j-bloc"><h2>Ton équipe</h2>
        <div class="carte compteur"><button type="button" class="moins" disabled=${f.salaries <= 1} onClick=${() => maj("salaries", f.salaries - 1)} aria-label="Un salarié de moins">−</button>
          <div style="text-align:center"><div class="nombre">${f.salaries}</div><div class="aide-petite">salarié${f.salaries > 1 ? "s" : ""} · max ${est.maxSalaries}</div></div>
          <button type="button" class="plus" disabled=${f.salaries >= est.maxSalaries} onClick=${() => maj("salaries", f.salaries + 1)} aria-label="Un salarié de plus">+</button></div>
        <div class="j-risque">Ton équipe peut servir ≈ ${e.capacite} ${est.clients} (ton local en accueille ≈ ${g.capaciteLocal}) · salaires ${euros(f.salaries * est.salaire)}/an</div></section>
      <section class="j-bloc"><h2>Emprunt en plus</h2>
        <div class="carte j-curseur"><div class="val"><b>${euros(f.emprunt)}</b><small>sur ${euros(jeu.moi.pretMax)} possibles</small></div>
          <input type="range" min="0" max=${Math.floor(jeu.moi.pretMax / 5000) * 5000} step="5000" value=${f.emprunt} onInput=${(ev) => maj("emprunt", +ev.target.value)} aria-label="Emprunt" /></div></section>
    </main>
    <div class="pied"><button class="btn btn-plein btn-large" type="button" disabled=${occupe || !f.enseigne.trim()} onClick=${() => agir("creation", f)}>Ouvrir mon commerce</button></div>
  </div>`;
}
