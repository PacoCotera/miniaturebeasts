// Walks real expeditions on the real page, headless, and takes the map's reach-size still after each place walked, so the seen patch's growth can be looked at.
// A fresh game on a seed (the page picks its seed by Math.random, pinned here to the seed's place in SET_SEEDS), set out, then keys pressed toward a heading (the first of the list while it moves, else the next);
// a place crossing is the walk's own step off the edge. In each new place of the expedition the menu's Map row opens the map at the reach size (still), and Back returns to the field. With --expeditions 2 the way
// back to the start is pressed in reverse, the expedition is ended (the menu's End expedition, the Case, check), and the next one is set out and walked the same way with its own headings.
// Files: e<n>-walked-<k>.png the map after k places walked in expedition n, name-<cell>.png the field's bottom line the first time he is in a place (the place's name), walk.log.
// usage: node parity/walk-places-1b.mjs <out folder> --seed <n> --places <n> [--expeditions <n>] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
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
const PLACES = Number(flag('--places', 4));
const EXPEDITIONS = Number(flag('--expeditions', 1));
const url = flag('--url', null);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pin = (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length;
const HEADINGS = [['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'], [process.env.E2 || 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']];
const BACK = { ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' };

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, pin);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(90); return look(); };
  const shot = async (name) => { await page.waitForTimeout(200); const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')); writeFileSync(join(out_dir, name + '.png'), Buffer.from(data.split(',')[1], 'base64')); };
  const log = [];
  const named = new Set();   // the places whose name is on a still already: the name shows only the first time he is in a place
  const name_still = async (cell) => { if (!named.has(cell)) { named.add(cell); await shot(`name-${cell}`); } };

  // The map at the reach size from the field and back.
  const map_still = async (name) => { await press('Escape'); await press('Enter'); await shot(name); await press('Escape'); };

  // One expedition: set out, walk until `PLACES` places are walked; a still of the map after each. Returns the keys that moved him, for the way back.
  const walk = async (n) => {
    await press('Enter');
    let r = await press('Enter');
    log.push(`expedition ${n}: set out, phase ${r.phase} cell ${r.cell} at ${r.x},${r.y}`);
    const heads = HEADINGS[n - 1];
    const walked = new Set([r.cell]);
    const moved = [];
    let heading = 0;
    let idle = 0;
    await name_still(r.cell);
    for (let k = 0; k < 2; k++) { const b = r; r = await press(heads[heading]); if (r.x !== b.x || r.y !== b.y) moved.push(heads[heading]); }
    await map_still(`e${n}-walked-1`);
    for (let step = 0; step < 4000 && walked.size < PLACES; step++) {
      const before = r;
      const key = heads[heading];
      r = await press(key);
      if (r.phase !== 2) { log.push(`phase ${r.phase} at step ${step}`); break; }
      if (r.x === before.x && r.y === before.y && r.cell === before.cell) { idle += 1; heading = (heading + 1) % 4; if (idle > 60) { log.push('stuck'); break; } } else { idle = 0; moved.push(key); }
      if (!walked.has(r.cell)) {
        walked.add(r.cell);
        log.push(`new place ${r.cell} at step ${step}, ${walked.size} walked`);
        await name_still(r.cell);
        for (let k = 0; k < 4; k++) { const b = r; r = await press(heads[heading]); if (r.x !== b.x || r.y !== b.y || r.cell !== b.cell) moved.push(heads[heading]); }
        await map_still(`e${n}-walked-${walked.size}`);
      }
    }
    log.push(`expedition ${n} walked: ` + Array.from(walked).join(','));
    return { moved, start: Array.from(walked)[0] };
  };

  const first = await walk(1);
  if (EXPEDITIONS > 1) {
    let r = await look();
    for (let i = first.moved.length - 1; i >= 0; i--) { r = await press(BACK[first.moved[i]]); }
    log.push(`back: cell ${r.cell} (start ${first.start}) at ${r.x},${r.y}`);
    r = await press('m');
    r = await press('ArrowDown');
    r = await press('Enter');
    log.push(`end expedition: case ${r.end_case} phase ${r.phase}`);
    r = await press('Enter');
    log.push(`checked: phase ${r.phase} exp ${r.exp_n}`);
    for (let k = 0; k < 4 && r.phase !== 0 && r.phase !== 1; k++) { r = await press('Enter'); log.push(`enter: phase ${r.phase}`); }
    await shot('between');
    await walk(2);
  }
  writeFileSync(join(out_dir, 'walk.log'), log.join('\n') + '\nerrors ' + JSON.stringify(errors) + '\n');
  console.log(log.join('\n'));
} finally { await browser.close(); if (server) server.close(); }
