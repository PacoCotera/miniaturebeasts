// The played test and the stills of the rewrite's step 3, in headless Chromium: loads the page (a local folder, or a URL with --url), sets out from the start map with the check button, then presses the replay's
// keys on the real page (the keyboard, as a player would: arrows, C, Enter), reads the game's numbers after every press and compares them with the reference's (the screen, the realm cell, the tile, the light the
// press cost, the seen rows, the explored flag, the fruit, the cells the map shows and the cells he has been in, the crossings), and writes stills of the canvas at 450 x 600.
// usage: node parity/shoot-expedition.mjs <replay.json> <out-folder> [still presses, comma separated; 0 is the start map, -1 the reach view] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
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
const stills = new Set((stills_arg || '0').split(',').map(Number));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const PHASE = { map: 1, patch: 2 };
const cells_of = (list) => list.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const still = async (n) => { await page.waitForTimeout(150); await page.locator('#screen').screenshot({ path: join(out_dir, `rewrite-${n < 0 ? 'reach' : String(n).padStart(3, '0')}.png`) }); };
  const first = await look();
  if (first.phase !== 0 || first.cursor !== doc.start) throw new Error('the page starts on phase ' + first.phase + ' with its cursor on ' + first.cursor + ', the replay sets out from ' + doc.start);
  if (stills.has(0)) await still(0);
  await page.keyboard.press(KEY.confirm);
  if (stills.has(-1)) await still(-1);
  let match = 0;
  let before = await look();
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    await page.keyboard.press(KEY[s.key]);
    const r = await look();
    const place = s.phase === 'patch';
    const ok = r.phase === PHASE[s.phase] && r.cell === s.pos && r.crossings === s.crossings && r.spent - before.spent === s.cost
      && cells_of(r.rev).join() === s.revCells.join() && cells_of(r.been).join() === s.been.join()
      && (!place || (r.x === s.x && r.y === s.y && s.rows.every((v, y) => (v >>> 0) === r.seen[y]) && r.walked === (s.walked ? 1 : 0) && r.carry === (s.carry === 'fruit' ? 1 : 0)));
    if (ok) match += 1;
    else console.error(`press ${i + 1} (${s.key}): reference phase ${s.phase} cell ${s.pos} (${s.x}, ${s.y}) cost ${s.cost} crossings ${s.crossings}; page phase ${r.phase} cell ${r.cell} (${r.x}, ${r.y}) cost ${r.spent - before.spent} crossings ${r.crossings}`);
    before = r;
    if (stills.has(i + 1)) await still(i + 1);
  }
  console.log(`${replay_path}: ${match} of ${doc.steps.length} presses match the reference on the page (screen, cell, tile, light, seen rows, explored, fruit, map cells, been, crossings)`);
  console.log('page errors: ' + JSON.stringify(errors));
  process.exitCode = match === doc.steps.length && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); }
