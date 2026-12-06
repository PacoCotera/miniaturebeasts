// The played tap test: the first presses of a replay made on the page's own on-screen pad (the four buttons below the frame), as a finger would, checked against the reference.
// usage: node parity/tap-walk.mjs <replay.json> [presses]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [replay_path, count_arg] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const count = Math.min(Number(count_arg || 30), doc.steps.length);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const server = await serve(root, 0);
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 450, height: 800 }, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  let match = 0;
  for (let i = 0; i < count; i++) {
    const s = doc.steps[i];
    await page.locator(`#pad [data-key="${s.key}"]`).tap();
    const r = await page.evaluate(() => window.__mbw.look());
    if (r.x === s.x && r.y === s.y) match += 1;
    else console.error(`tap ${i + 1} (${s.key}): reference (${s.x}, ${s.y}); page (${r.x}, ${r.y})`);
  }
  console.log(`${replay_path}: ${match} of ${count} taps on the pad end where the reference did`);
  console.log('page errors: ' + JSON.stringify(errors));
  process.exitCode = match === count && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); server.close(); }
