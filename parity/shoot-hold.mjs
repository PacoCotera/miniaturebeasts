// Stills of the long Call, the screen alone at 450 x 600: the same keys on the rewrite (a local folder, or --url for a deployed page: the before still is taken on the build live before the change) and on the
// reference (the pinned game, ref-unpack.sh, set out in cell 196 of seed 1): the walk, then Call held 700 ms. Files: <out>/<name>-walk.png and <name>-held.png, name = rewrite or reference (--name to rename).
// usage: node parity/shoot-hold.mjs <out folder> [--url <page url>] [--name <name>] [--only rewrite|reference]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const out = args[0];
const url = flag('--url');
const name = flag('--name');
const only = flag('--only');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEYS = flag('--keys') ? flag('--keys').split(',') : ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'c', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'c', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp'];
const GAP = Number(flag('--gap') || 0);   // ms between keys on both pages (default: 250 on the rewrite, 420 on the reference); a longer gap keeps the reference's step animation from dropping a press
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const wait = (page, ms) => page.waitForTimeout(ms);

async function shoot(page, file) {
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out, file), Buffer.from(data.split(',')[1], 'base64'));
}

// The held Call: down, wait past the hold time, the still, up.
async function hold(page, file) {
  await page.keyboard.down('c');
  await wait(page, 800);
  await wait(page, 300);
  await shoot(page, file);
  await page.keyboard.up('c');
  await wait(page, 300);
}

async function rewrite(base, label) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  for (const k of ['Enter', 'Enter', ...KEYS]) {
    await page.keyboard.press(k); await wait(page, GAP || 250);
    if (flag('--trace')) { const t = await page.evaluate(() => window.__mbw.look()); console.log(`rewrite ${k}: ${t.x},${t.y} why ${t.why} spent ${t.spent}`); }
  }
  const st = await page.evaluate(() => window.__mbw.look());
  console.log(`rewrite: tile ${st.x},${st.y} seen ${st.seen.map((r) => r.toString(16)).join(' ')} calls ${st.calls} spent ${st.spent}`);
  await shoot(page, `${label}-walk.png`);
  await hold(page, `${label}-held.png`);
}

async function reference(base, label) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  await page.goto(base);
  await wait(page, 1500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate(() => { window.__mb.startExpedition('weather', 196); });
    await wait(page, 1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await wait(page, 1200);
  for (const k of KEYS) {
    await page.keyboard.press(k); await wait(page, GAP || 420);
    if (flag('--trace')) { const t = await page.evaluate(() => { const m = window.__mb, P = m.S.exp.patch; return { x: P.x, y: P.y, spent: m.S.day.spent }; }); console.log(`reference ${k}: ${t.x},${t.y} spent ${t.spent}`); }
  }
  const st = await page.evaluate(() => { const m = window.__mb, P = m.S.exp.patch; return { x: P.x, y: P.y, rows: (m.S.seen.tile[P.key] || []).slice(), calls: m.S.exp.stats.calls || 0, spent: m.S.day.spent, next: [-17, -16, -15, -1, 1, 15, 16, 17].map((d) => [196 + d, (m.S.seen.tile[String(196 + d)] || []).filter((r) => r).length]).filter((q) => q[1]) }; });
  if (flag('--trace')) console.log('reference: neighbours with tiles lifted (cell, rows)', JSON.stringify(st.next));
  console.log(`reference: tile ${st.x},${st.y} seen ${st.rows.map((r) => r.toString(16)).join(' ')} calls ${st.calls} spent ${st.spent}`);
  await shoot(page, `${label}-walk.png`);
  await hold(page, `${label}-held.png`);
}

try {
  if (only !== 'reference') {
    const server = url ? null : await serve(root, 0);
    await rewrite(url || `http://127.0.0.1:${server.address().port}/src/index.html`, name || 'rewrite');
    if (server) server.close();
  }
  if (only !== 'rewrite') {
    const refServer = await serve(REF_TREE, 0);
    await reference(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`, name || 'reference');
    refServer.close();
  }
} finally { await browser.close(); }
