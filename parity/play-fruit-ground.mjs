// The played test of fruit on the ground (rewrite-fruit-ground-1), in headless Chromium on the real page (a local folder, or a URL with --url; the test hooks exist only on the local one): a new game, walk till a bush
// with fruit stands in front, pick it, put it down on open ground, step away and back, pick it up from the ground, put it down again, reload the page and pick it up from the ground of the saved game.
// usage: node parity/play-fruit-ground.mjs [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_PICK = 1, CHECK_PUT_DOWN = 20;
const ARROWS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const OPP = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
let bad = 0;
const say = (what, want, got) => { if (JSON.stringify(want) !== JSON.stringify(got)) { bad += 1; console.error(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); } else console.log(`ok ${what}`); };
if (stills) mkdirSync(stills, { recursive: true });

const server = await serve(root, 0);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 450, height: 800 } });
const errors = [];

async function open() {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  return page;
}
const look = (page) => page.evaluate(() => window.__mbw.look());
const key = async (page, k) => { await page.keyboard.press(k); await page.waitForTimeout(260); };
const shot = async (page, name) => { if (stills) await page.screenshot({ path: join(stills, name + '.png') }); };

let page = await open();
for (const k of ['Enter', 'Enter', 'ArrowUp', 'ArrowUp', 'ArrowUp']) await key(page, k);
let st = await look(page);
let n = 0;
while (st.check !== CHECK_PICK && n < 900) { await key(page, ARROWS[Math.floor(Math.random() * 4)]); st = await look(page); n += 1; }
say('a bush with fruit stands in front', CHECK_PICK, st.check);
await shot(page, '1-bush');
await key(page, 'Enter');
st = await look(page);
say('the fruit is in the hand', 1, st.carry);

let dir = null;
for (const k of ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp']) {   // a step that leaves open ground in front, the ones the tree does not cover first
  await key(page, k);
  st = await look(page);
  if (st.check === CHECK_PUT_DOWN) { dir = k; break; }
}
say('open ground in front with fruit in the hand: Put down the fruit', CHECK_PUT_DOWN, st.check);
const at = [st.x, st.y];
await shot(page, '2-before-put-down');
await key(page, 'Enter');
st = await look(page);
say('the hand is empty after the put-down', 0, st.carry);
say('he has not moved', at, [st.x, st.y]);
await shot(page, '3-fruit-on-the-ground');
await key(page, OPP[dir]);
await key(page, OPP[dir]);
await key(page, dir);
await key(page, dir);
st = await look(page);
say('back on the tile, facing the fruit: Pick up the fruit', [at, CHECK_PICK], [[st.x, st.y], st.check]);
await shot(page, '4-stepped-away-and-back');
await key(page, 'Enter');
st = await look(page);
say('picked up from the ground', 1, st.carry);
await key(page, 'Enter');
st = await look(page);
say('put down again', 0, st.carry);
await page.waitForTimeout(1500);
await page.close();
page = await open();
st = await look(page);
say('after the reload the game is on the same tile', at, [st.x, st.y]);
await shot(page, '5-after-reload');
if (st.facing !== undefined) say('after the reload the fruit lies in front: Pick up the fruit', CHECK_PICK, st.check);
await key(page, 'Enter');
st = await look(page);
say('picked up after the reload', 1, st.carry);
await shot(page, '6-picked-up-after-reload');
say('no page errors', [], errors);
await browser.close();
server.close();
console.log(bad ? `${bad} wrong` : 'all as wanted');
process.exit(bad ? 1 : 0);
