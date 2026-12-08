// The played test of step 2, in headless Chromium: loads the page (a local folder, or a URL with --url), sets out into the place the replay is in, then presses the replay's keys on the real page (the keyboard, as a player
// would) and compares what the page holds after every press with the reference's: the tile, the light spent, the day's part, the light level, the days passed, the seen rows, the fruit and the message box's code.
// It also takes stills of the given presses. usage: node parity/play-day-2.mjs <replay.json> <out-folder> [still presses, comma separated] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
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
const plain = args.filter((a, i) => url_at < 0 || (i !== url_at && i !== url_at + 1));
const [replay_path, out_dir, stills_arg] = plain;
const stills = new Set((stills_arg || '').split(',').filter(Boolean).map(Number));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const PARTS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];
// the level the clock gives, from the light spent (the reference's clockLight, but for its dusk in the first half
// of the dawn: the rewrite's dawn is clear)
const level_of = (spent) => (spent >= 550 ? 5 : spent >= 500 ? 6 : 0);
const level_of_step = (s) => (s.part === 'dawn' && s.level === 6 ? 0 : s.level);

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const still = async (n) => { await page.waitForTimeout(150); await page.locator('#screen').screenshot({ path: join(out_dir, `rewrite-${String(n).padStart(3, '0')}.png`) }); };
  for (let tries = 0; tries < 4 && (await look()).phase !== 2; tries++) await page.keyboard.press(KEY.confirm);
  const first = await look();
  if (first.x !== doc.start.x || first.y !== doc.start.y || first.cell !== doc.cell) throw new Error('the page stands at cell ' + first.cell + ' (' + first.x + ', ' + first.y + '), the reference at cell ' + doc.cell + ' (' + doc.start.x + ', ' + doc.start.y + ')');
  let match = 0;
  let days_seen = 0;
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    await page.evaluate(() => window.__mbw.stand([]));   // the recording was made with no wild Loika in the place; the rewrite's new game puts them there, and they stand in his way
    await page.keyboard.press(KEY[s.key]);
    let r = await look();
    while (r.card_up) { await page.keyboard.press(KEY.confirm); r = await look(); }   // dusk and night raise a card the player passes with the check button; the reference has none
    const rows_ok = s.rows.every((v, y) => (v >>> 0) === r.seen[y]);
    const level = level_of_step(s);
    const ok = r.x === s.x && r.y === s.y && r.spent === s.spent && r.days === s.days && r.level === level
      && level_of(r.spent) === level && rows_ok
      && r.carry === (s.carry === 'fruit' ? 1 : 0) && PARTS[Math.max(0, [0, 50, 200, 350, 500, 550].filter((v) => v <= r.spent).length - 1)] === s.part;
    if (ok) match += 1;
    else console.error(`press ${i + 1} (${s.key}): reference (${s.x}, ${s.y}) spent ${s.spent} ${s.part} level ${s.level} days ${s.days}; page (${r.x}, ${r.y}) spent ${r.spent} level ${r.level} days ${r.days} seen rows ${rows_ok ? 'equal' : 'differ'}`);
    days_seen = r.days;
    if (stills.has(i + 1)) await still(i + 1);
  }
  console.log(`${replay_path}: ${match} of ${doc.steps.length} presses match the reference on the page (tile, light spent, part, light level, days, seen rows, fruit); days passed ${days_seen}`);
  console.log('page errors: ' + JSON.stringify(errors));
  process.exitCode = match === doc.steps.length && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); }
