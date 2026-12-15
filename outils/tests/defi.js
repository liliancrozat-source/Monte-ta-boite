// Défi du jour de bout en bout : accueil, situation de départ, 3 ans de jeu, classement du jour.
// Usage : node outils/tests/defi.js nom   (serveur local sur le port 3200)
const { chromium, devices } = require('playwright');
const DIR = require('path').join(process.cwd(), 'captures', process.argv[2] || 'defi'); require('fs').mkdirSync(DIR, { recursive: true });
const U = 'http://localhost:3200';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ ...devices['iPhone 13'], locale: 'fr-FR' });
  const p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/401|favicon/.test(m.text())) errs.push('console ' + m.text()); });
  const s = Date.now().toString(36).slice(-5);
  await p.goto(U + '/'); await p.waitForSelector('#pseudo'); await p.fill('#pseudo', 'D' + s); await p.fill('#mdp', 'secret123'); await p.click('button[type=submit]');
  await p.waitForSelector('.accueil2');
  let n = 0; const shot = async (nom, plein) => { n++; await p.screenshot({ path: `${DIR}/${String(n).padStart(2, '0')}-${nom}.png`, fullPage: !!plein }); console.log('shot', nom); };
  const clic = async (sel) => { const el = await p.$(sel); if (el && await el.isVisible() && await el.isEnabled()) { await el.click(); await p.waitForTimeout(300); return true; } return false; };
  await p.waitForSelector('.df-carte', { timeout: 20000 }); await p.waitForTimeout(3500);
  await (await p.$('.df-carte')).scrollIntoViewIfNeeded(); await shot('accueil');
  await clic('.df-carte');
  await p.waitForSelector('.df-situ', { timeout: 20000 }); await p.waitForTimeout(600); await shot('situation'); await shot('situation-plein', true);
  await clic('.df-situ .btn-plein');
  let annee = 0;
  for (let k = 0; k < 800; k++) {
    if (await p.$('.aa:not(.fini)')) { await p.waitForTimeout(3000); if (annee === 1) await shot('annee-en-direct'); await clic('.aa button:has-text("Passer")'); await p.waitForTimeout(500); }
    await p.waitForTimeout(300);
    if (await p.$('.df-fin')) { await p.waitForTimeout(1500); await shot('classement'); await clic('.df-choix button >> nth=1'); await shot('classement-amis'); await clic('text=Revoir ma partie'); await p.waitForTimeout(3000); await shot('fin-partie'); break; }
    if (await p.$('.tuto button.ok')) { await clic('.tuto button:not(.ok)'); continue; }
    if (await p.$('.b4-plan') && await p.$('text=Choisis un local')) { await clic('.b4-local.coin:not([disabled]) >> nth=0'); continue; }
    if (await p.$('text=Ouvrir ma boutique')) { await clic('.b4-gammes button >> nth=1'); await clic('text=Ouvrir ma boutique'); continue; }
    if (await p.$('text=C\'est parti')) { await clic("text=C'est parti"); continue; }
    if (await p.$('text=Suivant : les affaires')) { annee++; await p.waitForTimeout(500); await shot('a' + annee + '-boutique'); await clic('text=Suivant : les affaires'); continue; }
    if (await p.$('text=Valider l\'année')) { await clic('text=Valider l\'année'); await p.waitForTimeout(800); continue; }
    if (await p.$('text=Voir mon bilan')) { await p.waitForTimeout(1500); await clic('text=Voir mon bilan'); continue; }
    if (await p.$('.b3-suite:has-text("Année"), .b3-suite:has-text("résultat final")')) { await p.waitForTimeout(500); if (annee === 1) await shot('a1-bilan'); await clic('.b3-suite'); continue; }
  }
  await p.goto(U + '/#/accueil'); await p.waitForSelector('.df-carte'); await p.waitForTimeout(3500); await (await p.$('.df-carte')).scrollIntoViewIfNeeded(); await shot('accueil-apres');
  console.log('erreurs', JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
