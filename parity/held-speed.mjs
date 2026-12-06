// A held arrow's walking speed, the rewrite against the reference: the same straight run, the arrow held down, tiles stepped per second.
// Both pages step on a setTimeout (the first step at the press, the second 230 ms on, then one every 150 ms), so the draw rate must not change it; this reads it.
// Both run on Playwright's page clock (the rewrite at its 60 fps refresh), so a slow headless draw cannot delay a step. Each is held down for HOLD_MS along the arrow that has the
// longest open run from the start (seed 1, cell 29), at least MIN_TILES tiles; the tiles stepped on and the time of each step (the page's own performance.now) are compared.
// usage: node parity/held-speed.mjs [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CELL = 29;
const MIN_TILES = 20;
const HOLD_MS = 3400;   // 230 + 150 x 21 = 3380: twenty-two steps if the way is open
const KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'];
const server = flag('--url') ? null : await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
const browser = await chromium.launch();
const base = flag('--url') || `http://127.0.0.1:${server.address().port}/src/index.html`;
const errors = [];

const RECORDER = `(read) => {
  window.__trace = []; window.__t0 = null; let last = '';
  window.addEventListener('keydown', (e) => { if (!e.repeat && window.__t0 === null) window.__t0 = performance.now(); }, true);
  setInterval(() => { const t = read(); const k = t.join(','); if (k !== last) { last = k; window.__trace.push([performance.now(), ...t]); } }, 8);
}`;

async function openRewrite() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.clock.install();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.clock.pauseAt(new Date(Date.now() + 1500));
  for (const k of ['Enter', 'Enter']) { await page.keyboard.press(k); await page.clock.runFor(250); }
  await page.evaluate(() => window.__mbw.stand([]));
  await page.evaluate(`(${RECORDER})(() => { const r = window.__mbw.look(); return [r.x, r.y, r.cell]; })`);
  return page;
}

async function openReference() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`);
  await page.clock.runFor(1500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, CELL);
    await page.clock.runFor(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await page.clock.runFor(1200);
  await page.evaluate(`(${RECORDER})(() => { const P = window.__mb.S.exp.patch; return [P.x, P.y, window.__mb.S.exp.pos]; })`);
  return page;
}

const stepsOf = (page) => page.evaluate(() => { const t0 = window.__t0; return window.__trace.filter((r) => t0 !== null && r[0] >= t0 && r[3] === 29).map((r) => [Math.round(r[0] - t0), r[1], r[2]]); });

// One held walk: the key down for HOLD_MS, then up; the steps with their times.
async function hold(page, isRef, key) {
  await page.evaluate(() => { window.__t0 = null; });
  await page.keyboard.down(key);
  await page.clock.runFor(HOLD_MS);
  await page.keyboard.up(key);
  await page.clock.runFor(500);
  return stepsOf(page);
}

// The rewrite first: the arrow with the longest run (one page for each try, so each starts on the same tile).
let best = null;
for (const key of KEYS) {
  const page = await openRewrite();
  const steps = await hold(page, false, key);
  console.log(`rewrite ${key}: ${steps.length} steps in ${HOLD_MS} ms held`);
  if (!best || steps.length > best.steps.length) best = { key, steps };
  await page.close();
}
const ref = await openReference();
const refSteps = await hold(ref, true, best.key);
await browser.close();
if (server) server.close();
refServer.close();

const per_s = (s) => (s.length < 2 ? 0 : ((s.length - 1) * 1000) / (s[s.length - 1][0] - s[0][0]));
const gaps = (s) => s.slice(1).map((r, i) => r[0] - s[i][0]);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const r = best.steps, f = refSteps;
console.log(`arrow ${best.key}: the rewrite stepped ${r.length} tiles (${r.length > 0 ? `first ${r[0][0]} ms, last ${r[r.length - 1][0]} ms` : 'none'}); the reference ${f.length} tiles`);
console.log(`rewrite: gaps after the second step (ms): ${gaps(r).slice(1).join(' ')}`);
console.log(`reference: gaps after the second step (ms): ${gaps(f).slice(1).join(' ')}`);
console.log(`tiles per second between the first and the last step: rewrite ${per_s(r).toFixed(2)}, reference ${per_s(f).toFixed(2)}; mean gap after the second step: rewrite ${mean(gaps(r).slice(1)).toFixed(1)} ms, reference ${mean(gaps(f).slice(1)).toFixed(1)} ms`);
let bad = 0;
if (r.length < MIN_TILES) { console.error(`FAIL: the longest straight run on the rewrite is ${r.length} tiles, under ${MIN_TILES}`); bad = 1; }
if (f.length < MIN_TILES) { console.error(`FAIL: the reference stepped only ${f.length} tiles (it draws slowly headless, or the run is shorter)`); bad = 1; }
if (Math.abs(mean(gaps(r).slice(1)) - 150) > 6) { console.error('FAIL: the rewrite does not step every 150 ms'); bad = 1; }
if (bad === 0 && Math.abs(per_s(r) - per_s(f)) > 0.35) { console.error('FAIL: tiles per second differ'); bad = 1; }
if (errors.length) { console.error('page errors:', errors.slice(0, 3).join(' | ')); bad = 1; }
console.log(bad === 0 ? 'held-speed: ok' : 'held-speed: FAILED');
process.exit(bad);
