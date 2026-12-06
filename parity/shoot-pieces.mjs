// Stills of the stone family's pieces, the reference beside the rewrite, 450 x 600: both pages stand in one place of seed 1 with every tile lifted, the explorer on the same tile, the pieces set to the same state;
// each state in the day and at night (the day's light spent to 560). Files: <out>/ref-<name>.png and rw-<name>.png.
// usage: node parity/shoot-pieces.mjs <out folder> [--only <name>] [--url <rewrite page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const out = args[0];
mkdirSync(out, { recursive: true });
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const STARTS = [29, 196, 72, 31, 316];   // seed 1's start cells in the order the start screen's cursor goes through them
const NIGHT = 560;

// A state: the cell, what the reference's pieces are set to (f.id -> state of S.cells[key][id]; S.exp.warm), what the rewrite's are (slots of its list), and the light spent.
// cell 72: two full cups (u0, u1), a stone holding a storm charge of 2 (k0), a strike mark (m0, off this screen). cell 31: two full cups, a plain stone (k0), a strike mark. `at` is the explorer's tile on both pages.
// The rewrite's list is the bush, the two cups, the stone, then the mark (slots 0 to 4), as it prints.
const STATES = [
  { name: 'charged-cups', cell: 72, at: [19, 5], ref: { cells: {} }, rw: {} },
  { name: 'plain-cups-mark-tufts', cell: 31, at: [14, 22], ref: { cells: {}, tuft: [[13, 22], [15, 21]] }, rw: { tuft: [[13, 22], [15, 21]] } },
  { name: 'warm-empty-cup-read-mark', cell: 31, at: [14, 22], ref: { warm: ['k0'], cells: { u0: { full: false }, m0: { read: 3 } } }, rw: { warm: [0], full: [[1, 0]], read: [[4, 3]] } },
];
const browser = await chromium.launch();
const wait = (p, ms) => p.waitForTimeout(ms);
const grab = async (page, file) => {
  const url = await page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return document.getElementById('screen').toDataURL('image/png'); });
  writeFileSync(join(out, file), Buffer.from(url.split(',')[1], 'base64'));
};

async function openRewrite(base, st) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const keys = [...Array(STARTS.indexOf(st.cell)).fill('ArrowRight'), 'Enter', 'Enter'];   // the start screen's cursor goes through the starts, then the map, then the set-out
  for (const k of keys) { await page.keyboard.press(k); await wait(page, 200); }
  await wait(page, 800);
  return page;
}

async function openReference(base, st, at) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  await page.goto(base);
  await wait(page, 1500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate((c) => { window.__mb.startExpedition('weather', c); }, st.cell);
    await wait(page, 1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(([s, p]) => {
    const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
    const P = m.S.exp.patch, lay = m.curLay();
    P.x = p.x; P.y = p.y; m.RT.ca = null;
    m.S.seen.tile[P.key] = Array.from({ length: lay.h }, () => (lay.w >= 31 ? -1 : (1 << lay.w) - 1));
    m.S.cells[P.key] = JSON.parse(JSON.stringify(s.cells));
    m.S.exp.warm = (s.warm || []).map((id) => P.key + ':' + id);
    m.curLive().tf.length = 0;
    (s.tuft || []).forEach((c, i) => m.curLive().tf.push({ x: c[0], y: c[1], id: 'tf' + i }));
  }, [st.ref, at]);
  await wait(page, 1500);
  return page;
}

const only = flag('--only');
const url = flag('--url');
const server = url ? null : await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
try {
  for (const st of STATES) {
    if (only && st.name !== only) continue;
    const rw = await openRewrite(url || `http://127.0.0.1:${server.address().port}/src/index.html`, st);
    const look = await rw.evaluate(() => { const l = window.__mbw.look(); return { x: l.x, y: l.y, cell: l.cell, phase: l.phase }; });
    console.log(st.name, 'rewrite stands', JSON.stringify(look));
    const ref = await openReference(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`, st, { x: st.at[0], y: st.at[1] });
    const list = await rw.evaluate((w) => window.__mbw.pieces(w), { lift: 1, calm: 1, at: st.at, ...st.rw });
    console.log(st.name, 'rewrite list [kind (3 stone, 4 cup, 5 mark), id, x, y]:', JSON.stringify(list));
    for (const [label, spent] of [['day', 0], ['night', NIGHT]]) {
      if (spent) {
        await ref.evaluate((v) => { window.__mb.S.day.spent = v; }, spent);
        await rw.evaluate((v) => window.__mbw.spend(v), spent);
      }
      await wait(rw, 600);
      await wait(ref, 600);
      await grab(ref, `ref-${st.name}-${label}.png`);
      await grab(rw, `rw-${st.name}-${label}.png`);
    }
    await rw.context().close();
    await ref.context().close();
  }
} finally { await browser.close(); if (server) server.close(); refServer.close(); }
