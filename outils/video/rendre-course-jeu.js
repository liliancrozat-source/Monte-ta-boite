// Montage mixte : l'animation, entrecoupée de passages du vrai jeu dans un téléphone. 1080 x 1920, 30 i/s.
const { chromium } = require(process.env.PW + '/playwright'); const fs = require('fs');
const RUSH = __dirname + '/rush'; const IM = JSON.parse(fs.readFileSync(RUSH + '/images.json'));
const image = (t) => { let lo = 0, hi = IM.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (IM[m][1] <= t) lo = m; else hi = m - 1; } return 'file://' + RUSH + '/images/' + IM[lo][0] + '.jpg'; };
// [type, début, fin, (vitesse), légende, fond]  — anim : temps de l'animation ; clip : temps de la partie filmée
const PLAN = [
  ['anim', 0, 5.0],
  ['clip', 11.3, 13.1, 0.6, ['Chacun choisit son commerce'], 4.9],
  ['anim', 5.0, 5.9],
  ['clip', 188.0, 190.2, 0.75, ['Les affaires se jouent', 'sous enveloppe'], 5.9],
  ['clip', 192.2, 193.9, 0.6, ['…et on découvre', 'qui a gagné quoi'], 5.9],
  ['anim', 5.9, 9.2],
  ['clip', 179.3, 181.3, 0.7, ['Tu règles ton prix', 'et ton équipe'], 9.2],
  ['anim', 9.2, 15.8],
  ['clip', 196.5, 199.5, 1, ['L\'année se joue en direct', 'dans la rue'], 15.8],
  ['anim', 15.8, 26.4],
  ['clip', 337.9, 340.4, 0.85, ['Le vrai classement', 'de la partie'], 26.3],
  ['anim', 26.4, 28.6],
];
(async () => { const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 }); const p = await c.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + __dirname + '/course.html'); await p.evaluate(() => document.fonts.ready);
  const ctl = process.argv.slice(2).map(Number); const D = __dirname + '/sortie/course-jeu'; fs.mkdirSync(D, { recursive: true });
  // liste de toutes les images : [index sortie, fonction]
  const images = []; let T = 0;
  for (const s of PLAN) { const [type, a, z, v = 1, leg, fond] = s; const n = Math.round((z - a) / v * 30);
    for (let k = 0; k < n; k++) images.push({ T: T + k / 30, type, t: a + k / 30 * v, p: k / 30, leg, fond }); T += n / 30; }
  console.log('durée', T.toFixed(2));
  const faire = async (x, chemin) => { if (x.type === 'anim') await p.evaluate((t) => drawAnim(t), x.t); else await p.evaluate(([f, s, l, q]) => drawClip(f, s, l, q), [x.fond, image(x.t), x.leg, x.p]); await p.screenshot({ path: chemin, quality: 92, type: 'jpeg' }); };
  if (ctl.length) { for (const T0 of ctl) { const x = images.reduce((b, y) => Math.abs(y.T - T0) < Math.abs(b.T - T0) ? y : b); await faire(x, __dirname + '/sortie/ctl-' + T0 + '.jpg'); } }
  else for (let k = 0; k < images.length; k++) await faire(images[k], D + '/' + String(k).padStart(5, '0') + '.jpg');
  console.log(errs); await b.close(); })();
