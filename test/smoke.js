// Smoke test. Serve the site first: python3 -m http.server 8765
// Run: node test/smoke.js [base url]   (needs the playwright package)
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.argv[2] || 'http://localhost:8765/';
const SHOTS = process.env.SHOTS || '';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ok = (cond, msg) => { if (!cond) { throw new Error('FAIL: ' + msg); } console.log('ok -', msg); };

  await page.goto(BASE + '#library');
  await page.waitForSelector('.tile');
  const tiles = await page.locator('.tile').count();
  ok(tiles > 200, `library shows ${tiles} cards`);
  await page.getByRole('button', { name: 'Rebel', exact: true }).click();
  const rebels = await page.locator('.tile').count();
  ok(rebels > 20 && rebels < tiles, `faction filter narrows to ${rebels}`);
  await page.locator('.tile .add-btn').first().click();
  await page.locator('.tile .add-btn').nth(1).click();
  ok((await page.locator('#queue-badge').textContent()) === '2', 'two cards in queue');
  if (SHOTS) await page.screenshot({ path: SHOTS + '/library.png' });

  await page.goto(BASE + '#create');
  await page.getByRole('button', { name: '+ Deployment card' }).click();
  await page.waitForSelector('.preview-wrap canvas');
  await page.waitForTimeout(1500);
  const blank = await page.evaluate(() => {
    const c = document.querySelector('.preview-wrap canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] > 200) n++;
    return n;
  });
  ok(blank > 50, 'deployment preview drew the frame');
  await page.getByRole('button', { name: '+ Print queue' }).click();
  if (SHOTS) await page.screenshot({ path: SHOTS + '/create.png', fullPage: true });

  await page.goto(BASE + '#create');
  await page.getByRole('button', { name: '+ Command card' }).click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: '+ Print queue' }).click();
  if (SHOTS) await page.screenshot({ path: SHOTS + '/command.png', fullPage: true });

  await page.goto(BASE + '#create');
  await page.getByRole('button', { name: '+ Loadout card' }).click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Side 2', exact: true }).click();
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => { const c = document.querySelector('.preview-wrap canvas'); return c.width === 744 && c.height === 484; }), 'loadout card side 2 draws landscape');
  await page.getByRole('button', { name: '+ Print queue' }).click();

  await page.goto(BASE + '#print');
  await page.waitForSelector('.q-item');
  ok((await page.locator('.q-item').count()) === 5, 'print queue lists 5 entries');
  for (const mode of ['fold', 'separate', 'none']) {
    await page.locator(`input[name=backs][value=${mode}]`).check();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: 'Make PDF' }).click()]);
    const p = (SHOTS || '/tmp') + `/test-${mode}.pdf`;
    await dl.saveAs(p);
    ok(fs.statSync(p).size > 50000, `PDF with backs=${mode} is ${Math.round(fs.statSync(p).size / 1024)} KB`);
  }
  if (SHOTS) await page.screenshot({ path: SHOTS + '/print.png', fullPage: true });
  await page.goto(BASE + '#campaign/maps');
  await page.waitForSelector('.mission');
  const all = await page.locator('.mission').count();
  ok(all === 138, `mission maps lists ${all} missions`);
  await page.getByRole('button', { name: 'Twin Shadows' }).click();
  ok((await page.locator('.mission').count()) === 6, 'box filter shows 6 Twin Shadows missions');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.fill('input.search', 'brushfire');
  await page.locator('.mission').first().click();
  await page.waitForSelector('.map-holder svg');
  ok(await page.getByText('Fenn Signis').first().isVisible(), 'mission detail shows map and briefing');
  await page.goto(BASE + '#skirmish/maps');
  await page.waitForSelector('.mission');
  const sk = await page.locator('.mission').count();
  ok(sk === 47, `skirmish map guides list ${sk} maps`);
  await page.getByRole('button', { name: '4 players' }).click();
  ok((await page.locator('.mission').count()) === 3, 'player filter shows the 3 four-player maps');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.fill('input.search', 'outskirts');
  await page.locator('.mission').first().click();
  await page.waitForSelector('.map-holder svg');
  ok(await page.getByText('Tiles needed').isVisible(), 'skirmish map page shows tiles');
  await page.goto(BASE + '#campaign');
  await page.getByRole('link', { name: /Tips and tactics/ }).click();
  await page.waitForSelector('.guide');
  ok((await page.locator('.guide').count()) === 4, 'campaign tips show 4 guides');
  await page.fill('input.search', 'nexu');
  await page.waitForTimeout(200);
  ok((await page.locator('.tips li').count()) >= 2, 'tips search finds Nexu tips');
  await page.fill('input.search', '');
  await page.locator('.guide a[href="#rules/strain"]').first().click();
  await page.waitForSelector('#strain');
  ok(await page.locator('#strain').isVisible(), 'tip rule link opens the rules entry');
  await page.goto(BASE + '#skirmish/tips/skirmish-rules-reminders');
  await page.waitForSelector('.guide');
  ok((await page.locator('.guide').count()) === 2, 'skirmish tips show 2 guides');
  await page.goto(BASE + '#rules');
  await page.waitForSelector('article.rule');
  const rules = await page.locator('article.rule').count();
  ok(rules > 150, `rules reference shows ${rules} entries`);
  ok((await page.locator('.src-chip').count()) === 4, 'rules source filters show');
  await page.fill('input.search', 'pierce');
  await page.waitForTimeout(500);
  ok(await page.locator('#pierce').isVisible(), 'search finds Pierce');
  await page.locator('#pierce .rule-tools button').click();
  ok(await page.locator('#pierce .rrg-box').isVisible(), 'RRG wording opens');
  await page.getByRole('button', { name: 'Text only' }).click();
  ok(!(await page.locator('.src-pill').first().isVisible()), 'text-only view hides source tags');
  await page.getByRole('button', { name: 'With sources' }).click();
  await page.goto(BASE + '#resources');
  ok(await page.getByRole('heading', { name: 'Imperial Assault Data Vault' }).isVisible(), 'resources page lists the Data Vault');
  await page.goto(BASE + '#campaign/library');
  await page.waitForSelector('a[href="#campaign/library/static-over-kessra"]');
  await page.goto(BASE + '#campaign/library/static-over-kessra');
  await page.waitForSelector('.campaign-sheets .sheet');
  ok((await page.locator('.campaign-sheets .sheet').count()) === 5, 'library campaign shows 5 pages');
  await page.getByRole('button', { name: /copy and edit/i }).click();
  await page.waitForSelector('.title-input');
  await page.getByRole('button', { name: 'Preview', exact: true }).or(page.getByRole('tab', { name: 'Preview', exact: true })).click();
  ok(await page.getByText('All checks pass.').isVisible(), 'copied campaign passes the checks');
  await page.goto(BASE + '#campaign/create');
  await page.getByRole('button', { name: /New mission/i }).click();
  await page.waitForSelector('.map-canvas');
  await page.getByRole('button', { name: /Add tile/i }).click();
  await page.locator('.tile-pick').first().click();
  ok(await page.locator('.map-canvas').isVisible(), 'a tile can be added to a new mission');
  await page.goto(BASE + '#about');
  ok(await page.getByText('IA Continuity Project').first().isVisible(), 'about page credits IACP');
  ok(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
