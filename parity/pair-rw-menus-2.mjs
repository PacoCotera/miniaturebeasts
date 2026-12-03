// The rewrite's side of the sealed screen's menu pairs (rewrite-screens-menus-2): a new expedition on a seed, ended at once (nothing explored), then the sealed screen's big menu,
// New world armed, the Riding page from the menu and from the Case's last supply, and the new world after the second check. Stills at 450 x 600 in <out>:
// a-sealed-menu, b-new-world-armed, c-riding-from-menu, d-riding-from-case, e-after-new-world, plus pair.log.
// usage: node parity/pair-rw-menus-2.mjs <out folder> [--seed <n>] [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SET_SEEDS } from '../src/data/sets.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const out_dir = args[0];
const SEED = Number(flag('--seed', 6));
const url = flag('--url', null);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { Math.random = () => p; }, (SET_SEEDS.indexOf(SEED) + 0.5) / SET_SEEDS.length);
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key, times = 1) => { for (let i = 0; i < times; i++) { await page.keyboard.press(key); await page.waitForTimeout(120); } return look(); };
  const shot = async (name) => { await page.waitForTimeout(300); const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')); writeFileSync(join(out_dir, name + '.png'), Buffer.from(data.split(',')[1], 'base64')); };
  const log = [];
  await press('Enter');   // set out from the start map
  await press('Enter');   // into the first place
  await press('Escape');  // the menu: Map first, then End expedition
  await press('ArrowDown');
  await press('Enter');   // End expedition: the Case on the tally
  let r = await press('Enter');   // nothing explored: the expedition ends at once
  log.push(`sealed: phase ${r.phase} report ${r.report} menu ${r.menu}`);
  await press('Escape');
  await shot('a-sealed-menu');
  await press('ArrowDown', 5);
  await press('Enter');
  r = await look();
  log.push(`New world armed: msg ${r.msg} seed ${r.seed}`);
  await shot('b-new-world-armed');
  await press('ArrowUp', 2);   // Riding sits above Log and New world
  await press('Enter');
  await shot('c-riding-from-menu');
  await press('Escape');
  await press('Escape');   // the menu again
  await press('ArrowDown', 2);
  await press('Enter');    // the Case
  await press('ArrowRight', 12);   // to the last supply, then on to Riding
  await shot('d-riding-from-case');
  await press('Escape');
  await press('Escape');
  await press('ArrowDown', 5);
  await press('Enter');
  r = await press('Enter');
  log.push(`after the second check: phase ${r.phase} seed ${r.seed} exp ${r.exp_n}`);
  await shot('e-after-new-world');
  writeFileSync(join(out_dir, 'pair.log'), log.join('\n') + '\nerrors ' + JSON.stringify(errors) + '\n');
  console.log(log.join('\n') + '\nerrors ' + JSON.stringify(errors));
} finally { await browser.close(); if (server) server.close(); }
