import { chromium } from 'playwright';
// Gera as capas do GameDistribution: node scripts/gd-thumbs.mjs [imagem]
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium' });
const p = await b.newPage();
const base = new URL('./gd-thumbs.html', import.meta.url).href;
const out = new URL('../marketing/gamedistribution/', import.meta.url).pathname;
const specs = {
  '512x512': { L: { bx: .2, by: .30, bh: .66, rot: -4, hole: 7, dx: .55, dy: .15, lr: 10, tx: 0, ty: .03, ts: .135, align: 'center', gx: 50, backs: [[-.38, .35, -14], [.95, .55, 12]] } },
  '512x384': { L: { bx: .08, by: .1, bh: .82, rot: -5, hole: 5, dx: .6, dy: .2, lr: 12, tx: .55, ty: .3, ts: .155, gx: 25, backs: [[.93, .05, 16]] } },
  '200x120': { L: { bx: .05, by: .08, bh: .86, rot: -5, hole: 5, dx: .5, dy: .15, lr: 12, tx: .5, ty: .28, ts: .2, gx: 25 }, u: 1.2 },
  '1280x720': { L: { bx: .12, by: .08, bh: .84, rot: -5, hole: 5, dx: .6, dy: .2, lr: 12, tx: .55, ty: .3, ts: .2, gx: 25, backs: [[-.35, .55, -14], [1.05, .05, 16]] } },
  '1280x550': { L: { bx: .14, by: .07, bh: .86, rot: -5, hole: 5, dx: .6, dy: .2, lr: 12, tx: .53, ty: .27, ts: .24, gx: 25, backs: [[-.35, .55, -14], [1.05, .05, 16]] } },
};
for (const [k, v] of Object.entries(specs)) {
  const [w, h] = k.split('x').map(Number);
  await p.setViewportSize({ width: w, height: h });
  await p.goto(`${base}?w=${w}&h=${h}&pic=${process.argv[2] || '../public/images/animais/01.webp'}&L=${encodeURIComponent(JSON.stringify(v.L))}${v.u ? '&u=' + v.u : ''}`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: out + `thumb-${k}.jpg`, type: 'jpeg', quality: 92 });
}
await b.close();
