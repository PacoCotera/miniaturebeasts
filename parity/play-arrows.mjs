// The played test of the held arrows, in headless Chromium, on the real page (a local folder, or a URL with --url), against the reference's own page (the pinned game, ref-unpack.sh) on the same seed, place (cell 196)
// and start. Each of the four arrows is held on both pages, once in the open and once against a tile that does not take him:
//  open: the pawn walks on step by step while the arrow is down, one step at once, the next at the reference's 230 ms, then every 150 ms (the rewrite's times are read from a recorder in the page; the reference, which
//        draws slowly in a headless browser, is read only for what it steps on): every tile the reference steps on is the tile the rewrite steps on; a key's own repeat adds no step; the arrow let go stops the walk.
//  blocked: the arrow is refused at the press, so it is the edge peek: nothing moves, the view waits 300 ms and slides that way, holds while the arrow is down, and eases back when it is let go; the same on both pages.
//  and on the rewrite alone: the pad's four buttons held by mouse do the same as the keys, and a hold that walks into a tile that does not take him ends in the same peek.
// usage: node parity/play-arrows.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// The rewrite's page runs on Playwright's page clock (installed and paused once it is set up): its timers, frames and performance.now() move only when the test runs the clock, so the times the recorder reads
// are the page's own, never the wall's. The reference's page runs on the wall (its own clock is not hooked), and is read only for what it steps on.
const fake = new WeakSet();
const wait = (page, ms) => (fake.has(page) ? page.clock.runFor(ms) : page.waitForTimeout(ms));
const DIR = { ArrowUp: [0, -1, 0, 'up'], ArrowDown: [0, 1, 1, 'down'], ArrowLeft: [-1, 0, 2, 'left'], ArrowRight: [1, 0, 3, 'right'] };   // dx, dy, the rewrite's direction number, the reference's name
const times = (n, k) => Array(n).fill(k);
// The place: seed 1, cell 196, where the rewrite's new game starts (tile 12, 25) once the page's random is held at 0; the reference is set out on the same cell. The tiles the arrows are tried on are not fixed in
// this file: plan() finds them on the rewrite by taps, as the page answers (why 0 open, 4 a tile that does not take him), and both pages are then held on the same ones. The prep keys are taps.
const CELL = 196;
const START = [12, 25];
const WHY_OPEN = 0;
const WHY_BLOCKED = 4;
const OPEN = [];      // { key, prep, from }: four open tiles ahead
const BLOCKED = [];   // { key, prep, from }: the tile next to the one he stands on in the arrow's direction does not take him
const OPPOSITE = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
let into_block = null;   // the up case's number of open tiles before its block, for the walk that ends in a peek
const HOLD_OPEN_MS = 600;     // steps at 0, 230, 380 and 530 ms: four, the next at 680
const REF_STEPS = 3;   // the reference draws slowly in a headless browser, and slower under load, so its arrow is held until it has made this many steps, however long that takes; only the tiles it steps on are read (the open way is four tiles)
const REF_STEP_LIMIT_MS = 60000;
const HOLD_BLOCKED_MS = 1100; // refused at 0, waits 300, slides 250: out at 550
let bad = 0;
const errors = [];
const say = (what, want, got) => { bad += 1; console.error(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); };
const same = (what, want, got) => { if (JSON.stringify(want) !== JSON.stringify(got)) say(what, want, got); };
const check = (what, ok, got) => { if (!ok) say(what, 'true', got); };
if (stills) mkdirSync(stills, { recursive: true });

const server = url ? null : await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
const browser = await chromium.launch();
const base = url || (server ? `http://127.0.0.1:${server.address().port}/src/index.html` : '');

// The recorder: every change of tile with its time, and the time of the first key down (the capture phase, before the game's own listener).
const RECORDER = `(read) => {
  window.__trace = []; window.__t0 = null; let last = '';
  window.addEventListener('keydown', (e) => { if (!e.repeat && window.__t0 === null) window.__t0 = performance.now(); }, true);
  window.addEventListener('pointerdown', () => { if (window.__t0 === null) window.__t0 = performance.now(); }, true);
  setInterval(() => { const t = read(); const k = t.join(','); if (k !== last) { last = k; window.__trace.push([performance.now(), ...t]); } }, 8);
}`;

async function openRewrite() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { Math.random = () => 0; });   // the new game picks the first seed of its list (seed 1), and its start is CELL
  await page.clock.install();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.clock.pauseAt(new Date(Date.now() + 1500));
  fake.add(page);
  for (const k of ['Enter', 'Enter']) { await page.keyboard.press(k); await wait(page, 250); }
  await page.evaluate(() => window.__mbw.stand([]));   // her wild Loikas are not the matter here
  await page.evaluate(`(${RECORDER})(() => { const r = window.__mbw.look(); return [r.x, r.y, r.cell]; })`);
  return page;
}

async function openReference() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`);
  await wait(page, 1500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, CELL);
    await wait(page, 1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await wait(page, 1200);
  await page.evaluate(`(${RECORDER})(() => { const P = window.__mb.S.exp.patch; return [P.x, P.y, window.__mb.S.exp.pos]; })`);
  return page;
}

const tile = (page, isRef) => page.evaluate((r) => { if (r) { const P = window.__mb.S.exp.patch; return [P.x, P.y]; } const l = window.__mbw.look(); return [l.x, l.y]; }, isRef);
const peekOf = (page, isRef) => page.evaluate((r) => {   // the edge peek as each page holds it: its direction name and how far out it is, 0 to 1024
  if (r) { const m = window.__mb; return { dir: m.PAN.dir, out: Math.round(m.panFrac() * 1024) }; }
  const l = window.__mbw.look();
  return { dir: ['up', 'down', 'left', 'right'][l.pan_dir] || null, out: l.pan };
}, isRef);

// Both pages at the start, then the same taps on each (the reference is given longer between them, its step is animated).
async function begin(prep) {
  const mine = await openRewrite();
  const ref = await openReference();
  for (const k of prep) {
    await mine.keyboard.press(k); await wait(mine, 250);
    await ref.keyboard.press(k); await wait(ref, 420);
  }
  return { mine, ref };
}

// The steps a page's recorder saw since the key went down: [ms after the key, x, y].
async function stepsOf(page) {
  return page.evaluate(() => { const t0 = window.__t0; return window.__trace.filter((r) => t0 !== null && r[0] >= t0).map((r) => [Math.round(r[0] - t0), r[1], r[2], r[3]]); });
}
// Holds the arrow on until the page's recorder has seen n steps since the key went down; a page that never gets there fails the test's own check of the steps.
async function held_until_steps(page, n) {
  const end = Date.now() + REF_STEP_LIMIT_MS;
  while (Date.now() < end && (await stepsOf(page)).filter((r) => r[3] === CELL).length < n) await page.waitForTimeout(100);
}
const rearm = (page) => page.evaluate(() => { window.__t0 = null; });
async function shoot(page, file) {
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(stills, file), Buffer.from(data.split(',')[1], 'base64'));
}

// 1. in the open: the pawn walks on while the arrow is down
async function openCase(c) {
  const [dx, dy] = DIR[c.key];
  const { mine, ref } = await begin(c.prep);
  same(`${c.key} open: both start on ${c.from}`, [c.from, c.from], [await tile(mine, false), await tile(ref, true)]);
  await rearm(mine); await rearm(ref);
  await Promise.all([[mine, HOLD_OPEN_MS], [ref, null]].map(async ([page, ms]) => {
    await page.keyboard.down(c.key);
    await wait(page, 100);
    await page.keyboard.down(c.key);   // the keyboard's own repeat: no step of its own
    if (ms === null) await held_until_steps(page, REF_STEPS);
    else await wait(page, ms - 100);
    await page.keyboard.up(c.key);
    await wait(page, ms === null ? 4000 : 900);
  }));
  const mineSteps = (await stepsOf(mine)).filter((r) => r[3] === CELL);
  const refSteps = (await stepsOf(ref)).filter((r) => r[3] === CELL);
  const line = (n) => Array.from({ length: n }, (_, i) => [c.from[0] + dx * (i + 1), c.from[1] + dy * (i + 1)]);
  same(`${c.key} open: the rewrite walks four tiles on, one step at once, then at 230 ms and every 150 ms`, line(4), mineSteps.map((r) => [r[1], r[2]]));
  const t = mineSteps.map((r) => r[0]);
  check(`${c.key} open: the first step is at once, the second near 230 ms, then every 150 ms or so`, t.length === 4 && t[0] < 60 && t[1] > 190 && t[1] < 300 && t[2] - t[1] > 120 && t[2] - t[1] < 230 && t[3] - t[2] > 120 && t[3] - t[2] < 230, t);
  check(`${c.key} open: the reference steps on while it is held (at least two tiles)`, refSteps.length >= 2, refSteps);
  same(`${c.key} open: every tile the reference steps on is the rewrite's`, line(refSteps.length), refSteps.map((r) => [r[1], r[2]]));
  const l = await mine.evaluate(() => window.__mbw.look());
  same(`${c.key} open: the rewrite's walk stopped where the arrow came up, and no peek`, [line(4)[3], 0], [[l.x, l.y], l.pan]);
  same(`${c.key} open: a step of a held arrow is drawn standing`, 1, l.walk);
  console.log(`open ${c.key}: rewrite ${JSON.stringify(mineSteps.map((r) => [r[0], r[1], r[2]]))}; reference ${JSON.stringify(refSteps.map((r) => [r[0], r[1], r[2]]))}`);
  await mine.context().close(); await ref.context().close();
}

// 2. against a tile that does not take him: the edge peek
async function blockedCase(c) {
  const { mine, ref } = await begin(c.prep);
  same(`${c.key} blocked: both stand on ${c.from}`, [c.from, c.from], [await tile(mine, false), await tile(ref, true)]);
  const name = DIR[c.key][3];
  if (stills) { await shoot(mine, `rewrite-walk-${name}.png`); await shoot(ref, `reference-walk-${name}.png`); }   // the same state before the arrow goes down: what differs there is not the peek's
  await Promise.all([[mine, false], [ref, true]].map(async ([page]) => { await page.keyboard.down(c.key); await wait(page, 200); }));
  same(`${c.key} blocked: before the 300 ms wait is over nothing is sliding`, [{ dir: name, out: 0 }, { dir: name, out: 0 }], [await peekOf(mine, false), await peekOf(ref, true)]);
  await Promise.all([[mine, false], [ref, true]].map(async ([page]) => { await wait(page, HOLD_BLOCKED_MS - 200); }));
  same(`${c.key} blocked: held, the view is wholly slid that way on both`, [{ dir: name, out: 1024 }, { dir: name, out: 1024 }], [await peekOf(mine, false), await peekOf(ref, true)]);
  same(`${c.key} blocked: nothing moved`, [c.from, c.from], [await tile(mine, false), await tile(ref, true)]);
  if (stills) { await shoot(mine, `rewrite-peek-${name}.png`); await shoot(ref, `reference-peek-${name}.png`); }
  await Promise.all([[mine, false], [ref, true]].map(async ([page]) => { await page.keyboard.up(c.key); await wait(page, 1000); }));   // (the reference draws slowly here: its ease back is cleared on a frame)
  same(`${c.key} blocked: let go, the view is back`, [{ dir: null, out: 0 }, { dir: null, out: 0 }], [await peekOf(mine, false), await peekOf(ref, true)]);
  await mine.context().close(); await ref.context().close();
}

// 3. the rewrite alone: the pad's buttons held by mouse, and a hold that walks into a block
async function padCase(c) {
  const mine = await openRewrite();
  for (const k of c.prep) { await mine.keyboard.press(k); await wait(mine, 250); }
  const [dx, dy] = DIR[c.key];
  const button = mine.locator(`#pad [data-key="${DIR[c.key][3]}"]`);
  const box = await button.boundingBox();
  await rearm(mine);
  await mine.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await mine.mouse.down();
  await wait(mine, HOLD_OPEN_MS);
  await mine.mouse.up();
  await wait(mine, 700);
  const steps = (await stepsOf(mine)).filter((r) => r[3] === CELL).map((r) => [r[1], r[2]]);
  same(`${c.key} on the pad: four tiles on while the button is down`, Array.from({ length: 4 }, (_, i) => [c.from[0] + dx * (i + 1), c.from[1] + dy * (i + 1)]), steps);
  await mine.context().close();
}

async function intoBlockCase() {
  const up = BLOCKED.find((c) => c.key === 'ArrowUp');
  if (!up) return;   // no refused tile up the column of this place: the case is not played, planned() says so
  const mine = await openRewrite();
  for (const k of up.prep.filter((q) => q !== 'ArrowUp')) { await mine.keyboard.press(k); await wait(mine, 250); }   // to the lane of the case
  await rearm(mine);
  await mine.keyboard.down('ArrowUp');
  await wait(mine, 230 + 150 * into_block + 1500);   // n tiles up the open column take 0 + 230 + (n - 1) x 150 ms; then the next refuses it
  const l = await mine.evaluate(() => window.__mbw.look());
  same('up into a block: he walked on to the tile before it, and the view is slid up', [up.from, 0, 1024], [[l.x, l.y], l.pan_dir, l.pan]);
  if (stills) await shoot(mine, 'rewrite-peek-up-from-walk.png');
  await mine.keyboard.up('ArrowUp');
  await wait(mine, 500);
  same('up into a block: let go, the view is back', [-1, 0], [(await mine.evaluate(() => window.__mbw.look())).pan_dir, (await mine.evaluate(() => window.__mbw.look())).pan]);
  await mine.context().close();
}

// The taps of a key on a fresh rewrite page, as far as the way is open (at most max): how many steps it took, the tile it stands on and why the next tap was refused (the page's reason code).
async function run(prep, key, max) {
  const page = await openRewrite();
  for (const k of prep) { await page.keyboard.press(k); await wait(page, 250); }
  let n = 0;
  let r = await page.evaluate(() => window.__mbw.look());
  let at = [r.x, r.y];
  const cell = r.cell;
  let why = WHY_OPEN;
  while (n < max) {
    await page.keyboard.press(key);
    await wait(page, 250);
    r = await page.evaluate(() => window.__mbw.look());
    if (r.cell !== cell) { why = 1; break; }   // out of the place: a crossing
    why = r.why;
    if (why !== WHY_OPEN) break;
    n += 1;
    at = [r.x, r.y];
  }
  const out = { n, at, why, cell };
  await page.context().close();
  return out;
}

// The cases of this place, found on the rewrite: for each arrow, the taps to the tile before the first one that is not open (a blocked case when that tile does not take him; a crossing out of the place is no peek),
// and an open case where four tiles are open ahead (six before the block, or backed away from the start).
async function plan() {
  const notes = [];
  for (const key of Object.keys(DIR)) {
    const first = await run([], key, 40);
    if (first.cell !== CELL) throw new Error(`the rewrite's new game is on cell ${first.cell}, not ${CELL}`);
    if (first.why === WHY_BLOCKED) {
      BLOCKED.push({ key, prep: times(first.n, key), from: first.at });
      if (key === 'ArrowUp') into_block = first.n;
    } else {   // along this line the way ends at the edge: try the lines beside it, a few tiles to each side
      let found = null;
      const sides = key === 'ArrowUp' || key === 'ArrowDown' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
      for (let off = 1; off <= 6 && !found; off++) {
        for (const side of sides) {
          const side_run = await run([], side, off);
          if (side_run.n < off) continue;
          const lane = await run(times(off, side), key, 40);
          if (lane.why === WHY_BLOCKED && lane.n > 0) { found = { prep: [...times(off, side), ...times(lane.n, key)], from: lane.at }; break; }
        }
      }
      if (found) BLOCKED.push({ key, ...found });
      else notes.push(`${key}: ${first.n} open tiles, then ${first.why === 1 ? 'the edge' : 'reason ' + first.why}: no peek case in the lines beside it either`);
      if (found && key === 'ArrowUp') into_block = found.prep.length - found.prep.filter((k) => k !== 'ArrowUp').length;
    }
    if (first.n >= 6) OPEN.push({ key, prep: times(first.n - 6, key), from: [first.at[0] - DIR[key][0] * 6, first.at[1] - DIR[key][1] * 6] });
    else {
      const back = await run([], OPPOSITE[key], 6);
      if (back.n + first.n >= 4) OPEN.push({ key, prep: times(back.n, OPPOSITE[key]), from: back.at });
      else notes.push(`${key}: no four open tiles ahead in this place: no open case`);
    }
  }
  console.log(`planned on cell ${CELL}: open ${JSON.stringify(OPEN.map((c) => [c.key, c.from]))}; blocked ${JSON.stringify(BLOCKED.map((c) => [c.key, c.from]))}${notes.length ? '; ' + notes.join('; ') : ''}`);
  check('the plan has at least one open case and one blocked case', OPEN.length > 0 && BLOCKED.length > 0, notes);
}

try {
  await plan();
  for (const c of OPEN) await openCase(c);
  for (const c of BLOCKED) await blockedCase(c);
  for (const c of OPEN) await padCase(c);
  await intoBlockCase();
  console.log(`held arrows: page errors ${JSON.stringify(errors)}; ${bad} differences`);
  process.exitCode = bad === 0 && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); refServer.close(); }
