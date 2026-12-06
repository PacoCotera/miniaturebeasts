// Stills of the reference game's own page at 450 x 600 for the beside-it look at step 7: the field menu with End expedition on top, the Case from End expedition with the tally ("Brought home") and the seal's
// preview, the sealed screen, the menu after the end and the Case with the crate in its lid. The page is the pinned reference (ref-unpack.sh); the explorer stands in cell 196's place where the expedition began
// with the pod of the replay (parity/replays/end-s1-c196-journey-pod.json, its end.pre_pods) in the case, no creatures about, in the clear morning, the motion off (the tally stands settled).
// usage: node parity/shoot-ref-7.mjs <replay.json> <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [replay_path, out_dir] = process.argv.slice(2);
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
    await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, doc.start);
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(async (pods) => {
    const m = window.__mb, { DAY } = await import('/prototypes/exploration/src/data/words.mjs');
    m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null;
    m.S.day.spent = DAY.parts[0][1] + 1;
    m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
    for (const p of pods) m.S.exp.cargo.pods.push(p);
  }, doc.end.pre_pods);
  await page.waitForTimeout(800);
  const still = async (name) => {
    await page.waitForTimeout(250);
    const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out_dir, `reference-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  };
  const row = async (id) => { await page.evaluate((i) => { const m = window.__mb; m.S.ui.menuSel = m.menuItems().findIndex((q) => q.id === i); }, id); };
  const act = async (k) => { await page.evaluate((key) => window.__mb.act(key), k); await page.waitForTimeout(150); };
  await act('back');
  await still('menu');
  await row('send');
  await act('confirm');
  await still('case-end');
  await act('confirm');
  await still('sealed');
  await act('back');
  await row('cargo');
  await act('confirm');
  await still('case-crate');
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); server.close(); }
