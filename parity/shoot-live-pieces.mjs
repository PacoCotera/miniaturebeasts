// Walks the deployed page (no test hook) from a start of seed 1 toward its stones and cups with the arrow keys and takes a still of the screen after each group of presses.
// usage: node parity/shoot-live-pieces.mjs <out folder> <page url> <start index 0..4> <keys, comma separated> [<keys> ...]      each later group of keys is one more still      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [out, url, start, ...groups] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
await page.addInitScript(() => { Math.random = () => 0; });   // the first seed of the list (seed 1), as the stills of the reference use
await page.goto(url);
await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(260); };
for (let i = 0; i < Number(start); i++) await press('ArrowRight');
await press('Enter');
await press('Enter');
await page.waitForTimeout(800);
let n = 0;
for (const g of groups) {
  for (const k of g.split(',')) {
    const [key, times] = k.split('*');
    for (let i = 0; i < Number(times || 1); i++) await press(key);
  }
  await page.waitForTimeout(500);
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out, `live-${n}.png`), Buffer.from(data.split(',')[1], 'base64'));
  n += 1;
}
await browser.close();
