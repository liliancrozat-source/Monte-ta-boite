// Créer une partie : durée, nombre de joueurs, options.
import { useState, useRef, useEffect } from "preact/hooks";
import { html, Icone } from "../composants.js";
import { api } from "../api.js";
import { ChoixAmis } from "./social.js";

const DUREES = [["rapide", "Rapide", 3], ["normale", "Normale", 5], ["longue", "Longue", 8]];
const MURS = ["#3a2f4f", "#33405a", "#4a3346", "#2f4a45", "#4a4030", "#3b3560"];

// La rue de nuit : une boutique par place de joueur, la tienne allumée, les autres à louer.
function RueCreer({ n }) {
  const ref = useRef(null);
  const [W, setW] = useState(358);
  const avant = useRef(n);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 358)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { avant.current = n; }, [n]);
  const g = 10, m = 16, w = Math.min(78, (W - 2 * m - g * (n - 1)) / n), x0 = (W - (n * w + (n - 1) * g)) / 2;
  let r = 7; const etoiles = [];
  for (let i = 0; i < 22; i++) { r = r * 16807 % 2147483647; const ex = r % W; r = r * 16807 % 2147483647; etoiles.push(html`<circle cx=${ex} cy=${6 + r % 40} r="1" fill="#CFC8D8" opacity=".5" />`); }
  return html`<div class="creer-rue" ref=${ref} aria-hidden="true"><svg viewBox=${"0 0 " + W + " 150"}>
    ${etoiles}<circle cx=${W - 40} cy="22" r="10" fill="#F4EEE4" opacity=".85" />
    <rect x="0" y="128" width=${W} height="22" fill="#1E1B2E" /><rect x="0" y="128" width=${W} height="3" fill="#2D2940" />
    ${Array.from({ length: n }, (_, i) => {
      const x = x0 + i * (w + g), h = 78 + (i * 13 % 3) * 10, y = 128 - h, toi = i === 0;
      return html`<g key=${i} class=${"creer-boutique" + (i >= avant.current ? " entre" : "")}>
        <rect x=${x} y=${y} width=${w} height=${h} fill=${MURS[i % 6]} />
        <rect x=${x + w * .18} y=${y + 10} width=${w * .22} height="14" rx="2" fill=${toi ? "#ffd98a" : "#1d1934"} />
        <rect x=${x + w * .6} y=${y + 10} width=${w * .22} height="14" rx="2" fill=${toi ? "#ffd98a" : (i % 2 ? "#1d1934" : "#6b5c3a")} />
        <path d=${`M${x - 3} ${y + 34}h${w + 6}l-5 12h-${w - 4}z`} fill=${toi ? "#C8553D" : "#2D2940"} />
        <rect x=${x + 6} y=${y + 48} width=${w - 12} height=${h - 48} fill=${toi ? "#F2B134" : "#15122a"} />
        ${toi ? html`<text x=${x + w / 2} y=${y + h - 14} text-anchor="middle" font-size="12" font-weight="800" fill="#1E1B2E">Toi</text>`
          : html`<rect x=${x + w / 2 - 24} y=${y + h - 28} width="48" height="16" rx="3" fill="#F4EEE4" /><text x=${x + w / 2} y=${y + h - 16.5} text-anchor="middle" font-size="9" font-weight="800" fill="#C8553D">À LOUER</text>`}
      </g>`;
    })}
  </svg></div>`;
}

export function Creer({ arg }) {
  // #/creer/classe : partie classée ; #/creer/<id> : partie avec cet ami déjà coché
  const [classe, setClasse] = useState(arg === "classe");
  const [invites, setInvites] = useState(/^\d+$/.test(arg || "") ? [arg] : []);
  const [duree, setDuree] = useState("normale");
  const [max, setMax] = useState(4);
  const [coups, setCoups] = useState(true);
  const [region, setRegion] = useState("paris");
  const [difficulte, setDifficulte] = useState("normal");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  async function creer() {
    setEnvoi(true); setErreur("");
    try {
      const r = await api("/parties", { duree, maxJoueurs: Math.max(max, invites.length + 1), coups, region, difficulte, classe, invites });
      location.hash = "#/partie/" + r.partie.code;
    } catch (e) { setErreur(e.message); setEnvoi(false); }
  }

  return html`<div class="ecran">
    <header class="entete simple creer-entete">
      <div class="haut">
        <a class="icone-btn" href="#/accueil" aria-label="Retour"><${Icone} nom="retour" taille=${20} /></a>
        <div style="flex:1;min-width:0"><div class="surtitre">Nouvelle partie</div><h1 class="titre-ecran">Créer une partie</h1></div>
      </div>
      <${RueCreer} n=${max} />
      <div class="creer-compte">
        <div><b aria-live="polite">${max} joueurs au maximum</b><small>Bots compris : tu pourras compléter avec des bots dans la salle d'attente.</small></div>
        <div class="creer-pm">
          <button type="button" aria-label="Un joueur de moins" disabled=${max <= 2} onClick=${() => setMax(max - 1)}>−</button>
          <button type="button" aria-label="Un joueur de plus" disabled=${max >= 6} onClick=${() => setMax(max + 1)}>+</button>
        </div>
      </div>
    </header>
    <main class="contenu">
      <section class="rubrique" aria-labelledby="t-type">
        <h2 id="t-type" class="surtitre" style="color:var(--encre-2);margin:0">Type de partie</h2>
        <div class="choix-3" style="grid-template-columns:1fr 1fr">
          <button type="button" class="choix" aria-pressed=${!classe} onClick=${() => setClasse(false)}>Entre potes<span>Tu choisis tout, sans classement</span></button>
          <button type="button" class="choix" aria-pressed=${classe} onClick=${() => setClasse(true)}>Classée<span>Règles fixes, compte pour ton elo</span></button>
        </div>
        ${classe && html`<p class="aide-petite">Partie classée : toute la France, coups en douce activés, sans bots. Elle compte pour ton elo dès 2 vrais joueurs.</p>`}
      </section>
      <section class="rubrique" aria-labelledby="t-amis">
        <h2 id="t-amis" class="surtitre" style="color:var(--encre-2);margin:0">Inviter des amis${invites.length ? " · " + invites.length : ""}</h2>
        <${ChoixAmis} choisis=${invites} setChoisis=${setInvites} max=${5} />
      </section>
      <section class="rubrique" aria-labelledby="t-duree">
        <h2 id="t-duree" class="surtitre" style="color:var(--encre-2);margin:0">Durée</h2>
        <div class="choix-3">
          ${DUREES.map(([cle, nom, n]) => html`<button type="button" class="choix" aria-pressed=${duree === cle} onClick=${() => setDuree(cle)}>
            ${nom}<span>${n} exercices</span></button>`)}
        </div>
      </section>
      <div class=${"creer-pliable" + (classe ? " ferme" : "")} inert=${classe}><div>
      <section class="rubrique" aria-labelledby="t-lieux">
        <h2 id="t-lieux" class="surtitre" style="color:var(--encre-2);margin:0">Lieux possibles</h2>
        <div class="choix-3" style="grid-template-columns:1fr 1fr">
          ${[["paris", "Paris seulement", "6 quartiers"], ["france", "Toute la France", "+ Marseille, Nice, Lyon, Lille"]].map(([cle, nom, d]) => html`<button type="button" class="choix" aria-pressed=${region === cle} onClick=${() => setRegion(cle)}>${nom}<span>${d}</span></button>`)}
        </div>
      </section>
      <section class="rubrique" aria-labelledby="t-bots">
        <h2 id="t-bots" class="surtitre" style="color:var(--encre-2);margin:0">Niveau des bots</h2>
        <div class="choix-3">
          ${[["facile", "Facile"], ["normal", "Normal"], ["difficile", "Difficile"]].map(([cle, nom]) => html`<button type="button" class="choix" aria-pressed=${difficulte === cle} onClick=${() => setDifficulte(cle)}>${nom}</button>`)}
        </div>
      </section>
      <section class="rubrique" aria-labelledby="t-options">
        <h2 id="t-options" class="surtitre" style="color:var(--encre-2);margin:0">Options</h2>
        <div class="carte options">
          <label><div><b>Coups en douce</b><span>Faux avis, débauchage… entre potes seulement</span></div>
            <input type="checkbox" class="interrupteur" checked=${coups} onChange=${(e) => setCoups(e.currentTarget.checked)} /></label>
        </div>
      </section>
      </div></div>
      <div class="carte nuit" style="display:flex;gap:12px;align-items:center">
        <span style="color:var(--or);flex-shrink:0"><${Icone} nom="lieu" taille=${26} /></span>
        <span style="font-size:14px">Le lieu, sa règle, le climat, le budget, ton profil et la façon de gagner seront tirés au sort au lancement.</span>
      </div>
      <p class="erreur" role="alert">${erreur}</p>
    </main>
    <div class="pied creer-pied">
      <p class="creer-recap"><b>${classe ? "Classée" : "Entre potes"}</b>, ${DUREES.find((d) => d[0] === duree)[1]}, ${Math.max(max, invites.length + 1)} joueurs, ${classe || region === "france" ? "Toute la France" : "Paris"}${classe ? "" : ", bots " + difficulte}</p>
      <button class="btn btn-plein btn-large" type="button" disabled=${envoi} onClick=${creer}>${envoi ? "Création…" : "Créer et inviter"}</button>
    </div>
  </div>`;
}
