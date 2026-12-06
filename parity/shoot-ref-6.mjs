// Stills of step 6 from the reference's own page (pinned commit of ref-unpack.sh) at 450 x 600, on the keys of a played test of the rewrite (parity/play-6.mjs writes keys.json beside its stills): the reference stands in the same
// place at the same start (seed 1, cell 196, dawn), is pressed with the same keys through its own act(), and is shot at the same presses, named as the rewrite's stills are (reference-<name>.png).
// The place keeps its bushes and the six Loikas of the cell; the realm's list is whole (names are the realm's) and the others are out of the place. The dusk, night and dawn cards, which pass on a press, are passed without one.
// usage: node parity/shoot-ref-6.mjs <keys.json> <out-folder>      PW_DIR names the folder with node_modules/playwright; REF_TREE the unpacked reference
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [keys_path, out_dir] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(keys_path, 'utf8'));
mkdirSync(out_dir, { recursive: true });
const server = await serve(REF_TREE, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html?seed=1`);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__mb.RT.artHold = false; });
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, doc.cell);
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; });
  await page.waitForTimeout(800);
  await page.evaluate((cell) => {
    const m = window.__mb, lay = m.curLay();
    lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b'));
    m.S.pods.length = 0;
    for (const w of m.S.cr) if (w.c !== cell) w.cv = 1;
    m.indexCreatures();
    m.S.day.spent = 0;
  }, doc.cell);
  await page.waitForTimeout(400);
  const names = Object.entries(doc.marks).map(([name, n]) => [n, name]);
  const shot = async (name) => {
    await page.waitForTimeout(250);
    writeFileSync(join(out_dir, `reference-${name}.png`), Buffer.from((await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))).split(',')[1], 'base64'));
  };
  for (let i = 0; i <= doc.keys.length; i++) {
    if (i > 0) {
      await page.evaluate((k) => { const m = window.__mb; m.FX.card = null; m.act(k); m.FX.card = null; }, doc.keys[i - 1]);
      await page.waitForTimeout(450);
    }
    for (const [n, name] of names) if (n === i) await shot(name);
  }
  console.log(`stills of the reference on ${doc.keys.length} keys: ${names.map((q) => q[1]).join(', ')}`);
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); server.close(); }
