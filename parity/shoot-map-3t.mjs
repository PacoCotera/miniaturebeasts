// The stills of step 3T (told land drawn from the land's 1 px picture) at 450 x 600, one pixel a pixel, on seed 1 set out from place 196: the
// reach, the whole land and look around, as he starts. They need the page's test hook, so the page is served from this machine; `root` is the tree to serve (the
// tree before the step, and the tree after it, give the before and the after).
// usage: node parity/shoot-map-3t.mjs <root of the tree to serve> <out folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const root = process.argv[2];
const out = process.argv[3];
mkdirSync(out, { recursive: true });
const SEED = 1;
const START = 196;

const server = await serve(root, 0);
const browser = await chromium.launch();

async function play_open() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length);
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key, wait = 110) => { await page.keyboard.press(key); await page.waitForTimeout(wait); return look(); };
  // the canvas's own 450 x 600 pixels, not the page's scaled picture of them
  const shot = async (name) => {
    const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
    writeFileSync(join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  };
  for (let i = 0; i < 12 && (await look()).cursor !== START; i++) await press('ArrowDown', 50);
  await press('Enter');
  await press('Enter');
  return { page, look, press, shot };
}

// Opens the menu's Map (first row, or second under her page).
async function map_open(play) {
  await play.press('Escape');
  let now = await play.press('Enter');
  if (now.map_open !== 1) { await play.press('Escape'); await play.press('Escape'); await play.press('ArrowDown'); now = await play.press('Enter'); }
  return now;
}

try {
  const play = await play_open();
  console.log('set out: ' + JSON.stringify(await play.look()));
  await map_open(play);
  await play.shot('reach-start');
  await play.press('c');
  await play.shot('whole-start');
  await play.press('Escape');
  await play.press('c', 300);
  await play.page.waitForTimeout(600);
  await play.page.keyboard.down('c');
  await play.page.waitForTimeout(900);
  await play.shot('lookaround');
  await play.page.keyboard.up('c');
} finally { await browser.close(); server.close(); }
