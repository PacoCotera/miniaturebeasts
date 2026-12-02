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
const wait = (page, ms) => page.waitForTimeout(ms);
const DIR = { ArrowUp: [0, -1, 0, 'up'], ArrowDown: [0, 1, 1, 'down'], ArrowLeft: [-1, 0, 2, 'left'], ArrowRight: [1, 0, 3, 'right'] };   // dx, dy, the rewrite's direction number, the reference's name
const times = (n, k) => Array(n).fill(k);
// cell 196 of seed 1, the start at tile (12, 25): the way is open up and left, and along the lines below; the prep keys are taps
const OPEN = [
  { key: 'ArrowUp', prep: [], from: [12, 25] },
  { key: 'ArrowLeft', prep: [], from: [12, 25] },
  { key: 'ArrowDown', prep: times(6, 'ArrowUp'), from: [12, 19] },
  { key: 'ArrowRight', prep: times(6, 'ArrowLeft'), from: [6, 25] },
];
const BLOCKED = [   // the tile next to the one he stands on in the arrow's direction is blocked (a rock column, a bush, a rock bank, a rock)
  { key: 'ArrowUp', prep: times(13, 'ArrowUp'), from: [12, 12] },
  { key: 'ArrowRight', prep: times(2, 'ArrowRight'), from: [14, 25] },
  { key: 'ArrowLeft', prep: [...times(8, 'ArrowUp'), ...times(6, 'ArrowLeft')], from: [6, 17] },
  { key: 'ArrowDown', prep: ['ArrowDown', ...times(6, 'ArrowRight')], from: [18, 26] },
];
const HOLD_OPEN_MS = 600;     // steps at 0, 230, 380 and 530 ms: four, the next at 680
const HOLD_OPEN_REF_MS = 1200;   // the reference draws slowly in a headless browser, so each of its steps comes late: held longer, only the tiles it steps on are read (the same line, never past the open way)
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
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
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
    await page.evaluate(() => { window.__mb.startExpedition('weather', 196); });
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
  await Promise.all([[mine, HOLD_OPEN_MS], [ref, HOLD_OPEN_REF_MS]].map(async ([page, ms]) => {
    await page.keyboard.down(c.key);
    await wait(page, 100);
    await page.keyboard.down(c.key);   // the keyboard's own repeat: no step of its own
    await wait(page, ms - 100);
    await page.keyboard.up(c.key);
    await wait(page, 900);
  }));
  const mineSteps = (await stepsOf(mine)).filter((r) => r[3] === 196);
  const refSteps = (await stepsOf(ref)).filter((r) => r[3] === 196);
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
  const steps = (await stepsOf(mine)).filter((r) => r[3] === 196).map((r) => [r[1], r[2]]);
  same(`${c.key} on the pad: four tiles on while the button is down`, Array.from({ length: 4 }, (_, i) => [c.from[0] + dx * (i + 1), c.from[1] + dy * (i + 1)]), steps);
  await mine.context().close();
}

async function intoBlockCase() {
  const mine = await openRewrite();
  await rearm(mine);
  await mine.keyboard.down('ArrowUp');
  await wait(mine, 3600);   // thirteen tiles up the open column take 0 + 230 + 12 x 150 = 2030 ms; then (12, 11) refuses it
  const l = await mine.evaluate(() => window.__mbw.look());
  same('up into a block: he walked on to the tile before it, and the view is slid up', [[12, 12], 0, 1024], [[l.x, l.y], l.pan_dir, l.pan]);
  if (stills) await shoot(mine, 'rewrite-peek-up-from-walk.png');
  await mine.keyboard.up('ArrowUp');
  await wait(mine, 500);
  same('up into a block: let go, the view is back', [-1, 0], [(await mine.evaluate(() => window.__mbw.look())).pan_dir, (await mine.evaluate(() => window.__mbw.look())).pan]);
  await mine.context().close();
}

try {
  for (const c of OPEN) await openCase(c);
  for (const c of BLOCKED) await blockedCase(c);
  for (const c of OPEN) await padCase(c);
  await intoBlockCase();
  console.log(`held arrows: page errors ${JSON.stringify(errors)}; ${bad} differences`);
  process.exitCode = bad === 0 && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); refServer.close(); }
