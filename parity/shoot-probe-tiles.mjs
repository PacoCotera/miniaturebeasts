// Step 11a: the Probe's sign tiles as the reference draws them. The reference (the pinned commit, unpacked) is driven by its own keys to the Probe; every sign is put among the ones met (its save's
// found list, through the page's own test handle window.__mb), so the grid shows them all, 36 to a screen; the second shot leaves the first out so the 37th shows. The stills are 450 x 600, the
// canvas 1:1; parity/bake-probe-art.py crops the tiles from them.
// usage: node parity/shoot-probe-tiles.mjs <reference tree> <out folder>
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join('/home/mb/pw156', 'node_modules/playwright'));
const [ref, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

// the tiles' ids in the order of the reference's TILES (index.html), read from its text so none is retyped here
const text = readFileSync(join(ref, 'prototypes/exploration/index.html'), 'utf8');
const start = text.indexOf('const TILES = [');
const end = text.indexOf('].map(([id, name, short, pic, keys])', start);
const ids = [...text.slice(start, end).matchAll(/^\s*\['([A-Za-z0-9]+)',/gm)].map((m) => m[1]);
writeFileSync(join(out, 'tile-ids.json'), JSON.stringify(ids));

const server = await serve(ref, 0);
const browser = await chromium.launch();
try {
  for (const [name, skip] of [['tiles-a', 0], ['tiles-b', 36]]) {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR ' + e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html?seed=1`, { waitUntil: 'commit' });
    await page.waitForTimeout(2500);
    for (const k of ['Enter', 'Enter']) { await page.keyboard.press(k); await page.waitForTimeout(420); }
    await page.waitForTimeout(4000);
    const keys = ids.slice(skip).map((id) => 'met:' + id);
    await page.evaluate((list) => { window.__mb.S.found = list; }, keys);
    for (const k of ['Escape', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']) { await page.keyboard.press(k); await page.waitForTimeout(420); }
    await page.waitForTimeout(4500);
    const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(name, 'shot with', keys.length, 'signs');
  }
} finally { await browser.close(); server.close(); }
