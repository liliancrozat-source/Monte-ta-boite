const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); const c = await b.newContext({ ...devices['iPhone 13'], locale: 'fr-FR' }); const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:3200/'); await p.waitForSelector('#pseudo'); await p.waitForTimeout(1500); await p.screenshot({ path: process.cwd() + '/captures/cn1.png' });
  const ps = 'N' + Date.now().toString(36).slice(-5); await p.type('#pseudo', ps, { delay: 50 }); await p.waitForTimeout(1500); await p.screenshot({ path: process.cwd() + '/captures/cn2.png' });
  await p.click('text=Se connecter'); await p.waitForTimeout(400); await p.screenshot({ path: process.cwd() + '/captures/cn3.png' });
  await p.click('text=Créer un compte'); await p.fill('#mdp', 'secret123'); await p.click('button[type=submit]'); await p.waitForSelector('.accueil2', { timeout: 8000 }); console.log('inscrit ok');
  console.log(errs); await b.close(); })();
