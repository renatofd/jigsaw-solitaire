// Build do GameDistribution com um SDK do GD falso: anúncio antes do nível, pausa/retomada
// do som durante o anúncio, dica premiada quando acabam as dicas e SDK bloqueado.
// Rode: npx vite build --mode gd && npx vite preview --outDir dist-gd && node tests/gd.mjs
import { chromium, devices } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:4173/';
const OUT = process.env.SHOTS ?? '/tmp/claude-0/shots';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium' });
// O SDK real chama GD_OPTIONS.onEvent; showAd() pausa o jogo, "passa" o anúncio e retoma.
const MOCK = `window.__gd = [];
const ev = (name) => { window.__gd.push('event ' + name); window.GD_OPTIONS.onEvent({ name }); };
window.gdsdk = {
  showAd(type) {
    window.__gd.push('showAd ' + (type || 'interstitial'));
    ev('SDK_GAME_PAUSE');
    return new Promise((res, rej) => setTimeout(() => {
      ev('SDK_GAME_START');
      if (window.__gdFail) rej(new Error('no fill')); else res();
    }, 400));
  },
  preloadAd(type) { window.__gd.push('preloadAd ' + type); return Promise.resolve(); },
};
setTimeout(() => ev('SDK_READY'), 50);`;

async function run(name, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  await ctx.route('**/html5.api.gamedistribution.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: MOCK }));
  await ctx.route('**/poki-sdk.js', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('request', (r) => { if (r.url().includes('poki')) errs.push('poki request ' + r.url()); });
  await page.goto(URL);
  await page.waitForTimeout(600);
  await page.click('#btn-play');
  await page.waitForTimeout(150);
  const duringAd = await page.isVisible('#game');
  await page.waitForTimeout(900);
  console.log(name, 'game hidden during ad', !duringAd, 'game shown after ad', await page.isVisible('#game'), 'cards', await page.evaluate(() => window.__game.cardCount));
  // gasta as dicas até zerar
  for (let i = 0; i < 6; i++) {
    const n = await page.textContent('#hint-count');
    if (n === '▶') break;
    await page.click('#btn-hint');
    await page.waitForTimeout(450);
  }
  console.log(name, 'badge at 0 hints', await page.textContent('#hint-count'), 'title', await page.getAttribute('#btn-hint', 'title'));
  await page.screenshot({ path: `${OUT}/gd-${name}-ad-badge.png` });
  await page.click('#btn-hint');
  await page.waitForTimeout(800);
  console.log(name, 'after rewarded: badge', await page.textContent('#hint-count'));
  // anúncio premiado que falha: não ganha dica
  await page.click('#btn-hint');
  await page.waitForTimeout(450);
  await page.evaluate(() => { window.__gdFail = true; });
  await page.click('#btn-hint');
  await page.waitForTimeout(800);
  console.log(name, 'after failed rewarded: badge', await page.textContent('#hint-count'));
  console.log(name, 'sdk log:\n  ' + (await page.evaluate(() => window.__gd)).join('\n  '));
  console.log(name, 'errors', errs);
  await ctx.close();
}
await run('desktop', { viewport: { width: 800, height: 600 } });
await run('mobile', { ...devices['iPhone 13'] });

// SDK bloqueado: o jogo abre e joga igual, sem selo de anúncio.
const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
await ctx.route('**/html5.api.gamedistribution.com/**', (r) => r.abort());
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(URL);
await page.waitForTimeout(500);
await page.click('#btn-play');
await page.waitForTimeout(600);
console.log('blocked sdk: cards', await page.evaluate(() => window.__game.cardCount), 'errors', errs);
await browser.close();
