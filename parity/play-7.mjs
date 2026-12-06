// The played test of step 7 on the real page, in headless Chromium (a local folder, or a URL with --url): a player ends the expedition. Three games:
//   1. set out, go into cell 196, open the menu (M), End expedition, the Case with nothing in it, ✓: "An empty crate" on the sealed screen;
//   2. the whole way of the replay parity/replays/end-s1-c196-journey-pod.json (into cell 195, 211, the slab pushed, the pod taken, back to cell 196), then the menu, End expedition, the tally counting up
//      ("Brought home": the pod), ✓ to skip the count, ✓ to end: "Sealed" with a crate in the Bay; the menu again and the Case with the crate in its lid;
//   3. set out, into cell 196, across the west edge into cell 195, the menu, End expedition: the line that says where the start lies, and nothing ends.
// The keys are the keyboard's, as a player presses them; after every press the game's numbers are read (window.__mbw.look()). Writes stills of the canvas at 450 x 600 when asked.
// usage: node parity/play-7.mjs <out-folder> [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const [out_dir] = args.filter((a, i) => url_at < 0 || (i !== url_at && i !== url_at + 1));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const PHASE_SEALED = 3;

const journey = JSON.parse(readFileSync(join(root, 'parity/replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
let failed = 0;
try {
  const open = async () => {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
    await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    return { page, errors };
  };
  const say = (what, ok, detail) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };
  const tools = (page, name) => ({
    look: () => page.evaluate(() => window.__mbw.look()),
    still: async (n) => { await page.waitForTimeout(250); await page.locator('#screen').screenshot({ path: join(out_dir, `end-${name}-${n}.png`) }); },
    press: async (key) => { await page.keyboard.press(key); await page.waitForTimeout(40); return page.evaluate(() => window.__mbw.look()); },
    tally: (ms) => page.evaluate((v) => window.__mbw.tally(v), ms),
  });

  // 1. an empty walk
  {
    const { page, errors } = await open();
    const t = tools(page, 'empty');
    let r = await t.press('Enter');
    r = await t.press('Enter');
    say('1. set out and into cell 196', r.phase === 2 && r.cell === 196);
    r = await t.press('m');
    r = await t.press('ArrowDown');
    r = await t.press('ArrowDown');   // the place's menu has her page first when a named Loika is in sight (seed 1's start place has Mallow), then the Map: End expedition is the third row
    say('1. M opens the menu', r.menu === 1);
    await t.still('1-menu');
    r = await t.press('Enter');
    say('1. End expedition opens the Case with its tally', r.end_case === 1 && r.menu === 0);
    await t.still('2-case');
    r = await t.press('Enter');
    say('1. ✓ ends the expedition with an empty hold: the sealed screen, no crate, the number moves on', r.phase === PHASE_SEALED && r.bay === 0 && r.exp_n === 2 && r.report === 4, `(phase ${r.phase}, bay ${r.bay}, expedition ${r.exp_n}, report ${r.report})`);
    await t.still('3-sealed');
    say('1. no page error', errors.length === 0, errors.join(' | '));
    await page.context().close();
  }

  // 2. the whole way, the pod in the case, the crate sealed
  {
    const { page, errors } = await open();
    const t = tools(page, 'journey');
    let r = await t.press('Enter');
    for (const k of journey) r = await t.press(KEY[k]);
    say('2. the way in the replay ends in cell 196 with the pod in the case', r.cell === 196 && r.pods_in_case === 1 && r.phase === 2, `(cell ${r.cell}, pods ${r.pods_in_case})`);
    await t.still('1-back-at-the-start');
    r = await t.press('m');
    r = await t.press('ArrowDown');
    r = await t.press('ArrowDown');   // her page, the Map, End expedition (as in game 1)
    await t.still('2-menu');
    r = await t.press('Enter');
    say('2. End expedition opens the Case with the tally', r.end_case === 1);
    await t.tally(0);
    await t.still('3-tally-0');
    await t.tally(500);
    await t.still('4-tally-500');
    await t.tally(2000);
    await t.still('5-tally-done');
    await page.evaluate(() => window.__mbw.tally(-1));
    r = await t.press('Enter');
    say('2. ✓ (while it counts or after) goes on: the first ✓ skips the count, the next ends', r.end_case === 1 || r.phase === PHASE_SEALED);
    if (r.phase !== PHASE_SEALED) r = await t.press('Enter');
    say('2. the end seals the pod into the Bay: a crate, the case empty, the number moves on', r.phase === PHASE_SEALED && r.bay === 1 && r.hold_pods === 0 && r.exp_n === 2 && r.report === 2, `(bay ${r.bay}, pods in case ${r.hold_pods}, expedition ${r.exp_n}, report ${r.report})`);
    await t.still('6-sealed');
    r = await t.press('m');
    await t.still('7-menu-after');
    r = await t.press('ArrowDown');
    r = await t.press('ArrowDown');   // the sealed screen's menu: Next expedition, the Probe, the Case (rewrite-screens-menus-2)
    r = await t.press('Enter');
    say('2. the menu after the end holds the Case: it opens with the crate in its lid', r.end_case === 0 && r.menu === 0);
    await t.still('8-case-with-crate');
    r = await t.press('Escape');
    say('2. back leaves the Case: the sealed screen again', r.phase === PHASE_SEALED);
    say('2. no page error', errors.length === 0, errors.join(' | '));
    await page.context().close();
  }

  // 3. away from the start
  {
    const { page, errors } = await open();
    const t = tools(page, 'far');
    let r = await t.press('Enter');
    r = await t.press('Enter');
    for (let i = 0; i < 40 && r.cell === 196; i++) r = await t.press(KEY.left);
    say('3. walking west crosses into cell 195', r.cell === 195, `(cell ${r.cell})`);
    r = await t.press('m');
    r = await t.press('ArrowDown');   // the place's menu has the Map first (rewrite-map-1): End expedition is one row down
    await t.still('1-menu-dim');
    r = await t.press('Enter');
    say('3. End expedition away from the start ends nothing', r.phase === 2 && r.exp_n === 1 && r.menu === 1 && r.end_case === 0);
    await t.still('2-far');
    say('3. no page error', errors.length === 0, errors.join(' | '));
    await page.context().close();
  }
} finally {
  await browser.close();
  if (server) server.close();
}
process.exit(failed);
