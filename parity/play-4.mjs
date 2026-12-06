// The played test of step 4 on the real page, in headless Chromium (a local folder, or a URL with --url): a player's whole way to the slab. It sets out from the start map at cell 196 (the check button), walks to
// the west edge and crosses into cell 195, walks to its south edge and crosses into cell 211, walks to the tile below the slab, and presses the check button: "Push the slab" (a pod shows), "Take the pod" (it goes into
// the case); then it opens the Case with the I key and shuts it again. The keys are the keyboard's, as a player presses them; after every press the game's numbers are read (window.__mbw.look()) and checked against
// what the route expects: the tile it must stand on, the slab's place, the pod, the hold. Writes stills of the canvas at 450 x 600 when asked.
// usage: node parity/play-4.mjs <out-folder> [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { tile_set } from './set-files.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const [out_dir] = args.filter((a, i) => url_at < 0 || (i !== url_at && i !== url_at + 1));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const RIM_BIT = { up: 0, down: 1, left: 2, right: 3 };
const SLOT_OF_CELL = { 195: 0, 196: 1, 197: 2, 211: 3 };   // main.mjs's PLACE_IDS order

// The places' own grids, read from the baked files, for the route (the page is the one that decides every step).
const PLACE_FILE = { 195: 'g7-35-52', 196: 'g7-36-52', 211: 'g7-35-53' };
const grids = {};
const blocked = tile_set().blocked;
for (const cell of Object.keys(PLACE_FILE)) grids[cell] = JSON.parse(readFileSync(join(root, 'baked/places', PLACE_FILE[cell] + '.json'), 'utf8')).grid;

function route(cell, from, to, slab, wild) {   // breadth-first over the tiles a step can take, as key names; bushes, the slab (at `slab`) and the wild Loikas now in the place (`wild`: [id, x, y, face] each, step 5) stand in the way
  const g = grids[cell], at = (x, y) => y * g.w + x, prev = new Map([[at(from.x, from.y), null]]), q = [from];
  const walkable = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && !blocked[g.tiles[at(x, y)]] && !g.feats.some((f) => (f.kind === 'b' || f.kind === 'k') && f.x === x && f.y === y) && !(slab && slab.x === x && slab.y === y) && !(wild || []).some((c) => c[1] === x && c[2] === y);
  while (q.length) {
    const c = q.shift();
    if (c.x === to.x && c.y === to.y) break;
    for (const name of Object.keys(DIRS)) {
      const x = c.x + DIRS[name][0], y = c.y + DIRS[name][1];
      if (!walkable(x, y) || prev.has(at(x, y)) || (g.rimSteps[at(c.x, c.y)] >> RIM_BIT[name]) & 1) continue;
      prev.set(at(x, y), { c, name }); q.push({ x, y });
    }
  }
  if (prev.get(at(to.x, to.y)) === undefined) throw new Error(`no way in cell ${cell} from ${from.x},${from.y} to ${to.x},${to.y}`);
  const keys = [];
  for (let s = prev.get(at(to.x, to.y)); s; s = prev.get(at(s.c.x, s.c.y))) keys.unshift(s.name);
  return keys;
}

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
let failed = 0;
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const still = async (name) => { await page.waitForTimeout(200); await page.locator('#screen').screenshot({ path: join(out_dir, `play-${name}.png`) }); };
  const say = (what, ok, detail) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };
  const typed = [];   // every key and the cell it was pressed in, so the way in cell 211 can be replayed on the reference
  const press = async (key) => { typed.push([key, (await look()).cell]); await page.keyboard.press(key); await page.waitForTimeout(40); return look(); };

  let r = await look();
  say('the page opens on the start map at cell 196', r.phase === 0 && r.cursor === 196, `(phase ${r.phase}, cursor ${r.cursor})`);
  r = await press('Enter');
  say('the check button sets out and shows the reach view', r.phase === 1, `(phase ${r.phase})`);
  r = await press('Enter');
  say('the check button goes into cell 196', r.phase === 2 && r.cell === 196, `(phase ${r.phase}, cell ${r.cell}, at ${r.x},${r.y})`);

  // walk to a tile and press toward the border: the page crosses into the next place
  const walk_to = async (cell, tx, ty, slab) => {
    r = await look();
    while (r.x !== tx || r.y !== ty) {   // the way is made again at each step: a wild Loika may stand in it (step 5), and moves by the day
      const name = route(cell, { x: r.x, y: r.y }, { x: tx, y: ty }, slab, r.cr)[0];
      const before = r;
      r = await press(KEY[name]);
      if (r.cell !== cell || r.x === before.x && r.y === before.y) { say(`a step ${name} in cell ${cell} from ${before.x},${before.y}`, false, `(now cell ${r.cell} at ${r.x},${r.y})`); throw new Error('the route left the way'); }
    }
  };
  const g196 = grids[196], west = g196.openings.find((o) => o.side === 'W');
  await walk_to(196, 0, ((west.from + west.to) >> 1) - 1);   // an opening's rows are the baked IR's (1 .. 28)
  r = await press(KEY.left);
  say('the west edge of cell 196 crosses into cell 195', r.cell === 195, `(cell ${r.cell}, at ${r.x},${r.y}, light spent ${r.spent})`);
  const g195 = grids[195], south = g195.openings.find((o) => o.side === 'S');
  await walk_to(195, ((south.from + south.to) >> 1) - 1, g195.h - 1);
  r = await press(KEY.down);
  say('the south edge of cell 195 crosses into cell 211', r.cell === 211, `(cell ${r.cell}, at ${r.x},${r.y}, light spent ${r.spent})`);
  await still('1-in-the-place');

  const g211 = grids[211], slab = g211.feats.find((f) => f.kind === 's');
  r = await look();
  say('the slab lies where the baked place has it, nothing in the case', r.slabs.length === 1 && r.slabs[0][0] === slab.x && r.slabs[0][1] === slab.y && r.pods_in_case === 0 && r.hold.join() === '0,0,0', JSON.stringify(r.slabs));
  await walk_to(211, slab.x, slab.y + 1, slab);
  r = await press(KEY.up);   // turns to the slab: it is in the way
  say('walking into the slab is refused', r.cell === 211 && r.x === slab.x && r.y === slab.y + 1 && r.why === 4, `(why ${r.why}, check ${r.check})`);
  await still('2-facing-the-slab');
  const spent0 = r.spent;
  r = await press('Enter');
  say('the check button pushes the slab one tile and a pod shows where it lay', r.slabs[0][1] === slab.y - 1 && r.pods.length === 1 && r.pods[0][0] === slab.x && r.pods[0][1] === slab.y && r.spent - spent0 === 1, `(slab ${r.slabs[0]}, pods ${JSON.stringify(r.pods)}, light ${r.spent - spent0})`);
  await still('3-pushed');
  r = await press('c');
  say('a Call outlines the pod', r.pods.length === 1 && r.pods[0][2] === 1, JSON.stringify(r.pods));
  await still('4-called');
  r = await press('Enter');
  say('the check button takes the pod into the case', r.pods.length === 0 && r.pods_in_case === 1, `(in the case ${r.pods_in_case})`);
  await still('5-taken');
  r = await press('i');
  say('the I key opens the Case', !!r.case_open);
  await still('6-case');
  r = await press('ArrowRight');
  r = await press('i');
  say('the I key shuts it and the world is as it was', !r.case_open && r.x === slab.x && r.y === slab.y + 1 && r.pods_in_case === 1);
  await still('7-shut');
  r = await press('Enter');
  say('with the pod in the case the check button has nothing here', r.pods_in_case === 1 && r.slabs[0][1] === slab.y - 1, '');
  const NAME = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'confirm', c: 'call' };
  const in211 = typed.filter(([, cell]) => cell === 211).map(([k]) => k);
  console.log('keys in cell 211 up to the pod: ' + in211.slice(0, in211.indexOf('i')).map((k) => NAME[k]).join(','));
  say('no page error', errors.length === 0, JSON.stringify(errors));
} catch (e) { failed = 1; console.log('FAIL ' + e.message); }
finally { await browser.close(); if (server) server.close(); }
process.exit(failed);
