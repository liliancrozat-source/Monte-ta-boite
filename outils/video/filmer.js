// Filme une partie de 5 ans entre 3 comptes (restaurant, coiffeur, bar), du point de vue du restaurant.
// Viewport 360 x 640 (9:16) en x3 : la vidéo sort en 1080 x 1920. Les instants clés sont notés dans moments.json.
const PW = process.env.PW;
const { chromium } = require(PW + '/playwright');
const fs = require('fs');
const OUT = __dirname + '/rush'; fs.mkdirSync(OUT, { recursive: true });
const U = 'http://localhost:3200';
const JOUEURS = [['Karim', 'Restaurant'], ['Léa', 'Coiffeur'], ['Tom', 'Bar']];
(async () => {
  const b = await chromium.launch();
  const ctxs = [], pages = [], errs = [];
  const s = Date.now().toString(36).slice(-4);
  for (let i = 0; i < 3; i++) {
    // le joueur filmé : page 1080 x 1920 zoomée x3 (rendu net en pleine résolution) ; les autres en taille téléphone
    const opts = { viewport: i === 0 ? { width: 1080, height: 1920 } : { width: 360, height: 640 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
    const c = await b.newContext(opts);
    if (i === 0) await c.addInitScript(() => { const z = () => { document.documentElement.style.zoom = '3'; }; if (document.documentElement) z(); document.addEventListener('DOMContentLoaded', z); });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(i + ' ' + e.message));
    ctxs.push(c); pages.push(p);
  }
  // capture native de Chrome, en pleine résolution (1080 x 1920), image par image avec l'heure
  const FR = OUT + '/images'; fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
  const cdp = await ctxs[0].newCDPSession(pages[0]); const images = []; let nImg = 0;
  cdp.on('Page.screencastFrame', async (f) => { const n = String(nImg++).padStart(6, '0'); fs.writeFileSync(FR + '/' + n + '.jpg', Buffer.from(f.data, 'base64')); images.push([n, Date.now()]); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) { /* fermé */ } });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  const t0 = Date.now(); const moments = []; const note = (k) => { moments.push([k, (Date.now() - t0) / 1000]); console.log('moment', k, ((Date.now() - t0) / 1000).toFixed(1)); };
  // comptes
  for (let i = 0; i < 3; i++) {
    const p = pages[i];
    await p.goto(U + '/'); await p.waitForSelector('#pseudo');
    await p.fill('#pseudo', JOUEURS[i][0]); await p.click('text=Se connecter'); await p.click('text=Créer un compte'); await p.fill('#mdp', 'secret123'); await p.click('button[type=submit]');
    await p.waitForSelector('.accueil2', { timeout: 10000 });
  }
  const j = (p, u, d) => p.evaluate(async ([u, d]) => (await fetch('/api' + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d || {}), credentials: 'same-origin' })).json(), [u, d]);
  const code = (await j(pages[0], '/parties', { duree: 'normale', maxJoueurs: 3, coups: true, region: 'france' })).partie.code;
  for (let i = 1; i < 3; i++) await j(pages[i], '/parties/' + code + '/rejoindre');
  for (let i = 0; i < 3; i++) await j(pages[i], '/parties/' + code + '/premiere', { active: false });
  for (const p of pages) { await p.goto(U + '/#/partie/' + code); }
  await pages[0].waitForTimeout(2500); note('salle');
  await j(pages[0], '/parties/' + code + '/lancer');
  const clic = async (p, sel) => { const el = await p.$(sel); if (el && await el.isVisible() && await el.isEnabled()) { await el.click(); await p.waitForTimeout(250); return true; } return false; };
  const vus = new Set(); const vu = (k) => { if (vus.has(k)) return false; vus.add(k); note(k); return true; };
  const an = (p) => p.evaluate(() => { const t = document.querySelector('.b3-pills .b3-pil'); const m = t && t.textContent.match(/Année (\d+)/); return m ? +m[1] : 0; });
  let fini = false;
  async function etape(i) {
    const p = pages[i], moi = i === 0;
    if (await p.$('.fin2')) { if (moi && vu('fin')) { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(5000); note('fin-liste'); await p.evaluate(() => { const l = document.querySelector('.fin2 li, .fin2 .ligne, .fin2 [class*="class"]'); scrollTo({ top: l ? l.getBoundingClientRect().top + scrollY - 360 : 1260, behavior: 'smooth' }); }); await p.waitForTimeout(5000); note('fin-apres'); fini = true; } return; }
    if (await p.$('.aa:not(.fini)')) { if (moi) { const a = await an(p); vu('anim-debut-' + a + '-' + vus.size); } return; }
    if (await p.$('.tuto button.ok')) { await clic(p, '.tuto button:not(.ok)'); return; }
    if (await p.$('.d4-com')) { if (moi) vu('commerce'); await p.waitForTimeout(moi ? 1200 : 100); await clic(p, `.d4-com:has-text("${JOUEURS[i][1]}")`); await p.waitForTimeout(moi ? 1200 : 100); await clic(p, '.b3-suite'); return; }
    if (await p.$('.d4-onglet, .b3-etapes') && await p.$('text=La partie') && !(await p.$('.d4-com'))) { if (moi) { vu('debut'); await p.waitForTimeout(2500); } await clic(p, '.b3-suite'); return; }
    if (await clic(p, 'text=Choisir mon commerce')) return;
    if (await p.$('text=Valider mon secteur')) { await clic(p, `.j-choix:has-text("${JOUEURS[i][1]}")`) || await clic(p, '.j-choix >> nth=0'); await clic(p, 'text=Valider mon secteur'); return; }
    if (await p.$('.b4-plan') && await p.$('text=Choisis un local')) { if (moi && vu('plan')) await p.waitForTimeout(2500); await clic(p, `.b4-local.coin:not([disabled]) >> nth=${i}`) || await clic(p, '.b4-local:not([disabled]) >> nth=0'); return; }
    if (await p.$('text=Envoyer mon offre')) { if (moi) vu('offre'); await clic(p, 'text=Envoyer mon offre'); return; }
    if (await p.$('text=Ouvrir ma boutique')) { if (moi && vu('gamme')) await p.waitForTimeout(2000); await clic(p, `.b4-gammes button >> nth=${i % 3}`); await clic(p, '.b4-puces button >> nth=2'); if (moi) await p.waitForTimeout(1500); await clic(p, 'text=Ouvrir ma boutique'); return; }
    if (await p.$('text=C\'est parti')) { if (moi) { vu('ouv-' + (await an(p)) + '-' + vus.size); await p.waitForTimeout(2000); } await clic(p, "text=C'est parti"); return; }
    const a = await an(p);
    if (a && await p.$('text=Suivant : les affaires')) {
      if (moi && vu('boutique-' + a)) {
        await p.waitForTimeout(1500);
        if (a <= 2) { for (let k = 0; k < 2; k++) { await clic(p, '.b4-pas button[aria-label="Prix plus"]'); await p.waitForTimeout(400); } await clic(p, '.b4-pas button[aria-label="Salariés plus"]'); await p.waitForTimeout(800); }
        await p.evaluate(() => scrollTo({ top: 1800, behavior: 'smooth' })); await p.waitForTimeout(1800);
        await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await p.waitForTimeout(800);
      }
      await clic(p, 'text=Suivant : les affaires'); return;
    }
    if (a && await p.$('text=Valider l\'année')) {
      if (moi && vu('affaires-' + a)) { await p.waitForTimeout(1200); await clic(p, '.b4-affaire >> nth=0 >> .b4-puces button >> nth=3'); await p.waitForTimeout(1500); }
      else if (!moi) await clic(p, `.b4-affaire >> nth=${i - 1} >> .b4-puces button >> nth=${1 + i}`);
      await clic(p, 'text=Valider l\'année'); return;
    }
    if (await p.$('text=Voir mon bilan')) { if (moi && vu('revelation-' + vus.size)) await p.waitForTimeout(4500); await clic(p, 'text=Voir mon bilan'); return; }
    if (await p.$('.b3-suite:has-text("Année"), .b3-suite:has-text("résultat final")')) { if (moi && vu('bilan-' + vus.size)) await p.waitForTimeout(3500); await clic(p, '.b3-suite'); return; }
  }
  for (let k = 0; k < 4000 && !fini; k++) { for (let i = 0; i < 3; i++) { try { await etape(i); } catch (e) { /* écran qui change pendant le clic */ } } await pages[0].waitForTimeout(150); }
  note('stop');
  try { await cdp.send('Page.stopScreencast'); } catch (e) { /* rien */ }
  fs.writeFileSync(OUT + '/images.json', JSON.stringify(images.map(([n, t]) => [n, (t - t0) / 1000])));
  for (const c of ctxs) await c.close();
  fs.writeFileSync(OUT + '/moments.json', JSON.stringify(moments, null, 1));
  console.log('erreurs', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
