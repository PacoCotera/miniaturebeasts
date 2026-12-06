// The played test of the Dock key's own key, Shift+D, on the real page in headless Chromium (the Station beside it, served by tools/serve-pair.mjs): as the live page's, it docks or lifts from either device in view,
// and does nothing while a dialog is open. Also the "⇧D" hint at the right of the Dock key: shown on a mouse screen, gone on a touch screen.
//   1. the way of parity/replays/end-s1-c196-journey-pod.json: a crate aboard, the Dock key lit;
//   2. Shift+D on the Companion docks it (the page turns to the Station);
//   3. Shift+D with the Station in view (its frame has the keyboard) lifts it (the Companion is back);
//   4. Shift+D with Options open does nothing; with a plain D (no Shift) nothing happens;
//   5. the hint: "⇧D" is on the key at 412 wide, and not on a touch screen.
// usage: node parity/play-dock-key.mjs      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servePair } from '../tools/serve-pair.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const journey = JSON.parse(readFileSync(join(root, 'parity/replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;
const pair = await servePair({ rewrite: root, station: join(root, '.scratch/station-stage/station-ref'), portA: 0, portB: 0, harness: false });
const browser = await chromium.launch();
let failed = 0;
const say = (what, ok, detail) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };

async function open(options) {
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: 'reduce', ...options })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pair.rewriteOrigin + '/src/index.html');
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  return { page, errors };
}
const look = (page) => page.evaluate(() => window.__mbw.look());
async function press(page, key) {
  await page.keyboard.press(key);
  await page.waitForTimeout(40);
}

{
  const { page, errors } = await open({});
  say('5. the "⇧D" hint is on the quiet key (a mouse screen)', await page.locator('#dock-hint').isVisible());
  await press(page, 'Enter');
  for (const k of journey) await press(page, KEY[k]);
  await press(page, 'm');
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');   // her page (a named Loika is in sight), the Map, End expedition
  await press(page, 'Enter');
  await page.evaluate(() => window.__mbw.tally(-1));
  await press(page, 'Enter');
  if ((await look(page)).phase !== 3) await press(page, 'Enter');
  say('1. a crate aboard: the Dock key is lit', (await page.locator('#dock-key').getAttribute('class')).includes('lit'));
  await press(page, 'd');
  say('4. a plain D does nothing', (await look(page)).seated === 0);
  await page.keyboard.press('Shift+D');
  await page.waitForTimeout(300);
  say('2. Shift+D on the Companion docks it', (await look(page)).seated === 1);
  say('2. the page turns to the Station', await page.locator('#station-view').isVisible());
  await page.waitForFunction(() => window.__mbw.look().dock_seen >= 1, null, { timeout: 20000 }).catch(() => {});
  await page.locator('#st-frame').focus();
  await page.keyboard.press('Shift+D');
  await page.waitForTimeout(500);
  const r = await look(page);
  say('3. Shift+D with the Station in view lifts it', r.seated === 0 && await page.locator('#companion-view').isVisible(), `(seated ${r.seated})`);
  await page.click('#options-btn');
  await page.keyboard.press('Shift+D');
  await page.waitForTimeout(300);
  say('4. Shift+D with Options open does nothing', (await look(page)).seated === 0);
  say('no page error', errors.length === 0, errors.join(' | '));
  await page.context().close();
}
{
  const { page } = await open({ hasTouch: true, isMobile: true });
  say('5. on a touch screen the "⇧D" hint is not on the key', !(await page.locator('#dock-hint').isVisible()));
  await page.context().close();
}
await browser.close();
pair.close();
process.exit(failed);
