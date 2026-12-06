// The check of the staged Station beside the rewrite, in headless Chromium, on tools/serve-pair.mjs:
//  1. the staged Station opens from 127.0.0.1 (its own origin) and shows its home screen: a still of the page and of the screen, and the
//  pictures and scripts that failed to load (none may);
//  2. a short play on each origin (the rewrite's keys; the Station's keys), after which the keys of each origin's store are listed;
//  3. the live game's store is never read or written: a stand-in is planted in each origin first (the live keys mb-save-v8 and
//  mb-station-companions, with a known value), every Storage
//     call of each page is logged, and the check fails on any call that names an mb-* key, on a stand-in that changed, and on
//     any stored key that does not start with mbrw-.
// usage: node tools/check-station-pair.mjs [--stills <folder>] [--rewrite <folder>] [--station <folder>]
// PW_DIR names the folder with node_modules/playwright.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servePair } from './serve-pair.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stills = flag('stills', null);
if (stills) mkdirSync(stills, { recursive: true });

const CANARY = { 'mb-save-v8': '{"canary":"live game"}', 'mb-station-companions': '{"canary":"live station"}',
  'mb-options': '{"canary":"live options"}' };
const WATCH = () => {   // runs in each page before its own scripts: logs every Storage call
  window.__touched = [];
  const note = (op, key) => window.__touched.push(op + ' ' + String(key));
  for (const op of ['getItem', 'setItem', 'removeItem']) {
    const real = Storage.prototype[op];
    Storage.prototype[op] = function (key, ...rest) { note(op, key); return real.call(this, key, ...rest); };
  }
  const clear = Storage.prototype.clear;
  Storage.prototype.clear = function () { note('clear', ''); return clear.call(this); };
};

const pair = await servePair({
  rewrite: flag('rewrite', root),
  station: flag('station', join(root, '.scratch/station-stage/station-ref')),
});
const browser = await chromium.launch();
let bad = 0;
const fail = (what) => { bad += 1; console.error('FAIL ' + what); };
const say = (line) => console.log(line);

async function open(origin, url, viewport) {
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript(WATCH);
  const page = await ctx.newPage();
  const errors = [], missing = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', (response) => { if (response.status() >= 400) missing.push(response.status() + ' ' + response.url().replace(origin,
    '')); });
  // the origin's store gets its stand-ins from a page of the origin that is not the app (a 404), so the app's own scripts have not run
  await page.goto(origin + '/stand-in-page');
  await page.evaluate((canary) => { for (const [k, value] of Object.entries(canary)) localStorage.setItem(k, value);
    window.__touched.length = 0; }, CANARY);
  missing.length = 0; errors.length = 0;
  await page.goto(url);
  return { page, errors, missing };
}

async function report(name, { page, errors, missing }) {
  const touched = await page.evaluate(() => window.__touched.slice());
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  const session = await page.evaluate(() => Object.keys(sessionStorage).sort());
  const dbs = await page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map((database) => database.name) : []));
  const stand = await page.evaluate((canary) => Object.fromEntries(Object.keys(canary).map((k) => [k, localStorage.getItem(k)])), CANARY);
  const apps = keys.filter((k) => !(k in CANARY));
  say(`${name}: stored keys besides the stand-ins: ${JSON.stringify(apps)}   session: ${JSON.stringify(session)}`
    + `   indexedDB: ${JSON.stringify(dbs)}`);
  say(`${name}: storage calls named: ${JSON.stringify([...new Set(touched)].sort())}`);
  const live = [...new Set(touched)].filter((touch) => /\bmb-/.test(touch));
  if (live.length) fail(`${name}: a storage call names a live key: ${JSON.stringify(live)}`);
  if (touched.some((touch) => touch.startsWith('clear'))) fail(`${name}: localStorage.clear() was called`);
  for (const [k, value] of Object.entries(CANARY)) if (stand[k] !== value) fail(`${name}: the stand-in ${k} changed: ${stand[k]}`);
  for (const k of [...apps, ...session]) if (!k.startsWith('mbrw-')) fail(`${name}: a stored key does not start with mbrw-: ${k}`);
  if (!apps.length) fail(`${name}: the play stored nothing, so the check saw nothing`);
  if (errors.length) say(`${name}: page errors/console errors (${errors.length}): ${JSON.stringify(errors.slice(0, 4)).slice(0, 400)}`);
  const real = missing.filter((url) => !url.includes('/no-caddy/'));
  say(`${name}: failed loads ${real.length}${real.length ? ' ' + JSON.stringify(real.slice(0, 8)) : ''}`);
  if (real.length) fail(`${name}: ${real.length} loads failed`);
}

try {
  // ---- 1 and 2. the Station, on its own origin ----
  const st = await open(pair.stationOrigin, pair.stationOrigin + '/prototypes/station/', { width: 1280, height: 1000 });
  await st.page.evaluate(() => window.__st.ready);
  await st.page.waitForTimeout(1500);
  const hidden = await st.page.evaluate(() => document.getElementById('bootBar').hidden);
  if (!hidden) fail('the Station: its load bar is still showing');
  const word = await st.page.evaluate(() => document.getElementById('boot').textContent);
  say('the Station: boot line "' + word.replace(/\s+/g, ' ').trim() + '"');
  if (stills) {
    await st.page.screenshot({ path: join(stills, 'station-page.png') });
    await (await st.page.$('#screen')).screenshot({ path: join(stills, 'station-home.png') });
  }
  for (const k of ['c', 'Escape', 'r', 'h', 'ArrowDown', 'Enter']) { await st.page.keyboard.press(k); await st.page.waitForTimeout(250); }
  await report('the Station (' + pair.stationOrigin + ')', st);

  // ---- 2. the rewrite, on its own origin ----
  const rw = await open(pair.rewriteOrigin, pair.rewriteOrigin + '/src/index.html', { width: 450, height: 800 });
  await rw.page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
  for (const k of ['confirm', 'confirm', 'up', 'up', 'up', 'call', 'left', 'left', 'down', 'right', 'right', 'right', 'call', 'up'])
    await rw.page.keyboard.press(KEY[k]);
  await rw.page.waitForTimeout(500);
  if (stills) await rw.page.screenshot({ path: join(stills, 'rewrite-after-play.png') });
  await report('the rewrite (' + pair.rewriteOrigin + ')', rw);

  // ---- the two stores are two stores ----
  const aKeys = await rw.page.evaluate(() => Object.keys(localStorage));
  const bKeys = await st.page.evaluate(() => Object.keys(localStorage));
  const both = aKeys.filter((k) => bKeys.includes(k) && !(k in CANARY));
  if (both.length) fail('a key is in both origins: ' + JSON.stringify(both));
  say('the two origins share no app key: ' + (both.length ? 'NO' : 'yes'));

  // ---- the Station's other address: framed under the rewrite's own origin (where the page that frames both will find it) ----
  const fr = await open(pair.rewriteOrigin, pair.rewriteOrigin + '/station-ref/prototypes/station/?embed', { width: 412, height: 915 });
  await fr.page.evaluate(() => window.__st.ready);
  await fr.page.waitForTimeout(800);
  await report('the Station under the rewrite origin /station-ref/', fr);
} finally {
  await browser.close();
  pair.close();
}
if (bad) { console.error(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
