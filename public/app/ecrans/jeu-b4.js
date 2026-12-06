// Bêta 4 : la trésorerie au cœur. Ouverture (profil, emplacement, surface), puis chaque année
// « ta boutique » et « le quartier », la révélation et le bilan. Les estimations sont calculées ici
// à partir de la demande prévue envoyée par le serveur (rivaux comme l'an dernier) : une indication, pas une promesse.
import { useState } from "preact/hooks";
import { html } from "../composants.js";
import { useAgir, euros, couleurJoueur, Chrono, MenuPartie, Attente } from "./jeu.js";
import { jouer } from "../son.js";

const K_NOM = { aises: "Aisés", familles: "Familles", etudiants: "Étudiants", touristes: "Touristes" };
const K_CLAIR = { aises: "#FDF0D2", familles: "#DDF6E8", etudiants: "#E3F0FF", touristes: "#FFE4E0" };
const K_COUL = { aises: "#F2B134", familles: "#7BE0A8", etudiants: "#8EC5FF", touristes: "#FF9C8F" };
const K_FONCE = { aises: "#C98A00", familles: "#1E7A52", etudiants: "#3D7BD9", touristes: "#D4568C" };
const deK = (k) => (k === "etudiants" ? "d'étudiants" : k === "aises" ? "d'aisés" : "de " + K_NOM[k].toLowerCase());
const G_NOM = { entree: "Petit prix", milieu: "Classique", premium: "Chic" };
const SAL = { bien: ["Bien payés", 1.1], normal: ["Normal", 1], sous: ["Sous-payés", .85] };
const nomJ = (jeu, id) => (id === jeu.moi.id ? "Toi" : (jeu.joueurs.find((j) => j.id === id) || {}).nom || "?");
const Pt = ({ id }) => html`<i class="b4-pt" style=${"background:" + couleurJoueur(id)}></i>`;
const pctTxt = (r) => (r === 0 ? "+0 %" : "+" + Math.round(r * 100) + " %");

// ---------- en-tête ----------
function Haut({ jeu, titre, etapes, ici, onEtape }) {
  const [plan, setPlan] = useState(false);
  const q = jeu.quartier4 && jeu.quartier4.locaux.some((l) => l.joueur !== undefined) ? jeu.quartier4 : null;
  return html`${plan && q && html`<div class="b4-voile" onClick=${() => setPlan(false)}><div class="b4-plein" onClick=${(e) => e.stopPropagation()}>
      <div class="b4-lig"><b class="b3-t" style="font-size:19px">Le quartier</b><button type="button" class="b3-pil clair" onClick=${() => setPlan(false)}>Fermer</button></div>
      <${Plan4} q=${q} jeu=${jeu} />
      <div class="b4-voisins">${jeu.joueurs.map((j) => html`<span><${Pt} id=${j.id} />${j.id === jeu.moi.id ? "Toi" : j.nom}</span>`)}</div></div></div>`}
  <div class="b3-haut">
    <div class="b3-pills"><span class="b3-pil">${titre}</span>${q && html`<button type="button" class="b3-pil clair" onClick=${() => setPlan(true)}>🗺️ Plan</button>`}</div>
    <${Chrono} jeu=${jeu} /><${MenuPartie} jeu=${jeu} />
  </div>
  ${etapes && html`<div class="b3-etapes">${etapes.map((n, i) => onEtape ? html`<button type="button" class=${i + 1 < ici ? "fait" : i + 1 === ici ? "ici" : ""} onClick=${() => onEtape(i + 1)}>${i + 1 < ici ? "✓ " + n : i + 1 + " · " + n}</button>`
    : html`<span class=${i + 1 < ici ? "fait" : i + 1 === ici ? "ici" : ""}>${i + 1 < ici ? "✓ " + n : i + 1 + " · " + n}</span>`)}</div>`}`;
}
function Barre({ reste, base, sous, retour, suite, texte, occupe, desactive }) {
  const r = base > 0 ? Math.max(0, Math.min(1, reste / base)) : reste > 0 ? 1 : 0;
  const etat = reste < 0 ? "rouge" : r < .2 ? "orange" : "vert";
  return html`<div class="b3-barre"><div class="b3-barre-l"><span>${sous}</span><b class=${"b3-reste " + etat}>${reste < 0 ? "Il te manque " + euros(-reste) : "Il te reste " + euros(reste)}</b></div>
    <div class="b3-treso"><i class=${etat} style=${"width:" + (reste < 0 ? 100 : Math.max(2, r * 100)) + "%"}></i></div>
    <div class="b3-barre-b">${retour && html`<button type="button" class="b3-retour" onClick=${retour} aria-label="Écran précédent">←</button>`}
      <button type="button" class="b3-suite" disabled=${occupe || desactive} onClick=${suite}>${texte}</button></div></div>`;
}
const Pas = ({ val, moins, plus, aMoins = true, aPlus = true, label }) => html`<span class="b4-pas"><button type="button" disabled=${!aMoins} onClick=${moins} aria-label=${label + " moins"}>−</button><b>${val}</b><button type="button" disabled=${!aPlus} onClick=${plus} aria-label=${label + " plus"}>+</button></span>`;
const Puces = ({ options, val, onChoix }) => html`<div class="b4-puces">${options.map(([v, t]) => html`<button type="button" class=${val === v ? "sel" : ""} onClick=${() => onChoix(v)}>${t}</button>`)}</div>`;

// ---------- le plan du quartier : 2 rues, 4 zones, 2 locaux par zone ----------
const PLACE = { no: { coin: [52, 56], calme: [4, 14] }, ne: { coin: [4, 56], calme: [52, 14] }, so: { coin: [52, 8], calme: [4, 52] }, se: { coin: [4, 8], calme: [52, 52] } };
const QUAD = { no: [0, 0], ne: [54, 0], so: [0, 54], se: [54, 54] };
export function Plan4({ q, jeu, choix, onChoisir, peutChoisir, petit }) {
  const moi = jeu.moi.id;
  const metro = q.zones.find((z) => z.metro);
  return html`<div class=${"b4-plan" + (petit ? " petit" : "")}>
    ${q.zones.map((z) => html`<div class="b4-zone" style=${`left:${QUAD[z.pos][0]}%;top:${QUAD[z.pos][1]}%;background:${K_CLAIR[z.k]}`}>
      <span class=${"b4-zone-nom " + (z.pos[0] === "n" ? "haut" : "bas")}>${K_NOM[z.k].toUpperCase()}${z.foule && html` <span class="b4-foule">${[1, 2, 3].map((n) => html`<i style=${n <= z.foule ? "background:" + K_FONCE[z.k] : ""}></i>`)}</span>`}${z.tendance && html`<b class=${"b4-tend " + (z.tendance === "+" ? "up" : "down")}>${z.tendance === "+" ? "↗" : "↘"}</b>`}</span>
      ${q.locaux.filter((l) => l.pos === z.pos).map((l) => {
        const [x, y] = PLACE[l.pos][l.type], pris = l.joueur !== undefined, sel = choix === l.id;
        const ok = !!onChoisir && (!peutChoisir || peutChoisir(l));
        return html`<button type="button" class=${"b4-local " + l.type + (pris ? " pris" : "") + (sel ? " sel" : "") + (l.metro ? " metro" : "")} disabled=${!ok}
          style=${`left:${x}%;top:${y}%;` + (pris ? `background:${couleurJoueur(l.joueur)};color:#fff` : "")} onClick=${() => ok && onChoisir(l)}>
          ${pris ? html`<b>${l.joueur === moi ? "Toi" : nomJ(jeu, l.joueur)}${l.b2 ? " · 2e" : ""}</b><small>${l.surface} m²</small>`
            : html`<b>${l.type === "coin" ? "★ Coin" : "Rue calme"}</b><small>${l.loyerM2} €/m²</small>`}</button>`; })}
    </div>`)}
    <div class="b4-rue h"><span>GRANDE RUE</span></div><div class="b4-rue v"></div>
    ${metro && html`<span class=${"b4-metro " + metro.pos}>Ⓜ Métro</span>`}
  </div>
  ${q.zones.some((z) => z.foule) && html`<div class="b4-legende"><span><span class="b4-foule"><i class="on"></i><i></i><i></i></span> peu de monde</span><span><span class="b4-foule"><i class="on"></i><i class="on"></i><i></i></span> du monde</span><span><span class="b4-foule"><i class="on"></i><i class="on"></i><i class="on"></i></span> la foule</span><span><b class="b4-tend up">↗</b> ça va monter</span><span><b class="b4-tend down">↘</b> ça va baisser</span></div>`}`;
}
const preparerQ = (q) => q;

// ---------- ouverture ----------
export function EcranOuverture4({ code, jeu }) {
  const o = jeu.ouverture4, pr = o.profil, repli = o.repli;
  const base = o.mien || (repli && o.voeu) || {};
  const [local, setLocal] = useState(repli ? null : base.local ?? null);
  const [gamme, setGamme] = useState(base.gamme || "milieu");
  const [surface, setSurface] = useState(base.surface || 40);
  const [emprunt, setEmprunt] = useState(base.emprunt || 0);
  const [agir, occupe] = useAgir(code);
  const q = o.quartier;
  if (o.mien) {
    return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">${repli ? "Repli enregistré" : "Ton choix est enregistré"}</b><p>On attend les autres. Si quelqu'un a choisi le même local, vous ferez chacun une offre.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  }
  if (repli && !o.perdant) return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Tu as ton local</b><p>D'autres joueurs choisissent un autre local, ça ne prend que quelques secondes.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  const l = q.locaux.find((x) => x.id === local && x.joueur === undefined);
  const G = o.gammes[gamme];
  const travaux = surface * pr.travauxM2;
  const loyer = l ? surface * l.loyerM2 : 0;
  const reste = o.caisse + emprunt - travaux - loyer;
  const perdu = repli && o.disputes.find((x) => x.offres.some((y) => y.id === jeu.moi.id));
  return html`<div class="b3">
    <${Haut} jeu=${jeu} titre="Ouverture" etapes=${["Emplacement", "Ta boutique"]} ici=${l ? 2 : 1} onEtape=${(n) => { const el = document.querySelector(n === 1 ? ".b4-plan" : ".b4-gammes"); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }} />
    <div class="b3-corps">
      ${repli ? html`<div class="b4-bandeau rouge">${perdu ? html`${nomJ(jeu, perdu.gagnant)} a pris ce local avec une meilleure offre (${euros(perdu.offres[0].montant)}). Choisis-en un autre.` : "Ce local est parti. Choisis-en un autre."}</div>`
        : html`${[["LE CLIMAT", o.climat.climat], ["LA RÈGLE DU QUARTIER", o.climat.regle]].map(([t, c]) => html`<div class="b4-bandeau nuit"><span class="b4-ic">${c.ic}</span><span><small>${t}</small><b>${c.nom}</b><small class="b4-desc">${c.desc}</small>${c.tags.length > 0 && html`<span class="b4-tags">${c.tags.map((x) => html`<span><i style=${"background:" + K_COUL[x.k]}></i>${K_NOM[x.k]} ${x.fleche} ${x.quand}</span>`)}</span>`}</span></div>`)}
          <div class="b4-info"><b>${pr.nom}</b> · apport ${euros(pr.apport)} · ${pr.atout}</div>`}
      <div class="b3-sec"><span>OÙ OUVRIR ?</span><small>coin : passant et cher · rue calme : plus grand pour le même argent · la foule fait monter le loyer</small></div>
      <${Plan4} q=${preparerQ(q)} jeu=${jeu} choix=${local} onChoisir=${(x) => setLocal(x.id)} peutChoisir=${(x) => x.joueur === undefined} />
      ${l && html`<div class="b4-info">${K_NOM[l.k]} · ${l.type === "coin" ? "le coin, au carrefour" : "rue calme"}${l.metro ? " · près du métro (plus de passage)" : ""} · loyer ${l.loyerM2} € le m² par an</div>`}
      ${l && html`
        <div class="b3-sec"><span>TA GAMME</span><small>pour toute la partie</small></div>
        <div class="b4-gammes">${Object.entries(o.gammes).map(([g, x]) => html`<button type="button" class=${gamme === g ? "sel" : ""} onClick=${() => setGamme(g)}>
          <b>${G_NOM[g]}</b><small>${x.bande[0]} à ${x.bande[1]} €</small><span>${x.vise.map((k) => html`<i style=${"background:" + K_COUL[k]} title=${K_NOM[k]}></i>`)}</span><small>${x.vise.map((k) => K_NOM[k].toLowerCase()).join(", ")}</small></button>`)}</div>
        <div class="b3-carte fort">
          <div class="b4-lig"><span><b>Surface</b><small>travaux ${pr.travauxM2} €/m² · loyer ${euros(loyer)} par an</small></span>
            <${Pas} label="Surface" val=${surface + " m²"} moins=${() => setSurface(Math.max(20, surface - 5))} plus=${() => setSurface(Math.min(90, surface + 5))} aMoins=${surface > 20} aPlus=${surface < 90} /></div>
          <div class="b4-chiffres"><span><small>Travaux</small><b>${euros(travaux)}</b></span><span><small>1 an de loyer</small><b>${euros(loyer)}</b></span><span><small>Clients max par jour</small><b>${Math.round(surface * G.m2)}</b></span></div>
          <small class="b4-aide">${G_NOM[gamme]} : 1 salarié sert ${G.prod} clients par jour. La 1re année de loyer se paie à l'ouverture. Ensuite, loyer et salaires se paient au fil de l'année avec tes ventes.</small>
        </div>
        <div class="b3-carte"><div class="b4-lig"><span><b>Emprunter pour ouvrir</b><small>7 % par an · remboursé sur 5 ans</small></span>
          <${Pas} label="Emprunt" val=${euros(emprunt)} moins=${() => setEmprunt(Math.max(0, emprunt - 5000))} plus=${() => setEmprunt(Math.min(80000, emprunt + 5000))} aMoins=${emprunt > 0} aPlus=${emprunt < 80000} /></div></div>`}
    </div>
    <${Barre} reste=${reste} base=${o.caisse + emprunt} sous=${l ? "Après les travaux et 1 an de loyer" : "Ton apport"} occupe=${occupe} desactive=${!l || reste < 5000}
      texte=${!l ? "Choisis un local" : reste < 5000 ? "Pas assez d'argent" : "Ouvrir ma boutique"}
      suite=${async () => { const ok = await agir("ouverture", { local, gamme, surface, emprunt }); if (ok) jouer("caisse"); }} />
  </div>`;
}

export function EcranOffre4({ code, jeu }) {
  const o = jeu.ouverture4, c = o.conflit;
  const [montant, setMontant] = useState(c ? c.mienne ?? c.base : 0);
  const [agir, occupe] = useAgir(code);
  if (!c) return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Un local est disputé</b><p>${o.enDispute > 1 ? "Des joueurs ont" : "Deux joueurs ont"} choisi le même local et font leur offre. Ça ne prend que quelques secondes.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  if (c.mienne !== null) return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Offre envoyée : ${euros(c.mienne)}</b><p>Résultat dans quelques secondes. Si quelqu'un offre plus, tu choisiras un autre local.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  const reste = c.reste - montant;
  return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" />
    <div class="b3-corps">
      <div class="b4-imprevu"><div class="b4-imprevu-h"><span class="b4-ic">🔥</span><span><small>LOCAL DISPUTÉ</small><b>${c.autres.map((x) => nomJ(jeu, x)).join(", ")} ${c.autres.length > 1 ? "veulent" : "veut"} aussi ${c.type === "coin" ? "le coin" : "la rue calme"} des ${K_NOM[c.k].toLowerCase()}</b></span></div>
        <p>Chacun propose en secret un pas-de-porte. Le plus offrant prend le local, les autres en choisissent un autre. Tu ne paies que si tu gagnes.</p></div>
      <div class="b3-carte fort">
        <div class="b4-lig"><b>Ton offre</b><b class="b3-t" style="font-size:26px">${euros(montant)}</b></div>
        <input type="range" class="b4-curseur" min=${c.base} max=${c.max} step="100" value=${montant} onInput=${(ev) => setMontant(+ev.target.value)} aria-label="Montant de ton offre" />
        <div class="b4-lig"><small>${euros(c.base)} minimum</small><small>${euros(c.max)} au plus</small></div>
        <small class="b4-aide">Si tu gagnes, il te restera ${euros(reste)} pour démarrer.</small>
      </div>
    </div>
    <${Barre} reste=${reste} base=${c.reste} sous="Si tu gagnes le local" occupe=${occupe} texte="Envoyer mon offre" suite=${() => agir("offre", { montant })} />
  </div>`;
}

export function Revelation4({ code, jeu }) {
  const [agir, occupe] = useAgir(code);
  const o = jeu.ouverture4, q = preparerQ(o.quartier);
  const moiPret = jeu.joueurs.find((j) => j.id === jeu.moi.id).pret;
  const locs = q.locaux.filter((l) => l.joueur !== undefined);
  return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" />
    <div class="b3-corps">
      <b class="b3-t" style="font-size:22px">Qui a ouvert où</b>
      <${Plan4} q=${q} jeu=${jeu} />
      ${o.disputes.length ? o.disputes.map((d) => { const l = q.locaux.find((x) => x.id === d.local) || {}; const baseP = l.type === "coin" ? 8000 : 4000;
        return html`<div class="b3-carte b4-dispute"><b>🔥 Local disputé : ${l.type === "coin" ? "le coin" : "la rue calme"} des ${K_NOM[l.k] ? K_NOM[l.k].toLowerCase() : ""}</b>
          <small class="b4-aide" style="margin-top:2px">Chacun a proposé en secret un pas-de-porte (${euros(baseP)} minimum). Le plus offrant l'emporte.</small>
          ${d.offres.map((x) => html`<div class=${"b4-lig fin" + (x.id === d.gagnant ? " gras" : "")}><span><${Pt} id=${x.id} />${nomJ(jeu, x.id)}${x.id === d.gagnant ? " 🏆" : ""}</span><span>${euros(x.montant)}</span></div>`)}
          <small class="b4-aide">${(() => { const p = d.offres.filter((x) => x.id !== d.gagnant).map((x) => x.id); return p.length > 1 ? p.map((x) => nomJ(jeu, x)).join(", ") + " ont pris d'autres locaux." : p[0] === jeu.moi.id ? "Tu as pris un autre local." : nomJ(jeu, p[0]) + " a pris un autre local."; })()}</small></div>`; })
        : html`<div class="b4-info">Aucun local disputé : chacun a eu celui qu'il voulait.</div>`}
      <div class="b3-carte">${locs.map((l) => html`<div class="b4-lig fin"><span><${Pt} id=${l.joueur} /><b>${nomJ(jeu, l.joueur)}${l.b2 ? " (2e boutique)" : ""}</b> <small>${K_NOM[l.k]} · ${l.type === "coin" ? "coin" : "rue calme"}${l.metro ? " · métro" : ""}</small></span><b>${l.surface} m²</b></div>`)}</div>
    </div>
    <div class="b3-barre"><div class="b3-barre-b"><button type="button" class="b3-suite" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : "C'est parti"}</button></div></div>
  </div>`;
}

// ---------- une année ----------
function demandeA(prev, prix) {
  if (prix <= prev[0].prix) return prev[0].demande;
  for (let i = 1; i < prev.length; i++) if (prix <= prev[i].prix) { const t = (prix - prev[i - 1].prix) / (prev[i].prix - prev[i - 1].prix); return prev[i - 1].demande + t * (prev[i].demande - prev[i - 1].demande); }
  return prev.at(-1).demande;
}
function calculer(a, d) {
  const salMult = SAL[d.salaire][1] * a.salaireMult;
  const embauche = a.staff === 0 ? 0 : d.staff > a.staff ? (d.staff - a.staff) * a.embauche : (a.staff - d.staff) * a.licencie;
  const sal = d.staff * a.salaireBase * salMult;
  const achats = [];
  for (const f of d.amelio) { const x = a.amelios.find((y) => y.f === f); achats.push([x.nom, x.cout]); }
  if (d.agrandir) achats.push(["Agrandir de " + d.agrandir + " m²", d.agrandir * a.agrandirM2]);
  if (d.renov) achats.push(["Grande rénovation", a.renov.cout]);
  if (d.ouvrir2) achats.push(["2e boutique", d.ouvrir2.surface * a.travauxM2 + a.b2Fixe]);
  if (d.coup) { const c = a.coups.find((x) => x.type === d.coup.type); achats.push([c.nom, c.cout]); }
  const enjeux = [];
  for (const af of a.affaires) { const r = d.affaires[af.i]; if (r === undefined || r === null) continue; enjeux.push([af.titre, af.type === "grossiste" ? af.prix : Math.round(af.prix * (1 + r))]); }
  const totalAchats = achats.reduce((s, x) => s + x[1], 0), totalEnjeux = enjeux.reduce((s, x) => s + x[1], 0);
  const base = a.caisse - a.charges.remb - embauche;
  const reste = base - totalAchats + d.emprunt;
  // estimation du résultat (sans les achats de l'année)
  const surf = a.surfaceTot + d.agrandir + (d.ouvrir2 ? d.ouvrir2.surface : 0);
  const cap = Math.min(surf * a.m2 * (1 + .15 * (a.renov.niveau + (d.renov ? 1 : 0))), d.staff * a.prod);
  const dem = demandeA(a.prev, d.prix);
  const servi = Math.min(dem, cap);
  const ventes = servi * d.prix * a.jours * (1 + .05 * a.carte);
  const loyer = a.charges.loyer + d.agrandir * a.loyerM2 * a.loyerMult;
  const marge = ventes * (1 - a.march);
  const avant = marge - loyer - sal - a.interets;
  const impot = Math.max(0, avant) * a.impot;
  const resultat = avant - impot;
  const activite = marge - loyer - sal - impot + (a.loyerPaye || 0); // ce qui rentre en caisse au fil de l'année (les intérêts sont dans le remboursement ; le loyer de l'année 1 est déjà payé)
  return { reste, achats, enjeux, totalAchats, totalEnjeux, embauche, sal, loyer, marge, impot, activite, cap, dem, servi, ventes, resultat, base, fin: reste + activite };
}
export function EcranAnnee4({ code, jeu }) {
  const a = jeu.annee4;
  const [etape, setEtape] = useState(1);
  const init = () => {
    const m = jeu.mesDecisions;
    if (m) return { ...m, affaires: m.affaires || {}, amelio: m.amelio || [] };
    const staff = a.staff || Math.max(1, Math.round(demandeA(a.prev, a.prix) / a.prod));
    return { staff, prix: a.prix, salaire: a.salaire, amelio: [], agrandir: 0, emprunt: 0, renov: false, ouvrir2: null, affaires: {}, coup: null };
  };
  const [d, setD] = useState(init);
  const [voirB2, setVoirB2] = useState(false);
  const [agir, occupe] = useAgir(code);
  if (jeu.mesDecisions && jeu.mesDecisions.valide) return html`<div class="b3"><${Haut} jeu=${jeu} titre=${"Année " + a.an + " sur " + a.annees} /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Année validée</b><p>On attend les autres, puis on découvre qui a pris quoi.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  const maj = (o) => setD((x) => ({ ...x, ...o }));
  const c = calculer(a, d);
  const ev = a.evenement;
  const verdict = c.cap < c.dem * .95 ? ["rouge", c.cap < a.surfaceTot * a.m2 ? "Ton équipe ne suit pas : des clients repartent." : "Ta salle est trop petite : des clients repartent."]
    : c.cap > c.dem * 1.3 ? ["orange", "Beaucoup de place en trop : ça coûte des salaires pour rien."] : ["vert", "Équilibré : tout le monde est servi."];
  const valider = async () => { const ok = await agir("decisions", { ...d, valide: true }); if (ok) jouer("caisse"); };
  const haut = html`<${Haut} jeu=${jeu} titre=${"Année " + a.an + " sur " + a.annees} etapes=${["Ta boutique", "Le quartier"]} ici=${etape} onEtape=${(n) => { setEtape(n); window.scrollTo(0, 0); }} />`;
  const annonces = html`
    <div class="b4-bandeau nuit"><span class="b4-ic">📣</span><span><small>CETTE ANNÉE, ANNONCÉ À TOUS</small><b>${ev.pct > 0 ? "+" : "−"}${Math.abs(ev.pct)} % ${deK(ev.k)} dans le quartier</b></span></div>
    ${a.imprevu && html`<div class="b4-imprevu"><div class="b4-imprevu-h"><span class="b4-ic">${a.imprevu.ic}</span><span><small>L'IMPRÉVU DE LA PARTIE</small><b>${a.imprevu.nom}</b></span></div><p>${a.imprevu.texte}</p></div>`}
    ${a.handicap && a.handicap.baton && html`<div class="b4-bandeau rouge"><b>Tu es 1er : ${a.handicap.baton.texte.toLowerCase()}</b> (${a.handicap.baton.type === "attrait" ? "−" : "+"}${a.handicap.baton.effet} % cette année${a.handicap.baton.niveau > 1 ? ", " + a.handicap.baton.niveau + "e année en tête" : ""}).</div>`}
    ${a.handicap && a.handicap.aide && html`<div class="b4-bandeau vert"><b>Coup de pouce : ${a.handicap.aide.texte.toLowerCase()}</b> cette année.</div>`}`;
  if (etape === 1) return html`<div class="b3">${haut}
    <div class="b3-corps">
      ${annonces}
      <div class="b3-carte fort">
        <div class="b4-lig"><b class="b3-t" style="font-size:18px">Ta caisse</b><b>${euros(a.caisse)}</b></div>
        ${a.charges.remb > 0 && html`<div class="b4-lig fin"><span>Remboursement d'emprunt</span><b class="neg">− ${euros(a.charges.remb)}</b></div>`}
        ${c.embauche > 0 && html`<div class="b4-lig fin"><span>${d.staff > a.staff ? "Embauches" : "Indemnités de licenciement"}</span><b class="neg">− ${euros(c.embauche)}</b></div>`}
        <div class="b4-lig total"><b>À dépenser cette année</b><b class="b3-t" style=${"font-size:20px;color:" + (c.base < 0 ? "#B0351F" : "#C27C0E")}>${euros(c.base)}</b></div>
        <small class="b4-aide">Ton loyer et tes salaires se paient au fil de l'année avec tes ventes : voir « Ton activité » plus bas.</small>
      </div>
      <div class="b3-sec"><span>TON ÉQUIPE</span><small>chaque changement coûte</small></div>
      <div class="b3-carte">
        <div class="b4-lig"><span><b>Salariés</b><small>${euros(a.salaireBase)} par an · ${a.staff === 0 ? "l'équipe de départ s'embauche sans frais" : d.staff > a.staff ? "embauche " + euros(a.embauche) + " chacun" : d.staff < a.staff ? "licenciement " + euros(a.licencie) + " chacun" : a.prod + " clients par jour chacun"}</small></span>
          <${Pas} label="Salariés" val=${d.staff} moins=${() => maj({ staff: Math.max(1, d.staff - 1) })} plus=${() => maj({ staff: Math.min(30, d.staff + 1) })} aMoins=${d.staff > 1} /></div>
        <${Puces} val=${d.salaire} onChoix=${(v) => maj({ salaire: v })} options=${Object.entries(SAL).map(([k, x]) => [k, x[0]])} />
        <small class="b4-aide">${d.salaire === "bien" ? "+10 % de salaires : ils servent mieux, ta réputation monte." : d.salaire === "sous" ? "−15 % de salaires, mais 1 chance sur 3 qu'un salarié démissionne, et ta réputation baisse." : "Salaires normaux."}</small>
      </div>
      <div class="b3-sec"><span>TON PRIX</span><small>gratuit à changer</small></div>
      <div class="b3-carte">
        <div class="b4-lig"><span><b>Prix</b><small>${a.bande[0]} à ${a.bande[1]} € · plus cher : moins de clients, plus de marge</small></span>
          <${Pas} label="Prix" val=${String(d.prix).replace(".", ",") + " €"} moins=${() => maj({ prix: Math.max(a.bande[0], d.prix - 1) })} plus=${() => maj({ prix: Math.min(a.bande[1], d.prix + 1) })} aMoins=${d.prix > a.bande[0]} aPlus=${d.prix < a.bande[1]} /></div>
        <div class="b4-voisins">Tes voisins : ${a.voisins.map((v) => html`<span><${Pt} id=${v.id} />${nomJ(jeu, v.id)} ${v.prix} € <small>(${G_NOM[v.gamme].toLowerCase()})</small></span>`)}</div>
        <div class=${"b4-verdict " + verdict[0]}>Environ ${Math.round(c.dem)} clients par jour veulent venir · tu peux en servir ${Math.round(c.cap)}. ${verdict[1]}</div>
      </div>
      <div class="b3-carte">
        <div class="b4-lig"><b>Ton activité de l'année</b><small>estimée</small></div>
        <div class="b4-lig fin"><span>Ventes − marchandises</span><b class="pos">+ ${euros(c.marge)}</b></div>
        <div class="b4-lig fin"><span>Loyer${a.loyerPaye ? " (déjà payé à l'ouverture)" : a.loyerMult !== 1 ? " (" + (a.loyerMult > 1 ? "+" : "−") + Math.round(Math.abs(a.loyerMult - 1) * 100) + " %)" : ""}</span><b class="neg">${a.loyerPaye ? "0 €" : "− " + euros(c.loyer)}</b></div>
        <div class="b4-lig fin"><span>Salaires (${d.staff})</span><b class="neg">− ${euros(c.sal)}</b></div>
        ${c.impot > 0 && html`<div class="b4-lig fin"><span>Impôt</span><b class="neg">− ${euros(c.impot)}</b></div>`}
        <div class="b4-lig total"><b>Ce que ta boutique rapporte</b><b class=${c.activite < 0 ? "neg" : "pos"}>${c.activite < 0 ? "− " : "+ "}${euros(Math.abs(c.activite))}</b></div>
        <small class="b4-aide">${a.dernier ? `L'an dernier : bénéfice ${euros(a.dernier.resultat)} · réputation ${String(a.rep).replace(".", ",")}/5. ` : ""}Les rivaux sont supposés garder leurs prix : une indication, pas une promesse.</small>
      </div>
      <div class="b3-sec"><span>AMÉLIORER</span><small>1 par an · le prix monte à chaque achat d'une famille</small></div>
      ${a.amelios.map((x) => { const sel = d.amelio.includes(x.f); return html`<button type="button" class=${"b3-choix" + (sel ? " sel" : "")} onClick=${() => maj({ amelio: sel ? [] : [x.f] })}>
        <span class="b3-choix-c"><b>${x.nom} <small style="display:inline;color:#7B4FC0">niveau ${x.niveau} → ${x.niveau + 1}</small></b><small>${x.f === "mkt" ? "+8 % de clients, pour toujours" : x.f === "salle" ? "Meilleure réputation, pour toujours" : "+5 % de ventes et +4 % de clients, pour toujours"}</small></span>
        <b class="b3-prix">${euros(x.cout)}</b>${sel ? html`<span class="b3-ok">✓</span>` : html`<span class="b4-rond"></span>`}</button>`; })}
      <div class="b3-carte"><div class="b4-lig"><span><b>Agrandir ta boutique</b><small>${euros(a.agrandirM2)} le m² · ${a.surfaceTot} m² aujourd'hui</small></span>
        <${Puces} val=${d.agrandir} onChoix=${(v) => maj({ agrandir: v })} options=${[[0, "Non"], [10, "+10"], [20, "+20"]]} /></div></div>
      ${a.palier ? html`<div class="b3-sec"><span>LE GRAND PALIER</span><small>une voie ou l'autre, ou rien</small></div>
        ${a.renov.cout && html`<button type="button" class=${"b3-choix" + (d.renov ? " sel" : "")} onClick=${() => maj({ renov: !d.renov })}>
          <span class="b3-choix-c"><b>Grande rénovation ${a.renov.niveau ? "(niveau 2)" : ""}</b><small>+50 % d'attrait et +15 % de clients par m², pour toujours</small></span><b class="b3-prix">${euros(a.renov.cout)}</b>${d.renov ? html`<span class="b3-ok">✓</span>` : html`<span class="b4-rond"></span>`}</button>`}
        ${a.b2 ? html`<div class="b4-info">Tu as une 2e boutique (${K_NOM[a.b2.k]}, ${a.b2.surface} m²).</div>`
          : a.b2Libres.length ? html`<button type="button" class=${"b3-choix" + (d.ouvrir2 ? " sel" : "")} onClick=${() => (d.ouvrir2 ? maj({ ouvrir2: null }) : setVoirB2(!voirB2))}>
            <span class="b3-choix-c"><b>Ouvrir une 2e boutique</b><small>${d.ouvrir2 ? (() => { const l = a.b2Libres.find((x) => x.id === d.ouvrir2.local); return K_NOM[l.k] + " · " + (l.type === "coin" ? "coin" : "rue calme") + " · " + d.ouvrir2.surface + " m²"; })() : "Elle attire la clientèle de sa zone. Choisis un local libre."}</small></span>
            <b class="b3-prix">${d.ouvrir2 ? euros(d.ouvrir2.surface * a.travauxM2 + a.b2Fixe) : "dès " + euros(20 * a.travauxM2 + a.b2Fixe)}</b>${d.ouvrir2 ? html`<span class="b3-ok">✓</span>` : html`<span class="b4-rond"></span>`}</button>
            ${voirB2 && !d.ouvrir2 && html`<div class="b3-carte">${a.b2Libres.map((l) => html`<div class="b4-lig fin"><span><i class="b4-pt" style=${"background:" + K_COUL[l.k]}></i><b>${K_NOM[l.k]}</b> <small>${l.type === "coin" ? "coin" : "rue calme"}${l.metro ? " · métro" : ""} · ${l.loyerM2} €/m²</small></span>
              <span class="b4-puces">${[20, 30, 40].map((s) => html`<button type="button" onClick=${() => { maj({ ouvrir2: { local: l.id, surface: s } }); setVoirB2(false); }}>${s} m²</button>`)}</span></div>`)}</div>`}` : ""}`
        : html`<div class="b4-info">À partir de l'année 3 : une 2e boutique ou une grande rénovation.</div>`}
      <div class="b3-carte"><div class="b4-lig"><span><b>Emprunter</b><small>7 % par an · remboursé sur 5 ans dès l'an prochain</small></span>
        <${Pas} label="Emprunt" val=${euros(d.emprunt)} moins=${() => maj({ emprunt: Math.max(0, d.emprunt - 5000) })} plus=${() => maj({ emprunt: Math.min(100000, d.emprunt + 5000) })} aMoins=${d.emprunt > 0} aPlus=${d.emprunt < 100000} /></div></div>
    </div>
    <${Barre} reste=${c.reste} base=${Math.max(1, c.base)} sous=${(c.achats.length ? c.achats.map((x) => x[0]).join(" + ") : "Tes achats") + " · fin d'année ≈ " + euros(c.fin)} occupe=${occupe} texte="Le quartier →" suite=${() => { setEtape(2); window.scrollTo(0, 0); }} />
  </div>`;
  // ----- étape 2 : le quartier -----
  const resteSiTout = c.reste - c.totalEnjeux;
  return html`<div class="b3">${haut}
    <div class="b3-corps">
      ${a.annonces.length > 0 && html`<div class="b4-info">${a.annonces.map((x) => html`<div>${x.baton ? "🪵" : "🤝"} ${nomJ(jeu, x.id)} : ${x.texte.toLowerCase()}</div>`)}</div>`}
      <div class="b4-intro"><b>${a.affaires.length} affaires cette année.</b> Chacun répond en secret. Tu ne paies que si tu gagnes. Égalité : le moins bien classé l'emporte.</div>
      ${a.affaires.map((af) => { const r = d.affaires[af.i], pris = r !== undefined && r !== null;
        const setR = (v) => maj({ affaires: { ...d.affaires, [af.i]: v } });
        const effet = af.type === "promoteur" ? `+${af.m2} m² et une vitrine (+20 % d'attrait)` : af.type === "contrat" ? `+50 % ${deK(af.k)} chez toi pendant 3 ans` : af.type === "article" ? "+25 % de clients cette année" : af.type === "chef" ? "+15 % d'attrait, pour toujours" : "Seul à accepter : −30 % sur tes marchandises · à 2 : −10 % · à 3 ou plus : rien";
        return html`<div class=${"b4-affaire" + (pris ? " sel" : "")}>
          <div class="b4-affaire-h"><span class="b4-ic">${af.ic}</span><span><b>${af.titre}</b><small>${effet}</small><small class="b4-gris">${af.type === "grossiste" ? "Coût : " + euros(af.prix) : "Ton prix : " + euros(af.prix) + (af.gagnants > 1 ? " · " + af.gagnants + " gagnants" : " · 1 seul gagnant")}</small></span></div>
          ${af.type === "grossiste" ? html`<${Puces} val=${pris ? 0 : null} onChoix=${(v) => setR(v)} options=${[[null, "Je passe"], [0, "J'accepte"]]} />`
            : html`<${Puces} val=${pris ? r : null} onChoix=${(v) => setR(v)} options=${[[null, "Passer"], [0, "+0 %"], [.1, "+10 %"], [.2, "+20 %"], [.3, "+30 %"], [.5, "+50 %"]]} />`}
          ${pris && af.type !== "grossiste" && html`<small class="b4-aide">Si tu gagnes, tu paies ${euros(Math.round(af.prix * (1 + r)))}.</small>`}
        </div>`; })}
      ${a.coups.length > 0 && html`<div class="b3-sec"><span>COUP EN DOUCE</span><small>facultatif · 1 chance sur 3 d'être démasqué</small></div>
        <${Puces} val=${d.coup ? d.coup.type : null} onChoix=${(v) => maj({ coup: v ? { type: v, cible: (d.coup && d.coup.cible) || a.cibles.find((x) => x.rang === 1 && x.id !== jeu.moi.id)?.id || a.cibles[0].id } : null })}
          options=${[[null, "Aucun"]].concat(a.coups.map((x) => [x.type, x.nom + " · " + euros(x.cout)]))} />
        ${d.coup && html`<small class="b4-aide">${a.coups.find((x) => x.type === d.coup.type).effet}. Contre qui ?</small>
          <${Puces} val=${d.coup.cible} onChoix=${(v) => maj({ coup: { ...d.coup, cible: v } })} options=${a.cibles.map((x) => [x.id, nomJ(jeu, x.id) + " (" + x.rang + "e)"])} />`}`}
    </div>
    <${Barre} reste=${resteSiTout} base=${Math.max(1, c.base)} sous=${(c.enjeux.length ? "Si tu gagnes tout" : "Après tes achats") + " · fin d'année ≈ " + euros(c.fin - c.totalEnjeux)} retour=${() => setEtape(1)} occupe=${occupe} texte="Valider mon année" suite=${valider} />
  </div>`;
}

// ---------- révélation et bilan ----------
export function EcranBilan4({ code, jeu }) {
  const b = jeu.bilan4, r = b.rapport;
  const [agir, occupe] = useAgir(code);
  const moiPret = jeu.joueurs.find((j) => j.id === jeu.moi.id).pret;
  const m = b.moi;
  const lignes = [["Caisse au 1er janvier", m.debut], m.avance ? ["Loyer de l'année déjà payé à l'ouverture", m.avance] : null, m.emprunt ? ["Emprunt", m.emprunt] : null, ["Ventes − marchandises", m.marge], ["Loyer", -m.loyer], ["Salaires", -m.sal],
    m.achats ? ["Achats, affaires et embauches", -m.achats] : null, m.interets + m.capital ? ["Emprunt remboursé (intérêts compris)", -(m.interets + m.capital)] : null, m.impot ? ["Impôt", -m.impot] : null, m.frais ? ["Découvert", -m.frais] : null].filter(Boolean);
  return html`<div class="b3"><${Haut} jeu=${jeu} titre=${"Bilan · année " + b.an + " sur " + b.annees} />
    <div class="b3-corps">
      <b class="b3-t" style="font-size:22px">Ce qui s'est passé</b>
      ${r.imprevu && (() => { const im = r.imprevu, moi = im.effets[jeu.moi.id];
        const txt = (v) => (["hygiene", "panne", "taxe", "prime"].includes(im.type) ? (v < 0 ? "− " + euros(-v) : v > 0 ? "+ " + euros(v) : "rien") : im.type === "greve" ? "marchandises +10 %" : im.type === "loyers" ? "loyer +20 %" : im.type === "penurie" ? "salaires +8 %, embauches à 6 000 €" : v === 0 ? "aucun effet" : (v > 0 ? "+" : "−") + Math.abs(v) + " % de clients");
        return html`<div class="b4-imprevu"><div class="b4-imprevu-h"><span class="b4-ic">${im.ic}</span><span><small>L'IMPRÉVU DE LA PARTIE</small><b>${im.nom}</b></span></div>
          <p>${im.texte}</p>
          <div class="b4-lig fin gras"><span>Pour toi</span><span>${txt(moi)}</span></div>
          ${Object.entries(im.effets).filter(([id]) => id !== jeu.moi.id).map(([id, v]) => html`<div class="b4-lig fin"><span><${Pt} id=${id} />${nomJ(jeu, id)}</span><span>${txt(v)}</span></div>`)}</div>`; })()}
      ${r.affaires.map((af) => html`<div class=${"b3-carte" + (af.gagnants.includes(jeu.moi.id) ? " b4-gagne" : "")}>
        <b>${b.affairesTitres[af.type].ic} ${b.affairesTitres[af.type].titre}</b>
        ${af.candidats.length ? af.candidats.slice().sort((x, y) => (y.r || 0) - (x.r || 0)).map((x) => html`<div class=${"b4-lig fin" + (af.gagnants.includes(x.id) ? " gras" : "")}><span><${Pt} id=${x.id} />${nomJ(jeu, x.id)}${af.gagnants.includes(x.id) ? " 🏆" : ""}</span><span>${af.type === "grossiste" ? "accepte" : pctTxt(x.r)}</span></div>`)
          : html`<small class="b4-gris" style="display:block">Personne n'en a voulu.</small>`}
        ${af.type === "grossiste" && af.candidats.length > 1 && html`<small class="b4-aide">${af.candidats.length >= 3 ? "Trop nombreux : personne n'a de remise." : "À deux : −10 % chacun au lieu de −30 %."}</small>`}
      </div>`)}
      ${r.coups.map((x) => { const cible = x.cible === jeu.moi.id ? "toi" : nomJ(jeu, x.cible), quoi = x.type === "rumeur" ? "une rumeur" : "un débauchage";
        return html`<div class="b4-bandeau nuit"><span class="b4-ic">🗡️</span><span>${!x.de ? html`<b>Quelqu'un a lancé ${quoi} contre ${cible}.</b>`
          : x.de === jeu.moi.id ? html`<b>Tu as lancé ${quoi} contre ${cible}.</b><small>${x.pris ? "Démasqué : ta réputation baisse." : "Personne ne sait que c'est toi."}</small>`
          : html`<b>${nomJ(jeu, x.de)} a lancé ${quoi} contre ${cible}.</b><small>Démasqué : sa réputation baisse.</small>`}</span></div>`; })}
      ${r.b2.map((id) => html`<div class="b4-info">🏪 ${nomJ(jeu, id)} ${id === jeu.moi.id ? "ouvres" : "ouvre"} une 2e boutique.</div>`)}
      ${r.renov.map((id) => html`<div class="b4-info">🛠️ ${nomJ(jeu, id)} ${id === jeu.moi.id ? "rénoves" : "rénove"} en grand.</div>`)}
      <div class="b3-carte fort">
        <div class="b4-lig"><b class="b3-t" style="font-size:18px">Ta caisse</b><small>${m.clients} clients par jour servis sur ${m.demande}</small></div>
        ${lignes.map(([t, v], i) => html`<div class="b4-lig fin"><span>${t}</span><b class=${i === 0 ? "" : v < 0 ? "neg" : "pos"}>${i === 0 ? "" : v < 0 ? "− " : "+ "}${euros(Math.abs(v))}</b></div>`)}
        <div class="b4-lig total"><b>Au 31 décembre</b><b class="b3-t" style="font-size:22px">${euros(m.fin)}</b></div>
        <small class=${m.resultat >= 0 ? "pos" : "neg"}>Bénéfice de l'année : ${euros(m.resultat)} · réputation ${String(m.note).replace(".", ",")}/5</small>
      </div>
      <div class="b3-carte"><b>Ta boîte vaut ${euros(m.valeur)}</b>
        <div class="b4-lig fin"><span>Ta caisse</span><b>${euros(b.valeur.caisse)}</b></div>
        <div class="b4-lig fin"><span>La moitié de ce que tu as investi</span><b>${euros(b.valeur.investi)}</b></div>
        <div class="b4-lig fin"><span>1,5 fois ton bénéfice</span><b>${euros(b.valeur.resultat)}</b></div>
        <div class="b4-lig fin"><span>Tes dettes</span><b class="neg">− ${euros(b.valeur.dettes)}</b></div></div>
      <div class="b3-sec"><span>CLASSEMENT</span><small>à la valeur de la boîte</small></div>
      ${b.classement.map((x, i) => html`<div class=${"b4-rang" + (x.id === jeu.moi.id ? " moi" : "")}><b class="b3-t">${i + 1}</b><${Pt} id=${x.id} /><b class="b4-rang-n">${nomJ(jeu, x.id)}</b><small>${x.surface} m²${x.b2 ? " · 2 boutiques" : ""}${x.renov ? " · rénové" : ""}</small><b>${euros(x.valeur)}</b><small class=${x.mouvement > 0 ? "pos" : x.mouvement < 0 ? "neg" : ""}>${x.mouvement > 0 ? "↑ " + x.mouvement : x.mouvement < 0 ? "↓ " + -x.mouvement : "="}</small></div>`)}
      <${Plan4} q=${preparerQ(b.quartier)} jeu=${jeu} petit=${true} />
    </div>
    <div class="b3-barre"><div class="b3-barre-b"><button type="button" class="b3-suite" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : b.an >= b.annees ? "Voir le résultat final" : "Année " + (b.an + 1) + " →"}</button></div></div>
  </div>`;
}
