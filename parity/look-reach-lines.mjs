// Played check of the map screens' standing line (rewrite-screens-map-lines-1), on the real page: the start map says nothing in the box, the reach view
// says "Press ✓ to go into this place" (MSG_TEACH_GO) on the first walk, and the line is gone once he is in the place.
// usage: node parity/look-reach-lines.mjs        PW_DIR names playwright's folder. Exits 1 on a wrong answer.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { MSG_NONE, MSG_TEACH_GO } from '../src/data/codes.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../src/data/expedition.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));

let wrong = 0;
function check(what, got, want) {
  const ok = got === want;
  if (!ok) wrong += 1;
  console.log((ok ? 'ok    ' : 'WRONG ') + what + ': ' + got + (ok ? '' : ' (want ' + want + ')'));
}

const server = await serve(ROOT, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript(() => { Math.random = () => 0.0; });
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  let s = await look();
  check('the first screen is the start map', s.phase, PHASE_START);
  check('the start map holds no standing line', s.msg, MSG_NONE);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  s = await look();
  check('✓ sets out onto the reach view', s.phase, PHASE_MAP);
  check('the reach view says how to go in', s.msg, MSG_TEACH_GO);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  s = await look();
  check('✓ goes into the place', s.phase, PHASE_PLACE);
  check('the place does not say it', s.msg === MSG_TEACH_GO, false);
} finally {
  await browser.close();
  server.close();
}
process.exit(wrong === 0 ? 0 : 1);
