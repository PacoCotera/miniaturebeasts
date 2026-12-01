// The played test of step 8b, in headless Chromium, on the real page (a local folder, or a URL with --url):
//  1. a new game is played with the keyboard, the page is loaded again, and it stands where it stood (the same screen, tile, light, veil, map flags and Loikas); the next presses on the reloaded page equal
//     the same presses on a page that was never reloaded;
//  2. a save of his is handed to the file chooser (read-only), the page opens it and says what it left out in one line, then plays the replay recorded on the reference from the same save (record-ref-8.mjs),
//     each press with the reference's tile, reason, light, nights, veil rows and cells the map shows; the page is loaded again in the middle and goes on from the same screen.
// The wild Loikas are stood where the reference has them before each press (window.__mbw.stand: her hearing and habits are later steps').
// usage: node parity/play-8.mjs <old save file> <replay.json> [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const plain = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [save_file, replay_path] = plain;
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const WHY = { open: 0, edge: 1, rim: 3, blocked: 4 };   // the page's reason codes (data/walk.mjs WHY_*)
const NEW_KEYS = ['confirm', 'confirm', 'up', 'up', 'up', 'call', 'left', 'left', 'down', 'right', 'right', 'right', 'call', 'up', 'up', 'up', 'up', 'up'];
const MORE_KEYS = ['up', 'left', 'left', 'call', 'down', 'down', 'right', 'right', 'up'];
const FIELDS = ['x', 'y', 'facing', 'presses', 'moves', 'seen', 'walked', 'carry', 'calls', 'hold', 'phase', 'cell', 'cursor', 'spent', 'days', 'crossings', 'rev', 'been', 'cr', 'seed', 'places'];

const server = url ? null : await serve(root, 0);
const base = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const browser = await chromium.launch();
let bad = 0;
const errors = [];
const say = (what, want, got) => { bad += 1; console.error(`${what}: want ${JSON.stringify(want).slice(0, 300)}; page ${JSON.stringify(got).slice(0, 300)}`); };

async function fresh() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  return page;
}
const look = (page) => page.evaluate(() => window.__mbw.look());
const pick = (r) => Object.fromEntries(FIELDS.map((k) => [k, r[k]]));
async function reload(page) {
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
}

try {
  // ---- 1. a new game, loaded again ----
  const a = await fresh();
  for (const k of NEW_KEYS) await a.keyboard.press(KEY[k]);
  const before = pick(await look(a));
  const saved = (await look(a)).saved;
  await reload(a);
  const after = pick(await look(a));
  if (JSON.stringify(before) !== JSON.stringify(after)) say('the new game after a reload', before, after);
  for (const k of MORE_KEYS) await a.keyboard.press(KEY[k]);
  const b = await fresh();   // a page that is never reloaded plays the same keys
  for (const k of [...NEW_KEYS, ...MORE_KEYS]) await b.keyboard.press(KEY[k]);
  const through = pick(await look(a));
  const straight = pick(await look(b));
  if (JSON.stringify(through) !== JSON.stringify(straight)) say('the presses after a reload against the same presses without one', straight, through);
  console.log(`new game: ${NEW_KEYS.length} presses, written ${saved} characters, reloaded to the same state: ${JSON.stringify(before) === JSON.stringify(after)}; ${MORE_KEYS.length} more presses equal to a page never reloaded: ${JSON.stringify(through) === JSON.stringify(straight)}`);

  // ---- 2. his save through the file chooser ----
  const c = await fresh();
  await c.setInputFiles('#open-save', save_file);
  await c.waitForFunction(() => document.getElementById('leftout').textContent.startsWith('Opened'), null, { timeout: 30000 });
  const line = await c.evaluate(() => document.getElementById('leftout').textContent);
  const opened = await look(c);
  if (opened.phase !== 2 || opened.x !== doc.start.x || opened.y !== doc.start.y || String(opened.cell) !== doc.start.place || opened.spent !== doc.start.spent) say('the save as opened', [2, doc.start.x, doc.start.y, doc.start.place, doc.start.spent], [opened.phase, opened.x, opened.y, opened.cell, opened.spent]);
  if (stills) { mkdirSync(stills, { recursive: true }); await c.screenshot({ path: join(stills, 'page-opened.png') }); }
  let tile = 0;
  let rows = 0;
  let prev = doc.start.cr.filter((q) => q.sp === 0);
  const half = Math.floor(doc.steps.length / 2);
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    if (i === half) {   // the page is loaded again in the middle and goes on from the same screen
      const mid = pick(await look(c));
      await reload(c);
      const again = pick(await look(c));
      if (JSON.stringify(mid) !== JSON.stringify(again)) say('the opened game after a reload at press ' + i, mid, again);
      if (stills) await c.screenshot({ path: join(stills, 'page-reloaded.png') });
    }
    await c.evaluate((list) => window.__mbw.stand(list), prev.map((q) => [q.id, q.x, q.y, q.face]));
    await c.keyboard.press(KEY[s.key]);
    const r = await look(c);
    const why = s.why === 'open' ? WHY.open : s.why.startsWith('blocked') ? WHY.blocked : WHY[s.why];
    const same = r.x === s.x && r.y === s.y && String(r.cell) === s.place && r.spent === s.spent && r.days === s.days && (s.key === 'call' || r.why === why);
    if (same) tile += 1; else say(`press ${i + 1} (${s.key}) tile, place, light, nights, reason`, [s.x, s.y, s.place, s.spent, s.days, s.why], [r.x, r.y, r.cell, r.spent, r.days, r.why]);
    const h = s.rows.length;
    if (JSON.stringify(r.seen.slice(0, h)) === JSON.stringify(s.rows) && JSON.stringify(r.rev.map((v, c2) => (v ? c2 : -1)).filter((c2) => c2 >= 0)) === JSON.stringify(s.revCells)) rows += 1;
    else say(`press ${i + 1} the veil's rows and the cells the map shows`, s.rows.length, r.seen.slice(0, h).length);
    prev = s.cr.filter((q) => q.sp === 0);
  }
  if (stills) await c.screenshot({ path: join(stills, 'page-after-replay.png') });
  console.log(`his save: opened with "${line}"; ${tile} of ${doc.steps.length} presses with the reference's tile, place, light, nights and reason; ${rows} of ${doc.steps.length} with its veil rows and map cells; page errors ${JSON.stringify(errors)}`);
  process.exitCode = bad === 0 && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); }
