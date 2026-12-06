// The played test of the whole baked land (rewrite-bake-all-1), in headless Chromium, on the real page (a local folder, or the live URL with --url):
//  1. five fresh games, each on a seed the new game picked (distinct seeds: new games are made until five differ): ✓ sets out, ✓ goes in, the pawn walks to the edge of the place and out into a neighbour,
//     and the map shows the neighbour (the cell is in `rev` and `been`). Each game counts the place files the page fetched and the bytes.
//  2. his saves 178, 180 and 182, one after the other (read-only): each converts, loads, and its pawn walks out of the place he stands in into a neighbour.
// The path through a place is planned from the baked files (the pawn walks tiles whose kind does not block, off the set pieces) and corrected by what the page answers: a step that does not move marks its tile
// shut and the path is planned again. Counts, tile numbers and cell numbers only; nothing of a save's values is printed.
// usage: node parity/play-bake-all.mjs [--url <page url, ending in />] [--stills <folder>] [--saves <folder with owner-178-180/178.save ...>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { tiles_load } from '../src/store/tiles.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const pack = flag('--saves') || '/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves';
const SAVES = [['178', 'owner-178-180/178.save'], ['180', 'owner-178-180/180.save'], ['182', 'bug-reports/mx1twvmu29a598/replay.save']];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LAND = 'land/f901589-1/seeds/';
const MAP_W = 16;
const DIRS = [{ key: 'ArrowUp', dx: 0, dy: -1 }, { key: 'ArrowDown', dx: 0, dy: 1 }, { key: 'ArrowLeft', dx: -1, dy: 0 }, { key: 'ArrowRight', dx: 1, dy: 0 }];   // the page's direction numbers 0..3
const PHASE_PLACE = 2;
const GAMES = 5;
const MAX_TRIES = 30;

const server = url ? null : await serve(root, 0);
const page_url = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const baked = url ? url + 'baked/' : `http://127.0.0.1:${server.address().port}/baked/`;
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const say = (what, want, got) => { bad += 1; console.error(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); };
if (stills) mkdirSync(stills, { recursive: true });

const files = new Map();
async function json(path) {
  if (!files.has(path)) { const r = await fetch(baked + path); if (!r.ok) throw new Error(path + ' ' + r.status); files.set(path, await r.json()); }
  return files.get(path);
}
// The walk table of the page's tile pack, read as the page reads it.
async function blocked_of_pack() {
  const r = await fetch(baked + 'pack/tiles.pack');
  if (!r.ok) throw new Error('pack/tiles.pack ' + r.status);
  return tiles_load(new Uint8Array(await r.arrayBuffer())).set.blocked;
}
async function seed_of(seed) {
  const creatures = await json(LAND + seed + '/creatures.json');
  const ids = {};
  for (const id of Object.keys(creatures.places)) ids[creatures.places[id].cell] = id;
  return { ids, blocked: await blocked_of_pack() };
}
async function place_of(seed, cell) {
  const s = await seed_of(seed);
  return s.ids[cell] === undefined ? null : { g: (await json(LAND + seed + '/places/' + s.ids[cell] + '.json')).grid, blocked: s.blocked };
}
// can the pawn stand on tile (x, y) of the place, as the files say: reached, not a blocking kind, no set piece on it
function open_at(p, x, y, shut) {
  const g = p.g;
  if (x < 0 || y < 0 || x >= g.w || y >= g.h || shut.has(y * g.w + x)) return false;
  const i = y * g.w + x;
  return g.reach[i] === 1 && p.blocked[g.tiles[i]] === 0 && !g.feats.some((f) => f.x === x && f.y === y);
}
// the keys of the shortest walk from (x, y) to a tile in `goals` (a Set of y * w + x), or null
function route(p, x, y, goals, shut) {
  const w = p.g.w;
  const from = new Map([[y * w + x, -1]]);
  const queue = [y * w + x];
  for (let q = 0; q < queue.length; q++) {
    const at = queue[q];
    if (goals.has(at)) {
      const keys = [];
      for (let t = at; from.get(t) !== -1; t = from.get(t)) { const f = from.get(t); keys.push(DIRS.findIndex((d) => d.dx === (t % w) - (f % w) && d.dy === ((t / w) | 0) - ((f / w) | 0))); }
      return keys.reverse();
    }
    for (const d of DIRS) {
      const nx = (at % w) + d.dx, ny = ((at / w) | 0) + d.dy, n = ny * w + nx;
      if (!from.has(n) && open_at(p, nx, ny, shut)) { from.set(n, at); queue.push(n); }
    }
  }
  return null;
}
const look = (page) => page.evaluate(() => window.__mbw.look());
async function ready(page) { await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 }); }
async function fresh() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  page.fetched = { places: 0, bytes: 0 };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });   // a failed file is told by its status, below
  page.on('response', async (r) => {
    if (r.status() >= 400 && r.url().includes('/baked/')) errors.push(r.status() + ' ' + r.url().slice(-70));
    if (!r.url().includes('/places/')) return;
    page.fetched.places += 1;
    try { page.fetched.bytes += (await r.body()).length; } catch (e) { /* a page that closed */ }
  });
  await page.goto(page_url);
  await ready(page);
  return page;
}
// presses ✓ until a place is under his feet (the start map, the reach view, a notice, the sealed screen)
async function into_place(page) {
  for (let k = 0; k < 6; k++) {
    const r = await look(page);
    const stage = await page.evaluate(() => document.body.dataset.stage);
    if (r.phase === PHASE_PLACE && stage === 'game') return r;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  return look(page);
}
async function wait_for(page, test, ms) {
  const t = Date.now();
  for (;;) {
    const r = await look(page);
    if (test(r) || Date.now() - t > ms) return r;
    await page.waitForTimeout(40);
  }
}
// The pawn walks out of the place he stands in into a neighbour: for each side that has a neighbour place, the edge tiles whose step out the files allow are the goals. Returns the neighbour's cell or -1.
async function walk_out(page, seed) {
  const start = await look(page);
  const here = await place_of(seed, start.cell);
  for (let side = 0; side < 4; side++) {
    const x0 = start.cell % MAP_W, y0 = (start.cell / MAP_W) | 0;
    const nx = x0 + DIRS[side].dx, ny = y0 + DIRS[side].dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= 20) continue;
    const there = await place_of(seed, ny * MAP_W + nx);
    if (there === null) continue;
    const g = here.g, w = g.w, h = g.h;
    const goals = new Set();
    for (let t = 0; t < (side < 2 ? w : h); t++) {
      const x = side < 2 ? t : side === 2 ? 0 : w - 1;
      const y = side >= 2 ? t : side === 0 ? 0 : h - 1;
      const lx = side < 2 ? x : side === 2 ? there.g.w - 1 : 0, ly = side >= 2 ? y : side === 0 ? there.g.h - 1 : 0;
      if (open_at(here, x, y, new Set()) && open_at(there, lx, ly, new Set())) goals.add(y * w + x);
    }
    const shut = new Set();
    for (let tries = 0; tries < 150; tries++) {
      const now = await look(page);
      if (now.cell !== start.cell) return now.cell;
      const path = route(here, now.x, now.y, goals, shut);
      if (path === null) break;
      if (path.length === 0) {   // on a goal tile: the step out
        await page.keyboard.press(DIRS[side].key);
        const after = await wait_for(page, (r) => r.cell !== start.cell, 8000);
        if (after.cell !== start.cell) return after.cell;
        goals.delete(now.y * w + now.x);
        continue;
      }
      const d = DIRS[path[0]];
      await page.keyboard.press(d.key);
      await page.waitForFunction(() => document.body.dataset.stage === "game", null, { timeout: 10000 });   // a held key is pressed again once the wait is over
      const after = await look(page);
      if (after.x === now.x + d.dx && after.y === now.y + d.dy) continue;
      if (after.cell !== start.cell) return after.cell;
      shut.add((now.y + d.dy) * w + now.x + d.dx);   // the step did not take him: that tile is shut
    }
  }
  return -1;
}
async function crossing(page, label, seed) {
  const before = await look(page);
  const fetched0 = { ...page.fetched };
  const t = Date.now();
  const cell = await walk_out(page, seed);
  const r = await look(page);
  const ok = cell >= 0 && cell !== before.cell && r.phase === PHASE_PLACE && r.rev[cell] === 1 && r.been[cell] === 1;
  if (!ok) say(`${label}: walked out of cell ${before.cell} into a neighbour that the map shows`, 'a neighbour', { cell, phase: r.phase, rev: r.rev[cell], been: r.been[cell] });
  console.log(`${label}: seed ${seed}, out of cell ${before.cell} into cell ${cell} in ${Date.now() - t} ms, places held ${before.places} -> ${r.places}, fetched ${page.fetched.places - fetched0.places} place files (${page.fetched.bytes - fetched0.bytes} bytes) while walking, map shows it: ${ok}`);
  return { ok, cell };
}

try {
  // ---- 1. five fresh games on five seeds ----
  const seen = new Set();
  let shot = 0;
  for (let tries = 0; tries < MAX_TRIES && seen.size < GAMES; tries++) {
    const page = await fresh();
    const r0 = await look(page);
    if (seen.has(r0.seed)) { await page.context().close(); continue; }
    seen.add(r0.seed);
    const label = `fresh game ${seen.size}`;
    const r = await into_place(page);
    if (r.phase !== PHASE_PLACE) say(`${label}: in a place after two ✓`, PHASE_PLACE, r.phase);
    else {
      console.log(`${label}: seed ${r0.seed}, set out from cell ${r.cell}, the page holds ${r.places} places at the start`);
      await crossing(page, label, r0.seed);
      if (stills && shot++ === 0) await page.screenshot({ path: join(stills, 'fresh-1-after-crossing.png') });
    }
    await page.context().close();
  }
  if (seen.size < GAMES) say('five distinct seeds from new games', GAMES, seen.size);

  // ---- 2. his saves ----
  for (const [name, file] of SAVES) {
    const page = await fresh();
    await page.setInputFiles('#open-save', join(pack, file));
    await page.waitForFunction(() => document.getElementById('leftout').textContent.startsWith('Opened'), null, { timeout: 60000 });
    const r = await into_place(page);
    if (r.phase !== PHASE_PLACE) { say(`save ${name}: in a place`, PHASE_PLACE, r.phase); await page.context().close(); continue; }
    console.log(`save ${name}: converted and loaded on seed ${r.seed}, standing in cell ${r.cell}, ${r.places} places held`);
    if (stills) await page.screenshot({ path: join(stills, `save-${name}-opened.png`) });
    await crossing(page, `save ${name}`, r.seed);
    if (stills) await page.screenshot({ path: join(stills, `save-${name}-after-crossing.png`) });
    await page.context().close();
  }
  // ---- 3. a slow line: the place files come 2.5 s late, so the walk reaches the edge first: the wait comes up, the key is held, and it is pressed again when the place is in ----
  {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
    await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/places/*.bin', async (route) => { const r = route.request().url(); if (r.includes('/seeds/')) await new Promise((ok) => setTimeout(ok, 2500)); await route.continue(); });
    await page.addInitScript(() => {
      window.__stages = [];
      const watch = () => new MutationObserver(() => window.__stages.push(document.body.dataset.stage)).observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });
      if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
    });
    await page.goto(page_url);
    await ready(page);
    const r0 = await look(page);
    const r = await into_place(page);
    await page.evaluate(() => { window.__stages = []; });
    const cell = r.phase === PHASE_PLACE ? await walk_out(page, r0.seed) : -1;
    const stages = await page.evaluate(() => window.__stages);
    const ok = cell >= 0 && cell !== r.cell && stages.includes('wait') && stages[stages.length - 1] === 'game';
    if (!ok) say('slow line: the wait came up and the key was pressed again', 'wait then game', { cell, stages });
    console.log(`slow line: seed ${r0.seed}, out of cell ${r.cell} into cell ${cell}, the screens seen: ${stages.join(' > ')}, held then walked on: ${ok}`);
    if (stills) await page.screenshot({ path: join(stills, 'slow-line-after.png') });
    await page.context().close();
  }
  if (errors.length > 0) say('errors on the pages', 0, errors.slice(0, 5));
  console.log(bad === 0 ? 'played test: all passed' : `played test: ${bad} things failed`);
  process.exitCode = bad === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); }
