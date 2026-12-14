// Dessine l'intro image par image (30 i/s), ou quelques images de contrôle si on passe des temps en argument.
const { chromium } = require(process.env.PW + '/playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 }); const p = await c.newPage();
  await p.goto('file://' + __dirname + '/intro.html');
  const temps = process.argv.slice(2).map(Number); const D = __dirname + '/intro'; fs.mkdirSync(D, { recursive: true });
  if (temps.length) { for (const t of temps) { await p.evaluate((t) => draw(t), t); await p.screenshot({ path: D + '/ctl-' + t + '.jpg', quality: 92, type: 'jpeg' }); } }
  else { const N = Math.round(3.6 * 30); for (let k = 0; k < N; k++) { await p.evaluate((t) => draw(t), k / 30); await p.screenshot({ path: D + '/' + String(k).padStart(4, '0') + '.jpg', quality: 92, type: 'jpeg' }); } }
  await b.close(); })();
