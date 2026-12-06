// The stills of the map's step 3 that need the page's test hook (served from this machine, the web host's page has none), at 450 x 600, one
// pixel a pixel: (a) the reach with a gate, a pod and the cursor off his place (seed 70, place 221), (d1) look around at the west side of that
// place, the gate's 40 px piece, (d2) look around by the east side of seed 64's place 201 with the landmark of the place next door at 40 px.
// usage: node parity/shoot-map-3.mjs <out folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const COLS = 16;
const world = (state) => [(state.cell % COLS) * 24 + state.x, ((state.cell / COLS) | 0) * 28 + state.y];

const server = await serve(root, 0);
const browser = await chromium.launch();
// A page on `seed` set out from start place `start`; returns the helpers.
async function play_open(seed, start) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(seed) + 0.5) / SET_SEEDS.length);
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key, wait = 110) => { await page.keyboard.press(key); await page.waitForTimeout(wait); return look(); };
  const shot = (name) => page.locator('#screen').screenshot({ path: join(out, name + '.png') });
  for (let i = 0; i < 12 && (await look()).cursor !== start; i++) await press('ArrowDown', 50);
  await press('Enter');
  await press('Enter');
  return { page, look, press, shot };
}

// Walks towards world tile `target` (within `near`): the nearest way, the least trodden.
async function walk_to(play, target, near, limit) {
  let now = await play.look();
  const visits = new Map();
  for (let steps = 0; steps < limit; steps++) {
    const [wx, wy] = world(now);
    if (Math.abs(wx - target[0]) + Math.abs(wy - target[1]) <= near) break;
    visits.set(wx + ',' + wy, (visits.get(wx + ',' + wy) || 0) + 1);
    const options = [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]]
      .map(([key, dx, dy]) => ({ key, cost: Math.abs(wx + dx - target[0]) + Math.abs(wy + dy - target[1]) + 4 * (visits.get((wx + dx) + ',' + (wy + dy)) || 0) }))
      .sort((first, second) => first.cost - second.cost);
    for (const option of options) {
      now = await play.press(option.key, 70);
      if (world(now)[0] !== wx || world(now)[1] !== wy) break;
    }
  }
  return now;
}

// Opens the menu's Map (first row, or second under her page).
async function map_open(play) {
  await play.press('Escape');
  let now = await play.press('Enter');
  if (now.map_open !== 1) { await play.press('Escape'); await play.press('Escape'); await play.press('ArrowDown'); now = await play.press('Enter'); }
  return now;
}

// The held Call's look around, as a still.
async function hold_still(play, name) {
  await play.page.waitForTimeout(600);
  await play.page.keyboard.down('c');
  await play.page.waitForTimeout(900);
  await play.shot(name);
  await play.page.keyboard.up('c');
}

try {
  const gate = await play_open(70, 221);
  let now = await gate.look();
  await gate.page.evaluate((tile) => window.__mbw.pieces({ at: tile }), [2, 14]);
  await gate.page.evaluate((tile) => window.__mbw.bury(tile[0], tile[1]), [5, 17]);
  await gate.press('c', 300);
  await hold_still(gate, 'd1-close-gate');
  await map_open(gate);
  for (let i = 0; i < 2; i++) await gate.press('ArrowRight', 60);
  await gate.shot('a-reach-gate-pod-cursor');
  now = await gate.press('c');
  await gate.shot('b-whole-seed70');

  const landmark = await play_open(64, 201);
  now = await landmark.look();
  now = await walk_to(landmark, [8 * 24 + 19 + 4, world(now)[1]], 0, 80);
  console.log('seed 64: at ' + JSON.stringify([now.cell, now.x, now.y]));
  await hold_still(landmark, 'd2-close-landmark');
} finally { await browser.close(); server.close(); }
