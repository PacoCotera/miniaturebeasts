// The played proof of the Loikas' names (rewrite-names-1), in headless Chromium on the real page (a local folder, or the live URL with --url):
// a fresh game on each of several seeds (a stored record of that seed, as a new game makes), set out and gone in; a wild Loika of that seed stood two tiles from the pawn (the page's `stand` hook), a press,
// and the top line must read the name the REFERENCE gives her (its own freeName on its own world of that seed), then " · feed her". One of the seeds has an id past 255 (the old table's limit).
// usage: node parity/play-names.mjs [--url <page url, ending in />] [--stills <folder>] [seed ...]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { makePage } from './ref-plain.mjs';
import { save_new } from '../src/store/save/record.mjs';
import { codec_write } from '../src/store/save/codec.mjs';
import { SAVE_REALM_REV, SAVE_BIOME_V } from '../src/data/save-limits.mjs';
import { WORD_GOAL_FEED } from '../src/data/words.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const seeds = args.filter((a, i) => /^\d+$/.test(a) && args[i - 1] !== '--url' && args[i - 1] !== '--stills').map(Number);
const SEEDS = seeds.length > 0 ? seeds : [6, 20, 24, 75];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PHASE_PLACE = 2;
const STORE_KEY = 'mbrw-companion-save-1';

const server = url ? null : await serve(root, 0);
const page_url = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const baked = url ? url + 'baked/' : `http://127.0.0.1:${server.address().port}/baked/`;
const browser = await chromium.launch();
const ref = makePage({ console: 'silent' });
const errors = [];
let bad = 0;
if (stills) mkdirSync(stills, { recursive: true });

const look = (page) => page.evaluate(() => window.__mbw.look());
async function ready(page) { await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 }); }

// A Loika of the seed, from the baked manifest: the one with the highest id (every seed has one) for the seed with ids past 255, else one in the middle.
async function loika_of(seed) {
  const r = await fetch(baked + 'land/f901589-1/seeds/' + seed + '/creatures.json');
  const rec = await r.json();
  const ids = [];
  for (const row of Object.values(rec.places)) for (const id of row.loika) ids.push(id);
  ids.sort((a, b) => a - b);
  return seed === 75 ? ids[ids.length - 1] : ids[Math.floor(ids.length / 2)];
}

// What the reference calls each of `ids` met in that order (its own freeName on a world of the seed, each taking the next free name).
function reference_names(seed, ids) {
  ref.run('newWorld(' + seed + '); S.named = {};');
  return JSON.parse(ref.run('JSON.stringify(' + JSON.stringify(ids) + '.map((id) => { const n = freeName(S.cr.find((w) => w.id === id)); S.named[id] = n; return n; }))'));
}

for (const seed of SEEDS) {
  const record = save_new();
  record.seed = seed;
  record.began = 1790000000000;
  record.realm_rev = SAVE_REALM_REV;
  record.biome_v = SAVE_BIOME_V;
  const text = codec_write(record);
  const context = await browser.newContext({ viewport: { width: 450, height: 800 } });
  await context.addInitScript(([key, value]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(key, value); sessionStorage.setItem('seeded', '1'); } }, [STORE_KEY, text]);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  await page.goto(page_url);
  await ready(page);
  for (let k = 0; k < 6; k++) {
    const r = await look(page);
    if (r.phase === PHASE_PLACE && (await page.evaluate(() => document.body.dataset.stage)) === 'game') break;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  const start = await look(page);
  const id = await loika_of(seed);
  await page.evaluate(([i, x, y]) => window.__mbw.stand([[i, x, y, 0]]), [id, start.x + 2, start.y]);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  const now = await look(page);
  const want = reference_names(seed, now.named);   // the Loikas met, in the order met (one may have been met on arrival): the top line reads the first's name
  const got = now.goal;
  const ok = now.seed === seed && now.named.includes(id) && got === want[0] + WORD_GOAL_FEED;
  if (!ok) bad += 1;
  console.log(`seed ${seed} met ${JSON.stringify(now.named)} (${want.join(', ')}): top line "${got}" ${ok ? 'ok' : 'WRONG'}`);
  if (stills) await page.screenshot({ path: join(stills, `names-seed-${seed}.png`) });
  await context.close();
}
for (const e of errors) { bad += 1; console.error('page error: ' + e); }
await browser.close();
if (server) server.close();
console.log(bad === 0 ? 'PLAYED NAMES OK' : bad + ' PROBLEMS');
process.exit(bad === 0 ? 0 : 1);
