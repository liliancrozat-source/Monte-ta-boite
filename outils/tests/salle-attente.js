const { chromium, devices } = require('playwright');
const U = 'http://localhost:3200';
async function compte(b, pre) { const c = await b.newContext({ ...devices['iPhone 13'], locale: 'fr-FR' }); const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.goto(U + '/'); await p.waitForSelector('#pseudo'); await p.fill('#pseudo', pre + Date.now().toString(36).slice(-5)); await p.fill('#mdp', 'secret123'); await p.click('button[type=submit]'); await p.waitForSelector('.accueil2'); return p; }
(async () => { const b = await chromium.launch(); const d = process.cwd() + '/captures/salle2-';
  const h = await compte(b, 'Lili'); const code = await h.evaluate(async () => (await (await fetch('/api/parties', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ duree: 'normale', maxJoueurs: 5, coups: true }) })).json()).partie.code);
  await h.goto(U + '/#/partie/' + code); await h.waitForTimeout(1000); await h.screenshot({ path: d + '1.png' });
  await h.click('.sa-ajout'); await h.waitForTimeout(800); await h.screenshot({ path: d + '2.png' });
  const g = await compte(b, 'Jade'); await g.goto(U + '/#/partie/' + code); await g.waitForTimeout(800); await g.click('text=Rejoindre la partie'); await h.waitForTimeout(800); await h.screenshot({ path: d + '3.png' }); await h.waitForTimeout(1600); await h.screenshot({ path: d + '4.png' });
  await g.waitForTimeout(300); await g.screenshot({ path: d + '5.png' });
  await h.click('.sa-retirer'); await h.waitForTimeout(800); await h.screenshot({ path: d + '6.png' });
  console.log(h.errs, g.errs); await b.close(); })();
