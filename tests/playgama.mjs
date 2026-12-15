// Build da Playgama: (1) SDK real do npm (plataforma "mock" fora da Playgama) abre o jogo sem erros;
// (2) Bridge falso para conferir ordem de chamadas, storage, anúncios e pausa do som.
// Rode: npm run build:playgama && npx vite preview --outDir dist-playgama --port 4180 && node tests/playgama.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const URL = process.env.URL ?? 'http://localhost:4180/';
const OUT = process.env.SHOTS ?? '/tmp/shots';
const REAL = readFileSync('node_modules/@playgama/bridge/dist/playgama-bridge.js', 'utf8');
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium' });

const FAKE = `(() => {
  const log = window.__pg = [];
  const subs = {};
  const emit = (e, s) => (subs[e] || []).slice().forEach((f) => f(s));
  const store = JSON.parse(sessionStorage.getItem('pgstore') || '{}');
  const ad = (kind, reward) => { log.push('show ' + kind);
    setTimeout(() => emit(kind + '_state_changed', 'loading'), 20);
    setTimeout(() => emit(kind + '_state_changed', window.__pgFail ? 'failed' : 'opened'), 60);
    if (!window.__pgFail) {
      if (reward) setTimeout(() => emit(kind + '_state_changed', 'rewarded'), 300);
      setTimeout(() => emit(kind + '_state_changed', 'closed'), 400);
    } };
  window.bridge = {
    initialize() { log.push('initialize'); return new Promise((r) => setTimeout(r, 100)); },
    setGameLoadingProgress(p) { log.push('progress ' + p); },
    on(e, f) { (subs[e] ||= []).push(f); },
    off(e, f) { subs[e] = (subs[e] || []).filter((x) => x !== f); },
    platform: { language: 'es', isAudioEnabled: true, isPaused: false,
      sendMessage(m, o) { log.push('msg ' + m + (o ? ' ' + JSON.stringify(o) : '')); return Promise.resolve(); } },
    storage: {
      get(keys) { log.push('get ' + keys.length); return Promise.resolve(keys.map((k) => store[k] ?? null)); },
      set(keys, vals) { keys.forEach((k, i) => { store[k] = vals[i]; }); sessionStorage.setItem('pgstore', JSON.stringify(store)); log.push('set ' + keys.join()); return Promise.resolve(); },
    },
    advertisement: { isInterstitialSupported: true, isRewardedSupported: true,
      showInterstitial(p) { ad('interstitial', false); }, showRewarded(p) { ad('rewarded', true); } },
  };
})();`;

async function ctxWith(body) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.route('**/bridge.playgama.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body }));
  return ctx;
}

// 1) SDK real
{
  const ctx = await ctxWith(REAL);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('request', (r) => { if (r.url().includes('poki')) errs.push('poki request ' + r.url()); });
  await page.goto(URL);
  await page.waitForSelector('#btn-play', { state: 'visible', timeout: 15000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({ v: window.bridge?.version, init: window.bridge?.isInitialized, id: window.bridge?.platform.id }));
  console.log('real sdk', JSON.stringify(info));
  await page.screenshot({ path: `${OUT}/pg-real-home.png` });
  await page.click('#btn-play');
  await page.waitForTimeout(5000);
  console.log('real sdk: game visible', await page.isVisible('#game'), 'cards', await page.evaluate(() => window.__game.cardCount));
  await page.screenshot({ path: `${OUT}/pg-real-game.png` });
  console.log('real sdk errors', errs);
  await ctx.close();
}

// 2) Bridge falso
{
  const ctx = await ctxWith(FAKE);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg?.includes('msg game_ready'));
  console.log('lang from platform', await page.evaluate(() => document.documentElement.lang), await page.textContent('#btn-play'));
  console.log('localStorage keys', await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('jigsaw'))));
  await page.click('#btn-play');
  await page.waitForTimeout(150);
  console.log('game hidden during interstitial', !(await page.isVisible('#game')));
  await page.waitForFunction(() => window.__game.cardCount > 0, null, { timeout: 8000 });
  console.log('game shown after interstitial', await page.isVisible('#game'));
  await page.waitForTimeout(500);
  for (let i = 0; i < 6; i++) {
    if ((await page.textContent('#hint-count')) === '▶') break;
    await page.click('#btn-hint');
    await page.waitForTimeout(450);
  }
  console.log('badge at 0 hints', await page.textContent('#hint-count'));
  await page.click('#btn-hint');
  await page.waitForTimeout(700);
  console.log('after rewarded badge', await page.textContent('#hint-count'));
  await page.click('#btn-hint');
  await page.waitForTimeout(450);
  await page.evaluate(() => { window.__pgFail = true; });
  await page.click('#btn-hint');
  await page.waitForTimeout(500);
  console.log('after failed rewarded badge', await page.textContent('#hint-count'));
  await page.click('#btn-back').catch(() => console.log('no #btn-back'));
  await page.waitForTimeout(300);
  // recarrega: progresso deve vir do storage do Bridge
  await page.reload();
  await page.waitForFunction(() => window.__pg?.includes('msg game_ready'));
  await page.waitForTimeout(300);
  console.log('after reload hints in save', await page.evaluate(() => JSON.parse(JSON.parse(sessionStorage.getItem('pgstore'))['jigsaw-solitaire:save:v2']).hints));
  console.log('log:\n  ' + (await page.evaluate(() => window.__pg)).join('\n  '));
  console.log('fake errors', errs);
  await ctx.close();
}
await browser.close();
