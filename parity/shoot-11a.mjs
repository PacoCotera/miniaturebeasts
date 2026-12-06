// Step 11a: stills of the Probe (on the map and in the first place) and her page on the rewrite's page, at 450 x 600, the canvas 1:1, for the beside-the-reference check. The keys are the reference's README's
// (scratch/rewrite-ref-stills/README.md) where the rewrite's menu has the same rows: from a fresh start Enter, Enter sets out; the map's menu is Escape and its Probe row is one Down (the reference's has Wait and
// Full map between, which the rewrite does not have yet); in the place Escape opens the menu whose first row is her page (Enter), and its Probe is three Downs (her page, the Map, End expedition, Probe).
// usage: node parity/shoot-11a.mjs <out folder> [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const out = args[0];
const url = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(out, { recursive: true });

const server = url ? null : await serve(root, 0);
const base = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ' + m.text()); });
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const wait = (ms) => page.waitForTimeout(ms);
  const keys = async (list) => { for (const k of list) { await page.keyboard.press(k); await wait(420); } };
  const shoot = async (name) => {
    await wait(300);
    const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    console.log(name, JSON.stringify(await page.evaluate(() => { const s = window.__mbw.look(); return { phase: s.phase, face: s.face, menu: s.menu, named: s.named }; })));
  };
  await keys(['Enter']);
  await wait(1500);
  await keys(['Escape', 'ArrowDown', 'Enter']);
  await shoot('probe-1');
  await keys(['Escape', 'Escape']);
  await keys(['Enter']);   // into the first place
  await wait(1500);
  await keys(['Escape', 'Enter']);
  await shoot('herpage-1');
  await keys(['Escape', 'Escape', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']);
  await shoot('probe-2');
  await keys(['Escape']);
  await shoot('menu-3');
} finally { await browser.close(); if (server) server.close(); }
