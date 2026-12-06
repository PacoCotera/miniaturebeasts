// The rewrite's walk view drawn by one tree, as stills of the page at 450 x 600 with less motion asked for, for a pixel comparison of two trees
// (before and after a change that must not move a pixel of the world view): clear day and night, under the band, in the fog bank, a warned
// strike and a stray, a wild Loika standing, stones and tufts, and the edge peek held against the place's side.
// usage: node parity/shoot-compare-render.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
// The tree drawn is the one this file lies in: run it from each tree and compare the two folders with `cmp`.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out_dir = process.argv[2];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const COL = 29 % 16;
const ROW = Math.floor(29 / 16);
const MIDDAY = 200;
const NIGHT = 550;
const CASES = [
  ['clear-day', { spent: MIDDAY }],
  ['clear-night', { spent: NIGHT }],
  ['under-band-day', { band: [COL - 1, 1, 0], spent: MIDDAY }],
  ['band-edge-day', { band: [COL - 3 - 2, 1, 0], spent: MIDDAY }],
  ['bank-day', { bank: [COL + 0.5, ROW + 0.5, 0], spent: MIDDAY }],
  ['bank-night', { bank: [COL + 0.5, ROW + 0.5, 0], spent: NIGHT }],
  ['warned-strike', { warned: [14, 26], spent: MIDDAY }],
  ['stray-strike', { stray: [12, 25], spent: MIDDAY }],
  ['loikas', { spent: MIDDAY, stand: [[0, 14, 25, 1], [0, 10, 27, -1]] }],
  ['loika-night', { spent: NIGHT, stand: [[0, 13, 24, 1]] }],
  ['pieces', { spent: MIDDAY, pieces: { lift: 1, calm: 1, at: [12, 25], ch: [[0, 2]], tuft: [[13, 24]] } }],
];

mkdirSync(out_dir, { recursive: true });
const server = await serve(root, 0);
const browser = await chromium.launch();

function canvas_png() {
  return document.getElementById('screen').toDataURL('image/png');
}

function save(name, url) {
  writeFileSync(join(out_dir, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
}

try {
  const errors = [];
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.waitForTimeout(6000);   // the opening message has gone
  let spent = (await page.evaluate(() => window.__mbw.look())).spent;
  for (const [name, c] of CASES) {
    await page.evaluate((list) => window.__mbw.stand(list), c.stand || []);
    await page.waitForTimeout(300);
    await page.evaluate((w) => window.__mbw.weather(w), { band: c.band, bank: c.bank, warned: c.warned, stray: c.stray, acts: 0 });
    const want = c.spent - spent;
    if (want > 0) await page.evaluate((n) => window.__mbw.spend(n), want);
    spent = c.spent;
    if (c.pieces) await page.evaluate((w) => window.__mbw.pieces(w), c.pieces);
    await page.waitForTimeout(400);
    save(name, await page.evaluate(canvas_png));
  }
  // the edge peek: at the place's left edge, the left arrow held against the side
  await page.evaluate((w) => window.__mbw.weather(w), { acts: 0 });
  await page.evaluate((w) => window.__mbw.pieces(w), { calm: 1, at: [0, 25] });
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  save('peek-left', await page.evaluate(canvas_png));
  await page.keyboard.up('ArrowLeft');
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); server.close(); }
