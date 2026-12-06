// The cost of a frame while the pawn walks, on the real clock: the time of each frame callback (the page's whole on_frame: the fx draw, LVGL's refresh, the canvas copy) while an arrow is held for 3 s,
// and while he stands. Counts the callbacks that drew (took over 0.3 ms) per second. Run on a tree with the 33 ms refresh and on one with 16 ms to see what 60 fps costs. Headless Chromium on this
// machine's CPU, so the numbers compare the two builds; the device's own cost is a multiple (the wasm here is not the P4's core).
// usage: node parity/frame-cost.mjs <tree folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const tree = process.argv[2];
const server = await serve(tree, 0);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
await page.addInitScript(() => {
  Math.random = () => 0;
  window.__ft = [];
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((now) => { const a = performance.now(); cb(now); window.__ft.push([now, performance.now() - a]); });
});
await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
for (const k of ['Enter', 'Enter']) { await page.keyboard.press(k); await page.waitForTimeout(300); }
const stat = async (label, ms, act) => {
  await page.evaluate(() => { window.__ft.length = 0; });
  await act();
  await page.waitForTimeout(ms);
  const ft = await page.evaluate(() => window.__ft.slice());
  const drew = ft.filter((f) => f[1] > 0.3).map((f) => f[1]);
  const all = ft.map((f) => f[1]);
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const max = (a) => a.reduce((x, y) => Math.max(x, y), 0);
  console.log(`${label}: ${ft.length} callbacks in ${ms} ms; ${drew.length} drew (${((drew.length * 1000) / ms).toFixed(1)}/s), mean ${mean(drew).toFixed(2)} ms, max ${max(drew).toFixed(2)} ms; all callbacks mean ${mean(all).toFixed(3)} ms; busy ${((mean(drew) * drew.length) / ms * 100).toFixed(1)} % of the time`);
};
await stat('standing', 2000, async () => {});
await page.keyboard.down('ArrowUp');
await stat('held arrow up', 3000, async () => {});
await page.keyboard.up('ArrowUp');
await page.keyboard.press('m');   // the field menu over the place; its chosen row moves with every repeat of a held arrow
await page.waitForTimeout(300);
await page.keyboard.down('ArrowDown');
await stat('field menu open, arrow down held', 3000, async () => {});
await page.keyboard.up('ArrowDown');
await browser.close();
server.close();
