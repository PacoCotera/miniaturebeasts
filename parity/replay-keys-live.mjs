// Presses a recorded list of keys on a page (parity/play-live-stone.mjs prints it as "KEYS [...]") and takes a still of the screen at each "SHOOT-<name>" mark. The live page has no look(), so the keys found on the local
// test page are the played test there.
// usage: node parity/replay-keys-live.mjs <keys file> <out folder> <page url>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [file, out, url] = process.argv.slice(2);
const keys = JSON.parse(readFileSync(file, 'utf8').replace(/^KEYS /, ''));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
await page.addInitScript(() => { Math.random = () => 0; });
await page.goto(url);
await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
for (const k of keys) {
  if (k.startsWith('SHOOT-')) {
    await page.waitForTimeout(300);
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out, k.slice(6) + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    continue;
  }
  await page.keyboard.press(k);
  await page.waitForTimeout(260);
}
await browser.close();
