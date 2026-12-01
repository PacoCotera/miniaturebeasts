// The Case's button on the page's pad, by touch (headless Chromium, a touch context): one tap opens the Case, the next shuts it, and the arrows of the pad move its brackets while it is open.
// usage: node parity/tap-4.mjs [page url]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const url = process.argv[2] || null;
const server = url ? null : await serve(join(dirname(fileURLToPath(import.meta.url)), '..'), 0);
const browser = await chromium.launch();
let failed = 0;
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, hasTouch: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const tap = async (key) => { await page.locator(`#pad [data-key="${key}"]`).tap(); await page.waitForTimeout(80); return look(); };
  const say = (what, ok) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
  say('the Case is shut at the start', !(await look()).case_open);
  say('a tap on the Case button opens it', !!(await tap('case')).case_open);
  const before = await look();
  await tap('down'); await tap('right');
  say('the pad moves its brackets and the world does not move', (await look()).x === before.x && (await look()).y === before.y);
  say('a second tap shuts it', !(await tap('case')).case_open);
  say('no page error', errors.length === 0);
} finally { await browser.close(); if (server) server.close(); }
process.exit(failed);
