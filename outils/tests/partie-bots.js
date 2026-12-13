const { chromium, devices } = require('playwright');
const DIR = require('path').join(process.cwd(), 'captures', process.argv[2] || 'partie'); require('fs').mkdirSync(DIR, { recursive: true });
const U = 'http://localhost:3200';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ ...devices['iPhone 13'], locale: 'fr-FR' });
  const p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/401|favicon/.test(m.text())) errs.push('console ' + m.text()); });
  const s = Date.now().toString(36).slice(-5);
  await p.goto(U + '/'); await p.waitForSelector('#pseudo'); await p.fill('#pseudo', 'T' + s); await p.fill('#mdp', 'secret123'); await p.click('button[type=submit]');
  await p.waitForSelector('.accueil2');
  const code = await p.evaluate(async () => {
    const j = async (u, d) => (await fetch('/api' + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d || {}), credentials: 'same-origin' })).json();
    const r = await j('/parties', { duree: 'rapide', maxJoueurs: 4, coups: true }); const code = r.partie.code;
    for (let k = 0; k < 3; k++) await j('/parties/' + code + '/bots');
    await j('/parties/' + code + '/lancer'); return code;
  });
  await p.goto(U + '/#/partie/' + code);
  let n = 0; var annimN; const fait = new Set(); let annee = 0;
  const shot = async (nom) => { n++; await p.screenshot({ path: `${DIR}/${String(n).padStart(2, '0')}-${nom}.png`, fullPage: false }); console.log('shot', nom); };
  const clic = async (sel) => { const el = await p.$(sel); if (el && await el.isVisible() && await el.isEnabled()) { await el.click(); await p.waitForTimeout(300); return true; } return false; };
  for (let k = 0; k < 1200; k++) {
    if (await p.$('.aa:not(.fini)')) { annimN = (typeof annimN === 'undefined' ? 0 : annimN) + 1; for (const ms of [2500, 3200, 3200, 3200]) { await p.waitForTimeout(ms); n++; await p.screenshot({ path: `${DIR}/${String(n).padStart(2, '0')}-anim${annimN}.png` }); } for (let k = 0; k < 40 && await p.$('.aa:not(.fini)'); k++) await p.waitForTimeout(500); await p.waitForTimeout(800); n++; await p.screenshot({ path: `${DIR}/${String(n).padStart(2, '0')}-apres${annimN}.png`, fullPage: false }); continue; }
    await p.waitForTimeout(300);
    if (await p.$('.fin2')) { await p.waitForTimeout(4500); await shot('fin'); await p.screenshot({ path: DIR + '/fin-plein.png', fullPage: true }); break; }
    if (await p.$('.tuto button.ok')) { await clic('.tuto button:not(.ok)'); continue; }
    if (await p.$('.d4-com')) { if (!(await p.$('.d4-com.sel'))) await clic('.d4-com >> nth=1'); await clic('.b3-suite'); continue; }
    if (await p.$('.d4-onglet, .b3-etapes') && await p.$('text=La partie') && !(await p.$('.d4-com'))) { await clic('.b3-suite'); }
    if (annee >= 4) break;
    if (await clic('text=Choisir mon commerce')) continue;
    if (await p.$('text=Valider mon secteur')) { await clic('.j-choix >> nth=0'); await clic('text=Valider mon secteur'); continue; }
    if (await p.$('.b4-plan') && await p.$('text=Choisis un local')) { if (!fait.has('ouv')) { fait.add('ouv'); await p.waitForTimeout(600); await shot('ouverture-1'); } await clic('.b4-local.coin:not([disabled]) >> nth=0'); continue; }
    if (await p.$('text=Envoyer mon offre')) { await p.waitForTimeout(300); await shot('offre'); await clic('text=Envoyer mon offre'); continue; }
    if (await p.$('text=Ouvrir ma boutique')) { await clic('.b4-gammes button >> nth=1'); await clic('.b4-puces button >> nth=2'); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300); await shot('ouverture-2'); await clic('text=Ouvrir ma boutique'); continue; }
    if (await p.$('text=C\'est parti')) { await p.waitForTimeout(800); await shot(annee ? 'a' + (annee + 1) + '-0ouverture' : 'revelation'); await clic("text=C'est parti"); continue; }
    if (await p.$('text=Suivant : les affaires')) { annee++; await p.waitForTimeout(500);
      if (annee === 1) { await clic('.b4-pas button[aria-label="Salariés plus"]'); await clic('.b4-pas button[aria-label="Salariés plus"]'); await clic('.b4-puces button:has-text("Bien payés")'); }
      await p.waitForTimeout(300); await shot('a' + annee + '-1boutique'); await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(500); await shot('a' + annee + '-1bas'); await p.evaluate(() => { const x = document.querySelector('.b4-details summary'); if (x) x.click(); }); await p.evaluate(() => scrollTo(0, 5000)); await p.waitForTimeout(500); await shot('a' + annee + '-1casc'); await p.evaluate(() => { const x = document.querySelector('.b4-details summary'); if (x) x.click(); }); await p.evaluate(() => scrollTo(0, 0));
      if (annee === 1) { await clic('.b4-onglet-plan'); await p.waitForTimeout(400); await shot('plan'); await clic('button:has-text("Fermer")'); }
      if (annee === 2) { await clic('.b4-tuile:has-text("Améliorer")'); await p.waitForTimeout(600); console.log('PROBE', await p.evaluate(() => JSON.stringify({ y: scrollY, h: document.documentElement.scrollHeight, ih: innerHeight, cls: document.body.className, pad: getComputedStyle(document.getElementById('appli')).paddingBottom, sen: document.querySelector('.b4-sentinelle') && document.querySelector('.b4-sentinelle').getBoundingClientRect().top, jv: document.querySelector('.b4-jv') && document.querySelector('.b4-jv').className }))); await clic('.b4-fam >> nth=0'); await p.waitForTimeout(300); await shot('a2-ameliorer'); await clic('.b3-suite:has-text("Valider")'); }
      if (annee === 3) { await clic('.b4-tuile:has-text("Grandir")'); await p.waitForTimeout(300); await shot('a3-grandir-0'); await clic('.b4-local:has(.b4-etq.libre) >> nth=0'); await p.waitForTimeout(300); await shot('a3-grandir-1'); await clic('.b3-suite:has-text("Valider")'); }
      if (annee === 4) { await clic('.b4-tuile:has-text("Grandir")'); await p.waitForTimeout(300); await clic('.b4-puces button:has-text("+10")'); await shot('a4-agrandir'); await clic('.b3-suite:has-text("Valider")'); }
      await p.waitForTimeout(300); await shot('a' + annee + '-1boutique-b'); await clic('text=Suivant : les affaires'); continue; }
    if (await p.$('text=Valider l\'année')) { await clic('.b4-affaire >> nth=0 >> .b4-puces button >> nth=2'); await p.waitForTimeout(200); await shot('a' + annee + '-2affaires');
      if (annee >= 2) { await clic('.b4-coup-ligne'); await p.waitForTimeout(200); await clic('.b4-coup-o >> nth=' + (annee % 2)); await p.waitForTimeout(300); await shot('a' + annee + '-2coup'); }
      await clic('text=Valider l\'année'); await p.waitForTimeout(800); continue; }
    if (await p.$('text=Voir mon bilan')) { await p.waitForTimeout(2500); await shot('a' + annee + '-3revelation'); await clic('text=Voir mon bilan'); continue; }
    if (await p.$('.b3-suite:has-text("Année"), .b3-suite:has-text("résultat final")')) { await p.waitForTimeout(500); await shot('a' + annee + '-4bilan'); if (annee === 2) { await clic('.b4-paquet >> nth=1'); await p.waitForTimeout(300); await shot('a2-4bilan-detail'); } await clic('.b3-suite'); continue; }
  }
  console.log('erreurs', JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
