// The check of step 9f: on the public origin (default https://miniaturebeasts.com), which browser-store keys does each rewrite page touch,
// and do any of them meet the live game's or the live Station's?
//   1. the live pages (/play/ and /play/station/) are opened once, as a visitor does, in a throwaway browser profile: the keys they touch
//   are the live set (with the names the pin's code uses, see LIVE_NAMES);
//   2. in a fresh profile a stand-in for each live key is planted (a known value), then each rewrite page is played: the Companion at
//   /rewrite/, the Station at /rewrite/station/prototypes/station/, and the dock flow
//      (end an expedition, Dock, the Station's own keys, Lift) on the Companion's page, which frames the Station on the same origin;
//   3. every Storage call, every IndexedDB open and every cookie write of every frame is logged, and at the end each frame's localStorage,
//   sessionStorage, IndexedDB names and cookies are listed;
//   4. FAIL on: a touched or stored key that is a live key or does not start with mbrw-; a stand-in that changed; a key
//   touched by the rewrite that the live pages touch.
// Nothing is written to the owner's browser: the profile is a new headless one. The live game's files are read only
// as a page is (two page loads, nothing pressed).
// usage: node tools/check-origin-keys.mjs [--url <origin + /rewrite/>] [--stills <folder>] [--report <json>]      PW_DIR
// names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = flag('url', 'https://miniaturebeasts.com/rewrite/');
const origin = new URL(base).origin;
const stills = flag('stills', null);
if (stills) mkdirSync(stills, { recursive: true });

// the live keys by name, as the pin's code spells them (stage-station.sh renames exactly these); a name with a trailing @ or - is a prefix
const LIVE_NAMES = ['mb-save-v8', 'mb-save-v8@', 'mb-companion-', 'mb-station-companions', 'mb-station-dev', 'mb-exploration-v', 'mb-sleep',
  'mb-options', 'mb-motion-proof-backup'];
const is_live = (key) => key.startsWith('mb-') || LIVE_NAMES.some((name) => key === name || key.startsWith(name));
const CANARY = { 'mb-save-v8': '{"canary":"live game"}', 'mb-station-companions': '{"canary":"live station"}',
  'mb-options': '{"canary":"live options"}', 'mb-station-dev': '{"canary":"live dev"}' };
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const journey = JSON.parse(readFileSync(join(root, 'parity/replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;

// runs in every frame before its own scripts
const WATCH = (planted) => {
  // the stand-ins go in first, before the log is hooked, so every call logged afterwards is the page's own
  if (planted && window === window.top) {
    for (const [k, value] of Object.entries(planted)) if (window.localStorage.getItem(k) === null) window.localStorage.setItem(k, value);
  }
  const log = (what, key) => { if (window.__keylog) window.__keylog(what, String(key), location.pathname); };
  const kind = (storage) => (storage === window.sessionStorage ? 'session' : 'local');
  for (const op of ['getItem', 'setItem', 'removeItem', 'key']) {
    const real = Storage.prototype[op];
    Storage.prototype[op] = function (key, ...rest) { if (op !== 'key') log(kind(this) + '.' + op, key); return real.call(this, key,
      ...rest); };
  }
  const clear = Storage.prototype.clear;
  Storage.prototype.clear = function () { log(kind(this) + '.clear', '*'); return clear.call(this); };
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...rest) { log('indexedDB.open', name); return open.call(this, name, ...rest); };
  const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
  Object.defineProperty(document, 'cookie',
    { get() { return desc.get.call(this); }, set(value) { log('cookie.set', String(value).split('=')[0]); desc.set.call(this, value); } });
};

async function visit(browser, name, planted, run) {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: 'reduce' });
  const touched = [];
  await context.exposeFunction('__keylog', (what, key, path) => { touched.push({ what, key, path }); });
  await context.addInitScript(WATCH, planted);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const missing = [];
  page.on('response', (response) => { if (response.status() >= 400 && !response.url().includes('/no-caddy/')) missing.push(response.status()
    + ' ' + response.url().slice(origin.length)); });
  try { await run(page); } catch (error) { errors.push('run: ' + String(error.message).slice(0, 300)); }
  // what each frame holds at the end
  const held = { local: new Set(), session: new Set(), idb: new Set(), cookies: [] };
  for (const frame of page.frames()) {
    try {
      const found = await frame.evaluate(async () => ({ l: Object.keys(window.localStorage), s: Object.keys(window.sessionStorage),
        d: (indexedDB.databases ? await indexedDB.databases() : []).map((database) => database.name) }));
      found.l.forEach((k) => held.local.add(k)); found.s.forEach((k) => held.session.add(k)); found.d.forEach((k) => held.idb.add(k));
    } catch (error) { /* a frame that has gone */ }
  }
  held.cookies = (await context.cookies()).map((cookie) => cookie.name);
  const keys = (pred) => [...new Set(touched.filter(pred).map((touch) => touch.key))].sort();
  const result = {
    name,
    touched_local: keys((touch) => touch.what.startsWith('local.') && touch.what !== 'local.clear'),
    touched_session: keys((touch) => touch.what.startsWith('session.') && touch.what !== 'session.clear'),
    touched_idb: keys((touch) => touch.what === 'indexedDB.open'),
    touched_cookie: keys((touch) => touch.what === 'cookie.set'),
    clears: touched.filter((touch) => touch.what.endsWith('.clear')).length,
    held_local: [...held.local].sort(), held_session: [...held.session].sort(), held_idb: [...held.idb].sort(),
      held_cookies: held.cookies.sort(),
    errors, missing, page, context,
  };
  // read after the lists are made: this script's own read is not the page's
  result.canary = {};
  for (const k of Object.keys(CANARY)) result.canary[k] = await page.evaluate((x) => window.localStorage.getItem(x), k).catch(() => null);
  if (planted) for (const k of Object.keys(planted)) result.held_local = result.held_local.filter((x) => x !== k);
  return result;
}

const until = async (page, fn, arg, ms = 20000) => { try { await page.waitForFunction(fn, arg,
  { timeout: ms }); return true; } catch (error) { return false; } };
const press = async (page, key) => { await page.keyboard.press(key); await page.waitForTimeout(40); };
const shot = async (page, name) => { if (stills) { await page.waitForTimeout(400); await page.screenshot({ path: join(stills, name) }); } };

const browser = await chromium.launch();
const out = {};
let bad = 0;
const fail = (what) => { bad += 1; console.log('FAIL ' + what); };
const finish = async (result) => { const { page, context, ...rest } = result; await context.close(); return rest; };

// 1. the live pages, as a visitor opens them
for (const [name, path] of [['live game /play/', '/play/'], ['live Station /play/station/', '/play/station/']]) {
  const result = await visit(browser, name, null,
    async (page) => { await page.goto(origin + path, { waitUntil: 'load' }); await page.waitForTimeout(6000); });
  out[name] = await finish(result);
}
const live = new Set();
for (const result of Object.values(out))
  for (const k of [...result.touched_local, ...result.touched_session, ...result.touched_idb, ...result.held_local, ...result.held_session,
  ...result.held_idb]) live.add(k);

// 2. the rewrite's pages, each in a profile of its own with the stand-ins planted
const companion = async (page) => {
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await press(page, KEY.confirm);
  for (const k of ['right', 'right', 'down', 'left']) await press(page, KEY[k]);
  await page.waitForTimeout(2500);
  await shot(page, 'keys-companion.png');
};
const station = async (page) => {
  await page.goto(base + 'station/prototypes/station/', { waitUntil: 'load' });
  await page.waitForTimeout(9000);
  await shot(page, 'keys-station.png');
};
const dock_flow = async (page) => {
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await press(page, KEY.confirm);
  for (const k of journey) await press(page, KEY[k]);
  await press(page, 'm');
  await press(page, KEY.down);   // the place's menu has the Map first (rewrite-map-1): End expedition is one row down
  await press(page, KEY.confirm);
  await page.evaluate(() => window.__mbw.tally(-1));
  await press(page, KEY.confirm);
  if ((await page.evaluate(() => window.__mbw.look().phase)) !== 3) await press(page, KEY.confirm);
  await shot(page, 'keys-dock-0-sealed.png');
  await page.locator('#dock-key').click();
  await until(page, () => window.__mbw.look().bay === 0 && window.__mbw.look().dock_seen >= 1);
  await page.waitForTimeout(2500);
  await shot(page, 'keys-dock-1-station.png');
  await page.locator('#st-tray [data-key="research"]').click();
  await page.waitForTimeout(800);
  await page.locator('#st-tray [data-key="home"]').click();
  await page.waitForTimeout(800);
  await page.locator('#dock-key').click();
  await until(page, () => window.__mbw.look().seated === 0);
  await page.waitForTimeout(1200);
  await shot(page, 'keys-dock-2-lifted.png');
};
for (const [name, run] of [['Companion /rewrite/', companion], ['Station /rewrite/station/', station],
  ['Dock flow /rewrite/', dock_flow]]) {
  const result = await visit(browser, name, CANARY, run);
  out[name] = await finish(result);
}
await browser.close();

// 3. the verdict
console.log('origin ' + origin + '\n');
console.log('LIVE SET (keys the live pages touch or hold, opened as a visitor): ' + JSON.stringify([...live].sort()));
const mine = ['Companion /rewrite/', 'Station /rewrite/station/', 'Dock flow /rewrite/'];
const all_rewrite = new Set();
for (const name of mine) {
  const result = out[name];
  console.log('\n== ' + name);
  console.log('  localStorage touched : ' + JSON.stringify(result.touched_local));
  console.log('  sessionStorage touched: ' + JSON.stringify(result.touched_session));
  console.log('  IndexedDB opened     : ' + JSON.stringify(result.touched_idb));
  console.log('  cookies written      : ' + JSON.stringify(result.touched_cookie));
  console.log('  localStorage held    : ' + JSON.stringify(result.held_local));
  console.log('  sessionStorage held  : ' + JSON.stringify(result.held_session));
  console.log('  IndexedDB held       : ' + JSON.stringify(result.held_idb) + '  cookies held: ' + JSON.stringify(result.held_cookies));
  console.log('  clears: ' + result.clears + '  page errors: ' + JSON.stringify(result.errors) + '  files that failed to load: '
    + JSON.stringify(result.missing));
  for (const missing_file of result.missing) fail(`${name}: a file failed to load: ${missing_file}`);
  // a Station that ran has stored something of its own: a quiet page is a page that did not start
  if (name.startsWith('Station') && result.touched_local.length === 0) fail(`${name}: the Station touched no key at all: it did not start`);
  const all_keys = [
    ...result.touched_local, ...result.touched_session, ...result.touched_idb,
    ...result.held_local, ...result.held_session, ...result.held_idb,
  ];
  for (const k of all_keys) {
    all_rewrite.add(k);
    if (!k.startsWith('mbrw-')) fail(`${name}: key ${JSON.stringify(k)} does not start with mbrw-`);
    if (is_live(k) && !k.startsWith('mbrw-')) fail(`${name}: key ${JSON.stringify(k)} is a live key`);
  }
  for (const [k, value] of Object.entries(CANARY)) if (result.canary[k] !== value)
    fail(`${name}: the stand-in for ${k} is now ${JSON.stringify(result.canary[k])}`);
  if (result.clears > 0) fail(`${name}: a Storage.clear() was called`);
  if (result.touched_cookie.length) fail(`${name}: a cookie was written`);
  for (const error of result.errors) if (!/no-caddy|404|Failed to load resource/.test(error)) fail(`${name}: ${error}`);
}
for (const k of all_rewrite) if (live.has(k)) fail(`overlap with the live pages: ${JSON.stringify(k)}`);
console.log('\nkeys the rewrite pages touch or hold, all together: ' + JSON.stringify([...all_rewrite].sort()));
console.log('overlap with the live keys: ' + JSON.stringify([...all_rewrite].filter((k) => live.has(k))));
console.log(bad === 0
  ? '\nPASS: no key of the live game or the live Station is read or written, and the two sets do not overlap' : `\n${bad} FAIL`);
if (flag('report')) writeFileSync(flag('report'), JSON.stringify({ origin, live: [...live].sort(), out }, null, 1));
process.exit(bad === 0 ? 0 : 1);
