// Bêta 3 : une année en 3 écrans (le quartier, ta stratégie, ta gestion), puis la révélation et le bilan.
// Les données viennent du serveur (jeu.annee3, jeu.bilan3) ; les jauges de gestion sont estimées ici
// à partir de la grille de demande envoyée par le serveur (rivaux comme l'an dernier) : une fourchette, pas une promesse.
import { useState } from "preact/hooks";
import { html } from "../composants.js";
import { useAgir, euros, couleurJoueur, Chrono, MenuPartie, Attente, icSecteur } from "./jeu.js";
import { Plan } from "./plan.js";
import { jouer } from "../son.js";

const K_NOM = { aises: "Aisés", familles: "Familles", etudiants: "Étudiants", touristes: "Touristes" };
const K_COUL = { aises: "#F2B134", familles: "#7BE0A8", etudiants: "#8EC5FF", touristes: "#FF9C8F" };
const K_FONCE = { aises: "#C98A00", familles: "#1E7A52", etudiants: "#3D7BD9", touristes: "#D4568C" };
const deK = (k) => (k === "etudiants" ? "d'étudiants" : "de " + K_NOM[k].toLowerCase());
const G_NOM = { entree: "Petit prix", milieu: "Classique", premium: "Chic" };
const NIV_NOM = { 1: "Petite boutique", 2: "Bonne adresse", 3: "Institution" };
const pc = (x) => Math.round(x * 100) + " %";
const kE = (x) => (x < 0 ? "−" : "") + Math.round(Math.abs(x) / 1000) + " k€";
const virg = (x, d = 1) => String(x.toFixed(d)).replace(".", ",");
const Etoiles = ({ n }) => html`<span class="b3-etoiles">${"★".repeat(n)}<i>${"★".repeat(3 - n)}</i></span>`;
const Puce = ({ k, petit }) => html`<span class=${"b3-puce" + (petit ? " petit" : "")} style=${`background:${K_FONCE[k]}`}>${K_NOM[k].toUpperCase()}</span>`;
const nomJ = (jeu, id) => (id === jeu.moi.id ? "Toi" : (jeu.joueurs.find((j) => j.id === id) || {}).nom || "?");

// Un bonhomme : tête + corps, à la couleur du joueur (gris = pas encore client de personne)
const Gens = ({ id, fidele }) => html`<span class="b3-pers" style=${id === null ? "opacity:.5" : ""}><i style=${`background:${id === null ? "#D9CFC1" : couleurJoueur(id)}${fidele ? ";box-shadow:0 0 0 2px var(--carte),0 0 0 4px #F2B134" : ""}`}></i><b style=${`background:${id === null ? "#D9CFC1" : couleurJoueur(id)}`}></b></span>`;
function LigneGens({ gens: g0, moi, fideles = 0 }) {
  let f = fideles;
  const gens = g0.slice().sort((x, y) => (y === moi) - (x === moi));
  return html`<div class="b3-gens">${gens.map((g) => { const fid = g === moi && f > 0; if (fid) f--; return html`<${Gens} id=${g} fidele=${fid} />`; })}</div>`;
}

// ---------- estimation des jauges (le même calcul que le serveur, en fourchette) ----------
function demandeA(g, prix) {
  const p = g.points;
  if (prix <= p[0].prix) return p[0];
  for (let i = 1; i < p.length; i++) if (prix <= p[i].prix) { const t = (prix - p[i - 1].prix) / (p[i].prix - p[i - 1].prix); return { demande: p[i - 1].demande + t * (p[i].demande - p[i - 1].demande), capLocal: p[i - 1].capLocal + t * (p[i].capLocal - p[i - 1].capLocal) }; }
  return p.at(-1);
}
function estimer(a, d, m2) {
  const g = a.gammes[d.gamme], nb = a.noteBase;
  const x = demandeA(g, d.prix);
  const choisies = d.grandir.filter((y) => y.type === "amelioration").map((y) => a.ameliorations.find((z) => z.id === y.id)).filter(Boolean);
  const prod = (f) => choisies.reduce((p, z) => p * (z[f] || 1), 1);
  const capLocal = x.capLocal * prod("cap") * (d.grandir.some((y) => y.type === "local") && a.local ? 1 + a.local.m2 / (m2 || 80) : 1);
  const capEquipe = d.staff * g.prod;
  const cap = Math.min(capLocal, capEquipe);
  const calc = (dem) => {
    const u = dem / Math.max(1, capEquipe);
    let c = 3.5;
    if (u > nb.seuilAttente) c -= Math.min(.8, (u - nb.seuilAttente) * nb.attente * (d.gamme === "premium" ? 1.4 : 1));
    if (u < .7) c += nb.attentionne;
    c -= Math.max(0, dem - cap) / Math.max(1, dem) * nb.refus;
    const bas = g.bande[0], haut = g.bande[1] * nb.prixHautAmel * prod("prixHaut");
    if (d.prix > haut) c -= (d.prix / haut - 1) * nb.prixHaut;
    c -= nb.qualitePrix * ((Math.min(d.prix, haut) - bas) / (haut - bas) - .5);
    c += nb.noteAmel + choisies.reduce((t, z) => t + (z.note || 0), 0) + (nb.niveau - 1) * .1 + nb.locaux * .08;
    return { remp: Math.min(1, dem / Math.max(1, cap)), note: Math.max(1, Math.min(5, nb.note * nb.memoire + c * (1 - nb.memoire))), servis: Math.min(dem, cap) };
  };
  const bas = calc(x.demande * .88), haut = calc(x.demande * 1.12);
  return { remp: [bas.remp, haut.remp], note: [Math.min(bas.note, haut.note), Math.max(bas.note, haut.note)], servis: [bas.servis, haut.servis], demande: [x.demande * .88, x.demande * 1.12], capEquipe, capLocal };
}

function depenses(a, d) {
  let t = 0; const lignes = [];
  for (const g of d.grandir) {
    if (g.type === "amelioration") { const x = a.ameliorations.find((y) => y.id === g.id); t += x.cout; lignes.push([x.nom, x.cout]); }
    if (g.type === "local") { t += a.local.prix; lignes.push(["Local voisin", a.local.prix]); }
    if (g.type === "boutique2") { t += a.boutique2.cout; lignes.push(["2e boutique", a.boutique2.cout]); }
  }
  if (d.imprevu && a.imprevu && a.imprevu.option) { t += a.imprevu.option.cout; lignes.push([a.imprevu.option.nom, a.imprevu.option.cout]); }
  if (d.gener) { const c = a.coups.find((y) => y.type === d.gener.type); if (c.cout) { t += c.cout; lignes.push([c.nom, c.cout]); } }
  return { total: t, lignes };
}

// ---------- l'en-tête commun aux 3 écrans ----------
function Haut({ jeu, a, etape, voirPlan, rapide }) {
  return html`<div class="b3-haut">
    <div class="b3-pills"><span class="b3-pil">Année ${a.an} sur ${a.annees}</span>
      ${voirPlan && html`<button type="button" class="b3-pil clair" onClick=${voirPlan}>🗺️ Plan</button>`}</div>
    <${Chrono} jeu=${jeu} /><${MenuPartie} jeu=${jeu} />
  </div>
  ${!rapide && html`<div class="b3-etapes">${["Le quartier", "Ta stratégie", "Ta gestion"].map((n, i) => html`<span class=${i + 1 < etape ? "fait" : i + 1 === etape ? "ici" : ""}>${i + 1 < etape ? "✓ " + n : i + 1 + " · " + n}</span>`)}</div>`}`;
}
function Barre({ reste, base, sous, retour, suite, texte, occupe }) {
  const r = base > 0 ? Math.max(0, Math.min(1, reste / base)) : reste > 0 ? 1 : 0;
  const etat = reste < 0 ? "rouge" : r < .25 ? "orange" : "vert";
  return html`<div class="b3-barre"><div class="b3-barre-l"><span>${sous}</span><b class=${"b3-reste " + etat}>Il te reste ${euros(reste)}</b></div>
    ${base !== undefined && html`<div class="b3-treso" role="img" aria-label=${"Trésorerie restante : " + euros(reste)}><i class=${etat} style=${"width:" + (reste < 0 ? 100 : Math.max(2, r * 100)) + "%"}></i></div>`}
    <div class="b3-barre-b">${retour && html`<button type="button" class="b3-retour" onClick=${retour} aria-label="Écran précédent">←</button>`}
      <button type="button" class="b3-suite" disabled=${occupe} onClick=${suite}>${texte}</button></div></div>`;
}
function PlanPlein({ jeu, fermer }) {
  return html`<div class="b3-plein"><div class="b3-plein-h"><b>Le quartier</b><button type="button" class="b3-pil clair" onClick=${fermer}>Fermer</button></div>
    <${PlanZones} jeu=${jeu} />
    <${Legende} jeu=${jeu} /></div>`;
}
export function PlanZones({ jeu, local }) {
  return html`<${Plan} q=${jeu.quartier} joueurs=${jeu.joueurs} moi=${jeu.moi.id} couleur=${couleurJoueur} zones=${jeu.zones} etoiles=${true} />`;
}
const Legende = ({ jeu }) => html`<div class="b3-legende">${jeu.joueurs.map((j) => html`<span><i style=${"background:" + couleurJoueur(j.id)}></i>${j.id === jeu.moi.id ? "Toi" : j.nom} <em>${"★".repeat(j.niveau || 1)}</em></span>`)}</div>`;

// ================= L'année =================
// ================= L'année, en une seule page (mode rapide) =================
// Les mêmes règles pour tous ; les détails (bonshommes, toutes les options) s'ouvrent si on touche.
export function EcranAnnee3({ code, jeu }) {
  const a = jeu.annee3, m = jeu.moi;
  if (!a.rapide) return html`<${EcranAnnee3Etapes} code=${code} jeu=${jeu} />`;
  const [plan, setPlan] = useState(false);
  const [voirPlan, setVoirPlan] = useState(a.an === 1);
  const [ouvert, setOuvert] = useState(null);
  const [toutes, setToutes] = useState(false);
  const [emp, setEmp] = useState(false);
  const niveauDe = (p) => { const g = a.gammes[a.gammeImposee || a.actuel.gamme], b = g.bande, pos = (p - b[0]) / (b[1] - b[0]); return pos < .33 ? "bas" : pos > .67 ? "haut" : "moyen"; };
  const [d, setD] = useState(() => ({ gamme: a.gammeImposee || a.actuel.gamme, prixNiveau: a.an === 1 ? "moyen" : niveauDe(a.actuel.prix), staffDelta: 0, emprunt: 0, coup: null }));
  const [agir, occupe] = useAgir(code);
  if (jeu.mesDecisions && jeu.mesDecisions.valide) return html`<div class="b3"><${Haut} jeu=${jeu} a=${a} etape=${4} rapide=${true} /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Année validée</b><p>On attend les autres, puis on découvre qui a fait quoi.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  if (plan) return html`<div class="b3"><${PlanPlein} jeu=${jeu} fermer=${() => setPlan(false)} /></div>`;
  const maj = (o) => setD((x) => ({ ...x, ...o }));
  const g = a.gammes[d.gamme];
  const prix = g.bande[0] + (g.bande[1] - g.bande[0]) * a.prixNiveaux[d.prixNiveau];
  const dem = demandeA(g, prix).demande;
  const auto = Math.max(1, Math.round(dem * a.equipeAuto / g.prod));
  const staff = Math.max(1, auto + d.staffDelta);
  const opt = d.coup ? a.toutes.find((o) => o.cle === d.coup) || a.propositions.find((o) => o.cle === d.coup) : null;
  const pseudo = { gamme: d.gamme, prix, staff, grandir: opt && opt.o.type === "amelioration" ? [{ type: "amelioration", id: opt.o.id }] : opt && opt.o.type === "local" ? [{ type: "local" }] : [] };
  const est = estimer(a, pseudo, m.local && m.local.m2);
  const reste = a.treso - (opt ? opt.cout : 0) + d.emprunt;
  const niv = a.niveau, prochain = niv.n < 3 ? niv.seuils[niv.n + 1] : null;
  const dl = Math.round(est.demande[0]), dh = Math.round(est.demande[1]), cap = Math.round(Math.min(est.capEquipe, est.capLocal));
  const verdict = cap < dl ? ["rouge", est.capEquipe <= est.capLocal ? "Trop de monde pour ton équipe : ajoute quelqu'un ou monte ton prix." : "Ta salle est trop petite : des clients repartent."]
    : cap > dh * 1.3 ? ["orange", "Beaucoup de place en trop : retire quelqu'un ou baisse ton prix."] : cap < dh ? ["orange", "Juste : si plus de monde vient, ça déborde."] : ["vert", "Équilibré : tout le monde est servi."];
  const OptCarte = ({ o }) => { const sel = d.coup === o.cle, cher = o.cout > reste + (sel ? o.cout : 0) + Math.max(0, a.emprunt.max - d.emprunt);
    return html`<button type="button" class=${"b3-choix" + (sel ? " sel" : "")} onClick=${() => maj({ coup: sel ? null : o.cle })}>
      <span class="b3-choix-c"><span class="b3-tags"><span class="b3-puce" style=${"background:" + (o.k ? K_FONCE[o.k] : o.cible ? couleurJoueur(o.cible) : "#1E1B2E")}>${o.tag}</span></span><b>${o.titre}</b><small>${o.texte}</small>${o.revers && html`<small class="b3-revers">${/^[−-]/.test(o.revers) ? o.revers : "− " + o.revers}</small>`}${o.risque && html`<small class="b3-revers">${o.risque}</small>`}${cher && !sel && html`<small class="b3-revers">Il faudra emprunter</small>`}</span>
      <b class="b3-prix">${o.cout ? euros(o.cout) : "gratuit"}</b>${sel ? html`<span class="b3-ok">✓</span>` : html`<span class="b3-rond"></span>`}</button>`; };
  return html`<div class="b3">
    <${Haut} jeu=${jeu} a=${a} etape=${0} rapide=${true} voirPlan=${() => setPlan(true)} />
    ${voirPlan && html`<div class="b3-ouverture"><${PlanZones} jeu=${jeu} /><${Legende} jeu=${jeu} /><button type="button" class="b3-replier" onClick=${() => setVoirPlan(false)}>Replier le plan ▴</button></div>`}
    <div class="b3-corps">
      ${a.annonce && html`<div class="b3-ligne-info"><span aria-hidden="true">📣</span><span>L'an prochain : ${a.annonce.texte.charAt(0).toLowerCase() + a.annonce.texte.slice(1)}, <b>${a.annonce.hausse ? "+" : "−"}${a.annonce.pct} % ${deK(a.annonce.k)}</b></span></div>`}
      ${a.imprevuTexte && html`<div class="b3-ligne-info imp"><span aria-hidden="true">🎪</span><span>Cette année : ${a.imprevuTexte.nom.charAt(0).toLowerCase() + a.imprevuTexte.nom.slice(1)}, <b>${a.imprevuTexte.pct >= 0 ? "+" : "−"}${Math.abs(a.imprevuTexte.pct)} % ${deK(a.imprevuTexte.k)}</b></span></div>`}
      <div class="b3-niv">
        <div class="b3-niv-h"><span><${Etoiles} n=${niv.n} /> <b>${niv.nom}</b></span>${prochain ? html`<small>Prochain niveau : <b>${"★".repeat(niv.n + 1)} ${NIV_NOM[niv.n + 1]}</b></small>` : html`<small>Niveau maximum</small>`}</div>
        ${prochain && html`<div class="b3-niv-c">${[["Part du quartier", niv.part, prochain.part, pc(niv.part), pc(prochain.part)], ["Satisfaction", niv.note, prochain.note, virg(niv.note, 2), virg(prochain.note, 2)]].map(([t, v, c, tv, tc]) => html`<div class=${v >= c ? "ok" : ""}><small>${t}</small><b>${tv} <i>/ ${tc}${v >= c ? " ✓" : ""}</i></b><span><u style=${"width:" + Math.max(3, Math.min(100, (t === "Satisfaction" ? (v - 2) / (c - 2) : v / c) * 100)) + "%"}></u></span></div>`)}</div>`}
      </div>

      <div class="b3-carte"><div class="b3-carte-h"><b class="b3-t">Ton marché</b><small>touche une ligne pour le détail</small></div>
        <div class="b3-qui">${jeu.joueurs.slice().sort((x, y) => (y.id === m.id) - (x.id === m.id)).map((j) => html`<span class=${j.id === m.id ? "moi" : ""}><i style=${"background:" + couleurJoueur(j.id)}></i>${j.id === m.id ? "Toi" : j.nom}</span>`)}<span><i style="background:#D9CFC1"></i>Personne</span></div>
        ${a.marche.map((c) => { const moi = c.gens.filter((x) => x === m.id).length; const ouv = ouvert === c.k;
          return html`<button type="button" class="b3-mligne" onClick=${() => setOuvert(ouv ? null : c.k)} aria-expanded=${ouv}>
            <span class="b3-mligne-h"><i style=${"background:" + K_COUL[c.k]}></i><b>${c.nom}</b><span>toi <b>${moi}</b> sur 10</span><b class="b3-etat" style=${"background:" + (c.libres <= 1 ? "#B0351F" : "#1E7A52")}>${c.etat.toUpperCase()}</b><em>${ouv ? "▴" : "▾"}</em></span>
            <span class="b3-mbarre">${c.gens.slice().sort((x, y) => (y === m.id) - (x === m.id) || (x === null) - (y === null)).map((x) => html`<i style=${"background:" + (x === null ? "transparent" : couleurJoueur(x)) + (x !== null && x !== m.id ? ";opacity:.55" : "")}></i>`)}</span>
            ${ouv && html`<span class="b3-mdetail"><${LigneGens} gens=${c.gens} moi=${m.id} fideles=${c.fideles} /><span class="b3-lecture">${c.lecture.map((x) => html`<span class=${x.id === m.id ? "moi" : ""}><i style=${"background:" + couleurJoueur(x.id)}></i>${nomJ(jeu, x.id)} ${x.n}</span>`)}${c.libres ? html`<span><i style="background:#D9CFC1"></i>${c.libres} sans commerce</span>` : ""}</span></span>`}
          </button>`; })}
        <div class="b3-aide">Le quartier te connaît à ${a.notoriete} % · chez toi, 1 bonhomme ≈ ${a.bonhomme} clients par jour</div>
      </div>

      <div class="b3-carte fort"><b class="b3-t" style="font-size:19px">Ta boutique</b>
        <div class="b3-seg">${["entree", "milieu", "premium"].map((x) => html`<button type="button" class=${d.gamme === x ? "sel" : ""} disabled=${!!a.gammeImposee && x !== a.gammeImposee} onClick=${() => maj({ gamme: x })}><b>${G_NOM[x]}</b><small>${K_NOM[a.gammes[x].affinite[0]].toLowerCase()} surtout</small></button>`)}</div>
        <div class="b3-lig"><span><b>Prix</b><small>plus cher : moins de clients, plus de marge</small></span></div>
        <div class="b3-seg petit">${["bas", "moyen", "haut"].map((n) => html`<button type="button" class=${d.prixNiveau === n ? "sel" : ""} onClick=${() => maj({ prixNiveau: n })}><b>${euros(g.bande[0] + (g.bande[1] - g.bande[0]) * a.prixNiveaux[n])}</b><small>${n}</small></button>`)}</div>
        <div class="b3-lig"><span><b>Équipe</b><small>ton gérant en prévoit ${auto} · tu peux en ajouter ou en retirer ${a.equipeEcart}</small></span>
          <span class="b3-pas"><button type="button" disabled=${d.staffDelta <= -a.equipeEcart || staff <= 1} onClick=${() => maj({ staffDelta: d.staffDelta - 1 })} aria-label="Retirer un salarié">−</button><b class="b3-t">${staff}</b><button type="button" disabled=${d.staffDelta >= a.equipeEcart} onClick=${() => maj({ staffDelta: d.staffDelta + 1 })} aria-label="Ajouter un salarié">+</button></span></div>
        <div class=${"b3-verdict " + verdict[0]}>Veulent venir ${dl} à ${dh} · tu peux servir ${cap}. ${verdict[1]}</div>
        <small class="b3-satis">Satisfaction attendue : entre ${virg(est.note[0])} et ${virg(est.note[1])}${der(a)}</small>
      </div>

      <div class="b3-sec"><span>TON COUP DE L'ANNÉE</span><small>${a.an < a.generDes ? "gêner un rival : dès l'année " + a.generDes : "1 au choix, ou rien"}</small></div>
      ${a.propositions.map((o) => html`<${OptCarte} o=${o} />`)}
      ${!a.propositions.length && html`<div class="b3-aide">Rien de possible cette année.</div>`}
      <button type="button" class="b3-lien" onClick=${() => setToutes(!toutes)}>${toutes ? "Masquer les autres options ▴" : "Voir toutes les options (" + a.toutes.length + ") ▾"}</button>
      ${toutes && a.toutes.filter((o) => !a.propositions.some((p) => p.cle === o.cle)).map((o) => html`<${OptCarte} o=${o} />`)}
      ${d.coup && html`<button type="button" class="b3-lien" onClick=${() => maj({ coup: null })}>Finalement, rien cette année</button>`}
      ${reste < 0 && html`<div class="b3-alerte">Ta trésorerie passe sous zéro : la banque te facture un découvert à 12 %. Emprunte, ou change de coup.</div>`}
    </div>
    <div class="b3-barre">
      <div class="b3-barre-l"><button type="button" class="b3-chip" onClick=${() => setEmp(!emp)}>${d.emprunt ? "Emprunt " + euros(d.emprunt) : "＋ Emprunter"}</button><b class=${"b3-reste " + (reste < 0 ? "rouge" : reste / Math.max(1, a.treso + d.emprunt) < .25 ? "orange" : "vert")}>Il te reste ${euros(reste)}</b></div>
      ${emp && html`<div class="b3-emp"><button type="button" onClick=${() => maj({ emprunt: Math.max(0, d.emprunt - 10000) })} aria-label="Emprunter moins">−</button><span><b>${euros(d.emprunt)}</b><small>taux ${pc(a.emprunt.taux)} · sur ${a.emprunt.duree} ans${a.emprunt.max <= 0 ? " · la banque ne prête plus" : ""}</small></span><button type="button" onClick=${() => maj({ emprunt: Math.min(Math.max(0, a.emprunt.max), d.emprunt + 10000) })} aria-label="Emprunter plus">+</button></div>`}
      <div class="b3-treso"><i class=${reste < 0 ? "rouge" : reste / Math.max(1, a.treso + d.emprunt) < .25 ? "orange" : "vert"} style=${"width:" + (reste < 0 ? 100 : Math.max(2, Math.min(100, reste / Math.max(1, a.treso + d.emprunt) * 100))) + "%"}></i></div>
      <div class="b3-barre-b"><button type="button" class="b3-suite" disabled=${occupe} onClick=${async () => { const o = opt && opt.o; const ok = await agir("decisions", { gamme: d.gamme, prixNiveau: d.prixNiveau, staffDelta: d.staffDelta, emprunt: d.emprunt, coup: o || null, valide: true }); if (ok) jouer("caisse"); }}>Valider mon année</button></div>
    </div>
  </div>`;
}
const der = (a) => (a.dernier ? ` · l'an dernier ${virg(a.dernier.note, 2)}` : "");

// Ancienne version en 3 écrans (gardée si le mode rapide est coupé côté serveur)
function EcranAnnee3Etapes({ code, jeu }) {
  const a = jeu.annee3, m = jeu.moi;
  const [etape, setEtape] = useState(1);
  const [plan, setPlan] = useState(false);
  const [d, setD] = useState(() => ({ gamme: a.gammeImposee || a.actuel.gamme, prix: a.gammeImposee && a.gammeImposee !== a.actuel.gamme ? Math.round((a.gammes[a.gammeImposee].bande[0] + a.gammes[a.gammeImposee].bande[1]) / 2) : a.actuel.prix, staff: a.actuel.staff, emprunt: 0, grandir: [], gener: null, imprevu: false }));
  const [coup, setCoup] = useState(null);
  const [agir, occupe] = useAgir(code);
  const valide = jeu.mesDecisions && jeu.mesDecisions.valide;
  if (valide) return html`<div class="b3"><${Haut} jeu=${jeu} a=${a} etape=${4} /><div class="b3-corps"><div class="b3-carte"><b class="b3-t">Année validée</b><p>On attend les autres, puis on découvre qui a fait quoi.</p></div></div><${Attente} jeu=${jeu} /></div>`;
  if (plan) return html`<div class="b3"><${PlanPlein} jeu=${jeu} fermer=${() => setPlan(false)} /></div>`;
  const maj = (o) => setD((x) => ({ ...x, ...o }));
  const dep = depenses(a, d);
  const reste = a.treso - dep.total + d.emprunt;
  const aller = (n) => { setEtape(n); window.scrollTo(0, 0); };

  // ---------- 1 · le quartier ----------
  if (etape === 1) {
    const niv = a.niveau, prochain = niv.n < 3 ? niv.seuils[niv.n + 1] : null;
    return html`<div class="b3">
      <div class="b3-ouverture"><${Haut} jeu=${jeu} a=${a} etape=${1} />
        <${PlanZones} jeu=${jeu} /><${Legende} jeu=${jeu} /></div>
      <div class="b3-corps">
        <div class="b3-niv">
          <div class="b3-niv-h"><span><${Etoiles} n=${niv.n} /> <b>${niv.nom}</b></span>${prochain ? html`<small>Prochain niveau : <b>${"★".repeat(niv.n + 1)} ${NIV_NOM[niv.n + 1]}</b></small>` : html`<small>Niveau maximum</small>`}</div>
          ${prochain && html`<div class="b3-niv-c">${[["Part du quartier", niv.part, prochain.part, pc(niv.part), pc(prochain.part)], ["Satisfaction", niv.note, prochain.note, virg(niv.note, 2), virg(prochain.note, 2)]].map(([t, v, c, tv, tc]) => html`<div class=${v >= c ? "ok" : ""}>
            <small>${t}</small><b>${tv} <i>/ ${tc}${v >= c ? " ✓" : ""}</i></b><span><u style=${"width:" + Math.max(3, Math.min(100, (t === "Satisfaction" ? (v - 2) / (c - 2) : v / c) * 100)) + "%"}></u></span></div>`)}</div>`}
        </div>
        ${a.annonce && html`<div class="b3-annonce"><span aria-hidden="true">📣</span><div><b>L'an prochain : ${a.annonce.texte.charAt(0).toLowerCase() + a.annonce.texte.slice(1)}.</b><small>${a.annonce.hausse ? "+" : "−"}${a.annonce.pct} % ${deK(a.annonce.k)} dans le quartier.</small></div></div>`}
        ${a.imprevu && html`<div class="b3-imprevu" style=${"--k:" + K_FONCE[a.imprevu.k]}>
          <div class="b3-imprevu-h"><span>IMPRÉVU DE L'ANNÉE</span><span>${K_NOM[a.imprevu.k].toUpperCase()}</span></div>
          <div class="b3-imprevu-c"><b class="b3-t">${a.imprevu.nom}</b>
            <p>${a.imprevu.pct >= 0 ? "+" : "−"}${Math.abs(a.imprevu.pct)} % ${deK(a.imprevu.k)} cette année.${a.imprevu.option ? " Celui qui se montre en ramasse plus." : ""}</p>
            ${a.imprevu.option && html`<div class="b3-choix2">
              <button type="button" class=${"b3-opt" + (d.imprevu ? " sel" : "")} onClick=${() => maj({ imprevu: true })}><span><b>${a.imprevu.option.nom}</b><small>Plus de ${K_NOM[a.imprevu.k].toLowerCase()} chez toi cette année</small></span><b>${euros(a.imprevu.option.cout)}</b></button>
              <button type="button" class=${"b3-opt" + (!d.imprevu ? " sel" : "")} onClick=${() => maj({ imprevu: false })}><span><b>Laisser passer</b><small>Un autre peut en profiter</small></span><b>0 €</b></button></div>`}
          </div></div>`}
        <div class="b3-carte"><div class="b3-carte-h"><b class="b3-t">Ton marché</b><small>sur 10 de chaque type</small></div>
          <div class="b3-qui">${jeu.joueurs.slice().sort((x, y) => (y.id === m.id) - (x.id === m.id)).map((j) => html`<span class=${j.id === m.id ? "moi" : ""}><i style=${"background:" + couleurJoueur(j.id)}></i>${j.id === m.id ? "Toi" : j.nom}</span>`)}<span><i style="background:#D9CFC1"></i>Personne</span></div>
          <div class="b3-aide">Le quartier te connaît à ${a.notoriete} % · chez toi, 1 bonhomme ≈ ${a.bonhomme} clients par jour · gris : à prendre · <span class="b3-fid"></span> fidèle, dur à te prendre</div>
          ${a.marche.map((c) => html`<div class="b3-k"><div class="b3-k-h"><i style=${"background:" + K_COUL[c.k]}></i><b>${c.nom}</b><b class="b3-etat" style=${"background:" + (c.libres <= 1 ? "#B0351F" : "#1E7A52")}>${c.etat.toUpperCase()}</b></div>
            <${LigneGens} gens=${c.gens} moi=${m.id} fideles=${c.fideles} />
            <div class="b3-lecture">${c.lecture.length ? c.lecture.slice().sort((x, y) => (y.id === m.id) - (x.id === m.id)).map((x) => html`<span class=${x.id === m.id ? "moi" : ""}><i style=${"background:" + couleurJoueur(x.id)}></i>${nomJ(jeu, x.id)} ${x.n}</span>`) : html`<span>Personne ne les a encore</span>`}${c.libres ? html`<span><i style="background:#D9CFC1"></i>${c.libres} sans commerce</span>` : ""}</div></div>`)}
        </div>
      </div>
      <${Barre} reste=${reste} base=${a.treso + d.emprunt} sous=${d.imprevu && a.imprevu && a.imprevu.option ? a.imprevu.option.nom + " −" + euros(a.imprevu.option.cout) : "Tes choix arrivent à l'étape 2"} suite=${() => aller(2)} texte="Ta stratégie →" />
    </div>`;
  }

  // ---------- 2 · ta stratégie ----------
  if (etape === 2) {
    const nbG = d.grandir.length;
    const aG = (g) => d.grandir.some((x) => x.type === g.type && x.id === g.id);
    const basculer = (g) => maj({ grandir: aG(g) ? d.grandir.filter((x) => !(x.type === g.type && x.id === g.id)) : nbG >= 2 ? d.grandir : d.grandir.concat(g) });
    const nbAmel = a.ameliorations.filter((x) => x.possede).length + d.grandir.filter((x) => x.type === "amelioration").length;
    const cibleCoup = coup || (d.gener && d.gener.type);
    return html`<div class="b3"><${Haut} jeu=${jeu} a=${a} etape=${2} voirPlan=${() => setPlan(true)} />
      <div class="b3-corps">
        <div class="b3-sec"><span>QUI TU VISES</span><small>${a.gammeImposee ? "gamme imposée dans ce niveau" : "en gras : ta clientèle principale"}</small></div>
        <div class="b3-gammes">${["entree", "milieu", "premium"].map((g) => html`<button type="button" class=${d.gamme === g ? "sel" : ""} disabled=${!!a.gammeImposee && g !== a.gammeImposee} onClick=${() => maj({ gamme: g, prix: d.gamme === g ? d.prix : Math.round((a.gammes[g].bande[0] + a.gammes[g].bande[1]) / 2 * 2) / 2 })}>
          <b>${G_NOM[g]}</b><small>${a.gammes[g].affinite.slice(0, 3).map((k, i) => i ? K_NOM[k].toLowerCase() : html`<strong>${K_NOM[k].toLowerCase()}</strong>`).reduce((acc, x, i) => i ? [...acc, ", ", x] : [x], [])}</small></button>`)}</div>

        <div class="b3-sec"><span>GRANDIR</span><small>${nbG} choisi${nbG > 1 ? "s" : ""} sur 2 · améliorations ${nbAmel}/${a.maxAmeliorations}</small></div>
        ${a.local && html`<${Choix} sel=${aG({ type: "local" })} lock=${!a.local.permis ? "★★ Bonne adresse" : null} onClick=${() => a.local.permis && basculer({ type: "local" })}
          tags=${html`<span class="b3-puce" style="background:#1E1B2E;color:#F2B134">LOCAL À VENDRE</span>`} titre="Racheter le local voisin" txt=${`+${a.local.m2} m², plus de monde en salle · le moins bien classé l'emporte en cas de conflit`} prix=${a.local.prix} />`}
        ${a.ameliorations.filter((x) => !x.possede).sort((x, y) => { const r = (z) => { const i = a.gammes[d.gamme].affinite.indexOf(z.k); return i < 0 ? 5 : i; }; return r(x) - r(y); }).map((x) => html`<${Choix} sel=${aG({ type: "amelioration", id: x.id })}
          lock=${nbAmel >= a.maxAmeliorations && !aG({ type: "amelioration", id: x.id }) ? "4 améliorations max" : null}
          onClick=${() => basculer({ type: "amelioration", id: x.id })} tags=${x.k ? html`<${Puce} k=${x.k} />` : html`<span class="b3-puce" style="background:#5A5470">TOUS</span>`} titre=${x.nom}
          txt=${x.effet} revers=${x.revers} note=${x.synergie ? `Avec ton autre amélioration ${K_NOM[x.k].toLowerCase()} : encore +${a.synergie} %` : null} prix=${x.cout} />`)}
        ${a.ameliorations.some((x) => x.possede) && html`<div class="b3-aide">Déjà chez toi : ${a.ameliorations.filter((x) => x.possede).map((x) => x.nom).join(", ")}.</div>`}
        ${!a.boutique2.possede && html`<${Choix} sel=${d.grandir.some((x) => x.type === "boutique2")} lock=${!a.boutique2.permis ? "★★★ Institution" : null}
          onClick=${() => a.boutique2.permis && maj({ grandir: d.grandir.some((x) => x.type === "boutique2") ? d.grandir.filter((x) => x.type !== "boutique2") : nbG >= 2 ? d.grandir : d.grandir.concat({ type: "boutique2", zone: a.gammes[d.gamme].affinite[0] }) })}
          tags=${html`<${Puce} k=${a.gammes[d.gamme].affinite[0]} />`} titre="Ouvrir une 2e boutique" txt=${`Chez les ${K_NOM[a.gammes[d.gamme].affinite[0]].toLowerCase()}, tenue par un gérant`} prix=${a.boutique2.cout} />`}
        ${a.rattrapage && html`<div class="b3-aide">Tu es dans les 2 derniers : tes améliorations coûtent 30 % moins cher.</div>`}

        ${a.cibles.length > 0 && html`<div class="b3-sec"><span>GÊNER UN RIVAL</span><small>1 par an, facultatif</small></div>
        <div class="b3-coups">${a.coups.map((c) => html`<button type="button" class=${cibleCoup === c.type ? "sel" : ""} onClick=${() => { if (cibleCoup === c.type) { setCoup(null); maj({ gener: null }); } else { setCoup(c.type); maj({ gener: d.gener ? { ...d.gener, type: c.type } : null }); } }}>
          <span aria-hidden="true">${{ debaucher: "🧑‍🍳", prix: "🏷️", rumeur: "🗣️" }[c.type]}</span><b>${c.nom}</b></button>`)}</div>`}
        ${cibleCoup && (() => { const c = a.coups.find((x) => x.type === cibleCoup); return html`<div class="b3-carte petit">
          <div>${{ debaucher: "Tu lui prends un employé clé.", prix: "Tu casses tes prix sur sa clientèle principale.", rumeur: "Tu fais circuler une rumeur sur lui." }[c.type]}</div>
          <div class="b3-sec b3-sec-qui"><span>CONTRE QUI ?</span></div>
          <div class="b3-cibles">${a.cibles.map((x) => html`<button type="button" class=${d.gener && d.gener.cible === x.id ? "sel" : ""} onClick=${() => maj({ gener: { type: c.type, cible: x.id } })}><span><i style=${"background:" + couleurJoueur(x.id)}></i><b>${x.nom}</b></span><small>${x.info}</small></button>`)}</div>
          <div class="b3-effet"><span>Effet : <b>${{ debaucher: "−8 à −20 % de capacité, selon son équipe", prix: "tu lui prends des clients, ta marge baisse un peu", rumeur: "sa note baisse, moins s'il a des fidèles" }[c.type]}</b></span><b>${c.cout ? euros(c.cout) : "gratuit"}</b></div>
          <div class="b3-risque">${c.detection >= 1 ? "Il saura forcément que c'est toi." : `1 chance sur ${Math.round(1 / c.detection)} qu'il apprenne que c'est toi.`}</div></div>`; })()}
      </div>
      <${Barre} reste=${reste} base=${a.treso + d.emprunt} sous=${dep.lignes.length ? dep.lignes.map((l) => l[0]).join(" + ") : "Rien de dépensé"} retour=${() => aller(1)} suite=${() => aller(3)} texte="Ta gestion →" />
    </div>`;
  }

  // ---------- 3 · ta gestion ----------
  const g = a.gammes[d.gamme], est = estimer(a, d, m.local && m.local.m2);
  const pasPrix = g.bande[1] < 20 ? .5 : g.bande[1] < 60 ? 1 : 5;
  const r = (x) => Math.round(x * 100) / 100;
  const der = a.dernier;
  const Jauge = ({ titre, avant, lo, hi, col, txt }) => html`<div class="b3-jauge"><div class="b3-jauge-h"><b>${titre}</b><small>${avant !== null ? "l'an dernier " + avant : "première année"}</small></div>
    <div class="b3-jauge-b"><i style=${`left:${Math.min(lo, .96) * 100}%;width:${Math.max(4, (Math.max(hi, Math.min(lo, .96) + .04) - Math.min(lo, .96)) * 100)}%;--c:${col}`}></i></div><small>${txt}</small></div>`;
  return html`<div class="b3"><${Haut} jeu=${jeu} a=${a} etape=${3} voirPlan=${() => setPlan(true)} />
    <div class="b3-corps">
      <div class="b3-carte fort"><div class="b3-carte-h"><b class="b3-t">Ta boutique cette année</b><small>estimation</small></div>
        ${(() => { const dl = Math.round(est.demande[0]), dh = Math.round(est.demande[1]), ce = Math.round(est.capEquipe), cl = Math.round(est.capLocal), cap = Math.min(ce, cl);
          const verdict = cap < dl ? ["rouge", ce <= cl ? "Ton équipe est trop petite : des clients repartent et attendent, ta satisfaction baisse." : "Ta salle est trop petite : des clients repartent."]
            : cap > dh * 1.3 ? ["orange", "Beaucoup de place en trop : tu paies du personnel pour rien."] : cap < dh ? ["orange", "Juste : si plus de monde vient, ça va déborder."] : ["vert", "Équilibré : tout le monde est servi."];
          return html`<div class="b3-cap">
            <div><small>Veulent venir</small><b>${dl} à ${dh}</b><i>clients / jour · selon ton prix et tes rivaux</i></div>
            <div><small>Tu peux servir</small><b>${cap}</b><i>${ce <= cl ? "limité par ton équipe (" + d.staff + ")" : "limité par ta salle"}</i></div>
          </div><div class=${"b3-verdict " + verdict[0]}>${verdict[1]}</div>`; })()}
        <${Jauge} titre="Satisfaction" avant=${der ? virg(der.note, 2) : null} lo=${(est.note[0] - 1) / 4} hi=${(est.note[1] - 1) / 4} col="#1E7A52" txt=${html`Cette année : <b>entre ${virg(est.note[0])} et ${virg(est.note[1])}</b>. Monte si tu sers bien et pas trop cher.`} />
      </div>
      <${Reglage} nom="Prix" val=${euros(d.prix)} moins=${() => maj({ prix: r(Math.max(g.min, d.prix - pasPrix)) })} plus=${() => maj({ prix: r(Math.min(g.max, d.prix + pasPrix)) })}
        aide=${`${G_NOM[d.gamme]} : ${euros(g.bande[0])} à ${euros(g.bande[1])}. Plus cher : moins de clients veulent venir, mais chacun rapporte plus.${d.prix > g.bande[1] ? " Au-dessus de ta gamme, la note baisse vite." : ""}`} />
      <${Reglage} nom="Équipe" val=${d.staff} moins=${() => maj({ staff: Math.max(1, d.staff - 1) })} plus=${() => maj({ staff: Math.min(60, d.staff + 1) })}
        aide=${`Chaque salarié sert environ ${Math.round(g.prod)} clients par jour et coûte ${euros(a.salaire)} par an.`} />
      <${Reglage} nom="Emprunt" val=${euros(d.emprunt)} moins=${() => maj({ emprunt: Math.max(0, d.emprunt - 10000) })} plus=${() => maj({ emprunt: Math.min(Math.max(0, a.emprunt.max), d.emprunt + 10000) })}
        aide=${`Taux ${pc(a.emprunt.taux)} (${NIV_NOM[a.niveau.n]}) · remboursé sur ${a.emprunt.duree} ans${a.emprunt.max <= 0 ? " · la banque ne te prête plus" : ""}.`} />
      <div class="b3-bref"><b class="b3-t">Ton année en bref</b>
        <div>${G_NOM[d.gamme]}, ${euros(d.prix)} · ${d.staff} salarié${d.staff > 1 ? "s" : ""}</div>
        ${dep.lignes.map((l) => html`<div>${l[0]} <b>${euros(l[1])}</b></div>`)}
        <div>${d.gener ? `${a.coups.find((c) => c.type === d.gener.type).nom} contre ${nomJ(jeu, d.gener.cible)}` : "Pas de coup contre un rival"}</div>
        ${d.emprunt > 0 && html`<div>Emprunt <b>${euros(d.emprunt)}</b></div>`}
      </div>
      ${reste < 0 && html`<div class="b3-alerte">Ta trésorerie passe sous zéro : la banque te facture un découvert à 12 %. Emprunte, ou renonce à une dépense.</div>`}
    </div>
    <${Barre} reste=${reste} base=${a.treso + d.emprunt} sous=${dep.lignes.length ? "Après " + dep.lignes.map((l) => l[0].toLowerCase()).join(" et ") : "Aucune dépense"} retour=${() => aller(2)} occupe=${occupe}
      suite=${async () => { const ok = await agir("decisions", { ...d, valide: true }); if (ok) jouer("caisse"); }} texte="Valider mon année" />
  </div>`;
}

function Choix({ sel, lock, onClick, tags, titre, txt, note, revers, prix }) {
  return html`<button type="button" class=${"b3-choix" + (sel ? " sel" : "") + (lock ? " lock" : "")} disabled=${!!lock && !sel} onClick=${onClick}>
    <span class="b3-choix-c"><span class="b3-tags">${tags}${lock && html`<span class="b3-puce lockp">🔒 ${lock}</span>`}</span><b>${titre}</b><small>${txt}</small>${revers && html`<small class="b3-revers">− ${revers}</small>`}${note && html`<em>${note}</em>`}</span>
    <b class="b3-prix">${euros(prix)}</b>${sel && html`<span class="b3-ok">✓</span>`}</button>`;
}
const Reglage = ({ nom, val, moins, plus, aide }) => html`<div class="b3-reglage"><div class="b3-reglage-h"><b>${nom}</b><span><button type="button" onClick=${moins} aria-label=${nom + " moins"}>−</button><b class="b3-t">${val}</b><button type="button" onClick=${plus} aria-label=${nom + " plus"}>+</button></span></div><small>${aide}</small></div>`;

// ================= Révélation + bilan =================
export function EcranBilan3({ code, jeu }) {
  const b = jeu.bilan3, m = jeu.moi;
  const [vu, setVu] = useState(false);
  const [agir, occupe] = useAgir(code);
  const pret = (jeu.joueurs.find((j) => j.id === m.id) || {}).pret;
  const fin = jeu.phase === "fin";
  if (!b) return null;
  // d'abord ce qui s'est passé, puis le bilan
  if (!vu && !fin && b.evenements.length) {
    const miens = b.evenements.filter((e) => e.moi), autres = b.evenements.filter((e) => !e.moi);
    return html`<div class="b3 nuit"><div class="b3-haut"><div class="b3-pills"><span class="b3-pil">Fin de l'année ${b.an}</span></div><${Chrono} jeu=${jeu} /><${MenuPartie} jeu=${jeu} /></div>
      <div class="b3-corps"><h1 class="b3-gros">Ce qui s'est passé</h1>
        ${miens.concat(autres).map((e) => html`<div class=${"b3-evt" + (e.moi ? " moi" : "")}><span aria-hidden="true">${e.ic}</span><div>${e.texte}${e.riposte && html`<small>Tu pourras riposter l'an prochain.</small>`}</div></div>`)}
      </div>
      <div class="b3-barre"><div class="b3-barre-b"><button type="button" class="b3-suite" onClick=${() => { setVu(true); window.scrollTo(0, 0); }}>Voir mon bilan →</button></div></div></div>`;
  }
  const n = b.niveau, prochain = n.n < 3 ? n.seuils[n.n + 1] : null;
  const pts = b.parts, maxP = Math.max(.05, ...pts.map((p) => p.part)) * 1.25;
  const W = 330, H = 110, X = (i) => 30 + (pts.length > 1 ? i * 270 / (pts.length - 1) : 135), Y = (p) => 96 - p / maxP * 80;
  const delta = pts.length > 1 ? Math.round((pts.at(-1).part - pts.at(-2).part) * 100) : null;
  return html`<div class="b3">
    <div class="b3-haut"><div class="b3-pills"><span class="b3-pil clair">${fin ? "Partie terminée" : "Bilan de l'année " + b.an + " sur " + b.annees}</span></div>${!fin && html`<${Chrono} jeu=${jeu} />`}<${MenuPartie} jeu=${jeu} /></div>
    <div class="b3-corps">
      <div class="b3-sec"><span>CLASSEMENT · LA PLUS FORTE VALEUR D'ENTREPRISE</span></div>
      ${b.classement.map((c, i) => html`<div class=${"b3-rang" + (c.id === m.id ? " moi" : "")}><b class="b3-t">${i + 1}</b><span class="b3-av" style=${"background:" + couleurJoueur(c.id)}>${(c.nom || "?")[0].toUpperCase()}</span>
        <span class="b3-rang-n"><b>${c.id === m.id ? "Toi" : c.nom}</b><small><span class="b3-or">${"★".repeat(c.niveau)}</span>${c.nouveauNiveau ? " nouveau" : ""} · ${icSecteur(c.secteur)} ${G_NOM[c.gamme] ? G_NOM[c.gamme].toLowerCase() : ""}</small></span>
        <span class="b3-rang-v"><b>${euros(c.valeur)}</b><small class=${c.mouvement > 0 ? "up" : c.mouvement < 0 ? "down" : ""}>${c.mouvement > 0 ? "▲ " + c.mouvement : c.mouvement < 0 ? "▼ " + -c.mouvement : "="}</small></span></div>`)}
      <div class="b3-tuiles3"><div><small>RÉSULTAT</small><b class=${b.moi.resultat >= 0 ? "pos" : "neg"}>${kE(b.moi.resultat)}</b></div><div><small>TRÉSORERIE</small><b>${kE(b.moi.treso)}</b></div><div><small>CHIFFRE D'AFF.</small><b>${kE(b.moi.ca)}</b></div></div>
      <div class="b3-carte fort"><div class="b3-carte-h"><b class="b3-t">Tes clients</b><small>sur 10, cette année</small></div>
        ${b.clienteles.map((c) => html`<div class="b3-k ligne"><div class="b3-k-l"><b>${c.nom}</b><${LigneGens} gens=${c.gens} moi=${m.id} /><b class=${"b3-delta" + (c.delta > 0 ? " up" : c.delta < 0 ? " down" : "")}>${c.delta === null ? c.n : c.delta > 0 ? "+" + c.delta : c.delta < 0 ? "−" + -c.delta : "="}</b></div>${c.pourquoi && html`<small>${c.pourquoi}</small>`}</div>`)}
      </div>
      <div class="b3-part"><div class="b3-carte-h"><b class="b3-t">Ta part du quartier</b>${delta !== null && html`<b class=${delta >= 0 ? "vert" : "rouge"}>${delta >= 0 ? "+" : "−"}${Math.abs(delta)} point${Math.abs(delta) > 1 ? "s" : ""}</b>`}</div>
        <small>Ce que le quartier dépense chez toi, sur tout ce qu'il dépense</small>
        <svg viewBox=${`0 0 ${W} ${H + 12}`} role="img" aria-label=${"Ta part du quartier : " + pts.map((p) => pc(p.part)).join(", ")}>
          <path d=${`M20 ${H - 4} H310`} stroke="#3E3856" />
          ${pts.length > 1 && html`<path d=${"M" + pts.map((p, i) => X(i) + " " + Y(p.part)).join(" L") + ` L${X(pts.length - 1)} ${H - 4} L${X(0)} ${H - 4} Z`} fill="#7B4FC0" opacity=".35" /><path d=${"M" + pts.map((p, i) => X(i) + " " + Y(p.part)).join(" L")} fill="none" stroke="#B794F0" stroke-width="3.5" stroke-linejoin="round" />`}
          ${pts.map((p, i) => html`<circle cx=${X(i)} cy=${Y(p.part)} r=${i === pts.length - 1 ? 6 : 4.5} fill=${i === pts.length - 1 ? "#FFF8EE" : "#B794F0"} stroke="#B794F0" stroke-width="2.5" /><text x=${X(i)} y=${Y(p.part) - 10} text-anchor="middle" font-size="12" font-weight="800" fill="#FFF8EE">${pc(p.part)}</text><text x=${X(i)} y=${H + 10} text-anchor="middle" font-size="10" fill="#C9C2DA">an ${p.an}</text>`)}
        </svg>
        <div class="b3-part-niv"><div><${Etoiles} n=${n.n} /> <b>${n.nom}</b></div><small>${prochain ? NIV_NOM[n.n + 1] + " à " + pc(prochain.part) : "Niveau maximum"}</small></div>
        ${prochain && html`<div class="b3-barre-niv"><i style=${"width:" + Math.min(100, n.part / prochain.part * 100) + "%"}></i></div>
          <small>${n.part >= prochain.part ? "Ta part y est." : html`Plus que <b>${Math.ceil((prochain.part - n.part) * 100)} point${Math.ceil((prochain.part - n.part) * 100) > 1 ? "s" : ""}</b> de part.`} ${n.note >= prochain.note ? `Ta note y est déjà (${virg(n.note, 2)}).` : `Il te faut aussi ${virg(prochain.note, 2)} de satisfaction (tu as ${virg(n.note, 2)}).`}${n.n === 2 ? " Ça débloque la 2e boutique." : " Ça débloque le local voisin et les fidèles."}</small>`}
      </div>
    </div>
    ${!fin && html`<div class="b3-barre"><div class="b3-barre-b"><button type="button" class="b3-suite" disabled=${occupe || pret} onClick=${() => agir("pret")}>${pret ? "On attend les autres…" : b.an >= b.annees ? "Voir le classement final" : "Prêt pour l'année " + (b.an + 1)}</button></div></div>`}
  </div>`;
}
