// Stills of the reference game's own page (pinned commit, ref-unpack.sh) in headless Chromium at 450 x 600, on the presses of a step 1c replay, for the beside-it look.
// The same fixture as record-ref-1c.mjs: one place, the veil on, only the bush of the place's finds, no creatures or pods, the day pinned at the start of the morning.
// usage: node parity/shoot-ref-1c.mjs <replay.json> <out-folder> [still presses, comma separated]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [replay_path, out_dir, stills_arg] = process.argv.slice(2);
const stills = new Set((stills_arg || '0').split(',').map(Number));
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));

mkdirSync(out_dir, { recursive: true });
const server = await serve(REF_TREE, 0);
const browser = await chromium.launch();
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
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; });
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const m = window.__mb, { DAY } = await import('/prototypes/exploration/src/data/words.mjs');
    m.S.day.spent = DAY.parts[0][1] + 1;
    const lay = m.curLay(); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b'));
    m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
  });
  await page.waitForTimeout(400);
  const still = async (n) => {
    await page.waitForTimeout(250);
    const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out_dir, `reference-${String(n).padStart(3, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
  };
  const at = () => page.evaluate(() => { const P = window.__mb.S.exp.patch; return { x: P.x, y: P.y }; });
  const first = await at();
  if (first.x !== doc.start.x || first.y !== doc.start.y) throw new Error('the reference page starts at ' + first.x + ',' + first.y);
  if (stills.has(0)) await still(0);
  let agree = 0;
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    await page.evaluate((k) => window.__mb.act(k), s.key);
    await page.waitForTimeout(450);
    const p = await at();
    if (p.x === s.x && p.y === s.y) agree += 1;
    if (stills.has(i + 1)) await still(i + 1);
  }
  console.log(`${replay_path}: the reference page in Chromium agrees with the recording on ${agree} of ${doc.steps.length} presses`);
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); server.close(); }
