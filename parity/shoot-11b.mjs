// Stills of step 11b's screens (the Log, the Case, the dusk, night and dawn cards) on the rewrite, the screen alone at 450 x 600, as a player reaches them: a fresh browser context, the page's keyboard, seed 1.
// The reference's stills of the same screens are /home/mb/mb/scratch/rewrite-ref-stills/<name>.png (its README names the presses); parity/beside-11b.py puts them side by side.
// usage: node parity/shoot-11b.mjs <out folder> [--url <page url>] [--only name,name]      names: case-1, case-2, log-1, log-2, card-1, card-2, card-3      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const out = args[0];
const url = flag('--url');
const only = flag('--only') ? flag('--only').split(',') : null;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAP = 300;
mkdirSync(out, { recursive: true });
const server = url ? null : await serve(root, 0);
const base = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const browser = await chromium.launch();
const wait = (page, ms) => page.waitForTimeout(ms);
const errors = [];

async function fresh() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  return page;
}
async function keys(page, list) { for (const k of list) { await page.keyboard.press(k); await wait(page, GAP); } }
async function shoot(page, name) {
  await wait(page, 200);
  await page.locator('#screen').screenshot({ path: join(out, `rewrite-${name}.png`) });
  console.log('shot', name);
}
const want = (name) => !only || only.includes(name);
const down = (n) => Array(n).fill('ArrowDown');

try {
  // on the map after setting out: the menu's Case (case-1), the End expedition card (case-2), the Log (log-1)
  if (want('case-1') || want('case-2') || want('log-1')) {
    const page = await fresh();
    await keys(page, ['Enter']);
    await wait(page, 1500);
    if (want('case-2')) { await keys(page, ['Escape', 'Enter']); await shoot(page, 'case-2'); await keys(page, ['Escape', 'Escape']); }
    if (want('case-1')) { await keys(page, ['Escape', 'ArrowDown', 'Enter']); await shoot(page, 'case-1'); await keys(page, ['Escape']); }
    if (want('log-1')) { await keys(page, ['Escape', 'ArrowDown', 'ArrowDown', 'Enter']); await shoot(page, 'log-1'); }
    console.log(JSON.stringify(await page.evaluate(() => { const s = window.__mbw.look(); return { phase: s.phase, menu: s.menu, case_open: s.case_open }; })));
    await page.context().close();
  }
  // in the first place with Mallow in view: the Log with one entry
  if (want('log-2')) {
    const page = await fresh();
    await keys(page, ['Enter', 'Enter']);
    await wait(page, 1500);
    await keys(page, ['Enter']);
    await wait(page, 1500);
    await keys(page, ['Escape', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']);   // the place's menu: the Map, End expedition, the Probe, the Case, the Log
    await shoot(page, 'log-2');
    await page.context().close();
  }
  // the cards: the test tool raises one (a press that crosses into dusk, night or the next dawn raises it as well)
  for (const [i, k] of ['dusk', 'night', 'dawn'].entries()) {
    if (!want('card-' + (i + 1))) continue;
    const page = await fresh();
    await keys(page, ['Enter']);
    await wait(page, 1500);
    await wait(page, 1000);
    await page.evaluate((kind) => window.__mbw.card(kind), k);
    await shoot(page, 'card-' + (i + 1));
    await page.context().close();
  }
} finally {
  await browser.close();
  if (server) server.close();
}
if (errors.length) { console.log('page errors:', errors.slice(0, 5).join(' | ')); process.exitCode = 1; }
