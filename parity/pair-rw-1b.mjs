// The rewrite's side of the map sheets' pairs (rewrite-map-1b): one real expedition on the rewrite page, on a seed and a start place, and the stills of the six sheets (a start map, b reach at set-out, c menu in a place, d the map
// after a walk of places, e the whole land after Call, f the start map of the next expedition), and the keys of the walk, written to a file so the JS game can be walked by the same presses (parity/shoot-js-1b.mjs, step f:).
// The walk: from the start place, keys toward a heading (Right while it moves, else Down, Left, Up) until PLACES places are walked. Then back along the keys that moved him, End expedition at the start, the case and the seal, and the next start map.
// Files in <out>: a-start-map.png, b-reach-set-out.png, c-menu.png, d-map-after-walk.png, e-whole-land.png, f-second-start-map.png, walk.json { seed, start, cells, keys, moved, names }, pair.log.
// usage: node parity/pair-rw-1b.mjs <out folder> --seed <n> --start <cell> --places <n> [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const out_dir = args[0];
const SEED = Number(flag('--seed', 61));
const START = Number(flag('--start', 172));
const PLACES = Number(flag('--places', 4));
const url = flag('--url', null);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const HEADS = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
const BACK = { ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' };

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(90); return look(); };
  const shot = async (name) => { await page.waitForTimeout(250); const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')); writeFileSync(join(out_dir, name + '.png'), Buffer.from(data.split(',')[1], 'base64')); };
  const log = [];

  let r = await look();
  for (let i = 0; i < 12 && r.cursor !== START; i++) r = await press('ArrowRight');
  log.push(`start map: cursor ${r.cursor}` + (r.cursor === START ? ' ok' : ' NOT ' + START));
  await shot('a-start-map');
  r = await press('Enter');
  await shot('b-reach-set-out');
  r = await press('Enter');
  log.push(`in the first place: cell ${r.cell} phase ${r.phase} at ${r.x},${r.y}`);
  await shot('name-' + r.cell);
  await press('Escape');
  await shot('c-menu');
  await press('Escape');

  const keys = [];
  const moved = [];
  const cells = [r.cell];
  const names = {};
  let heading = 0;
  let idle = 0;
  for (let step = 0; step < 4000 && cells.length < PLACES; step++) {
    const before = r;
    const key = HEADS[heading];
    r = await press(key);
    keys.push(key);
    if (r.x === before.x && r.y === before.y && r.cell === before.cell) { idle += 1; heading = (heading + 1) % 4; if (idle > 60) { log.push('stuck'); break; } } else { idle = 0; moved.push(key); }
    if (!cells.includes(r.cell)) {
      cells.push(r.cell);
      await shot('name-' + r.cell);
      log.push(`new place ${r.cell} (${cells.length} walked) at ${r.x},${r.y}`);
    }
  }
  const end = await look();
  log.push(`the walk ends in cell ${end.cell} at ${end.x},${end.y} after ${keys.length} presses; places ${cells.join(',')}`);
  await press('Escape');
  await press('Enter');
  await shot('d-map-after-walk');
  await press('c');
  await shot('e-whole-land');
  await press('c');
  await press('Escape');

  for (let i = moved.length - 1; i >= 0; i--) r = await press(BACK[moved[i]]);
  log.push(`back: cell ${r.cell} at ${r.x},${r.y} (start ${cells[0]})`);
  r = await press('m');
  r = await press('ArrowDown');
  r = await press('Enter');
  r = await press('Enter');
  for (let k = 0; k < 4 && r.phase !== 0; k++) r = await press('Enter');
  log.push(`the next start map: phase ${r.phase} expedition ${r.exp_n}`);
  await shot('f-second-start-map');
  writeFileSync(join(out_dir, 'walk.json'), JSON.stringify({ seed: SEED, start: START, cells, keys, moved, end: { cell: end.cell, x: end.x, y: end.y } }));
  writeFileSync(join(out_dir, 'pair.log'), log.join('\n') + '\nerrors ' + JSON.stringify(errors) + '\n');
  console.log(log.join('\n'));
} finally { await browser.close(); if (server) server.close(); }
