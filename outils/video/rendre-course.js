// Dessine l'animation image par image (30 i/s, 1080 x 1920), ou des images de contrôle si on passe des temps.
const { chromium } = require(process.env.PW + '/playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 }); const p = await c.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + __dirname + '/course.html'); await p.evaluate(() => document.fonts.ready);
  const temps = process.argv.slice(2).map(Number); const D = __dirname + '/sortie/course'; fs.mkdirSync(D, { recursive: true });
  if (temps.length) { for (const t of temps) { await p.evaluate((t) => draw(t), t); await p.screenshot({ path: __dirname + '/sortie/ctl-' + t + '.jpg', quality: 90, type: 'jpeg' }); } }
  else { const N = Math.round(await p.evaluate(() => DUREE) * 30); for (let k = 0; k < N; k++) { await p.evaluate((t) => draw(t), k / 30); await p.screenshot({ path: D + '/' + String(k).padStart(5, '0') + '.jpg', quality: 92, type: 'jpeg' }); } }
  console.log(errs); await b.close(); })();
