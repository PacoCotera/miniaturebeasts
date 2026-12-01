// Stills of step 4 at 450 x 600: the rewrite's page (a local folder, or a URL with --url) or the reference's own page (--ref, the pinned commit of ref-unpack.sh) on the presses of a step 4 replay.
// The reference side has the recorder's fixture (record-ref-4.mjs): one place, the veil on, only the bushes and the slabs of its finds, no creatures or pods, the day pinned at the start of the morning.
// A still is named by its press: `8` after the 8th press, `8c` after the 8th press with the Case opened (and shut again afterwards). 0 is the start.
// usage: node parity/shoot-4.mjs <replay.json> <out-folder> <stills, comma separated> [--ref | --url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const is_ref = args.includes('--ref');
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const plain = args.filter((a, i) => a !== '--ref' && (url_at < 0 || (i !== url_at && i !== url_at + 1)));
const [replay_path, out_dir, stills_arg] = plain;
const stills = (stills_arg || '0').split(',');
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const PLACE = { 200: 'g7-40-52', 211: 'g7-35-53', 163: 'g7-35-50', 29: 'g7-45-41', 196: 'g7-36-52' };

mkdirSync(out_dir, { recursive: true });
const server = await serve(is_ref ? REF_TREE : root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: is_ref ? 600 : 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (is_ref) {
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
    await page.evaluate(async (start) => {
      const m = window.__mb, { DAY } = await import('/prototypes/exploration/src/data/words.mjs');
      m.S.day.spent = DAY.parts[0][1] + 1;
      const lay = m.curLay(); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b' || f.kind === 's'));
      m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
      m.S.exp.cargo.e = start.hold.e; m.S.exp.cargo.d = start.hold.d; m.S.exp.cargo.s = start.hold.s;
    }, doc.start);
    await page.waitForTimeout(400);
    const here = await page.evaluate(() => { const P = window.__mb.S.exp.patch; return { x: P.x, y: P.y }; });
    if (here.x !== doc.start.x || here.y !== doc.start.y) {   // the recorder started the explorer on another tile of the place, with the veil lifted round it
      await page.evaluate(async (start) => { const m = window.__mb, P = m.S.exp.patch; P.x = start.x; P.y = start.y; delete m.S.seen.tile[P.key]; delete m.S.seen.walked[m.curLay().cell]; m.advance('patch', { noise: 'act' }); }, doc.start);
      await page.waitForTimeout(300);
    }
  } else {
    const query = `?place=${PLACE[doc.cell]}&at=${doc.start.x},${doc.start.y}`;
    await page.goto((url || `http://127.0.0.1:${server.address().port}/src/index.html`) + query);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  }
  const shot = async (name) => {
    await page.waitForTimeout(250);
    const file = join(out_dir, `${is_ref ? 'reference' : 'rewrite'}-${name}.png`);
    if (is_ref) writeFileSync(file, Buffer.from((await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))).split(',')[1], 'base64'));
    else await page.locator('#screen').screenshot({ path: file });
  };
  const open_case = async () => {
    if (is_ref) {
      await page.evaluate(() => { const m = window.__mb; m.act('back'); m.S.ui.menuSel = m.menuItems().findIndex((q) => q.id === 'cargo'); m.act('confirm'); });
    } else await page.keyboard.press('i');
    await page.waitForTimeout(400);
  };
  const shut_case = async () => {
    if (is_ref) await page.evaluate(() => { const m = window.__mb; m.act('back'); m.act('back'); });
    else await page.keyboard.press('i');
    await page.waitForTimeout(300);
  };
  const take = async (n) => {
    for (const tag of stills) {
      if (tag === String(n)) await shot(String(n).padStart(3, '0'));
      if (tag === n + 'c') { await open_case(); await shot(String(n).padStart(3, '0') + 'c'); await shut_case(); }
    }
  };
  await take(0);
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    if (is_ref) { await page.evaluate((k) => window.__mb.act(k), s.key); await page.waitForTimeout(450); } else { await page.keyboard.press(KEY[s.key]); await page.waitForTimeout(60); }
    await take(i + 1);
  }
  console.log(`${replay_path}: stills ${stills.join(',')} of the ${is_ref ? 'reference' : 'rewrite'} written to ${out_dir}`);
  console.log('page errors: ' + JSON.stringify(errors));
} finally { await browser.close(); server.close(); }
