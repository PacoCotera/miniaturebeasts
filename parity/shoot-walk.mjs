// The played test and the stills of the rewrite's walk, in headless Chromium: loads src/index.html, presses the replay's keys on the real page (the keyboard, as a player would),
// reads the game's numbers after every press and compares them with the reference's, and writes stills of the canvas at 450 x 600.
// usage: node parity/shoot-walk.mjs <replay.json> <out-folder> [still presses, comma separated]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [replay_path, out_dir, stills_arg] = process.argv.slice(2);
const stills = new Set((stills_arg || '0').split(',').map(Number));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
// the reference's reason words in the rewrite's codes: open 0, edge 1, line 2, rim 3, blocked 4
const code = (w) => (w === 'open' ? 0 : w === 'edge' ? 1 : w.startsWith('line') ? 2 : w === 'rim' ? 3 : 4);

mkdirSync(out_dir, { recursive: true });
const server = await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const still = async (n) => { await page.waitForTimeout(120); await page.locator('#screen').screenshot({ path: join(out_dir, `rewrite-${String(n).padStart(3, '0')}.png`) }); };
  let match = 0;
  const first = await look();
  if (first.x !== doc.start.x || first.y !== doc.start.y || first.facing !== doc.start.dir) throw new Error('the page starts at ' + first.x + ',' + first.y + ' facing ' + first.facing + ', the reference at ' + doc.start.x + ',' + doc.start.y + ' facing ' + doc.start.dir);
  if (stills.has(0)) await still(0);
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    await page.keyboard.press(KEY[s.key]);
    const r = await look();
    if (r.x === s.x && r.y === s.y && r.why === code(s.why)) match += 1;
    else console.error(`press ${i + 1} (${s.key}): reference (${s.x}, ${s.y}) ${s.why}; page (${r.x}, ${r.y}) reason ${r.why}`);
    if (stills.has(i + 1)) await still(i + 1);
  }
  console.log(`${replay_path}: ${match} of ${doc.steps.length} presses match the reference on the page`);
  console.log('page errors: ' + JSON.stringify(errors));
  process.exitCode = match === doc.steps.length && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); server.close(); }
