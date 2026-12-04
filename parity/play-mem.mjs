// The played memory measure, in headless Chromium on the real page (a local folder, or a URL with --url): walks every screen the game has and reads LVGL's heap after each press
// (plat_mem_max, the peak since the page opened, and plat_mem_used, what is held then) and the module's whole memory. The walk: the boot, the start and the map, the walk with a Call, the take of a pod,
// the menu and each of its rows (her page, End, the Probe, the Case), the Case's Log, the cards (dusk, night, dawn), the end's tally, and the two failure screens (a save of a newer page, a save that does not
// read) and a file that does not come. A screen the walk could not reach is printed as not reached, never left out. The numbers go to tools/budget-lvgl.json for tools/budget.mjs (--write).
// The module is read through the WebAssembly instance the page makes (an init script keeps it): nothing in src/ is changed or called.
// usage: node parity/play-mem.mjs [--write] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter', case: 'i', back: 'm' };
const journey = JSON.parse(readFileSync(join(root, 'parity/replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;
const server = url ? null : await serve(root, 0);
const where = () => url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const browser = await chromium.launch();
const seen = new Map();   // screen -> { used, peak, rise, n }
let was_peak = 0;

// The module's exports have minified names, so the page is served the glue file with one line added after its `Module` is made: window.__lvgl is that object (the file on disk is not changed).
async function lend_module(page) {
  await page.route('**/lvgl/dist/lvgl.mjs', async (route) => {
    const reply = await route.fetch();
    const text = (await reply.text()).replace('var Module=moduleArg;', 'var Module=moduleArg;globalThis.__lvgl=Module;');
    await route.fulfill({ response: reply, body: text, headers: { ...reply.headers(), 'content-type': 'text/javascript' } });
  });
}

async function open(init) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  was_peak = 0;
  await lend_module(page);
  if (init) await init(page);
  await page.goto(where());
  return { page, errors };
}

const heap = (page) => page.evaluate(() => {
  const m = window.__lvgl;
  return { peak: m._plat_mem_max(), used: m._plat_mem_used(), wasm: m.HEAPU8.length };
});

// The name of the screen the page shows now.
function screen_of(r) {
  if (r.card_up) return 'a card (dusk, night, dawn)';
  if (r.face) return 'the Probe or her page';
  if (r.menu) return 'the menu';
  if (r.log_open) return 'the Log';
  if (r.end_case) return 'the end\'s Case';
  if (r.case_open) return 'the Case';
  if (r.peek) return 'look around (a Call held)';
  if (r.phase === 0) return 'the start';
  if (r.phase === 1) return 'the map';
  if (r.phase === 2) return 'the walk';
  return 'the sealed expedition (the end)';
}

let last = null;
async function sample(page, name) {
  const h = await heap(page);
  const s = seen.get(name) || { used: 0, peak: 0, rise: 0, n: 0 };
  s.used = Math.max(s.used, h.used);
  s.peak = h.peak;
  s.rise += Math.max(0, h.peak - was_peak);
  s.n += 1;
  was_peak = h.peak;
  seen.set(name, s);
  last = h;
}
const look = (page) => page.evaluate(() => window.__mbw.look());
async function press(page, key) {
  await page.keyboard.press(KEY[key] || key);
  await page.waitForTimeout(120);
  const r = await look(page);
  await sample(page, screen_of(r));
  return r;
}

// 1. the boot to the walk, the Call, the take of a pod, the menu rows, the Case and the Log, the end.
const main = await open(null);
await main.page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
await sample(main.page, 'the boot, up to the first screen');
const page = main.page;
for (let tries = 0; tries < 4 && (await look(page)).phase !== 2; tries++) await press(page, 'confirm');
for (const k of journey) await press(page, k);
await press(page, 'call');
await page.keyboard.down('c');
await page.waitForTimeout(700);
await sample(page, screen_of(await look(page)));
await page.keyboard.up('c');
await page.waitForTimeout(150);
for (let row = 4; row >= 0; row--) {   // the place's menu: the Map, End expedition, the Probe, the Case, the Log
  await press(page, 'back');
  for (let i = 0; i < row; i++) await press(page, 'down');
  await press(page, 'confirm');
  for (let i = 0; i < 3; i++) { await press(page, 'back'); }
}
await press(page, 'case');
await press(page, 'left');
await press(page, 'right');
await press(page, 'back');
for (const name of ['dusk', 'night', 'dawn']) {
  await page.evaluate((n) => window.__mbw.card(n), name);
  await page.waitForTimeout(150);
  await sample(page, screen_of(await look(page)));
  await press(page, 'confirm');
}
// the end: End expedition on the menu, then the tally counted
for (let row = 1; row < 3; row++) {   // End expedition is the second row, under the Map
  await press(page, 'back');
  for (let i = 0; i < row; i++) await press(page, 'down');
  const r = await press(page, 'confirm');
  if (r.phase !== 2) break;
  await press(page, 'back');
}
for (const ms of [0, 400, 1500, 4000]) {
  await page.evaluate((t) => window.__mbw.tally(t), ms);
  await page.waitForTimeout(150);
  await sample(page, 'the end\'s tally');
}
for (let i = 0; i < 3; i++) await press(page, 'confirm');
const errors = main.errors.slice();

// 2. the failure screens
const newer = await open((p) => p.addInitScript(() => localStorage.setItem('mbrw-companion-save-1', '{"format":99999}')));
await newer.page.waitForTimeout(4000);
await sample(newer.page, 'the failure screen: a save of a newer page');
errors.push(...newer.errors);
const broken = await open((p) => p.addInitScript(() => localStorage.setItem('mbrw-companion-save-1', 'not a save')));
await broken.page.waitForTimeout(4000);
await sample(broken.page, 'the failure screen: a save that does not read');
errors.push(...broken.errors);
const lost = await open((p) => p.route('**/baked/pack/light.pack', (r) => r.abort()));
await lost.page.waitForTimeout(4000);
await sample(lost.page, 'the failure screen: a file that does not come');
errors.push(...lost.errors);

const WANT = ['the boot, up to the first screen', 'the start', 'the map', 'the walk', 'look around (a Call held)', 'the menu', 'the Probe or her page', 'the Case', 'the Log', 'a card (dusk, night, dawn)',
  'the end\'s Case', 'the end\'s tally', 'the failure screen: a save of a newer page', 'the failure screen: a save that does not read', 'the failure screen: a file that does not come'];
let peak = 0;
console.log('screen'.padEnd(48) + 'held (max)'.padStart(12) + 'peak after'.padStart(12) + 'rose by'.padStart(10) + 'seen'.padStart(6));
for (const name of WANT.concat([...seen.keys()].filter((k) => !WANT.includes(k)))) {
  const s = seen.get(name);
  if (!s) { console.log(name.padEnd(48) + '   not reached by this walk'); continue; }
  peak = Math.max(peak, s.peak);
  console.log(name.padEnd(48) + String(s.used).padStart(12) + String(s.peak).padStart(12) + String(s.rise).padStart(10) + String(s.n).padStart(6));
}
const wasm = Math.max(...[last.wasm]);
console.log('LVGL heap peak over the walk (plat_mem_max): ' + peak + ' bytes; the page\'s whole module memory: ' + wasm + ' bytes; page errors: ' + JSON.stringify(errors));
const reached = WANT.filter((n) => seen.has(n));
if (args.includes('--write')) {
  const doc = { peak, wasm_bytes: wasm, screens: Object.fromEntries([...seen].map(([k, v]) => [k, v])), not_reached: WANT.filter((n) => !seen.has(n)), reached: reached.length, of: WANT.length };
  writeFileSync(join(root, 'tools/budget-lvgl.json'), JSON.stringify(doc, null, 1) + '\n');
  console.log('written tools/budget-lvgl.json');
}
await browser.close();
if (server) server.close();
