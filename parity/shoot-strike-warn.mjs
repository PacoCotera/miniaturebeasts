// The outline of the tile a strike is aimed at, the reference's page and the rewrite's side by side at 450 x 600: a warned strike two tiles off and a stray on his tile, each on both frames of the blink
// (cream on the second; yellow always with less motion asked for). Seed 1, cell 29, the explorer on tile (12, 25), no band, no bank. The frame is waited for by reading one pixel of the outline;
// the pair's pixels inside the tile's box are counted (the box is the reference's own RT.litScr).
// usage: node parity/shoot-strike-warn.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out_dir = process.argv[2];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CELL = 29;
const HERE = [12, 25];
const TOLERANCE = 6;   // the rewrite's screen keeps colours as 5-6-5 bits: 255,212,65 comes out 255,215,66
const CASES = { warned: { warned: [14, 26] }, stray: { stray: HERE } };
mkdirSync(out_dir, { recursive: true });
const rewrite_server = await serve(root, 0);
const ref_server = await serve(REF_TREE, 0);
const browser = await chromium.launch();

// One canvas read, in one call so the frame cannot turn between the pixel and the picture: the picture, the rgb of (px, py) and the box's pixels.
function read_canvas({ box, px, py }) {
  const cv = document.getElementById('screen');
  const c = cv.getContext('2d');
  const p = c.getImageData(px, py, 1, 1).data;
  const b = c.getImageData(box.x, box.y, box.w, box.h).data;
  return { url: cv.toDataURL('image/png'), rgb: p[0] + ',' + p[1] + ',' + p[2], box: Array.from(b) };
}

async function grab(page, box, want, yellow) {
  for (let tries = 0; tries < 400; tries++) {
    const r = await page.evaluate(read_canvas, { box, px: box.x + 1, py: box.y + 1 });
    if ((r.rgb === yellow) === (want === 'yellow')) return r;
    await page.waitForTimeout(40);
  }
  save('failed-' + want, await page.evaluate(read_canvas, { box, px: box.x + 1, py: box.y + 1 }));
  throw new Error('the frame ' + want + ' never came; last rgb ' + (await page.evaluate(read_canvas, { box, px: box.x + 1, py: box.y + 1 })).rgb);
}

function save(name, r) { writeFileSync(join(out_dir, name + '.png'), Buffer.from(r.url.split(',')[1], 'base64')); }

try {
  const errors = [];
  async function ref_page(reduced) {
    const p = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: reduced ? 'reduce' : 'no-preference' })).newPage();
    p.on('pageerror', (e) => errors.push('ref ' + e.message));
    await p.goto(`http://127.0.0.1:${ref_server.address().port}/prototypes/exploration/index.html?seed=1`);
    await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__mb.RT.artHold = false; });
    for (let tries = 0; tries < 40; tries++) {
      await p.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, CELL);
      await p.waitForTimeout(1500);
      if (await p.evaluate(() => !!window.__mb.S.exp)) break;
    }
    await p.evaluate((here) => {
      const m = window.__mb;
      m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null;
      m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
      m.S.exp.patch.x = here[0]; m.S.exp.patch.y = here[1]; m.S.day.spent = 200; m.S.exp.actions = 0;
    }, HERE);
    return p;
  }
  function ref_set(p, c) {
    return p.evaluate(({ c, here }) => {
      const m = window.__mb;
      m.curLive().strike = c.warned ? { x: c.warned[0], y: c.warned[1], at: 1, peak: 0 } : null;
      m.S.exp.stray = c.stray ? { at: 1, scope: 'patch', cell: m.S.exp.pos, x: c.stray[0], y: c.stray[1] } : null;
    }, { c, here: HERE });
  }
  async function rewrite_page(reduced) {
    const p = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: reduced ? 'reduce' : 'no-preference' })).newPage();
    p.on('pageerror', (e) => errors.push('rewrite ' + e.message));
    await p.addInitScript(() => { Math.random = () => 0; });
    await p.goto(`http://127.0.0.1:${rewrite_server.address().port}/src/index.html`);
    await p.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(200);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    await p.evaluate(() => window.__mbw.stand([]));
    await p.waitForTimeout(2400);
    await p.evaluate((w) => window.__mbw.weather(w), {});
    await p.evaluate((n) => window.__mbw.spend(n), 200 - (await p.evaluate(() => window.__mbw.look())).spent);
    await p.waitForTimeout(300);
    return p;
  }
  // the box and the yellow: the reference with less motion asked for
  const ref_still = await ref_page(true);
  await ref_set(ref_still, CASES.warned);
  await ref_still.waitForTimeout(700);
  const box = await ref_still.evaluate(() => window.__mb.RT.litScr);
  const yellow = (await ref_still.evaluate(read_canvas, { box, px: box.x + 1, py: box.y + 1 })).rgb;
  console.log('the reference box', JSON.stringify(box), 'yellow rgb', yellow);
  const ref_move = await ref_page(false);
  const rw_move = await rewrite_page(false);
  const rw_still = await rewrite_page(true);
  await rw_still.evaluate((w) => window.__mbw.weather(w), CASES.warned);
  await rw_still.waitForTimeout(300);
  const rw_yellow = (await rw_still.evaluate(read_canvas, { box, px: box.x + 1, py: box.y + 1 })).rgb;
  console.log('the rewrite yellow rgb', rw_yellow);
  for (const name of Object.keys(CASES)) {
    const c = CASES[name];
    const tile = c.warned || c.stray;   // the camera stands still: the box of any tile is the warned one moved by whole tiles
    const cb = { x: box.x + (tile[0] - CASES.warned.warned[0]) * box.w, y: box.y + (tile[1] - CASES.warned.warned[1]) * box.h, w: box.w, h: box.h };
    await ref_set(ref_move, c);
    await rw_move.evaluate((w) => window.__mbw.weather(w), c);
    await rw_still.evaluate((w) => window.__mbw.weather(w), c);
    await ref_move.waitForTimeout(500);
    for (const frame of ['yellow', 'cream']) {
      const a = await grab(ref_move, cb, frame, yellow);
      const b = await grab(rw_move, cb, frame, rw_yellow);
      save('reference-' + name + '-' + frame, a);
      save('rewrite-' + name + '-' + frame, b);
      let ring = 0, inside = 0;
      for (let i = 0; i < a.box.length; i += 4) {
        const x = (i / 4) % cb.w, y = Math.floor(i / 4 / cb.w), on_ring = x < 2 || y < 2 || x >= cb.w - 2 || y >= cb.h - 2;
        const d = Math.max(Math.abs(a.box[i] - b.box[i]), Math.abs(a.box[i + 1] - b.box[i + 1]), Math.abs(a.box[i + 2] - b.box[i + 2]));
        if (d > TOLERANCE) { if (on_ring) ring++; else inside++; }
      }
      console.log(name, frame, "pixels differing: on the 2 px ring", ring, "of", cb.w * cb.h - (cb.w - 4) * (cb.h - 4), "; inside the tile", inside);
    }
    // less motion asked for: it stands yellow, in several reads
    let cream = 0;
    for (let k = 0; k < 8; k++) { if ((await rw_still.evaluate(read_canvas, { box: cb, px: cb.x + 1, py: cb.y + 1 })).rgb !== rw_yellow) cream++; await rw_still.waitForTimeout(130); }
    console.log(name, 'less motion: reads not yellow', cream, 'of 8');
    save('rewrite-' + name + '-lessmotion', await rw_still.evaluate(read_canvas, { box: cb, px: cb.x + 1, py: cb.y + 1 }));
  }
  // the warned tile with no strike on either page: what differs there is the art, not the outline
  await ref_set(ref_move, {});
  await rw_move.evaluate((w) => window.__mbw.weather(w), {});
  await ref_move.waitForTimeout(500);
  const bare_a = await ref_move.evaluate(read_canvas, { box, px: box.x, py: box.y });
  const bare_b = await rw_move.evaluate(read_canvas, { box, px: box.x, py: box.y });
  let bare = 0;
  for (let i = 0; i < bare_a.box.length; i += 4) if (Math.max(Math.abs(bare_a.box[i] - bare_b.box[i]), Math.abs(bare_a.box[i + 1] - bare_b.box[i + 1]), Math.abs(bare_a.box[i + 2] - bare_b.box[i + 2])) > TOLERANCE) bare++;
  console.log('the warned tile with no strike: pixels differing', bare);
  save('reference-bare', bare_a);
  save('rewrite-bare', bare_b);
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); rewrite_server.close(); ref_server.close(); }
