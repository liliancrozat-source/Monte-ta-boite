// Bêta 4 : la trésorerie au cœur. Ouverture (profil, emplacement, surface), puis chaque année
// « ta boutique » et « le quartier », la révélation et le bilan. Les estimations sont calculées ici
// à partir de la demande prévue envoyée par le serveur (rivaux comme l'an dernier) : une indication, pas une promesse.
import { useState, useEffect, useRef, useLayoutEffect } from "preact/hooks";
import { html } from "../composants.js";
import { useAgir, euros, couleurJoueur, Chrono, MenuPartie, Attente, Pastille } from "./jeu.js";
import { jouer } from "../son.js";
import { RueAnimee } from "./annee-anim.js";

const K_NOM = { aises: "Aisés", familles: "Familles", etudiants: "Étudiants", touristes: "Touristes" };
const K_CLAIR = { aises: "#FDF0D2", familles: "#DDF6E8", etudiants: "#E3F0FF", touristes: "#FFE4E0" };
const K_COUL = { aises: "#F2B134", familles: "#7BE0A8", etudiants: "#8EC5FF", touristes: "#FF9C8F" };
const K_FONCE = { aises: "#C98A00", familles: "#1E7A52", etudiants: "#3D7BD9", touristes: "#D4568C" };
const deK = (k) => (k === "etudiants" ? "d'étudiants" : k === "aises" ? "d'aisés" : "de " + K_NOM[k].toLowerCase());
const G_NOM = { entree: "Petit prix", milieu: "Classique", premium: "Chic" };
const SAL = { bien: ["Bien payés", 1.1], normal: ["Normal", 1], sous: ["Sous-payés", .85] };
const comJ = (jeu, id) => ((jeu.joueurs.find((j) => j.id === id) || {}).commerce || {}).ic || "";
const nomJ = (jeu, id) => (id === jeu.moi.id ? "Toi" : (jeu.joueurs.find((j) => j.id === id) || {}).nom || "?");
const Pt = ({ id }) => html`<i class="b4-pt" style=${"background:" + couleurJoueur(id)}></i>`;
const pctTxt = (r) => (r === 0 ? "+0 %" : "+" + Math.round(r * 100) + " %");

// ---------- en-tête ----------
const fmt1 = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
const initiale = (jeu, id) => (id ? (nomJ(jeu, id)[0] || "?").toUpperCase() : "?");
const Avatar = ({ jeu, id, t = 28 }) => html`<span class=${"b4-av" + (id && id === jeu.moi.id ? " moi" : "")} style=${`width:${t}px;height:${t}px;font-size:${Math.round(t * .45)}px;background:${id ? couleurJoueur(id) : "#3E3856"}`}>${initiale(jeu, id)}</span>`;
// pastille + prénom dessous : on sait toujours qui est qui, et « Toi » saute aux yeux
const AvNom = ({ jeu, id, t = 36 }) => html`<span class=${"b4-avnom" + (id && id === jeu.moi.id ? " moi" : "")}><${Avatar} jeu=${jeu} id=${id} t=${t} /><small>${id ? (id === jeu.moi.id ? "Toi" : nomJ(jeu, id)) : "?"}</small></span>`;
const Etoiles = ({ v }) => html`<span class="b4-etoiles" role="img" aria-label=${"Réputation " + fmt1(v) + " sur 5"}><span>★★★★★</span><span style=${"width:" + Math.max(0, Math.min(100, v / 5 * 100)) + "%"}>★★★★★</span></span>`;
export function Haut({ jeu, titre, etapes, ici, onEtape, premiere }) {
  const [plan, setPlan] = useState(false), [prof, setProf] = useState(false);
  const pr = jeu.moi && jeu.moi.profil && jeu.moi.profil.ic && !(jeu.campagne && jeu.campagne.tuto) ? jeu.moi.profil : null;
  const q = jeu.quartier4 && jeu.quartier4.locaux.some((l) => l.joueur !== undefined) ? jeu.quartier4 : null;
  const ouvrir = () => setPlan(true);
  return html`${plan && q && html`<div class="b4-voile" onClick=${() => setPlan(false)}><div class="b4-plein" onClick=${(e) => e.stopPropagation()}>
      <div class="b4-lig"><b class="b3-t" style="font-size:19px">Le quartier</b><button type="button" class="b3-pil clair" onClick=${() => setPlan(false)}>Fermer</button></div>
      <${Plan4} q=${q} jeu=${jeu} />
      <div class="b4-voisins">${jeu.joueurs.map((j) => html`<span><${Pt} id=${j.id} />${j.id === jeu.moi.id ? "Toi" : j.nom}</span>`)}</div></div></div>`}
  ${prof && pr && html`<div class="b4-voile" onClick=${() => setProf(false)}><div class="b4-plein b4-profil" onClick=${(e) => e.stopPropagation()}>
      <small>TON PROFIL</small><b class="b3-t" style="font-size:21px">${pr.ic} ${pr.nom}</b><p>${pr.force}.</p><p class="b4-gris">Apport de départ : ${euros(pr.apport)}</p>
      ${jeu.moi.commerce && html`<small style="margin-top:8px">TON COMMERCE</small><b>${jeu.moi.commerce.ic} ${jeu.moi.commerce.nom}</b>${jeu.moi.commerce.clientele && html`<p>Attire un peu plus les ${jeu.moi.commerce.clientele.plus}, un peu moins les ${jeu.moi.commerce.clientele.moins} (±10 %).</p>`}`}
      <button type="button" class="b3-pil clair" onClick=${() => setProf(false)}>Fermer</button></div></div>`}
  <div class="b3-haut">
    <div class="b3-pills"><span class="b3-pil">${titre}</span>${premiere && html`<span class="b3-pil pp-pil">1re partie</span>`}${pr && etapes && html`<button type="button" class="b3-pil clair" onClick=${() => setProf(true)} aria-label=${"Ton profil : " + pr.nom}>${pr.ic} Profil</button>`}${!etapes && q && html`<button type="button" class="b3-pil clair" onClick=${ouvrir}>🗺️ Quartier</button>`}</div>
    <${Chrono} jeu=${jeu} /><${MenuPartie} jeu=${jeu} />
  </div>
  ${etapes && html`<div class="b3-etapes">${etapes.map((n, i) => onEtape ? html`<button type="button" class=${i + 1 === ici ? "ici" : ""} onClick=${() => onEtape(i + 1)}>${i + 1 + " · " + n}</button>`
    : html`<span class=${i + 1 < ici ? "fait" : i + 1 === ici ? "ici" : ""}>${i + 1 < ici ? "✓ " + n : i + 1 + " · " + n}</span>`)}${q && html`<button type="button" class="b4-onglet-plan" onClick=${ouvrir}>🗺️ Quartier</button>`}</div>`}`;
}
// un nombre qui glisse vers sa nouvelle valeur quand il change (0,4 s), au lieu de sauter
function Roule({ v, f = (x) => Math.round(x) }) {
  const [x, setX] = useState(v), prec = useRef(v);
  useEffect(() => {
    const de = prec.current; prec.current = v;
    if (de === v || typeof de !== "number" || matchMedia("(prefers-reduced-motion: reduce)").matches) { setX(v); return; }
    let raf, t0; const pas = (t) => { t0 = t0 || t; const k = Math.min(1, (t - t0) / 400), e = 1 - Math.pow(1 - k, 3); setX(de + (v - de) * e); if (k < 1) raf = requestAnimationFrame(pas); };
    raf = requestAnimationFrame(pas); return () => cancelAnimationFrame(raf);
  }, [v]);
  return f(x);
}
function Barre({ reste, base, sous, retour, suite, texte, occupe, desactive, fin }) {
  const r = base > 0 ? Math.max(0, Math.min(1, reste / base)) : reste > 0 ? 1 : 0;
  const etat = reste < 0 ? "rouge" : r < .2 ? "orange" : "vert";
  const txt = html`<${Roule} v=${reste} f=${(x) => (fin ? (x < 0 ? "≈ − " + euros(-x) : "≈ " + euros(x)) : x < 0 ? "Il te manque " + euros(-x) : "Il te reste " + euros(x))} />`;
  return html`<div class="b3-barre"><div class="b3-barre-l"><span>${sous}</span><b class=${"b3-reste " + etat}>${txt}</b></div>
    <div class="b3-treso"><i class=${etat} style=${"width:" + (reste < 0 ? 100 : Math.max(2, r * 100)) + "%"}></i></div>
    <div class="b3-barre-b">${retour && html`<button type="button" class="b3-retour" onClick=${retour} aria-label="Écran précédent">←</button>`}
      <button type="button" class="b3-suite" disabled=${occupe || desactive} onClick=${suite}>${texte}</button></div></div>`;
}
const Pas = ({ val, moins, plus, aMoins = true, aPlus = true, label }) => html`<span class="b4-pas"><button type="button" disabled=${!aMoins} onClick=${moins} aria-label=${label + " moins"}>−</button><b class="b4-pas-v" key=${val}>${val}</b><button type="button" disabled=${!aPlus} onClick=${plus} aria-label=${label + " plus"}>+</button></span>`;
const Puces = ({ options, val, onChoix }) => html`<div class="b4-puces">${options.map(([v, t]) => html`<button type="button" class=${val === v ? "sel" : ""} onClick=${() => onChoix(v)}>${t}</button>`)}</div>`;

// ---------- le plan du quartier : 2 rues, 4 zones, 2 locaux par zone ----------
const PLACE = { no: { coin: [52, 56], calme: [4, 14] }, ne: { coin: [4, 56], calme: [52, 14] }, so: { coin: [52, 8], calme: [4, 52] }, se: { coin: [4, 8], calme: [52, 52] } };
const QUAD = { no: [0, 0], ne: [54, 0], so: [0, 54], se: [54, 54] };
export function Plan4({ q, jeu, choix, onChoisir, peutChoisir, petit, etiquette, sansLegende }) {
  const moi = jeu.moi.id;
  const metro = q.zones.find((z) => z.metro);
  return html`<div class=${"b4-plan" + (petit ? " petit" : "")}>
    ${q.zones.map((z) => html`<div class="b4-zone" style=${`left:${QUAD[z.pos][0]}%;top:${QUAD[z.pos][1]}%;background:${K_CLAIR[z.k]}`}>
      <span class=${"b4-zone-nom " + (z.pos[0] === "n" ? "haut" : "bas")}>${K_NOM[z.k].toUpperCase()}${z.foule && html` <span class="b4-foule">${[1, 2, 3].map((n) => html`<i style=${n <= z.foule ? "background:" + K_FONCE[z.k] : ""}></i>`)}</span>`}${z.tendance && html`<b class=${"b4-tend " + (z.tendance === "+" ? "up" : "down")}>${z.tendance === "+" ? "↗" : "↘"}</b>`}</span>
      ${q.locaux.filter((l) => l.pos === z.pos).map((l) => {
        const [x, y] = PLACE[l.pos][l.type], pris = l.joueur !== undefined, sel = choix === l.id;
        const etq = etiquette && etiquette(l);
        const ok = !!onChoisir && (!peutChoisir || peutChoisir(l));
        return html`<button type="button" class=${"b4-local " + l.type + (pris ? " pris" : "") + (sel ? " sel" : "") + (l.metro ? " metro" : "")} disabled=${!ok}
          style=${`left:${x}%;top:${y}%;` + (pris ? `background:${couleurJoueur(l.joueur)};color:#fff` : "")} onClick=${() => ok && onChoisir(l)}>
          ${pris ? html`<b>${comJ(jeu, l.joueur) ? comJ(jeu, l.joueur) + " " : ""}${l.joueur === moi ? "Toi" : nomJ(jeu, l.joueur)}${l.b2 ? " · 2e" : ""}</b>${etq ? html`<span class=${"b4-etq " + etq.cls}>${etq.txt}</span>` : html`<small>${l.surface} m²</small>`}`
            : html`<b>${l.type === "coin" ? "★ Carrefour" : "Rue calme"}</b>${etq ? html`<span class=${"b4-etq " + etq.cls + (sel ? " on" : "")}>${etq.txt}</span>` : html`<small>${l.loyerM2} €/m²</small>`}`}</button>`; })}
    </div>`)}
    <div class="b4-rue h"><span>GRANDE RUE</span></div><div class="b4-rue v"></div>
    ${metro && html`<span class=${"b4-metro " + metro.pos}>Ⓜ Métro</span>`}
  </div>
  ${!sansLegende && q.zones.some((z) => z.foule) && html`<div class="b4-legende"><span><span class="b4-foule"><i class="on"></i><i></i><i></i></span> peu de monde</span><span><span class="b4-foule"><i class="on"></i><i class="on"></i><i></i></span> du monde</span><span><span class="b4-foule"><i class="on"></i><i class="on"></i><i class="on"></i></span> la foule</span><span><b class="b4-tend up">↗</b> plus de clients d'ici 2 ans</span><span><b class="b4-tend down">↘</b> moins de clients d'ici 2 ans</span><small class="b4-legende-note">Le loyer est fixé selon le monde à l'ouverture. Les clients, eux, suivent les flèches.</small></div>`}`;
}
const preparerQ = (q) => q;

// ---------- ouverture ----------
export function EcranOuverture4({ code, jeu }) {
  const o = jeu.ouverture4, pr = o.profil, repli = o.repli;
  const base = o.mien || (repli && o.voeu) || {};
  const [local, setLocal] = useState(repli ? null : base.local ?? null);
  const [gamme, setGamme] = useState(o.gammeImposee || base.gamme || "milieu");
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
        : jeu.campagne && jeu.campagne.tuto ? "" : html`${[["LE CLIMAT", o.climat.climat], ["LA RÈGLE DU QUARTIER", o.climat.regle]].map(([t, c]) => html`<div class="b4-bandeau nuit"><span class="b4-ic">${c.ic}</span><span><small>${t}</small><b>${c.nom}</b><small class="b4-desc">${c.desc}</small>${c.tags.length > 0 && html`<span class="b4-tags">${c.tags.map((x) => html`<span><i style=${"background:" + K_COUL[x.k]}></i>${K_NOM[x.k]} ${x.fleche} ${x.quand}</span>`)}</span>`}</span></div>`)}
          <div class="b4-info"><b>${pr.nom}</b> · apport ${euros(pr.apport)} · ${pr.atout}</div>`}
      <div class="b3-sec"><span>OÙ OUVRIR ?</span><small>★ carrefour : passant et cher · rue calme : plus de m² pour le prix · la foule fait monter le loyer</small></div>
      <${Plan4} q=${preparerQ(q)} jeu=${jeu} choix=${local} onChoisir=${(x) => setLocal(x.id)} peutChoisir=${(x) => x.joueur === undefined} />
      ${l && html`<div class="b4-info">${K_NOM[l.k]} · ${l.type === "coin" ? "au carrefour (★)" : "rue calme"}${l.metro ? " · près du métro (plus de passage)" : ""} · loyer ${l.loyerM2} € le m² par an</div>`}
      ${l && html`
        <div class="b3-sec"><span>TA GAMME</span><small>${o.gammeImposee ? "imposée dans ce niveau" : "pour toute la partie"}</small></div>
        <div class="b4-gammes">${Object.entries(o.gammes).filter(([g]) => !o.gammeImposee || g === o.gammeImposee).map(([g, x]) => html`<button type="button" class=${gamme === g ? "sel" : ""} onClick=${() => setGamme(g)}>
          <b>${G_NOM[g]}</b><small>${x.bande[0]} à ${x.bande[1]} €</small><span>${x.vise.map((k) => html`<i style=${"background:" + K_COUL[k]} title=${K_NOM[k]}></i>`)}</span><small>${x.vise.map((k) => K_NOM[k].toLowerCase()).join(", ")}</small></button>`)}</div>
        <div class="b3-carte fort">
          <div class="b4-lig"><span><b>Surface</b><small>travaux ${pr.travauxM2} €/m² · loyer ${euros(loyer)} par an</small></span>
            <${Pas} label="Surface" val=${surface + " m²"} moins=${() => setSurface(Math.max(20, surface - 5))} plus=${() => setSurface(Math.min(90, surface + 5))} aMoins=${surface > 20} aPlus=${surface < 90} /></div>
          <div class="b4-chiffres"><span><small>Travaux</small><b>${euros(travaux)}</b></span><span><small>1 an de loyer</small><b>${euros(loyer)}</b></span><span><small>Clients max par jour</small><b>${Math.round(surface * G.m2)}</b></span></div>
          <small class="b4-aide">${G_NOM[gamme]} : 1 salarié sert ${G.prod} clients par jour. La 1re année de loyer se paie à l'ouverture. Ensuite, loyer et salaires se paient au fil de l'année avec tes ventes.</small>
        </div>
        ${o.sansEmprunt ? html`<div class="b4-bandeau rouge"><span class="b4-ic">🏦</span><span><b>Sans la banque :</b> personne ne peut emprunter dans ce niveau.</span></div>` : html`<div class="b3-carte"><div class="b4-lig"><span><b>Emprunter pour ouvrir</b><small>7 % par an · remboursé sur 5 ans</small></span>
          <${Pas} label="Emprunt" val=${euros(emprunt)} moins=${() => setEmprunt(Math.max(0, emprunt - 5000))} plus=${() => setEmprunt(Math.min(80000, emprunt + 5000))} aMoins=${emprunt > 0} aPlus=${emprunt < 80000} /></div></div>`}`}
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
  const disp = (l) => (o.litiges || []).find((x) => x.local === l.id);
  const litiges = (o.litiges || []).length ? html`<div class="b4-litiges">
    ${o.quartier && html`<${Plan4} q=${o.quartier} jeu=${jeu} petit=${true} sansLegende=${true} etiquette=${(l) => (disp(l) ? { txt: "🔥 disputé", cls: "dispute" } : o.mien && o.mien.local === l.id ? { txt: "ton local", cls: "ici" } : null)} />`}
    ${o.litiges.map((x) => html`<div class="b3-carte b4-litige">
      <b class="b4-litige-t">🔥 ${x.type === "coin" ? "Le carrefour" : "La rue calme"} des ${K_NOM[x.k].toLowerCase()}</b>
      <ul class="j-statuts">${x.ids.map((id) => { const j = jeu.joueurs.find((y) => y.id === id) || { id, nom: "?" }, ok = x.envoye.includes(id);
        return html`<li class=${ok ? "pret" : "attend"}><${Pastille} j=${j} petit eteint=${!ok} /><span class="n">${id === jeu.moi.id ? "Toi" : j.nom}</span><span class="s">${ok ? "✓ Offre faite" : "Réfléchit…"}</span></li>`; })}</ul></div>`)}
      <p class="b4-litige-pied">Les montants restent secrets. Le plus offrant prend le local.</p></div>` : html`<${Attente} jeu=${jeu} />`;
  if (!c) return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">${o.enDispute > 1 ? o.enDispute + " locaux sont disputés" : "Un local est disputé"}</b><p>Ton local est à toi. On attend que ces joueurs fassent leur offre : ça ne prend que quelques secondes.</p></div>${litiges}</div></div>`;
  if (c.mienne !== null) return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Offre envoyée : ${euros(c.mienne)}</b><p>Résultat dans quelques secondes. Si quelqu'un offre plus, tu choisiras un autre local.</p></div>${litiges}</div></div>`;
  const reste = c.reste - montant;
  return html`<div class="b3"><${Haut} jeu=${jeu} titre="Ouverture" />
    <div class="b3-corps">
      <div class="b4-imprevu"><div class="b4-imprevu-h"><span class="b4-ic">🔥</span><span><small>LOCAL DISPUTÉ</small><b>${c.autres.map((x) => nomJ(jeu, x)).join(", ")} ${c.autres.length > 1 ? "veulent" : "veut"} aussi ${c.type === "coin" ? "le carrefour" : "la rue calme"} des ${K_NOM[c.k].toLowerCase()}</b></span></div>
        <p>Chacun propose en secret un prix d'entrée (le « pas-de-porte »). Le plus offrant prend le local, les autres en choisissent un autre. Tu ne paies que si tu gagnes.</p></div>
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
        return html`<div class="b3-carte b4-dispute"><b>🔥 Local disputé : ${l.type === "coin" ? "le carrefour" : "la rue calme"} des ${K_NOM[l.k] ? K_NOM[l.k].toLowerCase() : ""}</b>
          <small class="b4-aide" style="margin-top:2px">Chacun a proposé en secret un pas-de-porte (${euros(baseP)} minimum). Le plus offrant l'emporte.</small>
          ${d.offres.map((x) => html`<div class=${"b4-lig fin" + (x.id === d.gagnant ? " gras" : "")}><span><${Pt} id=${x.id} />${nomJ(jeu, x.id)}${x.id === d.gagnant ? " 🏆" : ""}</span><span>${euros(x.montant)}</span></div>`)}
          <small class="b4-aide">${(() => { const p = d.offres.filter((x) => x.id !== d.gagnant).map((x) => x.id); return p.length > 1 ? p.map((x) => nomJ(jeu, x)).join(", ") + " ont pris d'autres locaux." : p[0] === jeu.moi.id ? "Tu as pris un autre local." : nomJ(jeu, p[0]) + " a pris un autre local."; })()}</small></div>`; })
        : html`<div class="b4-info">Aucun local disputé : chacun a eu celui qu'il voulait.</div>`}
      <div class="b3-carte b4-ouv">${locs.map((l) => { const cm = (jeu.joueurs.find((j) => j.id === l.joueur) || {}).commerce;
        return html`<div class="b4-ouv-l"><${Pt} id=${l.joueur} /><div class="t"><b>${nomJ(jeu, l.joueur)}${l.b2 ? " (2e boutique)" : ""}</b><small>${cm && !l.b2 ? cm.ic + " " + cm.nom + " · " : ""}${K_NOM[l.k]} · ${l.type === "coin" ? "carrefour" : "rue calme"}${l.metro ? " · métro" : ""}</small>
          ${cm && !l.b2 && cm.clientele && html`<small class="b4-com">${cm.partage > 2 ? html`<s class="annule">↑ ${cm.clientele.plus}</s>` : html`<i class="pos">↑ ${cm.clientele.plus}${cm.partage === 2 ? " (partagé)" : ""}</i>`} <i class="neg">↓ ${cm.clientele.moins}</i></small>`}</div><b class="m2">${l.surface} m²</b></div>`; })}</div>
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
  for (const af of a.affaires) { const r = d.affaires[af.i]; if (r === undefined || r === null || af.indispo || af.type === "associe") continue; enjeux.push([af.titre, af.type === "grossiste" ? af.prix : Math.round(af.prix * (1 + r))]); }
  const totalAchats = achats.reduce((s, x) => s + x[1], 0), totalEnjeux = enjeux.reduce((s, x) => s + x[1], 0);
  const base = a.caisse - a.charges.remb - embauche;
  const reste = base - totalAchats + d.emprunt;
  // estimation de l'année (sans les achats)
  const surf = a.surfaceTot + d.agrandir + (d.ouvrir2 ? d.ouvrir2.surface : 0);
  const capSalle = surf * a.m2 * (1 + .15 * (a.renov.niveau + (d.renov ? 1 : 0))), capEquipe = d.staff * a.prod;
  const cap = Math.min(capSalle, capEquipe);
  const dem = demandeA(a.prev, d.prix);
  const servi = Math.min(dem, cap);
  const ventes = servi * d.prix * a.jours * (1 + .05 * a.carte);
  const loyer = a.charges.loyer + d.agrandir * a.loyerM2 * a.loyerMult;
  const marge = ventes * (1 - a.march);
  const avant = marge - loyer - sal - a.interets;
  const impot = Math.max(0, avant) * a.impot;
  const resultat = avant - impot;
  const activite = marge - loyer - sal - impot + (a.loyerPaye || 0); // ce qui rentre en caisse au fil de l'année (les intérêts sont dans le remboursement ; le loyer de l'année 1 est déjà payé)
  return { reste, achats, enjeux, totalAchats, totalEnjeux, embauche, sal, loyer, marge, impot, activite, cap, capSalle, capEquipe, dem, servi, ventes, resultat, base, fin: reste + activite };
}
// tes achats de l'année qui amènent des clients (la prévision ne les compte pas)
function achatsClients(d) {
  const l = [];
  if ((d.amelio || []).includes("mkt")) l.push("ton marketing");
  if ((d.amelio || []).includes("carte")) l.push("ta carte");
  if (d.renov) l.push("ta rénovation");
  if (d.ouvrir2) l.push("ta 2e boutique");
  if (!l.length) return "tes achats vont";
  return (l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l.at(-1) + " vont" : l[0] + " va");
}
// ce qui limite les clients servis : l'équipe ou la salle
function causeClients(dem, cap, capSalle, capEquipe, debauche, prevu, raisons) {
  const refus = Math.round(dem - cap);
  const plus = prevu != null ? Math.round(dem - prevu) : 0;
  if (refus >= 1 && !debauche && plus >= 2 && prevu < cap) return ["rouge", refus + (refus > 1 ? " repartent" : " repart") + " sans être servis.",
    plus + " clients de plus que prévu" + (raisons && raisons.length ? " (" + raisons.join(", ") + ")" : "") + " : " + (capEquipe < capSalle ? "ton équipe" : "ta salle") + " n'a pas suivi."];
  if (refus >= 1) return ["rouge", refus + (refus > 1 ? " repartent" : " repart") + " sans être servis.",
    capEquipe < capSalle ? (debauche ? "Limité par ton équipe : " + debauche + " salarié" + (debauche > 1 ? "s débauchés." : " débauché.") : "Limité par ton équipe : ta salle pourrait en servir " + Math.round(capSalle) + ".") : "Limité par ta salle : ton équipe pourrait en servir " + Math.round(capEquipe) + "."];
  if (capEquipe > dem * 1.3) return ["orange", "Tout le monde est servi.", "Ton équipe pourrait en servir " + Math.round(capEquipe) + " : des salaires en trop."];
  return ["vert", "Tout le monde est servi.", ""];
}
function Jauge({ titre, dem, cap, servisTxt = "tu peux servir", rep, repAvant, cause, note, sous }) {
  const mx = Math.max(dem, cap, 1) * 1.12, w = (v) => Math.max(0, Math.min(100, v / mx * 100)) + "%";
  const fl = repAvant == null ? "" : rep > repAvant + .04 ? "↑" : rep < repAvant - .04 ? "↓" : "";
  return html`<div class="b3-carte b4-jauge">
    <div class="b4-jauge-h"><span>${titre}</span><span class="b4-jauge-rep"><${Etoiles} v=${rep} /> ${repAvant != null && Math.abs(rep - repAvant) >= .05 ? fmt1(repAvant) + " → " : ""}${fmt1(rep)}${fl && html` <b class=${fl === "↑" ? "pos" : "neg"}>${fl}</b>`}</span></div>
    ${sous && html`<small class="b4-jauge-sous">${sous}</small>`}
    <div class="b4-jauge-b"><i class="dem" style=${"width:" + w(dem)}></i><i class=${"servi" + (dem > cap ? " coupe" : "")} style=${"width:" + w(Math.min(dem, cap))}></i><i class="cap" style=${"left:" + w(cap)}></i></div>
    <div class="b4-jauge-l"><span><i></i>veulent venir : <${Roule} v=${dem} /></span><span><b>|</b> ${servisTxt} : <${Roule} v=${cap} /></span></div>
    ${cause && html`<div class=${"b4-cause " + cause[0]}><b>${cause[1]}</b>${cause[2] ? " " + cause[2] : ""}</div>`}
    ${note && html`<small class="b4-jauge-note">${note}</small>`}
  </div>`;
}
// la jauge de l'écran de décision : au milieu, elle s'arrête en haut en version fine quand on descend plus bas
function JaugeVive({ dem, cap, rep, cause }) {
  const sen = useRef(null), boite = useRef(null), haute = useRef(0), [petite, setPetite] = useState(false), [info, setInfo] = useState(false);
  // en version fine, la place qu'elle libère est rendue en marge : la page ne saute pas quand elle se resserre
  useLayoutEffect(() => { const el = boite.current; if (!el) return;
    if (!petite) { el.style.marginBottom = ""; haute.current = el.offsetHeight; } else el.style.marginBottom = Math.max(0, haute.current - el.offsetHeight) + "px"; });
  useEffect(() => { const el = sen.current; if (!el || !window.IntersectionObserver) return;
    const o = new IntersectionObserver(([e]) => setPetite(!e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(el); return () => o.disconnect(); }, []);
  const mx = Math.max(dem, cap, 1) * 1.12, w = (v) => Math.max(0, Math.min(100, v / mx * 100)) + "%", repartent = Math.max(0, dem - cap);
  return html`<div class="b4-sentinelle" ref=${sen}></div><section ref=${boite} class=${"b4-jv" + (petite ? " petite" : "")} aria-live="polite">
    <div class="b4-jv-h"><span>CLIENTS PAR JOUR</span><span class="b4-jauge-rep"><${Etoiles} v=${rep} /> ${fmt1(rep)}<button type="button" class="b4-jv-i" onClick=${() => setInfo(!info)} aria-label="Ce que la jauge compte" aria-expanded=${info}>i</button></span></div>
    <div class="b4-jv-n"><span><b><${Roule} v=${dem} /></b> veulent venir</span><span><b><${Roule} v=${Math.min(dem, cap)} /></b> servis</span><span class=${"rep" + (repartent < .5 ? " zero" : "")}><b><${Roule} v=${repartent} /></b> repartent</span></div>
    <div class="b4-jauge-b"><i class="dem" style=${"width:" + w(dem)}></i><i class=${"servi" + (dem > cap ? " coupe" : "")} style=${"width:" + w(Math.min(dem, cap))}></i><i class="cap" style=${"left:" + w(cap)}></i></div>
    ${cause && html`<div class=${"b4-cause " + cause[0]} key=${cause[0] + cause[1]}><b>${cause[1]}</b>${cause[2] ? " " + cause[2] : ""}</div>`}
    ${info && html`<small class="b4-jauge-sous"><span class="jg-oui">✓ Compté : l'annonce de l'année, les tendances, ton prix, ton équipe et tes agrandissements.</span><span class="jg-non">✗ Pas compté : ce que feront les rivaux, les affaires, et les clients que tes achats attirent.</span></small>`}
  </section>`;
}
// ton prix sur la rue, avec ceux de tes voisins
function RuePrix({ jeu, a, prix }) {
  const ps = [a.bande[0], a.bande[1], prix, ...a.voisins.map((v) => v.prix)], lo = Math.min(...ps), hi = Math.max(...ps), x = (p) => (hi > lo ? (p - lo) / (hi - lo) * 100 : 50) + "%";
  // voisins au même prix : regroupés sur un seul repère ; repères trop proches : un sur deux monte d'un cran
  const grp = []; for (const v of [...a.voisins].sort((u, w) => u.prix - w.prix)) { const g = grp.at(-1); if (g && g.prix === v.prix) g.ids.push(v.id); else grp.push({ prix: v.prix, ids: [v.id] }); }
  let der = -1e9, rang = 0;
  const pos = grp.map((g) => { const px = (g.prix - lo) / Math.max(1e-9, hi - lo); rang = px - der < .14 ? 1 - rang : 0; der = px; return [g, rang]; });
  return html`<div class="b4-rue-prix" aria-hidden="true"><div class="piste"></div><div class="zone" style=${"left:" + x(a.bande[0]) + ";width:calc(" + x(a.bande[1]) + " - " + x(a.bande[0]) + ")"}></div>
    ${pos.map(([g, r]) => html`<span class=${"vois" + (r ? " r2" : "")} style=${"left:" + x(g.prix)}><em>${String(g.prix).replace(".", ",")} €</em><span>${g.ids.map((id) => html`<i style=${"background:" + couleurJoueur(id)}>${initiale(jeu, id)}</i>`)}</span></span>`)}
    <span class="moi" style=${"left:" + x(prix)}><i></i></span></div>
    <div class="b4-bornes"><span>${String(lo).replace(".", ",")} €</span><span>${String(hi).replace(".", ",")} €</span></div>`;
}
// ce qui limite : l'équipe ou la salle
function Goulot({ equipe, salle, dem }) {
  const mx = Math.max(equipe, salle, dem, 1) * 1.05, lim = equipe < salle ? "eq" : "salle";
  return html`<div class="b4-goulot"><span class=${lim === "eq" ? "lim" : ""}>Équipe</span><span class="b"><i style=${"width:" + equipe / mx * 100 + "%"}></i></span><b>${Math.round(equipe)}</b>
    <span class=${lim === "salle" ? "lim" : ""}>Salle</span><span class="b"><i style=${"width:" + salle / mx * 100 + "%"}></i></span><b>${Math.round(salle)}</b></div>`;
}
// l'année estimée en cascade
function Cascade({ lignes, total }) {
  const M = Math.max(1, lignes.reduce((s, l) => s + Math.max(0, l[1]), 0)) * 1.02; let x = 0;
  return html`<div class="b4-cascade">${lignes.map(([n, v]) => { const de = v > 0 ? x : x + v; x += v;
    return html`<div class="b4-casc"><span>${n}</span><span class="b"><i style=${`left:${Math.max(0, de) / M * 100}%;width:${Math.abs(v) / M * 100}%`} class=${v >= 0 ? "p" : "n"}></i></span><b class=${v >= 0 ? "pos" : "neg"}>${v ? (v > 0 ? "+ " : "− ") + euros(Math.abs(v)) : "0 €"}</b></div>`; })}
    <div class="b4-casc tot"><span><b>Ton année</b></span><span class="b"><i class="t" style=${`left:${Math.max(0, Math.min(total, 0)) / M * 100}%;width:${Math.abs(total) / M * 100}%`}></i></span><b>${(total < 0 ? "− " : "+ ") + euros(Math.abs(total))}</b></div></div>`;
}
const EFFET_SAL = { bien: ["+10 % de salaires · ", "ta réputation monte", "pos"], normal: ["Salaires normaux · ", "ta réputation ne bouge pas pour ça", ""], sous: ["−15 % de salaires · ", "ta réputation baisse", "neg"] };
const EFFET_FAM = { mkt: ["📣", "+8 % de clients qui veulent venir"], salle: ["🛋️", "Ta réputation monte plus haut chaque année"], carte: ["📋", "Chaque client dépense 5 % de plus, et +4 % de clients"] };
const AVANT = new Set(["taxe", "loyers", "penurie", "prime"]);
const pips = (n) => html`<span class="b4-pips">${[0, 1, 2, 3].map((i) => html`<i class=${i < n ? "on" : ""}></i>`)}</span>`;

export function EcranAnnee4({ code, jeu }) {
  const a = jeu.annee4;
  const [etape, setEtape] = useState(1);
  const [vue, setVue] = useState(null); // null, "grandir" ou "ameliorer"
  const [avantVue, setAvantVue] = useState(null);
  const [coupOuvert, setCoupOuvert] = useState(false);
  const cleOuv = "mtb-ouv4-" + code + "-" + a.an;
  const nouveaux = a.nouveaux || [];
  const aOuverture = !!(a.imprevu || (a.handicap && (a.handicap.baton || a.handicap.aide)) || nouveaux.length);
  const [ouverture, setOuverture] = useState(() => { if (!aOuverture || jeu.mesDecisions) return false; try { return !sessionStorage.getItem(cleOuv); } catch (e) { return true; } });
  useEffect(() => { window.scrollTo(0, 0); }, [a.an, etape, ouverture]);
  // une feuille ouverte (grandir, améliorer, emprunter) : la jauge vient s'arrêter en haut, en version fine, juste au-dessus
  useEffect(() => {
    if (!vue) { document.body.classList.remove("b4-feuille-ouverte"); return; }
    document.body.classList.add("b4-feuille-ouverte");
    const sen = document.querySelector(".b4-sentinelle");
    if (sen) requestAnimationFrame(() => window.scrollTo(0, window.scrollY + sen.getBoundingClientRect().top + 12));
    return () => document.body.classList.remove("b4-feuille-ouverte");
  }, [vue]);
  // brouillon gardé dans le navigateur : si l'écran se recharge (veille, reconnexion), on retrouve ses choix
  const cleBrouillon = "mtb-brouillon-" + code + "-" + a.an;
  const init = () => {
    const m = jeu.mesDecisions;
    if (m) return { ...m, affaires: m.affaires || {}, amelio: m.amelio || [] };
    try { const b = JSON.parse(sessionStorage.getItem(cleBrouillon) || "null"); if (b && typeof b === "object") return b; } catch (e) { /* rien */ }
    const staff = a.staff || Math.max(1, Math.round(demandeA(a.prev, a.prix) / a.prod));
    return { staff, prix: a.prix, salaire: a.salaire, amelio: [], agrandir: 0, emprunt: 0, renov: false, ouvrir2: null, affaires: {}, coup: null };
  };
  const [d, setD] = useState(init);
  useEffect(() => { if (jeu.mesDecisions) return; try { sessionStorage.setItem(cleBrouillon, JSON.stringify(d)); } catch (e) { /* rien */ } }, [d]);
  const [agir, occupe] = useAgir(code);
  const titre = "Année " + a.an + " sur " + a.annees;
  if (jeu.mesDecisions && jeu.mesDecisions.valide) return html`<div class="b3"><${Haut} jeu=${jeu} titre=${titre} /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Année validée</b><p>On attend les autres, puis on découvre ce qui s'est passé.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  const maj = (o) => setD((x) => ({ ...x, ...o }));
  const c = calculer(a, d);
  const ev = a.evenement;
  const annonceTxt = `${ev.pct > 0 ? "+" : "−"}${Math.abs(ev.pct)} % ${deK(ev.k)} dans le quartier`;
  const baton = a.handicap && a.handicap.baton, aide = a.handicap && a.handicap.aide;
  const batonTxt = baton && `${baton.type === "attrait" ? "−" : "+"}${baton.effet} % cette année${baton.niveau > 1 ? " · " + baton.niveau + "e année en tête" : ""}`;

  // ----- début d'année, en plein écran, seulement quand ça te touche -----
  if (ouverture) {
    const fermer = () => { try { sessionStorage.setItem(cleOuv, "1"); } catch (e) { /* rien */ } setOuverture(false); };
    return html`<div class="b3 nuit"><${Haut} jeu=${jeu} titre=${titre} />
      <div class="b3-corps b4-ouv">
        <div class="b4-ouv-an"><small>ANNÉE</small><b class="b3-t">${a.an}</b><small>sur ${a.annees}</small></div>
        <div class="b4-ouv-bloc"><span class="b4-ic">📣</span><span><small>ANNONCÉ À TOUS</small><b>${annonceTxt}</b></span></div>
        ${a.imprevu && html`<div class="b4-ouv-bloc rouge"><span class="b4-ic">${a.imprevu.ic}</span><span><small>L'IMPRÉVU DE LA PARTIE</small><b>${a.imprevu.nom}</b><em>${a.imprevu.texte}</em></span></div>`}
        ${baton && html`<div class="b4-ouv-bloc rouge"><span class="b4-ic">🪵</span><span><small>TU ES 1ER</small><b>${baton.texte}</b><em>${batonTxt}</em></span></div>`}
        ${aide && html`<div class="b4-ouv-bloc vert"><span class="b4-ic">🤝</span><span><small>COUP DE POUCE</small><b>${aide.texte}</b><em>cette année</em></span></div>`}
        ${nouveaux.length > 0 && html`<div class="b4-ouv-bloc"><span class="b4-ic">🏪</span><span><small>LE QUARTIER A CHANGÉ</small><b>${nouveaux.map((x) => nomJ(jeu, x.id) + " ouvre une 2e boutique").join(" · ")}</b></span></div>
          ${jeu.quartier4 && html`<${Plan4} q=${jeu.quartier4} jeu=${jeu} petit=${true} />`}`}
      </div>
      <div class="b3-barre"><div class="b3-barre-b"><button type="button" class="b3-suite" onClick=${fermer}>C'est parti →</button></div></div>
    </div>`;
  }

  const valider = async () => { const ok = await agir("decisions", { ...d, valide: true }); if (ok) jouer("caisse"); };
  const aller = (n) => { setVue(null); setEtape(n); };
  // Première partie : 1 = prix et équipe, 2 = + affaires et salaires, 3 = tout (3 aussi pour un joueur sans aide)
  const pp = a.premiere, niv = pp ? pp.niveau : 3, nouveauAn = pp && a.an === niv ? niv : 0;
  const seule = (!a.affaires.length && !a.coups.length) || niv < 2; // campagne niveau 1, ou année 1 d'une première partie : une seule étape
  const coupsOk = niv >= 3 && a.coups.length > 0;
  // réglage conseillé : prix de référence, et juste assez de salariés pour servir ceux qui viennent (dans la limite de la salle)
  const conseil = () => { const dem = calculer(a, { ...d, prix: pp.ref }).dem; const st = Math.max(1, Math.min(30, Math.ceil(Math.min(dem, a.capSalle) / a.prod))); maj({ prix: pp.ref, staff: st }); };
  const haut = seule ? html`<${Haut} jeu=${jeu} titre=${titre} premiere=${!!pp} />` : html`<${Haut} jeu=${jeu} titre=${titre} etapes=${["Ta boutique", "Les affaires"]} ici=${etape} onEtape=${aller} premiere=${!!pp} />`;
  const ouvrirVue = (v) => { setAvantVue({ agrandir: d.agrandir, ouvrir2: d.ouvrir2, amelio: d.amelio, renov: d.renov, emprunt: d.emprunt }); setVue(v); };
  const annuler = () => { if (avantVue) maj(avantVue); setVue(null); };
  const finSous = "Il te restera fin décembre";

  // ----- grandir, améliorer, emprunter : en feuille par-dessus l'écran, la jauge reste visible en haut -----
  const corpsGrandir = () => {
    const q = jeu.quartier4, moi = jeu.moi.id;
    const peutOuvrir = a.palier && !a.b2;
    const libre = (l) => l.joueur === undefined && peutOuvrir && a.b2Libres.some((x) => x.id === l.id);
    const ici = (l) => l.joueur === moi && !l.b2;
    const monLocal = q.locaux.find(ici);
    const choix = d.ouvrir2 ? d.ouvrir2.local : monLocal && monLocal.id;
    const lo = d.ouvrir2 && a.b2Libres.find((x) => x.id === d.ouvrir2.local);
    const ouvrirIci = (l) => maj({ ouvrir2: { local: l.id, surface: (d.ouvrir2 && d.ouvrir2.surface) || 30 }, agrandir: 0 });
    const der = a.dernier;
    return html`
        <div class="b4-lig"><b class="b3-t" style="font-size:21px">Grandir</b><button type="button" class="b3-pil clair" onClick=${annuler}>✕ Annuler</button></div>
        <small class="b4-aide" style="margin-top:-6px">${peutOuvrir ? "Touche ta boutique pour l'agrandir, ou un local libre pour en ouvrir une 2e. Tu peux changer d'avis." : a.b2 ? "Tu as déjà une 2e boutique : tu peux encore agrandir la première." : "Tu peux agrandir ta boutique. Une 2e boutique sera possible dès l'année 3."}</small>
        <${Plan4} q=${q} jeu=${jeu} choix=${choix} peutChoisir=${(l) => ici(l) || libre(l)}
          onChoisir=${(l) => (ici(l) ? maj({ ouvrir2: null }) : ouvrirIci(l))}
          etiquette=${(l) => (ici(l) ? { txt: "↔ agrandir", cls: "ici" } : libre(l) ? { txt: "+ ouvrir", cls: "libre" } : null)} />
        <div class="b4-deux">
          <button type="button" class=${"b4-option" + (!d.ouvrir2 ? " sel" : "")} onClick=${() => maj({ ouvrir2: null })}><b>↔ Agrandir ici</b><small>+ de la place<br />mêmes clients</small><b>${euros(a.agrandirM2)} le m²</b></button>
          <button type="button" class=${"b4-option" + (d.ouvrir2 ? " sel" : "")} disabled=${!peutOuvrir} onClick=${() => { if (!d.ouvrir2 && a.b2Libres[0]) ouvrirIci(a.b2Libres[0]); }}><b>+ 2e boutique</b><small>+ de la place<br />+ les clients d'une autre zone</small><b>${peutOuvrir ? euros(a.travauxM2) + " le m² + " + euros(a.b2Fixe) : a.b2 ? "déjà faite" : "dès l'année 3"}</b></button>
        </div>
        ${d.ouvrir2 && lo ? html`<div class="b3-carte"><small class="b4-aide" style="margin:0 0 6px;font-weight:700">${K_NOM[lo.k]} · ${lo.type === "coin" ? "le carrefour" : "rue calme"}${lo.metro ? " · près du métro" : ""} · loyer ${lo.loyerM2} € le m² par an</small>
            <div class="b4-lig"><span><b>Surface</b><small>coût : ${euros(d.ouvrir2.surface * a.travauxM2 + a.b2Fixe)}</small></span>
            <${Pas} label="Surface" val=${d.ouvrir2.surface + " m²"} moins=${() => maj({ ouvrir2: { ...d.ouvrir2, surface: Math.max(20, d.ouvrir2.surface - 10) } })} plus=${() => maj({ ouvrir2: { ...d.ouvrir2, surface: Math.min(60, d.ouvrir2.surface + 10) } })} aMoins=${d.ouvrir2.surface > 20} aPlus=${d.ouvrir2.surface < 60} /></div></div>`
          : html`<div class="b3-carte"><b>Agrandir</b><small class="b4-aide" style="margin-top:2px">${a.surfaceTot} m² aujourd'hui · ${a.loyerM2} € de loyer en plus par m² chaque année</small>
            <${Puces} val=${d.agrandir} onChoix=${(v) => maj({ agrandir: v })} options=${[[0, "Non"], [10, "+10 m²"], [20, "+20 m²"]]} />
            ${d.agrandir > 0 && html`<small class="b4-aide">Coût : ${euros(d.agrandir * a.agrandirM2)}</small>`}</div>`}
        ${der && html`<small class="b4-aide" style="text-align:center">${der.demande > der.servi ? `L'an dernier, ${der.demande - der.servi} client${der.demande - der.servi > 1 ? "s" : ""} par jour ${der.demande - der.servi > 1 ? "sont repartis" : "est reparti"} sans être servi${der.demande - der.servi > 1 ? "s" : ""}.` : "L'an dernier, tout le monde a été servi."}</small>`}
`;
  };

  const corpsAmeliorer = () => {
    const plein = c.cap <= c.dem * 1.02;
    const plusDe = (f, def) => Math.max(1, Math.round(c.dem * ((a.ratios && a.ratios[f]) || def) - c.dem));
    const chezToi = (f) => f === "mkt" ? `≈ +${plusDe("mkt", 1.08)} clients par jour qui veulent venir.` : f === "carte" ? `chaque client dépense 5 % de plus, et ≈ +${plusDe("carte", 1.04)} clients par jour.` : "Ta réputation montera un peu plus chaque année.";
    return html`
        <div class="b4-lig"><b class="b3-t" style="font-size:21px">Améliorer</b><button type="button" class="b3-pil clair" onClick=${annuler}>✕ Annuler</button></div>
        <small class="b4-aide" style="margin-top:-6px">Une amélioration par an, et elle reste pour toute la partie. Plus une famille est haute, plus le niveau suivant coûte cher.</small>
        ${a.amelios.map((x) => { const sel = d.amelio.includes(x.f), [ic, eff] = EFFET_FAM[x.f];
          return html`<button type="button" class=${"b4-fam" + (sel ? " sel" : "")} onClick=${() => maj({ amelio: sel ? [] : [x.f] })}>
            <span class="b4-fam-h"><span class="b4-ic" style="font-size:26px">${ic}</span><span class="b4-fam-n"><b>${x.nom}</b>${pips(x.niveau)}<small>niveau ${x.niveau}</small></span><b class="b3-t">${euros(x.cout)}</b>${sel ? html`<span class="b3-ok">✓</span>` : html`<span class="b4-rond"></span>`}</span>
            <span class="b4-fam-e">${eff}</span>
            ${sel && html`<span class="b4-fam-chez">Chez toi : <b>${chezToi(x.f)}</b>${plein && x.f !== "salle" ? " Ta boutique sert déjà au maximum : sans plus de place ou de salariés, ils repartiront." : ""}</span>`}
          </button>`; })}
        ${a.palier && a.renov.cout ? html`<div class="b3-sec"><span>LE GRAND PALIER</span><small>dès l'année 3</small></div>
          <button type="button" class=${"b4-fam pointille" + (d.renov ? " sel" : "")} onClick=${() => maj({ renov: !d.renov })}>
            <span class="b4-fam-h"><span class="b4-ic" style="font-size:26px">🔨</span><span class="b4-fam-n"><b>Grande rénovation${a.renov.niveau ? " (niveau 2)" : ""}</b></span><b class="b3-t">${euros(a.renov.cout)}</b>${d.renov ? html`<span class="b3-ok">✓</span>` : html`<span class="b4-rond"></span>`}</span>
            <span class="b4-fam-e">+50 % d'attrait et +15 % de clients par m², pour toujours</span></button>` : ""}
`;
  };

  const corpsEmprunt = () => html`
        <div class="b4-lig"><b class="b3-t" style="font-size:21px">Emprunter</b><button type="button" class="b3-pil clair" onClick=${annuler}>✕ Annuler</button></div>
        <small class="b4-aide" style="margin-top:-6px">7 % par an · remboursé sur 5 ans dès l'an prochain.</small>
        <div class="b3-carte"><div class="b4-lig"><b>Montant</b>
          <${Pas} label="Emprunt" val=${euros(d.emprunt)} moins=${() => maj({ emprunt: Math.max(0, d.emprunt - 5000) })} plus=${() => maj({ emprunt: Math.min(100000, d.emprunt + 5000) })} aMoins=${d.emprunt > 0} aPlus=${d.emprunt < 100000} /></div></div>`;

  const rappels = html`
    <div class="b4-bandeau nuit grand"><span class="b4-ic">📣</span><span><small>CETTE ANNÉE, ANNONCÉ À TOUS</small><b>${annonceTxt}</b></span></div>
    ${a.imprevu && html`<div class="b4-bandeau rouge"><span class="b4-ic">${a.imprevu.ic}</span><span><b>${a.imprevu.nom}</b> ${a.imprevu.texte}</span></div>`}
    ${baton && html`<div class="b4-bandeau rouge"><span class="b4-ic">🪵</span><span><b>Tu es 1er : ${baton.texte.toLowerCase()}</b> (${batonTxt}).</span></div>`}
    ${aide && html`<div class="b4-bandeau vert"><span class="b4-ic">🤝</span><span><b>Coup de pouce : ${aide.texte.toLowerCase()}</b> cette année.</span></div>`}`;

  if (etape === 1) {
    const am = d.amelio[0] && a.amelios.find((x) => x.f === d.amelio[0]);
    const loB2 = d.ouvrir2 && a.b2Libres.find((x) => x.id === d.ouvrir2.local);
    const eff = EFFET_SAL[d.salaire];
    const tuiles = [
      !seule && html`<button type="button" class=${"b4-tuile" + (d.ouvrir2 || d.agrandir ? " fait" : "")} onClick=${() => ouvrirVue("grandir")}><span class="b4-ic">🏗️</span><b>Grandir</b><small>${d.ouvrir2 && loB2 ? "2e boutique · " + d.ouvrir2.surface + " m²" : d.agrandir ? "+" + d.agrandir + " m² · " + euros(d.agrandir * a.agrandirM2) : a.palier && !a.b2 ? "Agrandir ou ouvrir une 2e" : "Agrandir ta boutique"}</small></button>`,
      !seule && html`<button type="button" class=${"b4-tuile" + (am || d.renov ? " fait" : "")} onClick=${() => ouvrirVue("ameliorer")}><span class="b4-ic">⭐</span><b>Améliorer</b><small>${am ? am.nom + " niv. " + (am.niveau + 1) + (d.renov ? " + rénovation" : "") : d.renov ? "Grande rénovation" : "1 par an"}</small></button>`,
      !a.sansEmprunt && html`<button type="button" class=${"b4-tuile" + (d.emprunt ? " fait" : "")} onClick=${() => ouvrirVue("emprunt")}><span class="b4-ic">🏦</span><b>Emprunter</b><small>${d.emprunt ? "+ " + euros(d.emprunt) : "7 % par an"}</small></button>`,
    ].filter((x) => x && niv >= 3);
    const lignes = [["Ventes − marchandises", c.marge], ["Loyer" + (a.loyerPaye ? " (déjà payé à l'ouverture)" : a.loyerMult !== 1 ? " (" + (a.loyerMult > 1 ? "+" : "−") + Math.round(Math.abs(a.loyerMult - 1) * 100) + " %)" : ""), a.loyerPaye ? 0 : -c.loyer], ["Salaires (" + d.staff + ")", -c.sal]];
    if (c.impot > 0) lignes.push(["Impôt", -c.impot]);
    return html`<div class="b3">${haut}
    <div class="b3-corps">
      ${rappels}
      <div class="b3-carte fort">
        ${(a.charges.remb > 0 || c.embauche > 0) && html`<div class="b4-lig"><span>Ta caisse</span><b>${euros(a.caisse)}</b></div>`}
        ${a.charges.remb > 0 && html`<div class="b4-lig"><span>Remboursement d'emprunt</span><b class="neg">− ${euros(a.charges.remb)}</b></div>`}
        ${c.embauche > 0 && html`<div class="b4-lig"><span>${d.staff > a.staff ? "Embauches" : "Indemnités de licenciement"}</span><b class="neg">− ${euros(c.embauche)}</b></div>`}
        <div class="b4-lig total"><b>À dépenser cette année</b><b class="b3-t" style=${"font-size:20px;color:" + (c.base < 0 ? "var(--rouge-vif)" : "var(--or)")}><${Roule} v=${c.base} f=${euros} /></b></div>
        <small class="b4-aide">Ton loyer et tes salaires sont payés au fil de l'année par tes ventes.</small>
      </div>
      <div class="b3-carte">
        <div class="b4-lig"><span><b class="b4-h3">Ton prix</b><small>${G_NOM[a.gamme].toLowerCase()} : ${a.bande[0]} à ${a.bande[1]} €</small></span>
          <${Pas} label="Prix" val=${String(d.prix).replace(".", ",") + " €"} moins=${() => maj({ prix: Math.max(a.bande[0], d.prix - 1) })} plus=${() => maj({ prix: Math.min(a.bande[1], d.prix + 1) })} aMoins=${d.prix > a.bande[0]} aPlus=${d.prix < a.bande[1]} /></div>
        <${RuePrix} jeu=${jeu} a=${a} prix=${d.prix} />
        <div class="b4-voisins">Tes voisins : ${a.voisins.map((v) => html`<span><${Pt} id=${v.id} />${nomJ(jeu, v.id)} ${v.prix} € <small>(${G_NOM[v.gamme].toLowerCase()})</small></span>`)}</div>
        <small class="b4-aide">Plus cher : moins de clients, plus de marge.</small>
      </div>
      <div class="b3-carte">
        <div class="b4-lig"><span><b class="b4-h3">Ton équipe</b><small>${euros(a.salaireBase)} par an chacun · ${a.staff === 0 ? "l'équipe de départ s'embauche sans frais" : d.staff > a.staff ? "embauche " + euros(a.embauche) + " chacun" : d.staff < a.staff ? "départ " + euros(a.licencie) + " chacun" : a.prod + " clients par jour chacun"}</small></span>
          <${Pas} label="Salariés" val=${d.staff} moins=${() => maj({ staff: Math.max(1, d.staff - 1) })} plus=${() => maj({ staff: Math.min(30, d.staff + 1) })} aMoins=${d.staff > 1} /></div>
        <div class="b4-gens" aria-hidden="true">${Array.from({ length: d.staff }, (_, i) => html`<svg key=${i} viewBox="0 0 18 26"><circle cx="9" cy="6" r="4.5" fill="#E9B48F" stroke="#0E0C1A" stroke-width="1.4" /><rect x="3" y="11" width="12" height="13" rx="4" fill="#7B4FC0" stroke="#0E0C1A" stroke-width="1.4" /></svg>`)}</div>
        <${Goulot} equipe=${c.capEquipe} salle=${c.capSalle} dem=${c.dem} />
        ${pp && html`<div class="pp-aide">Chaque salarié sert <b>${a.prod} clients par jour</b>. Cette année, environ ${Math.round(c.dem)} clients veulent venir chez toi.</div>
          <button type="button" class="pp-conseil" onClick=${conseil}>Mettre le réglage conseillé</button>`}
        ${niv >= 2 && html`<div style="margin-top:8px"><b>Salaires</b>${nouveauAn === 2 && html` <span class="pp-tag">Nouveau</span>`}</div>
        <${Puces} val=${d.salaire} onChoix=${(v) => maj({ salaire: v })} options=${[["sous", "Bas"], ["normal", "Normal"], ["bien", "Bien payés"]]} />
        <small class="b4-aide">${eff[0]}<b class=${eff[2]}>${eff[1]}</b></small>`}
      </div>
      <${JaugeVive} dem=${c.dem} cap=${c.cap} rep=${a.rep} cause=${causeClients(c.dem, c.cap, c.capSalle, c.capEquipe)} />
      ${nouveauAn === 3 && tuiles.length > 0 && html`<div class="pp-nouveau"><span class="pp-tag">Nouveau</span><b>Grandir, Améliorer, Emprunter</b><span>Agrandis ta boutique, améliore-la une fois par an, ou emprunte à la banque. Rien ne t'oblige : tu peux tout laisser.</span></div>`}
      ${tuiles.length > 0 && html`<div class="b4-tuiles" style=${"grid-template-columns:repeat(" + tuiles.length + ",1fr)"}>${tuiles}</div>`}
      ${niv < 3 && html`<div class="pp-ferme">${niv < 2 ? html`<b>Les affaires arrivent en année 2.</b><span>Grandir, Améliorer et Emprunter en année 3. D'ici là, ta boutique reste comme elle est.</span>`
        : html`<b>Grandir, Améliorer et Emprunter arrivent en année 3.</b><span>Avec les coups en douce. D'ici là, ta boutique reste comme elle est.</span>`}</div>`}
      <details class="b3-carte b4-details"><summary><b>Ton année estimée</b><small><${Roule} v=${c.activite} f=${(x) => (x < 0 ? "− " : "+ ") + euros(Math.abs(x))} /></small></summary>
        <${Cascade} lignes=${lignes} total=${c.activite} />
        <small class="b4-aide">Les rivaux sont supposés garder leurs prix : une indication, pas une promesse.</small>
      </details>
    </div>
    <${Barre} fin=${true} reste=${c.fin} base=${Math.max(1, Math.abs(c.base) + c.activite)} sous=${finSous} occupe=${occupe} texte=${seule ? "Valider l'année" : "Suivant : les affaires →"} suite=${seule ? valider : () => aller(2)} />
    ${vue && html`<div class="b4-fvoile" onClick=${annuler}></div>
      <div class="b4-feuille" role="dialog" aria-modal="true"><div class="b4-poignee"></div>
        ${vue === "grandir" ? corpsGrandir() : vue === "ameliorer" ? corpsAmeliorer() : corpsEmprunt()}
        <div class="b4-feuille-bas"><span>${finSous}</span><b class=${c.fin < 0 ? "neg" : ""}>≈ <${Roule} v=${c.fin} f=${euros} /></b></div>
        <button type="button" class="b3-suite" onClick=${() => setVue(null)}>Valider</button>
      </div>`}
  </div>`;
  }

  // ----- étape 2 : les affaires, le coup en douce replié en bas -----
  const coupVisible = coupOuvert || !!d.coup;
  const COUP_DESC = { rumeur: "Moins de clients viennent chez lui cette année. Fait mal à une boutique qui a de la place en trop.", debaucher: "Il perd un salarié cette année, puis devra en réembaucher un. Fait mal à une boutique déjà pleine." };
  const COUP_IC = { rumeur: "🗣️", debaucher: "🕵️" };
  return html`<div class="b3">${haut}
    <div class="b3-corps">
      <b class="b3-t" style="font-size:21px">Les affaires</b>
      ${nouveauAn === 2 && html`<div class="pp-nouveau"><span class="pp-tag">Nouveau</span><span>Chaque année, des occasions arrivent. Tout le monde répond en secret, le plus offrant gagne. Tu ne paies que si tu gagnes. Dans le doute, passe.</span></div>`}
      ${a.annonces.length > 0 && html`<div class="b4-info">${a.annonces.map((x) => html`<div>${x.baton ? "🪵" : "🤝"} ${nomJ(jeu, x.id)} : ${x.texte.toLowerCase()}</div>`)}</div>`}
      <div class="b4-intro"><b>${a.affaires.length} affaires cette année.</b> Chacun répond en secret. Tu ne paies que si tu gagnes. Égalité : le moins bien classé l'emporte.</div>
      ${a.affaires.map((af) => { const r = d.affaires[af.i], pris = r !== undefined && r !== null;
        const setR = (v) => maj({ affaires: { ...d.affaires, [af.i]: v } });
        const effet = af.type === "promoteur" ? `+${af.m2} m² et une vitrine (+20 % d'attrait)` : af.type === "contrat" ? `+50 % ${deK(af.k)} chez toi pendant 3 ans` : af.type === "article" ? "+25 % de clients cette année"
          : af.type === "chef" ? "+15 % d'attrait, pour toujours" : af.type === "foodtruck" ? "+20 % de clients cette année, servis au stand (sans place ni salarié en plus)"
          : af.type === "associe" ? (af.indispo ? "De l'argent tout de suite contre une part des bénéfices" : `Il t'apporte ${euros(af.prix)} tout de suite. Il prend ${Math.round(af.part * 100)} % de tes bénéfices chaque année, jusqu'à récupérer ${euros(af.rend)}.`)
          : af.type === "liquidation" ? `Seul acheteur : tu le revends le double (+${euros(af.prix)}). À deux : remboursés. À trois ou plus, ou si tout le monde y va : mise perdue.`
          : af.type === "voisin" ? `Ta 2e boutique tout de suite : ${af.m2 ? af.m2 + " m² " : ""}${deK(af.k).replace(/^d'|^de /, "chez les ")}${af.lieu ? ", " + af.lieu : ""}`
          : af.type === "grossiste" ? "Seul à accepter : −30 % sur tes marchandises · à 2 : −10 % · à 3 ou plus : rien" : af.effet || "";
        const sansCout = af.type === "grossiste" || af.type === "associe" || af.type === "liquidation";
        const prixTxt = af.type === "grossiste" ? "Coût : " + euros(af.prix) : af.type === "liquidation" ? "Mise : " + euros(af.prix) + " · chacun décide en secret" : af.type === "associe" ? "1 seul associé : à plusieurs, le moins bien classé l'emporte"
          : "Ton prix : " + euros(af.prix) + (af.normal ? " (au lieu de " + euros(af.normal) + ")" : "") + (af.gagnants > 1 ? " · " + af.gagnants + " gagnants" : " · 1 seul gagnant");
        if (af.indispo) return html`<div class="b4-affaire indispo"><div class="b4-affaire-h"><span class="b4-ic">${af.ic}</span><span><b>${af.titre}</b><small>${effet}</small><small class="b4-gris">${af.indispo}</small></span></div></div>`;
        return html`<div class=${"b4-affaire" + (pris ? " sel" : "")}>
          ${pris && html`<${Sceau} key=${"s" + af.i} txt=${sansCout ? "OUI" : "+" + Math.round(r * 100) + "%"} />`}
          <div class="b4-affaire-h"><span class="b4-ic">${af.ic}</span><span><b>${af.titre}</b><small>${effet}</small><small class="b4-gris">${prixTxt}</small></span></div>
          ${sansCout ? html`<${Puces} val=${pris ? 0 : null} onChoix=${(v) => setR(v)} options=${[[null, "Je passe"], [0, "J'accepte"]]} />`
            : html`<${Puces} val=${pris ? r : null} onChoix=${(v) => setR(v)} options=${[[null, "Passer"], [0, "+0 %"], [.1, "+10 %"], [.2, "+20 %"], [.3, "+30 %"], [.5, "+50 %"]]} />`}
          ${pris && !sansCout && html`<small class="b4-aide">Si tu gagnes, tu paies ${euros(Math.round(af.prix * (1 + r)))}.${af.type === "voisin" ? " Pense aux salariés pour la faire tourner." : ""}</small>`}
        </div>`; })}
      ${coupsOk && (!coupVisible ? html`<button type="button" class="b4-coup-ligne" onClick=${() => setCoupOuvert(true)}><span class="b4-ic">🤫</span><b>Coup en douce</b><small>${nouveauAn === 3 ? "nouveau · facultatif" : "facultatif"}</small><b>›</b></button>`
        : html`<div class="b4-coup">
          <div class="b4-lig"><span class="b4-coup-t"><span class="b4-ic">🤫</span><b class="b3-t">Coup en douce</b></span><button type="button" class="b4-coup-x" onClick=${() => { maj({ coup: null }); setCoupOuvert(false); }}>${d.coup ? "Annuler" : "Fermer"}</button></div>
          <div class="b4-coup-risque"><span class="b4-des" aria-hidden="true"><i class="r"></i><i></i><i></i></span><span>1 chance sur 3 de te faire prendre : tu verses alors le double à ta victime, et tout le monde le sait.</span></div>
          ${a.coups.map((x) => html`<button type="button" class=${"b4-coup-o" + (d.coup && d.coup.type === x.type ? " sel" : "")} onClick=${() => maj({ coup: d.coup && d.coup.type === x.type ? null : { type: x.type, cible: (d.coup && d.coup.cible) || (a.cibles.find((y) => y.rang === 1) || a.cibles[0]).id } })}>
            <span class="b4-lig"><b>${COUP_IC[x.type]} ${x.nom}</b><b>${euros(x.cout)}</b></span><small>${COUP_DESC[x.type]}</small></button>`)}
          ${d.coup && html`<b style="font-size:13px">Contre qui ?</b><div class="b4-cibles" role="radiogroup" aria-label="Contre qui ?">${a.cibles.map((x) => html`<button type="button" role="radio" aria-checked=${d.coup.cible === x.id} class=${"b4-cible" + (d.coup.cible === x.id ? " sel" : "")} onClick=${() => maj({ coup: { ...d.coup, cible: x.id } })}>
            <span class="av"><${Avatar} jeu=${jeu} id=${x.id} t=${44} /><span class="rg">${x.rang}e</span></span>${nomJ(jeu, x.id)}</button>`)}</div>`}
        </div>`)}
    </div>
    <${Barre} fin=${true} reste=${c.fin - c.totalEnjeux} base=${Math.max(1, Math.abs(c.base) + c.activite)} sous=${c.enjeux.length ? finSous + " · si tu gagnes tout" : finSous} retour=${() => aller(1)} occupe=${occupe} texte="Valider l'année" suite=${valider} />
  </div>`;
}

// l'enveloppe scellée posée sur une affaire, avec la mise sur le sceau
const Sceau = ({ txt }) => html`<svg class="b4-sceau" viewBox="0 0 64 46" aria-hidden="true"><rect x="2" y="4" width="60" height="40" rx="4" fill="#F4E6C8" stroke="#0E0C1A" stroke-width="2" /><path d="M2 8 L32 28 L62 8" fill="none" stroke="#0E0C1A" stroke-width="2" />
  <circle cx="32" cy="28" r="12" fill="#C8553D" stroke="#0E0C1A" stroke-width="2" /><text x="32" y="32" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size=${txt.length > 3 ? 8.5 : 10} fill="#fff">${txt}</text></svg>`;

// ---------- révélation et bilan ----------
const LIB = { ventes: "Ventes", emprunt: "Emprunt", dommagesRecus: "Dommages reçus", march: "Marchandises", loyer: "Loyer", sal: "Salaires", impot: "Impôt", interets: "Intérêts d'emprunt",
  embauche: "Embauches et départs", affaires: "Affaires du quartier", coups: "Coups en douce", dommagesPayes: "Dommages versés", imprevu: "Imprévu", frais: "Agios du découvert", divers: "Divers",
  invest: "Améliorations, travaux, agrandissements", capital: "Emprunt remboursé", associeRecu: "Apport de l'associé", associePaye: "Part de l'associé", liqGain: "Revente du stock racheté" };
const PAQUETS = [
  ["rentre", "Ce qui est rentré", "pos", ["ventes", "emprunt", "dommagesRecus", "associeRecu", "liqGain"]],
  ["tourner", "Faire tourner la boutique", "neg", ["march", "loyer", "sal", "impot", "interets", "embauche", "affaires", "coups", "dommagesPayes", "imprevu", "frais", "divers"]],
  ["investir", "Investir et rembourser", "violet", ["invest", "capital", "associePaye"]],
];
function phraseCaisse(f) {
  const gagne = f.rentre - f.emprunt - f.tourner, delta = f.fin - f.debut;
  let t = gagne >= 0 ? `Tu as gagné ${euros(gagne)}` : `Tu as perdu ${euros(-gagne)}`;
  if (f.emprunt) t += ` et emprunté ${euros(f.emprunt)}`;
  if (f.investir > 0) t += f.emprunt || gagne < 0 ? `, tu as investi et remboursé ${euros(f.investir)}` : `, tu en as réinvesti ${euros(f.investir)}`;
  return [t, delta];
}
const txtImprevu = (im, v) => (["hygiene", "panne", "taxe", "prime"].includes(im.type) ? (v < 0 ? "− " + euros(-v) : v > 0 ? "+ " + euros(v) : "rien") : im.type === "greve" ? "+10 %" : v === 0 ? "tient bon" : (v > 0 ? "+" : "−") + Math.abs(v) + " %");

// ce qui s'est passé dans le quartier : affaires, coups en douce, imprévu, nouvelles boutiques (dans le bilan)
function RecapAnnee({ jeu, b, blocs }) {
  const moi = jeu.moi.id;
  let n = 0;
  const lab = (t, droite) => { n++; return html`<div class="b4-rev-lab"><small>${n} · ${t}</small>${droite || ""}</div>`; };
  let delai = 0;
  const anim = () => "animation-delay:" + (delai++ * .35) + "s";
  return html`<div class="b4-rev aa-recap">
      ${blocs.imprevu && (() => { const im = blocs.imprevu; return html`${lab("L'IMPRÉVU")}
        <div class="b4-rev-c vert" style=${anim()}><div class="b4-rev-l"><span class="b4-ic" style="font-size:36px">${im.ic}</span><span><b>${im.nom}</b><em>${im.texte}</em></span></div>
          <div class="b4-rev-pj">${Object.entries(im.effets).map(([id, v]) => html`<span class=${(v < 0 ? "neg" : v > 0 ? "pos" : "zero") + (id === moi ? " moi" : "")}><${AvNom} jeu=${jeu} id=${id} t=${24} /><b>${txtImprevu(im, v)}</b></span>`)}</div></div>`; })()}
      ${blocs.affaires.length > 0 && html`${lab("LES AFFAIRES")}
        <div class="b4-rev-c violet" style=${anim()}>${blocs.affaires.map((af) => { const t = b.affairesTitres[af.type], nC = af.candidats.length;
          const det = !nC ? "personne n'en a voulu" : af.type === "associe" ? (nC > 1 ? nC + " candidats : le moins bien classé l'emporte" : "seul candidat") : af.type === "liquidation" ? (af.issue === "double" ? "seul acheteur : il revend le double (+" + euros(af.mise) + ")" : af.issue === "rembourse" ? "2 acheteurs : remboursés, rien ne se passe" : nC + (nC > 1 ? " acheteurs" : " acheteur") + " : mise perdue (−" + euros(af.mise) + ")") : af.type === "grossiste" ? (nC === 1 ? "seul : −30 % sur les marchandises" : nC === 2 ? "à deux : −10 % chacun" : "trop nombreux : personne n'a de remise")
            : "gagnée avec " + pctTxt((af.candidats.find((x) => x.id === af.gagnants[0]) || {}).r || 0) + (nC > 1 ? " · " + nC + " sur le coup" : "");
          return html`<div class="b4-rev-af"><span class="b4-ic">${t.ic}</span><span class="b4-rev-af-n"><b>${t.titre}</b><small>${det}</small></span>
            <span class="b4-rev-qui">${(af.type === "liquidation" ? af.candidats.map((c) => c.id) : af.gagnants).map((id) => html`<${AvNom} jeu=${jeu} id=${id} t=${28} />`)}</span></div>`; })}</div>`}
      ${blocs.coups.length > 0 && html`${lab("COUPS EN DOUCE" + (blocs.coups.length > 1 ? " · " + blocs.coups.length : ""), blocs.coups.length > 1 ? html`<small>glisse →</small>` : "")}
        <div class="b4-carrousel" style=${anim()}>${blocs.coups.map((x) => {
          const montant = x.dommages ? euros(x.dommages) : "";
          const suiteTxt = !x.pris ? (x.de === moi ? "Personne ne sait que c'est toi." : x.cible === moi ? "Tu ne sais pas qui c'est." : "")
            : x.cible === moi ? `${nomJ(jeu, x.de)} te verse ${montant}` : x.de === moi ? `Tu verses ${montant} à ${nomJ(jeu, x.cible)}` : `${nomJ(jeu, x.de)} verse ${montant} à ${nomJ(jeu, x.cible)}`;
          return html`<div class="b4-rev-c rouge b4-coup-c">
            <div class="b4-rev-l"><${AvNom} jeu=${jeu} id=${x.de} t=${40} /><span class="b4-fleche"><span>${x.type === "rumeur" ? "🗣️" : "🕵️"}</span><b>⟶</b></span><${AvNom} jeu=${jeu} id=${x.cible} t=${40} />
              <span><b>${x.nom}</b><b class=${"b3-t neg " + (x.type === "rumeur" ? "b4-moyen" : "b4-gros")}>${x.type === "rumeur" ? "moins de clients" : "−1 salarié"}</b></span></div>
            ${(x.pris || suiteTxt) && html`<div class="b4-rev-bas">${x.pris && html`<span class="b4-tampon">DÉMASQUÉ</span>`}<b class=${x.pris && x.cible === moi ? "pos" : ""}>${suiteTxt}</b></div>`}
          </div>`; })}</div>`}
      ${blocs.boutiques.length > 0 && html`${lab("NOUVELLES BOUTIQUES")}
        <div class="b4-rev-c or" style=${anim()}>${blocs.boutiques.map((x) => html`<div class="b4-rev-af"><${AvNom} jeu=${jeu} id=${x.id} t=${36} /><span class="b4-ic">${x.renov ? "🔨" : "🏪"}</span><span class="b4-rev-af-n"><b>${x.id === moi ? (x.renov ? "Tu rénoves en grand" : "Tu ouvres une 2e boutique") : nomJ(jeu, x.id) + (x.renov ? " rénove en grand" : " ouvre une 2e boutique")}</b>${x.k && html`<small>${deK(x.k).replace(/^d'|^de /, "chez les ")}, ${x.type === "coin" ? "le carrefour" : "rue calme"}</small>`}</span></div>`)}</div>`}
    </div>`;
}

// un montant qui défile jusqu'à sa valeur quand le bilan arrive
function Compte({ v, de = 0, anime }) {
  const [x, setX] = useState(anime ? de : v);
  useEffect(() => {
    if (!anime) { setX(v); return; }
    let raf, t0; const pas = (t) => { t0 = t0 || t; const k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 3); setX(de + (v - de) * e); if (k < 1) raf = requestAnimationFrame(pas); };
    const tm = setTimeout(() => (raf = requestAnimationFrame(pas)), 250);
    return () => { clearTimeout(tm); cancelAnimationFrame(raf); };
  }, [v, anime]);
  return euros(Math.round(x));
}
export function EcranBilan4({ code, jeu }) {
  const b = jeu.bilan4, r = b.rapport, moi = jeu.moi.id;
  const [agir, occupe] = useAgir(code);
  const moiPret = jeu.joueurs.find((j) => j.id === moi).pret;
  const blocs = {
    imprevu: r.imprevu && !AVANT.has(r.imprevu.type) ? r.imprevu : null,
    affaires: r.affaires,
    coups: r.coups.slice().sort((x, y) => (y.cible === moi) - (x.cible === moi) || (y.de === moi) - (x.de === moi)),
    boutiques: (r.b2Infos || r.b2.map((id) => ({ id }))).concat(r.renov.map((id) => ({ id, renov: true }))),
  };
  const rien = !blocs.imprevu && !blocs.coups.length && !blocs.boutiques.length && !blocs.affaires.some((x) => x.candidats.length);
  const cleAnim = "mtb-anim4-" + code + "-" + b.an;
  // « anim » : la rue joue l'année, le bilan attend · « monte » : l'année vient de finir, le bilan arrive en animant · « bilan » : déjà vu
  // « recap » : ce qui s'est passé dans le quartier, sur sa propre page, avant l'année en direct
  const cleRecap = "mtb-recap4-" + code + "-" + b.an;
  const [vue, setVue] = useState(() => { try { return sessionStorage.getItem(cleAnim) ? "bilan" : !rien && !sessionStorage.getItem(cleRecap) ? "recap" : "anim"; } catch (e) { return "bilan"; } });
  const voirBilan = () => { try { sessionStorage.setItem(cleRecap, "1"); } catch (e) { /* rien */ } window.scrollTo(0, 0); let vu = false; try { vu = !!sessionStorage.getItem(cleAnim); } catch (e) { /* rien */ } setVue(vu ? "bilan" : "anim"); };
  const [ouvert, setOuvert] = useState(null);
  const ctl = useRef(null), bilanRef = useRef(null);
  useEffect(() => { window.scrollTo(0, 0); }, [b.an]);
  const finAnim = () => {
    try { sessionStorage.setItem(cleAnim, "1"); } catch (e) { /* rien */ }
    setVue("monte");
    setTimeout(() => { const el = bilanRef.current; if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" }); }, 350);
  };
  const f = b.flux, cl = b.cl, m = b.moi;
  const [phrase, delta] = f ? phraseCaisse(f) : ["", 0];
  const mx = f ? Math.max(f.rentre, f.tourner, f.investir, 1) : 1;
  const det = (cles) => { const x = { ...f.detail, emprunt: f.emprunt }; const somme = PAQUETS[1][3].filter((k) => k !== "divers").reduce((s, k) => s + (x[k] || 0), 0); x.divers = f.tourner - somme; return cles.filter((k) => Math.abs(x[k] || 0) >= 1).map((k) => [k, x[k]]); };
  const rue = vue !== "bilan";
  if (vue === "recap") return html`<div class="b3"><${Haut} jeu=${jeu} titre=${"Année " + b.an + " sur " + b.annees} />
    <div class="b3-corps">
      <b class="b3-t" style="font-size:22px">Ce qui s'est passé</b>
      <small class="b4-aide" style="margin-top:-6px">Dans le quartier, cette année.</small>
      <${RecapAnnee} jeu=${jeu} b=${b} blocs=${blocs} />
    </div>
    <div class="b3-barre"><div class="b3-barre-b"><button type="button" class="b3-suite" onClick=${voirBilan}>Voir mon bilan →</button></div></div>
  </div>`;
  return html`<div class="b3"><${Haut} jeu=${jeu} titre=${"Bilan · année " + b.an + " sur " + b.annees} />
    <div class="b3-corps">
      ${rue ? html`<${RueAnimee} key=${"rue" + b.an} jeu=${jeu} b=${b} ctl=${ctl} onFin=${finAnim} />`
        : html`<div class="aa-revoirs"><button type="button" class="aa-revoir" onClick=${() => { setVue("anim"); window.scrollTo(0, 0); }}>▶ Revoir l'année en direct</button>${!rien && html`<button type="button" class="aa-revoir" onClick=${() => { setVue("recap"); window.scrollTo(0, 0); }}>Ce qui s'est passé</button>`}</div>`}
      ${vue !== "anim" && html`<div class=${"aa-bilan" + (vue === "monte" ? " monte" : "")} ref=${bilanRef}>
      ${f ? (() => { const gagne = f.rentre - f.emprunt - f.tourner;
        const plus = [f.emprunt ? "emprunté " + euros(f.emprunt) : "", f.investir > 0 ? "investi et remboursé " + euros(f.investir) : ""].filter(Boolean);
        return html`<div class="b3-carte fort bl-carte">
          <small class="bl-sur">${gagne >= 0 ? "TU AS GAGNÉ" : "TU AS PERDU"} · ANNÉE ${b.an}</small>
          <b class=${"bl-gros " + (gagne >= 0 ? "pos" : "neg")}>${gagne >= 0 ? "+" : "−"}<${Compte} v=${Math.abs(gagne)} anime=${vue === "monte"} /></b>
          <small class="bl-sous">${plus.length ? "Tu as aussi " + plus.join(" et ") + "." : "Tout est resté dans ta caisse."}</small>
          ${PAQUETS.map(([k, t, coul, cles]) => { const lignes = det(cles); return html`<button type="button" class=${"bl-l" + (ouvert === k ? " ouvert" : "")} onClick=${() => setOuvert(ouvert === k ? null : k)} aria-expanded=${ouvert === k}>
            <span class="bl-t">${{ rentre: "Ce qui est rentré", tourner: "Faire tourner", investir: "Investir, rembourser" }[k]} <small>${ouvert === k ? "▴" : "▾"}</small></span><span class="bl-b"><i class=${coul} style=${"width:" + Math.max(1, f[k] / mx * 100) + "%"}></i></span><b class=${coul}>${euros(f[k])}</b>
            ${ouvert === k && html`<span class="bl-d">${lignes.length ? lignes.map(([x, v]) => html`<span><span>${LIB[x]}</span><b>${euros(v)}</b></span>`) : html`<span><span>Rien cette année</span></span>`}</span>`}
          </button>`; })}
          <div class="bl-caisse"><span>Ta caisse</span><b>${euros(f.debut)} → <span class=${f.fin >= 0 ? "or" : "neg"}><${Compte} v=${f.fin} de=${f.debut} anime=${vue === "monte"} /></span></b></div>
          <small class="bl-aide">Touche une ligne pour voir son détail.</small>
        </div>`; })()
        : html`<div class="b3-carte fort"><div class="b4-lig"><b>Ta caisse au 31 décembre</b><b class="b3-t">${euros(m.fin)}</b></div></div>`}
      ${cl ? html`<${Jauge} titre="TES CLIENTS, PAR JOUR" dem=${cl.demande} cap=${Math.min(cl.capSalle, cl.capEquipe)} servisTxt="tu pouvais servir" rep=${cl.rep} repAvant=${cl.repAvant}
          cause=${causeClients(cl.demande, Math.min(cl.capSalle, cl.capEquipe), cl.capSalle, cl.capEquipe, cl.debauche, cl.prevu, cl.raisons)} />`
        : html`<div class="b3-carte"><small>${m.clients} clients par jour servis sur ${m.demande}</small></div>`}
      <div class="b3-sec"><span>CLASSEMENT</span><small>valeur de ta boutique</small></div>
      <div class="b3-carte b4-classe">${b.classement.map((x, i) => html`<div class=${"b4-classe-l" + (x.id === moi ? " moi" : "")}><b class="b4-classe-r">${i + 1}</b><${Avatar} jeu=${jeu} id=${x.id} t=${26} /><b class="b4-rang-n">${nomJ(jeu, x.id)}${comJ(jeu, x.id) ? html` <span class="b4-com-ic" aria-hidden="true">${comJ(jeu, x.id)}</span>` : ""}</b><b>${euros(x.valeur)}</b><b class=${"b4-classe-m " + (x.mouvement > 0 ? "pos" : x.mouvement < 0 ? "neg" : "")}>${x.mouvement > 0 ? "↑" : x.mouvement < 0 ? "↓" : "="}</b></div>`)}</div>
      <small class="b4-gris">La valeur de ta boutique : ta caisse moins tes dettes, plus une partie de ce que tu as investi et de ton bénéfice de l'année.</small>
      </div>`}
    </div>
    <div class="b3-barre"><div class="b3-barre-b">${vue === "anim" ? html`<button type="button" class="b3-suite" onClick=${() => ctl.current && ctl.current.passer()}>Passer ⏭</button>` : html`<button type="button" class="b3-suite" disabled=${moiPret || occupe} onClick=${() => agir("pret")}>${moiPret ? "En attente des autres" : b.an >= b.annees ? "Voir le résultat final" : "Année " + (b.an + 1) + " →"}</button>`}</div></div>
  </div>`;
}
