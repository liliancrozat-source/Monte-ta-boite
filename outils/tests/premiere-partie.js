// Première partie : un compte neuf a l'aide d'office, puis on joue 3 années contre 3 bots en capturant ce qui change.
const { chromium, devices } = require('playwright');
const DIR = require('path').join(process.cwd(), 'captures', process.argv[2] || 'premiere'); require('fs').mkdirSync(DIR, { recursive: true });
const U = 'http://localhost:3200';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ ...devices['iPhone 13'], locale: 'fr-FR' });
  const p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/401|favicon/.test(m.text())) errs.push('console ' + m.text()); });
  const s = Date.now().toString(36).slice(-5);
  await p.goto(U + '/'); await p.waitForSelector('#pseudo'); await p.fill('#pseudo', 'P' + s); await p.fill('#mdp', 'secret123'); await p.click('button[type=submit]');
  await p.waitForSelector('.accueil2');
  const code = await p.evaluate(async () => {
    const j = async (u, d) => (await fetch('/api' + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d || {}), credentials: 'same-origin' })).json();
    const r = await j('/parties', { duree: 'rapide', maxJoueurs: 4, coups: true }); const code = r.partie.code;
    for (let k = 0; k < 3; k++) await j('/parties/' + code + '/bots');
    return code;
  });
  let n = 0;
  const shot = async (nom, plein) => { n++; await p.screenshot({ path: `${DIR}/${String(n).padStart(2, '0')}-${nom}.png`, fullPage: !!plein }); console.log('shot', nom); };
  const clic = async (sel) => { const el = await p.$(sel); if (el && await el.isVisible() && await el.isEnabled()) { await el.click(); await p.waitForTimeout(300); return true; } return false; };
  // salle d'attente : l'aide est cochée d'office pour un compte neuf
  await p.goto(U + '/#/partie/' + code); await p.waitForSelector('.pp-carte'); await p.waitForTimeout(800);
  console.log('aide cochée d\'office :', await p.$eval('.pp-inter', (e) => e.getAttribute('aria-checked')));
  await p.evaluate(() => document.querySelector('.pp-carte').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await shot('salle-aide');
  await clic('.pp-inter'); await p.waitForTimeout(700); await shot('salle-sans-aide');
  await clic('.pp-inter'); await p.waitForTimeout(700);
  await clic('button:has-text("Lancer la partie")');
  let annee = 0; const vus = new Set();
  for (let k = 0; k < 1200; k++) {
    await p.waitForTimeout(300);
    if (await p.$('.aa:not(.fini)')) { for (let q = 0; q < 60 && await p.$('.aa:not(.fini)'); q++) { await clic('.aa button:has-text("Passer")'); await p.waitForTimeout(500); } continue; }
    if (await p.$('.fin2')) { await p.waitForTimeout(2000); await shot('fin'); break; }
    if (await p.$('.tuto button.ok')) { await clic('.tuto button:not(.ok)'); continue; }
    if (await p.$('.d4-com')) { if (!(await p.$('.d4-com.sel'))) await clic('.d4-com >> nth=1'); await clic('.b3-suite'); continue; }
    if (await p.$('.d4-onglet, .b3-etapes') && await p.$('text=La partie') && !(await p.$('.d4-com'))) { await clic('.b3-suite'); }
    if (await clic('text=Choisir mon commerce')) continue;
    if (await p.$('text=Valider mon secteur')) { await clic('.j-choix >> nth=0'); await clic('text=Valider mon secteur'); continue; }
    if (await p.$('.b4-plan') && await p.$('text=Choisis un local')) { await clic('.b4-local.coin:not([disabled]) >> nth=0'); continue; }
    if (await p.$('text=Envoyer mon offre')) { await clic('text=Envoyer mon offre'); continue; }
    if (await p.$('text=Ouvrir ma boutique')) { await clic('.b4-gammes button >> nth=1'); await clic('.b4-puces button >> nth=2'); await clic('text=Ouvrir ma boutique'); continue; }
    if (await p.$('text=C\'est parti')) { await clic("text=C'est parti"); continue; }
    const an = await p.evaluate(() => { const t = document.querySelector('.b3-pills .b3-pil'); const m = t && t.textContent.match(/Année (\d+)/); return m ? +m[1] : 0; });
    if (an && await p.$('text=Suivant : les affaires') && !vus.has(an + 'b')) { vus.add(an + 'b'); annee = an; await p.waitForTimeout(500);
      await shot('a' + an + '-boutique-plein', true); await clic('text=Suivant : les affaires'); continue; }
    if (an && await p.$('text=Valider l\'année') && !(await p.$('text=Suivant : les affaires'))) {
      if (!vus.has(an + 'v')) { vus.add(an + 'v'); annee = an; await p.waitForTimeout(500);
        if (await p.$('.pp-conseil')) { await clic('.pp-conseil'); await p.waitForTimeout(300); }
        await shot('a' + an + (await p.$('.b4-affaire') ? '-affaires-plein' : '-boutique-plein'), true);
        console.log('année', an, { coups: !!(await p.$('.b4-coup-ligne')), tuiles: await p.$$eval('.b4-tuile', (x) => x.length), salaires: !!(await p.$('text=Salaires')), nouveau: await p.$$eval('.pp-tag', (x) => x.length), ferme: !!(await p.$('.pp-ferme')) }); }
      await clic('text=Valider l\'année'); await p.waitForTimeout(800); continue; }
    if (await p.$('text=Voir mon bilan')) { await clic('text=Voir mon bilan'); continue; }
    if (await p.$('.b3-suite:has-text("Année"), .b3-suite:has-text("résultat final")')) { await clic('.b3-suite'); continue; }
  }
  console.log('erreurs', JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
