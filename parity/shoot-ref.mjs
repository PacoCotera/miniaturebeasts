// Stills of the reference game's own page in headless Chromium at 450 x 600, at the same presses of the same replay as shoot-walk.mjs, for the beside-it look.
// The page is the pinned reference (ref-unpack.sh); it is made plain as the replay was recorded: no finds, pods or creatures, and the survey veil lifted over the place.
// usage: node parity/shoot-ref.mjs <replay.json> <out-folder> [still presses, comma separated]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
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
  // the same start the recording made: an expedition from the replay's place, a calm sky, and the explorer in the place
  await page.evaluate(() => { window.__mb.RT.artHold = false; });   // the page's wait screen is for a player; the tile set and the walk art are in (PL.ready, ART48.ready)
  for (let tries = 0; tries < 40; tries++) {   // the page makes the realm's places first: the start is refused until they are in
    await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, doc.cell);
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; });
  await page.waitForTimeout(800);
  const here = () => page.evaluate(() => { const P = window.__mb.S.exp.patch; return { key: P.key, x: P.x, y: P.y }; });
  // The day's light is step 2's: the page darkens as light is spent. The stills pin the clock at the start of the morning (clear light), so tones compare; no press reads it.
  const plain = (cell, x, y) => page.evaluate(async ([cell, x, y]) => {
    const m = window.__mb, { liftAll } = await import('/prototypes/exploration/src/logic/seen.mjs'), { DAY } = await import('/prototypes/exploration/src/data/words.mjs');
    m.S.day.spent = DAY.parts[0][1] + 1;
    if (cell != null) { m.S.exp.pos = cell; m.enterPatch(); m.S.exp.patch.x = x; m.S.exp.patch.y = y; }
    const lay = m.curLay(); lay.feats.length = 0; m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
    if (m.RT.view && m.endView) m.endView();
    liftAll(m.S.seen, lay);
  }, [cell, x, y]);
  let at = await here();
  if (Number(at.key) !== doc.cell) throw new Error('the reference page stands in place ' + at.key + ', not ' + doc.cell);
  await plain(null);
  if (at.x !== doc.start.x || at.y !== doc.start.y) throw new Error('the reference page starts at ' + at.x + ',' + at.y);
  // the game's own canvas at its own 450 x 600 pixels (the page frames it in a device shell, scaled), not a picture of the shell
  const still = async (n) => {
    await page.waitForTimeout(150);
    const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out_dir, `reference-${String(n).padStart(3, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
  };
  if (stills.has(0)) await still(0);
  let agree = 0;
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i], before = at;
    await page.evaluate((k) => window.__mb.act(k), s.key);
    await page.waitForTimeout(60);
    at = await here();
    if (at.key !== before.key) { await plain(Number(before.key), before.x, before.y); at = await here(); }
    else await plain(null);
    if (at.x === s.x && at.y === s.y) agree += 1;
    if (stills.has(i + 1)) await still(i + 1);
  }
  console.log(`${replay_path}: the reference page in Chromium agrees with the recording on ${agree} of ${doc.steps.length} presses`);
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); server.close(); }
