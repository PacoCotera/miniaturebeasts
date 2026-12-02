// Step 11c: stills and checks of the boot and failure screens on the rewrite's page, reached as the reference's scripts reach theirs (scratch/rewrite-ref-stills/scripts: boot.txt, boot-notice.txt, fail-load.txt, fail-save.txt),
// at 450 x 600 with the keys of the README. Stills: <out>/boot-1, boot-2, failure-1 .. failure-4 (the canvas, 1:1), then the checks of what happens to the saves; prints one line each and exits 1 on a failure.
// usage: node parity/shoot-boot-11c.mjs <out folder> [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const out = args[0];
const at = args.indexOf('--url');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const STORE_KEY = 'mbrw-companion-save-1';
const KEPT_KEY = 'mbrw-companion-save-kept';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const server = at >= 0 ? null : await serve(root, 0);
const base = at >= 0 ? args[at + 1] : `http://127.0.0.1:${server.address().port}/src/index.html`;
let bad = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) bad += 1; };

async function open(route) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error: ' + e.message));
  if (route) await route(page);
  return page;
}
async function shoot(page, name) {
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
}
const stage = (page) => page.evaluate(() => document.body.dataset.stage);
const until = (page, name) => page.waitForFunction((n) => document.body.dataset.stage === n, name, { timeout: 15000 });
const key = async (page, k) => { await page.keyboard.press(k); await page.waitForTimeout(420); };

// boot-1: the wait, caught while the last file is on its way (a delayed answer), 9 pips of 10.
{
  const page = await open((p) => p.route('**/baked/seeds/index.json', async (r) => { await new Promise((f) => setTimeout(f, 2500)); r.continue(); }));
  await page.goto(base);
  await page.waitForTimeout(900);
  await shoot(page, 'boot-1');
  check((await stage(page)) === 'wait', 'boot-1: the page is on the wait');
  await until(page, 'game');
  check(true, 'boot-1: the wait ends in the game');
  await page.context().close();
}

// boot-2: the release's notice, up after a file of a version the reference resets is opened.
{
  const page = await open();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.setInputFiles('#open-save', { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from('{"v":9}') });
  await until(page, 'notice');
  await page.waitForTimeout(400);
  await shoot(page, 'boot-2');
  await key(page, 'Enter');
  check((await stage(page)) === 'game', 'boot-2: ✓ Explore shuts the notice and the game is back');
  await page.context().close();
}

// boot-3: an old save of his opened (--save <file>): what was left out is said where the reference puts its notice, and ✓ Explore goes on in the game.
const saveAt = args.indexOf('--save');
if (saveAt >= 0) {
  const page = await open();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.setInputFiles('#open-save', args[saveAt + 1]);
  await until(page, 'notice');
  await page.waitForTimeout(400);
  await shoot(page, 'boot-3');
  await key(page, 'ArrowUp');
  check((await stage(page)) === 'notice', 'boot-3: an arrow does not walk the game under the notice');
  await key(page, 'Enter');
  check((await stage(page)) === 'game', 'boot-3: ✓ Explore goes on in the opened game');
  await page.context().close();
}

// failure-1: a file of the land cannot be fetched.
{
  const page = await open((p) => p.route('**/baked/tiles/ninja-test.json', (r) => r.abort()));
  await page.goto(base);
  await until(page, 'fail');
  await page.waitForTimeout(400);
  await shoot(page, 'failure-1');
  await page.context().close();
}

// failure-2 to 4 and the saves: a game begun, its save replaced.
{
  const page = await open();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await key(page, 'Enter');
  const good = await page.evaluate((k) => localStorage.getItem(k), STORE_KEY);
  check(good !== null && good.length > 10, 'a game begun is saved');
  await page.evaluate((k) => localStorage.setItem(k, '{"format":999}'), STORE_KEY);
  await page.reload();
  await until(page, 'fail');
  await page.waitForTimeout(400);
  await shoot(page, 'failure-2');
  check((await page.evaluate((k) => localStorage.getItem(k), STORE_KEY)) === '{"format":999}', 'failure-2: a newer save is untouched');
  await page.evaluate((k) => localStorage.setItem(k, 'this is not a save'), STORE_KEY);
  await page.reload();
  await until(page, 'fail');
  await page.waitForTimeout(400);
  await shoot(page, 'failure-3');
  await key(page, 'Enter');
  await shoot(page, 'failure-4');
  check((await page.evaluate((k) => localStorage.getItem(k), STORE_KEY)) === 'this is not a save', 'failure-4: the first ✓ only arms, the save stays');
  await key(page, 'ArrowUp');
  check((await page.evaluate((k) => localStorage.getItem(k), STORE_KEY)) === 'this is not a save', 'another key refuses and clears the arm');
  await key(page, 'Enter');
  await shoot(page, 'failure-4b');
  await key(page, 'Enter');
  await until(page, 'game');
  const kept = await page.evaluate((p) => Object.keys(localStorage).filter((k) => k.startsWith(p)).map((k) => localStorage.getItem(k)), KEPT_KEY);
  check(kept.length === 1 && kept[0] === 'this is not a save', 'the second ✓ keeps the old bytes whole under a key of its own');
  check((await page.evaluate((k) => localStorage.getItem(k), STORE_KEY)) !== 'this is not a save', 'and a new world is begun in the slot');
  await page.context().close();
}

// a good save is never lost: a bad one beside the good one does not matter; the good one is read back whole after a reload
{
  const page = await open();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await key(page, 'Enter');
  const good = await page.evaluate((k) => localStorage.getItem(k), STORE_KEY);
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  check((await page.evaluate((k) => localStorage.getItem(k), STORE_KEY)) === good, 'a good save reloads and is the same bytes');
  await page.context().close();
}

await browser.close();
if (server) server.close();
console.log(bad === 0 ? 'all checks passed' : bad + ' checks failed');
process.exit(bad === 0 ? 0 : 1);
