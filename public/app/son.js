// Son de l'appli, entièrement généré par le code (aucun fichier audio à télécharger) :
// des bruitages courts pour les actions, et une petite musique d'ambiance qui change selon le moment.
// Le navigateur n'autorise le son qu'après un premier toucher : on démarre à ce moment-là.

const CLE = "mtb-son";
let reglages = { musique: .35, effets: .7 };
try { reglages = { ...reglages, ...JSON.parse(localStorage.getItem(CLE) || "{}") }; } catch (e) {}
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch (e) {} };

let ctx = null, sortieEffets = null, sortieMusique = null, bruitBuffer = null;
function demarrer() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  sortieEffets = ctx.createGain(); sortieEffets.gain.value = reglages.effets; sortieEffets.connect(comp);
  sortieMusique = ctx.createGain(); sortieMusique.gain.value = reglages.musique * .5; sortieMusique.connect(comp);
  bruitBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = bruitBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
// Premier toucher : on débloque le son et on lance la musique si elle est active.
const debloquer = () => { if (demarrer()) { lancerMusique(); removeEventListener("pointerdown", debloquer); removeEventListener("keydown", debloquer); } };
addEventListener("pointerdown", debloquer); addEventListener("keydown", debloquer);

export const lireReglages = () => ({ ...reglages });
export function regler(nom, v) {
  reglages[nom] = v; sauver();
  if (!ctx) return;
  if (nom === "effets") sortieEffets.gain.setTargetAtTime(v, ctx.currentTime, .05);
  if (nom === "musique") { sortieMusique.gain.setTargetAtTime(v * .5, ctx.currentTime, .1); if (v > 0) lancerMusique(); }
}
export function couperTout(coupe) { regler("effets", coupe ? 0 : .7); regler("musique", coupe ? 0 : .35); }

// ---------- briques ----------
function note(freq, debut, duree, { type = "sine", vol = .3, attaque = .005, sortie = sortieEffets, glisse = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, debut);
  if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, debut + duree);
  g.gain.setValueAtTime(0, debut); g.gain.linearRampToValueAtTime(vol, debut + attaque);
  g.gain.exponentialRampToValueAtTime(.0001, debut + duree);
  o.connect(g); g.connect(sortie); o.start(debut); o.stop(debut + duree + .05);
}
function bruit(debut, duree, { vol = .2, filtre = 2000, type = "bandpass", sortie = sortieEffets } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = bruitBuffer; f.type = type; f.frequency.value = filtre;
  g.gain.setValueAtTime(vol, debut); g.gain.exponentialRampToValueAtTime(.0001, debut + duree);
  s.connect(f); f.connect(g); g.connect(sortie); s.start(debut, Math.random() * .5); s.stop(debut + duree + .05);
}
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// ---------- bruitages ----------
const EFFETS = {
  clic: (t) => note(1400, t, .05, { type: "triangle", vol: .12 }),
  choix: (t) => { note(880, t, .07, { type: "triangle", vol: .14 }); note(1320, t + .04, .08, { type: "triangle", vol: .1 }); },
  valider: (t) => { [72, 76, 79].forEach((m, i) => note(hz(m), t + i * .06, .18, { type: "triangle", vol: .16 })); },
  tic: (t) => note(2000, t, .03, { type: "square", vol: .05 }),
  ticUrgent: (t) => { note(2400, t, .04, { type: "square", vol: .08 }); },
  mise: (t) => { note(hz(67), t, .12, { type: "sawtooth", vol: .08 }); note(hz(74), t + .05, .14, { type: "triangle", vol: .12 }); },
  adjuge: (t) => { bruit(t, .12, { vol: .5, filtre: 500 }); note(140, t, .25, { vol: .4, glisse: 70 }); note(hz(84), t + .15, .5, { type: "triangle", vol: .12 }); },
  caisse: (t) => { note(hz(88), t, .08, { type: "square", vol: .06 }); note(hz(91), t + .07, .5, { type: "triangle", vol: .16 }); bruit(t + .06, .25, { vol: .15, filtre: 6000, type: "highpass" }); },
  suspense: (t) => { for (let i = 0; i < 10; i++) bruit(t + i * .1, .08, { vol: .08 + i * .015, filtre: 300 + i * 60 }); },
  succes: (t) => { [72, 76, 79, 84].forEach((m, i) => note(hz(m), t + i * .08, .35, { type: "triangle", vol: .16 })); },
  echec: (t) => { [67, 63, 60].forEach((m, i) => note(hz(m), t + i * .14, .35, { type: "sawtooth", vol: .06 })); },
  revelation: (t) => { note(hz(60), t, .6, { vol: .2 }); note(hz(67), t + .12, .6, { vol: .16 }); note(hz(72), t + .24, .9, { type: "triangle", vol: .16 }); },
  fanfare: (t) => { [[72, 0], [72, .12], [72, .24], [79, .4], [76, .7], [79, .85], [84, 1.05]].forEach(([m, d]) => { note(hz(m), t + d, .35, { type: "sawtooth", vol: .07 }); note(hz(m - 12), t + d, .35, { type: "triangle", vol: .12 }); }); },
  notification: (t) => { note(hz(81), t, .15, { type: "triangle", vol: .16 }); note(hz(86), t + .1, .25, { type: "triangle", vol: .14 }); },
};
// Vibrations sur les moments forts (Android ; l'iPhone ne les permet pas aux applis web)
const VIBRE = { valider: [10], caisse: [18, 40, 18], adjuge: [40], succes: [15, 40, 15, 40, 30], echec: [70], fanfare: [30, 60, 30, 60, 80], notification: [20], ticUrgent: [6] };
export function jouer(nom) {
  if (reglages.effets && VIBRE[nom] && navigator.vibrate && document.visibilityState === "visible") try { navigator.vibrate(VIBRE[nom]); } catch (e) {}
  if (!reglages.effets || !demarrer() || !EFFETS[nom]) return;
  try { EFFETS[nom](ctx.currentTime + .01); } catch (e) {}
}

// ---------- musique ----------
// Deux ambiances : « calme » (accords jazzy, basse douce) et « tension » (plus rapide, pulsée),
// pour les enchères et les révélations. Planification en avance, sans à-coups.
const AMBIANCES = {
  calme: { tempo: 84, accords: [[57, 60, 64, 67], [55, 59, 62, 65], [53, 57, 60, 64], [52, 55, 59, 62]], basse: [45, 43, 41, 40], batterie: false },
  tension: { tempo: 118, accords: [[57, 60, 64], [57, 60, 63], [58, 62, 65], [56, 60, 63]], basse: [45, 45, 46, 44], batterie: true },
};
let ambiance = "calme", prochaineMesure = 0, mesure = 0, minuteurMusique = null;
export function changerAmbiance(nom) { if (AMBIANCES[nom]) ambiance = nom; }
function lancerMusique() {
  if (!reglages.musique || !ctx || minuteurMusique) return;
  prochaineMesure = ctx.currentTime + .1;
  minuteurMusique = setInterval(planifier, 200);
}
function planifier() {
  if (!reglages.musique) { clearInterval(minuteurMusique); minuteurMusique = null; return; }
  if (document.hidden) return;
  while (prochaineMesure < ctx.currentTime + 1) {
    const a = AMBIANCES[ambiance], temps = 60 / a.tempo, t = prochaineMesure, i = mesure % 4;
    // accord étalé, doux comme un piano électrique
    a.accords[i].forEach((m, k) => note(hz(m), t + k * .02, temps * 3.6, { type: "sine", vol: .06, attaque: .03, sortie: sortieMusique }));
    a.accords[i].forEach((m, k) => note(hz(m + 12), t + k * .02, temps * 1.2, { type: "triangle", vol: .012, sortie: sortieMusique }));
    // basse
    note(hz(a.basse[i]), t, temps * 1.6, { type: "triangle", vol: .14, sortie: sortieMusique });
    note(hz(a.basse[i] + 7), t + temps * 2, temps * 1.4, { type: "triangle", vol: .1, sortie: sortieMusique });
    // petite mélodie de temps en temps
    if (ambiance === "calme" && mesure % 2 === 1) { const m = a.accords[i][(mesure * 3) % a.accords[i].length] + 12; note(hz(m), t + temps * 2.5, temps * 1.2, { type: "sine", vol: .04, attaque: .02, sortie: sortieMusique }); }
    // pulsation pour la tension
    if (a.batterie) for (let k = 0; k < 4; k++) { note(60, t + k * temps, .15, { vol: .25, glisse: 40, sortie: sortieMusique }); if (k % 2) bruit(t + k * temps + temps / 2, .05, { vol: .04, filtre: 8000, type: "highpass", sortie: sortieMusique }); }
    else for (let k = 0; k < 4; k++) bruit(t + k * temps + temps / 2, .04, { vol: .015, filtre: 9000, type: "highpass", sortie: sortieMusique });
    prochaineMesure += temps * 4; mesure++;
  }
}
