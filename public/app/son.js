// Son de l'appli, entièrement généré par le code (aucun fichier audio à télécharger).
// De vrais « instruments » synthétisés (piano électrique, contrebasse, balais, accordéon, guitare, vibraphone, cuivres),
// une réverbération pour l'espace, des morceaux qui évoluent (sections, mélodies variées) et un morceau par moment du jeu.
// Le navigateur n'autorise le son qu'après un premier toucher : on démarre à ce moment-là.

const CLE = "mtb-son";
let reglages = { musique: .35, effets: .7 };
try { reglages = { ...reglages, ...JSON.parse(localStorage.getItem(CLE) || "{}") }; } catch (e) {}
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch (e) {} };

let ctx = null, sortieEffets = null, sortieMusique = null, busMusique = null, reverb = null, bruitBuffer = null;
const NIV_MUSIQUE = .55;
function impulsion(duree, decroit) {
  const n = Math.floor(ctx.sampleRate * duree), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decroit); }
  return b;
}
function demarrer() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(ctx.destination);
  // réverbération partagée (une petite salle chaleureuse)
  reverb = ctx.createConvolver(); reverb.buffer = impulsion(2.2, 3);
  const retour = ctx.createGain(); retour.gain.value = .32; reverb.connect(retour); retour.connect(comp);
  sortieEffets = ctx.createGain(); sortieEffets.gain.value = reglages.effets; sortieEffets.connect(comp);
  const envoiEffets = ctx.createGain(); envoiEffets.gain.value = .35; sortieEffets.connect(envoiEffets); envoiEffets.connect(reverb);
  sortieMusique = ctx.createGain(); sortieMusique.gain.value = reglages.musique * NIV_MUSIQUE; sortieMusique.connect(comp);
  busMusique = ctx.createGain(); busMusique.gain.value = 1; busMusique.connect(sortieMusique);
  const envoiMusique = ctx.createGain(); envoiMusique.gain.value = .45; busMusique.connect(envoiMusique); envoiMusique.connect(reverb);
  bruitBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = bruitBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
// Premier toucher : on débloque le son et on lance la musique si elle est active.
// L'iPhone ne débloque le son que sur certains gestes (doigt levé, clic) : on écoute tous ces gestes,
// on joue un son muet pour réveiller la sortie, et on ne s'arrête d'écouter qu'une fois le son vraiment actif.
const GESTES = ["pointerdown", "touchend", "click", "keydown"];
const debloquer = () => {
  if (!demarrer()) return;
  try { const b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(0); } catch (e) {}
  const fin = () => { if (ctx.state !== "running") return; lancerMusique(); GESTES.forEach((g) => removeEventListener(g, debloquer, true)); };
  if (ctx.state === "running") fin(); else ctx.resume().then(fin, () => {});
};
GESTES.forEach((g) => addEventListener(g, debloquer, true));
// au retour dans l'appli (après l'avoir quittée), le navigateur peut avoir suspendu le son : on le relance au premier geste
document.addEventListener("visibilitychange", () => { if (!document.hidden && ctx && ctx.state !== "running") GESTES.forEach((g) => addEventListener(g, debloquer, true)); });

export const lireReglages = () => ({ ...reglages });
export function regler(nom, v) {
  reglages[nom] = v; sauver();
  if (!ctx) return;
  if (nom === "effets") sortieEffets.gain.setTargetAtTime(v, ctx.currentTime, .05);
  if (nom === "musique") { sortieMusique.gain.setTargetAtTime(v * NIV_MUSIQUE, ctx.currentTime, .1); if (v > 0) lancerMusique(); }
}
export function couperTout(coupe) { regler("effets", coupe ? 0 : .7); regler("musique", coupe ? 0 : .35); }

// ---------- briques ----------
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
function env(g, t, vol, att, duree, fin = .0001) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(fin, t + duree); }
function osc(type, f, t, fin, sortie) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(sortie); o.start(t); o.stop(fin + .05); return o; }
function note(freq, debut, duree, { type = "sine", vol = .3, attaque = .005, sortie = sortieEffets, glisse = null } = {}) {
  const g = ctx.createGain(); env(g, debut, vol, attaque, duree); g.connect(sortie);
  const o = osc(type, freq, debut, debut + duree, g); if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, debut + duree);
}
function bruit(debut, duree, { vol = .2, filtre = 2000, type = "bandpass", q = 1, sortie = sortieEffets, attaque = .002 } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = bruitBuffer; f.type = type; f.frequency.value = filtre; f.Q.value = q;
  env(g, debut, vol, attaque, duree);
  s.connect(f); f.connect(g); g.connect(sortie); s.start(debut, Math.random() * 1.5); s.stop(debut + duree + .05);
}
// piano électrique (FM : une onde module l'autre, le « tine » s'adoucit en tenant)
function rhodes(m, t, duree, vol, sortie) {
  const f = hz(m), g = ctx.createGain(); env(g, t, vol, .004, duree); g.connect(sortie);
  const car = osc("sine", f, t, t + duree, g);
  const mod = ctx.createOscillator(), mg = ctx.createGain(); mod.frequency.value = f; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * .15, t + .5);
  mod.connect(mg); mg.connect(car.frequency); mod.start(t); mod.stop(t + duree + .05);
  const tine = ctx.createGain(); env(tine, t, vol * .25, .002, .25); tine.connect(sortie); osc("sine", f * 4, t, t + .3, tine);
}
// contrebasse pincée
function contrebasse(m, t, duree, vol, sortie) {
  const f = hz(m), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(260, t + .25); lp.connect(sortie);
  const g = ctx.createGain(); env(g, t, vol, .006, duree); g.connect(lp);
  osc("triangle", f, t, t + duree, g); const g2 = ctx.createGain(); env(g2, t, vol * .6, .004, duree * .6); g2.connect(lp); osc("sine", f * 2, t, t + duree, g2);
}
// nappe douce (cordes lointaines)
function nappe(notes, t, duree, vol, sortie) {
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100; lp.connect(sortie);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + duree * .35); g.gain.linearRampToValueAtTime(vol * .8, t + duree * .7); g.gain.linearRampToValueAtTime(0, t + duree); g.connect(lp);
  notes.forEach((m) => [-7, 7].forEach((c) => { const o = osc("sawtooth", hz(m), t, t + duree, g); o.detune.value = c; }));
}
// accordéon : deux anches légèrement désaccordées, un vibrato de soufflet
function accordeon(m, t, duree, vol, sortie) {
  const bp = ctx.createBiquadFilter(); bp.type = "lowpass"; bp.frequency.value = 2600; bp.connect(sortie);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.setValueAtTime(vol, t + duree * .8); g.gain.linearRampToValueAtTime(0, t + duree); g.connect(bp);
  const trem = ctx.createGain(); trem.gain.value = 1; trem.connect(g);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.6; lg.gain.value = .12; lfo.connect(lg); lg.connect(trem.gain); lfo.start(t); lfo.stop(t + duree + .05);
  [[-9, "sawtooth"], [9, "sawtooth"], [0, "square"]].forEach(([c, ty], k) => { const gg = ctx.createGain(); gg.gain.value = k === 2 ? .35 : .5; gg.connect(trem); const o = osc(ty, hz(m - (k === 2 ? 12 : 0)), t, t + duree, gg); o.detune.value = c; });
}
// guitare (corde pincée : le filtre se referme vite)
function guitare(m, t, duree, vol, sortie) {
  const f = hz(m), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + .35); lp.connect(sortie);
  const g = ctx.createGain(); env(g, t, vol, .003, duree); g.connect(lp);
  osc("sawtooth", f, t, t + duree, g); const gb = ctx.createGain(); env(gb, t, vol * .5, .003, duree * .7); gb.connect(sortie); osc("sine", f, t, t + duree, gb);
}
// vibraphone (son rond, tremolo)
function vibra(m, t, duree, vol, sortie) {
  const f = hz(m), g = ctx.createGain(); env(g, t, vol, .004, duree); g.connect(sortie);
  osc("sine", f, t, t + duree, g); const g2 = ctx.createGain(); env(g2, t, vol * .3, .002, duree * .3); g2.connect(sortie); osc("sine", f * 3.99, t, t + duree, g2);
}
// cuivres (le filtre s'ouvre à l'attaque)
function cuivre(m, t, duree, vol, sortie) {
  const f = hz(m), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 6, t + .06); lp.frequency.linearRampToValueAtTime(f * 3, t + duree); lp.connect(sortie);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.setValueAtTime(vol * .85, t + duree * .7); g.gain.linearRampToValueAtTime(0, t + duree); g.connect(lp);
  [-6, 6].forEach((c) => { const o = osc("sawtooth", f, t, t + duree, g); o.detune.value = c; });
}
// percussions
const grosse = (t, vol, s) => note(95, t, .28, { vol, glisse: 42, sortie: s });
const balai = (t, vol, s, long = .16) => bruit(t, long, { vol, filtre: 3800, q: .7, sortie: s, attaque: long > .2 ? .05 : .004 });
const ride = (t, vol, s) => { bruit(t, .22, { vol, filtre: 8000, type: "highpass", sortie: s }); note(5200, t, .18, { type: "sine", vol: vol * .15, sortie: s }); };
const rim = (t, vol, s) => { note(1700, t, .03, { type: "triangle", vol, sortie: s }); bruit(t, .03, { vol: vol * .6, filtre: 3000, q: 4, sortie: s }); };
const shaker = (t, vol, s) => bruit(t, .07, { vol, filtre: 9000, type: "highpass", sortie: s, attaque: .02 });

// ---------- bruitages ----------
const EFFETS = {
  clic: (t) => { bruit(t, .025, { vol: .18, filtre: 2600, q: 5 }); note(1800, t, .03, { type: "triangle", vol: .05 }); },
  choix: (t) => { note(620, t, .07, { vol: .16, glisse: 1250 }); note(1500, t + .03, .06, { type: "triangle", vol: .05 }); },
  valider: (t) => { vibra(84, t, .35, .18, sortieEffets); vibra(91, t + .07, .5, .15, sortieEffets); },
  tic: (t) => { note(1150, t, .035, { type: "sine", vol: .14 }); bruit(t, .02, { vol: .08, filtre: 2500, q: 6 }); },
  ticUrgent: (t) => { note(1500, t, .04, { type: "sine", vol: .2 }); bruit(t, .025, { vol: .12, filtre: 3200, q: 6 }); },
  mise: (t) => { [0, .045].forEach((d) => bruit(t + d, .03, { vol: .22, filtre: 4200, q: 8 })); note(hz(91), t + .06, .3, { type: "sine", vol: .1 }); note(hz(96), t + .09, .35, { type: "sine", vol: .07 }); },
  adjuge: (t) => { [0, .2].forEach((d, i) => { bruit(t + d, .09, { vol: .45 + i * .2, filtre: 700, q: 1.5 }); note(190, t + d, .14, { vol: .35 + i * .15, glisse: 85 }); }); vibra(79, t + .35, 1, .12, sortieEffets); vibra(84, t + .35, 1, .1, sortieEffets); },
  caisse: (t) => {
    bruit(t, .09, { vol: .3, filtre: 1400, q: 2 }); note(110, t, .1, { vol: .25, glisse: 60 }); // le tiroir
    [2093, 2794, 3520, 5274].forEach((f, k) => note(f, t + .08, 1.1 - k * .2, { type: "sine", vol: .1 - k * .018 })); // la clochette
    [0, .05, .09, .14].forEach((d) => note(3000 + Math.random() * 2500, t + .18 + d, .08, { type: "sine", vol: .04 })); // les pièces
  },
  suspense: (t) => { for (let i = 0; i < 16; i++) { const d = i * .075 - i * i * .0012; bruit(t + d, .06, { vol: .05 + i * .012, filtre: 1800, q: .8 }); } grosse(t + 1.05, .3, sortieEffets); },
  succes: (t) => { [72, 76, 79, 84].forEach((m, i) => vibra(m, t + i * .07, .6, .17, sortieEffets)); [96, 100, 103].forEach((m, i) => note(hz(m), t + .32 + i * .05, .25, { vol: .04 })); },
  echec: (t) => { [[64, 62], [61, 59]].forEach(([a, b], i) => note(hz(a), t + i * .28, .32, { type: "sawtooth", vol: .06, glisse: hz(b) })); note(hz(43), t + .5, .5, { type: "triangle", vol: .12 }); },
  revelation: (t) => { nappe([60, 64, 67, 71], t, 1.4, .05, sortieEffets); [72, 79, 84].forEach((m, i) => vibra(m, t + .5 + i * .1, 1.2, .13, sortieEffets)); },
  fanfare: (t) => {
    [[67, 0, .14], [67, .15, .14], [67, .3, .14], [72, .45, .6], [71, 1.1, .2], [72, 1.32, .2], [76, 1.55, 1.1]].forEach(([m, d, du]) => { cuivre(m, t + d, du, .09, sortieEffets); cuivre(m - 5, t + d, du, .06, sortieEffets); });
    for (let i = 0; i < 12; i++) note(70, t + 1.4 + i * .04, .1, { vol: .1 + i * .01, glisse: 55 }); bruit(t + 1.55, 1.6, { vol: .12, filtre: 7000, type: "highpass" });
  },
  notification: (t) => { vibra(88, t, .5, .14, sortieEffets); vibra(93, t + .12, .7, .12, sortieEffets); },
};
// Vibrations sur les moments forts (Android ; l'iPhone ne les permet pas aux applis web)
const VIBRE = { valider: [10], caisse: [18, 40, 18], adjuge: [30, 120, 40], succes: [15, 40, 15, 40, 30], echec: [70], fanfare: [30, 60, 30, 60, 80], notification: [20], ticUrgent: [6] };
export function jouer(nom) {
  if (reglages.effets && VIBRE[nom] && navigator.vibrate && document.visibilityState === "visible") try { navigator.vibrate(VIBRE[nom]); } catch (e) {}
  if (!reglages.effets || !demarrer() || !EFFETS[nom]) return;
  try { EFFETS[nom](ctx.currentTime + .01); } catch (e) {}
}

// ---------- musique ----------
// Un morceau = un tempo, des temps par mesure, des sections (grilles d'accords) et une fonction qui joue une mesure.
// La mélodie est tirée au sort sur la gamme de l'accord, avec un motif qui revient et varie : on n'entend jamais la même boucle.
let alea = 1; const r = () => { alea = (alea * 16807) % 2147483647; return (alea - 1) / 2147483646; };
const ch = (fond, ...ex) => ({ fond, notes: ex }); // fond = basse, notes = voicing
const MORCEAUX = {
  // menus : jazz lounge tranquille
  menu: { tempo: 86, temps: 4, sections: [
    [ch(38, 62, 65, 69, 72), ch(43, 59, 64, 65, 69), ch(36, 60, 64, 67, 71), ch(45, 61, 65, 67, 70)],
    [ch(41, 60, 64, 65, 69), ch(40, 59, 62, 64, 67), ch(38, 60, 62, 65, 69), ch(43, 59, 62, 65, 69)]],
    jouer(t, b, c, k, s) {
      rhodes(c.notes[0], t, b * 2.2, .05, s); c.notes.slice(1).forEach((m) => rhodes(m, t + .01, b * 2.2, .045, s));
      if (r() < .6) c.notes.forEach((m) => rhodes(m, t + b * 2.5, b * 1.2, .03, s));
      [0, 1, 2, 3].forEach((i) => contrebasse(i === 0 ? c.fond : c.fond + [0, 7, 12, 10, 5][Math.floor(r() * 5)], t + i * b, b * .95, .2, s));
      [0, 1, 2, 3].forEach((i) => { ride(t + i * b, .025, s); if (i % 2) balai(t + i * b, .05, s, .3); if (r() < .5) ride(t + i * b + b * .66, .015, s); });
      if (k % 8 >= 4) melodie(t, b, c, s, rhodes, .055, 12);
    } },
  // pendant l'année : bossa posée pour réfléchir
  partie: { tempo: 92, temps: 4, sections: [
    [ch(45, 60, 64, 67, 71), ch(38, 60, 62, 66, 69), ch(43, 59, 62, 66, 69), ch(36, 59, 64, 67, 71)],
    [ch(42, 60, 64, 66, 69), ch(47, 59, 63, 66, 69), ch(40, 59, 62, 66, 67), ch(45, 61, 64, 67, 71)]],
    jouer(t, b, c, k, s) {
      contrebasse(c.fond, t, b * 1.4, .2, s); contrebasse(c.fond + 7, t + b * 1.5, b * .45, .14, s); contrebasse(c.fond + 7, t + b * 2, b * 1.4, .17, s); contrebasse(c.fond, t + b * 3.5, b * .45, .14, s);
      [0, 1.5, 2.5, 3.5].forEach((d) => c.notes.forEach((m) => guitare(m - 12, t + d * b + Math.random() * .01, b * .9, .035, s)));
      [0, .75, 1.5, 2.5, 3].forEach((d) => rim(t + d * b, .05, s)); for (let i = 0; i < 8; i++) shaker(t + i * b / 2, i % 2 ? .02 : .035, s);
      if (k % 4 === 0) nappe(c.notes, t, b * 16, .018, s);
      if (k % 8 >= 6) melodie(t, b, c, s, vibra, .06, 12);
    } },
  // enchères et révélations : la tension monte
  tension: { tempo: 116, temps: 4, sections: [
    [ch(45, 57, 60, 64), ch(45, 57, 60, 64), ch(41, 57, 60, 65), ch(40, 56, 59, 64)],
    [ch(45, 57, 60, 64), ch(43, 55, 59, 62), ch(41, 57, 60, 65), ch(40, 56, 59, 62)]],
    jouer(t, b, c, k, s) {
      for (let i = 0; i < 8; i++) contrebasse(c.fond + (i % 4 === 3 ? 12 : 0), t + i * b / 2, b * .45, .18, s);
      for (let i = 0; i < 8; i++) guitare(c.notes[[0, 1, 2, 1][i % 4]] + 12, t + i * b / 2, b * .4, .04, s);
      [0, 1, 2, 3].forEach((i) => { grosse(t + i * b, .22, s); shaker(t + i * b + b / 2, .05, s); }); balai(t + b, .07, s); balai(t + 3 * b, .07, s);
      if (k % 4 === 3) for (let i = 0; i < 4; i++) bruit(t + 3 * b + i * b / 4, .08, { vol: .03 + i * .012, filtre: 1800, sortie: s });
      if (k % 2 === 0) nappe(c.notes.map((m) => m + 12), t, b * 8, .02 + (k % 8) * .002, s);
    } },
  // bilan : apaisé, on fait les comptes
  bilan: { tempo: 74, temps: 4, sections: [
    [ch(36, 60, 64, 67, 71), ch(45, 60, 64, 67, 69), ch(41, 60, 64, 65, 69), ch(43, 59, 62, 64, 67)]],
    jouer(t, b, c, k, s) {
      nappe(c.notes, t, b * 4.2, .022, s); contrebasse(c.fond, t, b * 3.5, .17, s);
      [0, 1, 2, 3].forEach((i) => vibra(c.notes[(i * 2 + k) % c.notes.length] + 12, t + i * b, b * 2, .045, s));
      if (k % 4 >= 2) melodie(t, b, c, s, vibra, .06, 12);
    } },
  // campagne, chapitre 1 : valse musette, accordéon
  paris: { tempo: 168, temps: 3, sections: [
    [ch(45, 69, 72, 76), ch(38, 69, 74, 77), ch(40, 68, 71, 74), ch(45, 69, 72, 76)],
    [ch(36, 67, 72, 76), ch(43, 67, 71, 74), ch(36, 67, 72, 76), ch(40, 68, 71, 74)]],
    jouer(t, b, c, k, s) {
      contrebasse(k % 2 ? c.fond + 7 : c.fond, t, b * .9, .2, s);
      [1, 2].forEach((i) => c.notes.forEach((m) => accordeon(m - 12, t + i * b, b * .55, .016, s)));
      balai(t + b, .03, s); balai(t + 2 * b, .03, s);
      melodieValse(t, b, c, s, k);
    } },
  // campagne, chapitre 2 : guitare méditerranéenne
  marseille: { tempo: 100, temps: 4, sections: [
    [ch(38, 62, 65, 69), ch(36, 60, 64, 67), ch(34, 58, 62, 65), ch(33, 57, 61, 64)],
    [ch(41, 60, 65, 69), ch(36, 60, 64, 67), ch(34, 58, 62, 65), ch(33, 57, 61, 64)]],
    jouer(t, b, c, k, s) {
      contrebasse(c.fond, t, b * .7, .2, s); contrebasse(c.fond, t + b * .75, b * .25, .13, s); contrebasse(c.fond + 7, t + b, b * .9, .16, s); contrebasse(c.fond + 12, t + b * 2, b * .9, .14, s); contrebasse(c.fond + 7, t + b * 3, b * .9, .14, s);
      const arp = [0, 1, 2, 1, 2, 1, 0, 1]; arp.forEach((x, i) => guitare(c.notes[x], t + i * b / 2, b * .9, .05, s));
      for (let i = 0; i < 8; i++) shaker(t + i * b / 2, i % 2 ? .02 : .04, s); [1, 3].forEach((i) => bruit(t + i * b, .05, { vol: .06, filtre: 5000, q: 2, sortie: s }));
      if (k % 4 === 0) nappe(c.notes.map((m) => m - 12), t, b * 16, .015, s);
      if (k % 8 >= 4) { const tremolo = r() < .5; melodie(t, b, c, s, tremolo ? (m, tt, d, v, so) => { for (let q = 0; q < Math.max(2, Math.floor(d / .09)); q++) guitare(m, tt + q * .09, .12, v * .7, so); } : guitare, .07, 12); }
    } },
};
// mélodie : notes de l'accord et de passage, rythme tiré au sort, un motif de 2 mesures qui revient
let motif = null, motifPour = "";
function melodie(t, b, c, s, instr, vol, transpo) {
  const cle = c.fond + ":" + Math.floor(mesure / 8);
  if (!motif || motifPour !== cle && r() < .5) { motifPour = cle; motif = []; let pos = 0; while (pos < 4) { const d = [.5, .5, 1, 1, 1.5, 2][Math.floor(r() * 6)]; if (r() < .8) motif.push([pos, Math.min(d, 4 - pos), Math.floor(r() * 4)]); pos += d; } }
  motif.forEach(([p, d, i]) => { const m = c.notes[i % c.notes.length] + transpo + (r() < .15 ? 2 : 0); instr(m, t + p * b, d * b * 1.1, vol, s); });
}
function melodieValse(t, b, c, s, k) {
  const rythmes = [[[0, 1.5], [1.5, .5], [2, 1]], [[0, 1], [1, 1], [2, 1]], [[0, 2], [2, 1]], [[0, .5], [.5, .5], [1, .5], [1.5, .5], [2, 1]]];
  const ry = rythmes[(k + Math.floor(r() * 2)) % rythmes.length];
  let i = Math.floor(r() * c.notes.length);
  ry.forEach(([p, d]) => { i = (i + (r() < .5 ? 1 : c.notes.length - 1)) % c.notes.length; accordeon(c.notes[i] + (r() < .2 ? 12 : 0), t + p * b, d * b * .95, .05, s); });
}
let ambiance = "menu", voulue = "menu", fondu = 0, prochaineMesure = 0, mesure = 0, minuteurMusique = null;
export function changerAmbiance(nom) {
  if (nom === "calme") nom = "partie";
  if (!MORCEAUX[nom] || nom === voulue) return;
  voulue = nom;
  // fondu court : on baisse, on change de morceau dès que c'est silencieux, on remonte
  if (ctx && busMusique && minuteurMusique) { busMusique.gain.cancelScheduledValues(ctx.currentTime); busMusique.gain.setTargetAtTime(.0001, ctx.currentTime, .15); fondu = ctx.currentTime; }
  else ambiance = nom;
}
function lancerMusique() {
  if (!reglages.musique || !ctx || minuteurMusique) return;
  prochaineMesure = ctx.currentTime + .1;
  minuteurMusique = setInterval(planifier, 200);
}
function planifier() {
  if (!reglages.musique) { clearInterval(minuteurMusique); minuteurMusique = null; return; }
  if (document.hidden) { prochaineMesure = ctx.currentTime + .2; return; }
  if (voulue !== ambiance) {
    // on attend la fin du fondu (environ une demi-seconde), puis on repart sur le nouveau morceau
    if (ctx.currentTime - fondu < .6) return;
    ambiance = voulue; mesure = 0; prochaineMesure = Math.max(prochaineMesure, ctx.currentTime + .05);
    busMusique.gain.cancelScheduledValues(ctx.currentTime); busMusique.gain.setTargetAtTime(1, ctx.currentTime, .4);
  }
  while (prochaineMesure < ctx.currentTime + .8) {
    const mo = MORCEAUX[ambiance], b = 60 / mo.tempo, sec = mo.sections[Math.floor(mesure / 8) % mo.sections.length], c = sec[mesure % sec.length];
    try { mo.jouer(prochaineMesure, b, c, mesure, busMusique); } catch (e) {}
    prochaineMesure += b * mo.temps; mesure++;
  }
}
// pour la page de démonstration et les vérifications : écouter un morceau ou un bruitage précis
export const _demo = {
  MORCEAUX: Object.keys(MORCEAUX), EFFETS: Object.keys(EFFETS),
  ecouter(nom) { demarrer(); if (!reglages.musique) regler("musique", .35); changerAmbiance(nom); lancerMusique(); },
  // rendu hors ligne (sans haut-parleur) : renvoie le niveau crête et moyen, pour repérer saturation ou silence
  async mesurer(nom, secondes = 8) {
    const ancien = { ctx, sortieEffets, sortieMusique, busMusique, reverb, bruitBuffer };
    const off = new OfflineAudioContext(2, 44100 * secondes, 44100); ctx = off;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(ctx.destination);
    reverb = ctx.createConvolver(); reverb.buffer = impulsion(2.2, 3); const ret = ctx.createGain(); ret.gain.value = .32; reverb.connect(ret); ret.connect(comp);
    sortieEffets = ctx.createGain(); sortieEffets.gain.value = .7; sortieEffets.connect(comp); const ee = ctx.createGain(); ee.gain.value = .35; sortieEffets.connect(ee); ee.connect(reverb);
    sortieMusique = ctx.createGain(); sortieMusique.gain.value = .35 * NIV_MUSIQUE; sortieMusique.connect(comp); busMusique = ctx.createGain(); busMusique.connect(sortieMusique);
    const em = ctx.createGain(); em.gain.value = .45; busMusique.connect(em); em.connect(reverb);
    bruitBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const dd = bruitBuffer.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
    if (MORCEAUX[nom]) { const mo = MORCEAUX[nom], b = 60 / mo.tempo; let t = .05, k = 0; while (t < secondes) { const sec = mo.sections[Math.floor(k / 8) % mo.sections.length]; mesure = k; mo.jouer(t, b, sec[k % sec.length], k, busMusique); t += b * mo.temps; k++; } }
    else EFFETS[nom](.05);
    const buf = await off.startRendering(); Object.assign({}, ancien); ({ ctx, sortieEffets, sortieMusique, busMusique, reverb, bruitBuffer } = ancien);
    const d = buf.getChannelData(0); let crete = 0, somme = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > crete) crete = v; somme += v * v; }
    return { crete: +crete.toFixed(3), rms: +Math.sqrt(somme / d.length).toFixed(4), buf };
  },
};
