// The played test of the stone's block on the deployed page: new game on seed 1, set out on cell 196, then walk with the arrow keys to the charged stone at (5,10) and press into it from each of its four sides,
// reading the page's own look() after every key (tile, reason, message). Stills of the screen after each press into the stone.
// usage: node parity/play-live-stone.mjs <out folder> <page url>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [out, url] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
await page.addInitScript(() => { Math.random = () => 0; });
await page.goto(url);
await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
const look = () => page.evaluate(() => window.__mbw.look());
const keys = [];   // every key pressed, so the same keys can be pressed on the live page (STONE_KEYS)
const press = async (k) => { keys.push(k); await page.keyboard.press(k); await page.waitForTimeout(260); };
const shoot = async (name) => {
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
};
let rights = 0;
if (process.env.HOOK === '1') {   // the local test page only: count the start choices to the cell 196
  while ((await look()).cursor !== 196 && rights < 8) { await press('ArrowRight'); rights += 1; }
  console.log('ArrowRight presses to the cursor on 196:', rights, 'cursor', (await look()).cursor);
}
await press('Enter');
await press('Enter');
await page.waitForTimeout(800);
const first = await look();
console.log('after set-out', JSON.stringify(first).slice(0, 600));
const TX = 5;
const TY = 10;
// A walk to a tile with the arrow keys, choosing each press from where the page says he stands: first the column, then the row, round the obstacles by trying the other axis when a press does not move him.
async function walk_to(x, y) {
  for (let n = 0; n < 80; n++) {
    const s = await look();
    if (s.x === x && s.y === y) return true;
    const order = [];
    if (s.y !== y) order.push(s.y > y ? 'ArrowUp' : 'ArrowDown');
    if (s.x !== x) order.push(s.x > x ? 'ArrowLeft' : 'ArrowRight');
    if (Math.abs(s.x - x) > Math.abs(s.y - y)) order.reverse();
    let moved = false;
    for (const k of order) {
      await press(k);
      const t = await look();
      if (t.x !== s.x || t.y !== s.y) { moved = true; break; }
    }
    if (!moved) { await press(n % 2 ? 'ArrowDown' : 'ArrowUp'); }
  }
  return false;
}
for (const [side, sx, sy, key] of [['right', TX + 1, TY, 'ArrowLeft'], ['above', TX, TY - 1, 'ArrowDown'], ['left', TX - 1, TY, 'ArrowRight'], ['below', TX, TY + 1, 'ArrowUp']]) {
  const ok = await walk_to(sx, sy);
  const before = await look();
  keys.push('SHOOT-' + side);
  await press(key);
  keys.push('SHOOT-after-' + side);
  const after = await look();
  console.log(side, 'reached', ok, 'before', before.x, before.y, 'after', after.x, after.y, 'moved', before.x !== after.x || before.y !== after.y, 'look', JSON.stringify({ why: after.why, msg: after.msg, message: after.message, spent: after.spent }));
  await shoot(side);
}
console.log('KEYS ' + JSON.stringify(keys));
await browser.close();
