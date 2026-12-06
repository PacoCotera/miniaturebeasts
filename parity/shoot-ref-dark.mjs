// The reference game's own page at 450 x 800: the expedition set out, the Probe's last plate gone (S.exp.shield 0, then one keeping-still press so the page's advance takes it dark), the box's refusal after a Call, then End
// from the menu: the break's card. For the beside-it look of the rewrite's break card (parity/play-dark.mjs). The page is the pinned reference (ref-unpack.sh); the motion is off.
// usage: node parity/shoot-ref-dark.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out_dir = process.argv[2];
mkdirSync(out_dir, { recursive: true });
const server = await serve(REF_TREE, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html?seed=1`);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__mb.RT.artHold = false; });
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate(() => { window.__mb.startExpedition('weather', window.__mb.G.spawns[0]); });
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await page.waitForTimeout(500);
  const still = async (name) => {
    await page.waitForTimeout(250);
    const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out_dir, `reference-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  };
  const act = async (k) => { await page.evaluate((key) => window.__mb.act(key), k); await page.waitForTimeout(200); };
  await page.evaluate(() => { window.__mb.S.exp.shield = 0; });
  await act('wait');
  console.log('dark', await page.evaluate(() => !!window.__mb.S.exp.dark || (window.__mb.isDark && window.__mb.isDark())));
  await act('call');
  await still('refused');
  await act('back');
  await page.evaluate(() => { const m = window.__mb; m.S.ui.menuSel = m.menuItems().findIndex((q) => q.id === 'send'); });
  await act('confirm');
  await still('case-end');
  await act('confirm');
  await still('break-card');
  console.log('errors', errors.join(' | '));
} finally {
  await browser.close();
  server.close();
}
