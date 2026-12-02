// The pawn's step, frame by frame, on the reference's page and on the rewrite's, for the four arrows (a tap: one step each way), on the same place
// (seed 1, cell 29) and start as parity/play-arrows.mjs. Both pages run on a clock this script moves 16 ms at a time (the rewrite on Playwright's page
// clock, the reference on a virtual performance.now and requestAnimationFrame set before it loads), so a frame is a still picture at a known time.
// Writes <out>/<page>-<key>-<ms>.png for every frame the canvas changed in (the whole 450 px wide screen) and <out>/frames.json (the times, the canvas size).
// usage: node parity/pawn-anim-frames.mjs <out folder> [--url <rewrite page url>] [--held]     PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const out = args[0];
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const held = args.includes('--held');
const route = flag('--route');   // keys to tap in turn (right,right,up ...) every --gap ms (default 130): every 16 ms frame is written, no strips
const gap = Number(flag('--gap') || 130);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(out, { recursive: true });
const CELL = 29;
const OPP = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const FRAME_MS = 16;
const SPAN_MS = 400;

const server = url ? null : await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
const browser = await chromium.launch();
const base = url || `http://127.0.0.1:${server.address().port}/src/index.html`;

async function openRewrite() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.clock.install();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.clock.pauseAt(new Date(Date.now() + 1500));
  for (let tries = 0; tries < 8; tries++) {   // Enter until he stands in the place (the first press opens the map, the second sets out)
    await page.keyboard.press('Enter'); await page.clock.runFor(400);
    const l = await page.evaluate(() => window.__mbw.look());
    if (l.cell === CELL && l.x === 12 && l.y === 25 && l.phase === 2) break;
  }
  await page.evaluate(() => window.__mbw.stand([]));
  await page.clock.runFor(300);
  return page;
}

const VIRTUAL = () => {
  window.__vt = 1000; window.__hold = false; const q = [];
  performance.now = () => window.__vt;
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.__tick = (ms) => { window.__vt += ms; const run = q.splice(0); for (const cb of run) cb(window.__vt); };
  setInterval(() => { if (!window.__hold) window.__tick(16); }, 16);
};

async function openReference() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 } })).newPage();
  await page.addInitScript(VIRTUAL);
  await page.goto(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`);
  await page.waitForTimeout(1500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, CELL);
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await page.waitForTimeout(1200);
  return page;
}

const tileOf = (page, isRef) => page.evaluate((r) => { if (r) { const P = window.__mb.S.exp.patch; return [P.x, P.y]; } const l = window.__mbw.look(); return [l.x, l.y]; }, isRef);
const shot = (page) => page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));

// Which tap prepares each arrow so that the arrow then steps: none when it steps from the start, else the opposite arrow's tap (which steps back onto the start).
async function plan() {
  const page = await openRewrite();
  const start = await tileOf(page, false);
  const prep = {};
  for (const k of KEYS) {
    await page.keyboard.press(k); await page.clock.runFor(300);
    const t = await tileOf(page, false);
    const moved = t[0] !== start[0] || t[1] !== start[1];
    if (moved) { prep[k] = []; await page.keyboard.press(OPP[k]); await page.clock.runFor(300); }
  }
  for (const k of KEYS) if (!prep[k]) prep[k] = [OPP[k]];
  await page.context().close();
  return { start, prep };
}

// Steps a page frame by frame after the key: [ms after the key, picture] for each frame whose picture changed.
async function run(isRef, key, prep) {
  const page = isRef ? await openReference() : await openRewrite();
  const tick = (ms) => (isRef ? page.evaluate((m) => window.__tick(m), ms) : page.clock.runFor(ms));
  if (isRef) await page.evaluate(() => { window.__hold = false; });
  for (const k of prep) { await page.keyboard.press(k); if (isRef) await page.waitForTimeout(500); else await page.clock.runFor(400); }
  if (isRef) { await page.evaluate(() => { window.__hold = true; }); await page.waitForTimeout(50); }
  const before = await tileOf(page, isRef);
  const frames = [];
  let last = await shot(page);
  frames.push([-FRAME_MS, last]);
  if (held) await page.keyboard.down(key); else await page.keyboard.press(key);
  for (let t = 0; t <= SPAN_MS; t += FRAME_MS) {
    await tick(FRAME_MS);
    const now = await shot(page);
    if (now !== last) { frames.push([t, now]); last = now; }
  }
  if (held) await page.keyboard.up(key);
  const after = await tileOf(page, isRef);
  await page.context().close();
  return { before, after, frames };
}


// One walk: the keys tapped in turn, a picture every 16 ms on both pages, written as <out>/route-<ref|new>-<n>.png.
async function walk(isRef) {
  const page = isRef ? await openReference() : await openRewrite();
  const tick = (ms) => (isRef ? page.evaluate((m) => window.__tick(m), ms) : page.clock.runFor(ms));
  if (isRef) { await page.evaluate(() => { window.__hold = true; }); await page.waitForTimeout(50); }
  const keys = route.split(',').map((k) => 'Arrow' + k[0].toUpperCase() + k.slice(1));
  const name = isRef ? 'ref' : 'new';
  let n = 0;
  const save = async () => { const d = await shot(page); writeFileSync(join(out, `route-${name}-${String(n++).padStart(4, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); };
  await save();
  for (const key of keys) {
    await page.keyboard.press(key);
    for (let t = 0; t < gap; t += FRAME_MS) { await tick(FRAME_MS); await save(); }
  }
  for (let t = 0; t < 200; t += FRAME_MS) { await tick(FRAME_MS); await save(); }
  const end = await tileOf(page, isRef);
  await page.context().close();
  return end;
}

if (route) {
  const a = await walk(true);
  const b = await walk(false);
  console.log('route', route, 'reference ends', JSON.stringify(a), 'rewrite ends', JSON.stringify(b));
  await browser.close();
  if (server) server.close();
  refServer.close();
  process.exit(0);
}
const { start, prep } = await plan();
console.log('start', JSON.stringify(start), 'prep', JSON.stringify(prep));
const info = { start, frames: {} };
for (const key of KEYS) {
  for (const isRef of [true, false]) {
    const name = isRef ? 'ref' : 'new';
    let r = await run(isRef, key, prep[key]);
    // the rewrite's page sometimes shows nothing for the first few hundred ms of its fake clock (LVGL's own refresh timer, not the pawn): run it again
    const bad = (x) => x.frames.filter((f) => f[0] >= 0 && f[0] <= 200).length < 3 || (x.before[0] === x.after[0] && x.before[1] === x.after[1]);
    for (let again = 0; again < 6 && bad(r); again++) r = await run(isRef, key, prep[key]);
    info.frames[`${name}-${key}`] = { before: r.before, after: r.after, times: r.frames.map((f) => f[0]) };
    for (const [t, data] of r.frames) writeFileSync(join(out, `${name}-${key}-${t + 16}.png`), Buffer.from(data.split(',')[1], 'base64'));
    console.log(name, key, 'from', JSON.stringify(r.before), 'to', JSON.stringify(r.after), 'frames at', JSON.stringify(r.frames.map((f) => f[0])));
  }
}
writeFileSync(join(out, 'frames.json'), JSON.stringify(info, null, 1));
await browser.close();
if (server) server.close();
refServer.close();
