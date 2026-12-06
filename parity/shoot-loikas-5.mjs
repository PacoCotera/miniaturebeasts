// Stills of a place with its wild Loikas, the reference beside the rewrite, at 450 x 600, for the presses of a step 5 replay: both pages stand in the same place on the same day (seed 1), press the replay's keys, and
// take a still at each given press. The reference's fixture is record-ref-5's: only the cell's wild Loikas and the bushes, set before the place is entered. Both pages are played by their keys, so each Loika has
// walked her routine to where the part of day has her.
// usage: node parity/shoot-loikas-5.mjs <replay.json> <out-folder> <presses, comma separated> [--url <rewrite page url>] [--side ref|new|both]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const side = flag('--side') || 'both';
const plain = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [replay_path, out_dir, presses_arg] = plain;
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const stills = new Set(presses_arg.split(',').map(Number));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const last = Math.max(...stills);
const light = flag('--light') ? Number(flag('--light')) : -1;   // pass the day's light on to this count just before each still, on both pages, so dusk and night can be looked at beside each other with the Loikas where they stand

mkdirSync(out_dir, { recursive: true });
const browser = await chromium.launch();
const name = (who, n) => join(out_dir, `${who}-${String(n).padStart(3, '0')}.png`);

async function shoot_reference() {
  const server = await serve(REF_TREE, 0);
  try {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html?seed=${doc.seed}`);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__mb.RT.artHold = false; });
    for (let tries = 0; tries < 40; tries++) {
      await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, doc.cell);
      await page.waitForTimeout(1500);
      if (await page.evaluate(() => !!window.__mb.S.exp)) break;
    }
    await page.evaluate((cell) => {
      const m = window.__mb, lay = m.layout(String(cell));
      m.S.exp.storm = null; m.S.exp.hadStorm = false;
      lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b'));
      m.S.pods.length = 0;
      m.S.cr.splice(0, m.S.cr.length, ...m.S.cr.filter((w) => w.c === cell && w.sp === 0));
      m.indexCreatures();
      m.S.day.spent = 0;
      m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null;
    }, doc.cell);
    await page.waitForTimeout(800);
    console.log('reference stands at ' + JSON.stringify(await page.evaluate(() => { const P = window.__mb.S.exp.patch; return { x: P.x, y: P.y, spent: window.__mb.S.day.spent }; })));
    for (let i = 0; i < last; i++) {
      await page.evaluate((k) => window.__mb.act(k), doc.keys[i]);
      if (stills.has(i + 1)) {
        if (light >= 0) await page.evaluate((v) => { window.__mb.S.day.spent = v; }, light);
        await page.evaluate(() => { window.__mb.FX.card = null; });   // the dusk, night and dawn cards are step 11's screens: the view under one is what is compared
        await page.waitForTimeout(700);
        const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
        writeFileSync(name('reference', i + 1), Buffer.from(data.split(',')[1], 'base64'));
        console.log('reference press ' + (i + 1) + ': ' + JSON.stringify(await page.evaluate(() => { const m = window.__mb, P = m.S.exp.patch; return { pawn: [P.x, P.y], spent: m.S.day.spent, cr: m.curLive().cr.map((c) => [c.id, c.x, c.y, c.st]) }; })));
      }
    }
    console.log('reference page errors: ' + JSON.stringify(errors));
  } finally { server.close(); }
}

async function shoot_rewrite() {
  const server = url ? null : await serve(root, 0);
  try {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    const look = () => page.evaluate(() => window.__mbw.look());
    for (let tries = 0; tries < 4 && (await look()).phase !== 2; tries++) await page.keyboard.press(KEY.confirm);
    const at = await look();
    console.log('rewrite stands at ' + JSON.stringify({ x: at.x, y: at.y, spent: at.spent, phase: at.phase, cell: at.cell }));
    // The Loikas are stood where the recording of the reference has them before each press (the pawn's path is then the reference's: she is where it has her when he steps), and again for the still.
    // This compares how she is drawn; where she stands is the replays' parity (check-core-5.mjs).
    const stand = (cr) => page.evaluate((list) => window.__mbw.stand(list), cr.map((c) => [c.id, c.x, c.y, c.face]));
    for (let i = 0; i < last; i++) {
      await stand(i === 0 ? doc.start.cr : doc.steps[i - 1].cr);
      await page.keyboard.press(KEY[doc.keys[i]]);
      if (stills.has(i + 1)) {
        await stand(doc.steps[i].cr);
        if (light >= 0) await page.evaluate((v) => { const o = window.__mbw.look(); if (v > o.spent) window.__mbw.spend(v - o.spent); }, light);
        await page.waitForTimeout(250);
        await page.locator('#screen').screenshot({ path: name('rewrite', i + 1) });
        console.log('rewrite press ' + (i + 1) + ': ' + JSON.stringify(await page.evaluate(() => { const o = window.__mbw.look(); return { pawn: [o.x, o.y], spent: o.spent, cr: o.cr }; })));
      }
    }
    console.log('rewrite page errors: ' + JSON.stringify(errors));
  } finally { if (server) server.close(); }
}

try {
  if (side !== 'new') await shoot_reference();
  if (side !== 'ref') await shoot_rewrite();
} finally { await browser.close(); }
