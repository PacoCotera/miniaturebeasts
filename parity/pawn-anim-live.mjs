// Plays the live rewrite page as a player does (real keys, real time, a phone-sized 412 x 915 window): sets out, then taps an arrow six times, 400 ms apart,
// while an in-page recorder keeps a picture of the canvas on every animation frame. Prints how many different pictures each step drew and when, and
// writes <out>/live-<n>.png for the first step.
// usage: node parity/pawn-anim-live.mjs <out folder> [url]     PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out = process.argv[2];
const url = process.argv[3] || 'https://miniaturebeasts.com/rewrite/';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 412, height: 915 } })).newPage();
await page.goto(url);
await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
for (let i = 0; i < 2; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(700); }
await page.evaluate(() => {
  window.__rec = [];
  const cv = document.getElementById('screen');
  const loop = (t) => { window.__rec.push([t, cv.toDataURL('image/png')]); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});
const keys = ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowDown'];
const marks = [];
for (const k of keys) {
  marks.push(await page.evaluate(() => performance.now()));
  await page.keyboard.press(k);
  await page.waitForTimeout(450);
}
const rec = await page.evaluate(() => window.__rec);
let shown = 0;
marks.forEach((m, i) => {
  const frames = rec.filter((r) => r[0] >= m && r[0] < m + 400);
  const diff = [];
  let last = null;
  for (const [t, d] of frames) if (d !== last) { diff.push(Math.round(t - m)); last = d; }
  console.log(keys[i], 'canvas frames seen', frames.length, 'different pictures', diff.length, 'at ms', JSON.stringify(diff));
  if (i === 0) frames.forEach(([t, d], j) => { if (j < 14) writeFileSync(join(out, `live-${j}.png`), Buffer.from(d.split(',')[1], 'base64')); shown++; });
});
await browser.close();
