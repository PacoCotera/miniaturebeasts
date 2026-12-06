// Plays step 1c on the page's own pad by touch taps (the Call and ✓ buttons too), from a fresh load: walk up, Call, walk to the bush, pick the fruit. Checks where it ended and what is in the hand.
// usage: node parity/tap-1c.mjs [page url]      (no URL: serves this repo)      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url_arg = process.argv[2] || null;
const route = [...Array(7).fill('up'), 'call', ...Array(5).fill('up'), 'left', 'left', 'up', 'confirm'];

const server = url_arg ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, hasTouch: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url_arg || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  for (const key of route) await page.locator(`#pad [data-key="${key}"]`).tap();
  const r = await page.evaluate(() => window.__mbw.look());
  const ok = r.x === 10 && r.y === 12 && r.carry === 1 && r.calls === 1 && r.bare[0] === 1;
  console.log(`taps: ended at (${r.x}, ${r.y}), carry ${r.carry}, calls ${r.calls}, bush bare ${r.bare[0]}: ${ok ? 'as the replay' : 'NOT as the replay'}`);
  console.log('page errors: ' + JSON.stringify(errors));
  process.exitCode = ok && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); }
