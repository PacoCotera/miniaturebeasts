// The played test of step 11b, on the real page: the Log gets its entry when a Loika is named and keeps it across a reload; its keys (▶ the Case, ◀ back to the Log, ← the field, ▲▼); a walk across the
// clock into dusk, into night and over the night raises no card; a card that is up spends the pad and ←, and ✓ passes it. Exits 1 on the first failure.
// usage: node parity/play-11b.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (stills) mkdirSync(stills, { recursive: true });
const server = url ? null : await serve(root, 0);
const base = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 450, height: 800 }, reducedMotion: 'reduce' });
const page = await context.newPage();
await context.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
const look = () => page.evaluate(() => window.__mbw.look());
const press = async (k) => { await page.keyboard.press(k); await wait(250); };
const still = async (name) => { if (stills) await page.locator('#screen').screenshot({ path: join(stills, name + '.png') }); };
const boot = async () => { await page.goto(base); await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 }); };

try {
  await boot();
  await press('Enter');
  await wait(1200);
  await press('Enter');
  await wait(1200);
  let s = await look();
  ok(s.phase === 2, 'in the first place');
  ok(s.log_rows === 2 && s.named.length === 1, 'Mallow is named and the Log has her row and the first-met kind row (BOOK_KIND) (rows ' + s.log_rows + ', named ' + s.named.length + ')');
  await press('Escape');
  for (let i = 0; i < 6; i++) await press('ArrowDown');   // the place's menu: her page, the Map, End expedition, the Probe, the Case, the Log (Mallow is in sight, so her page is the first row)
  await press('Enter');
  s = await look();
  ok(s.log_open === 1, 'the menu\'s sixth row opens the Log');
  await still('log-entry');
  await press('ArrowRight');
  s = await look();
  ok(s.log_open === 0 && s.case_open === 1, '▶ on the Log turns to the Case');
  await still('case-from-log');
  await press('ArrowLeft');
  s = await look();
  ok(s.case_open === 1, '◀ in the Case moves the brackets first (a place lies to the left)');
  for (let i = 0; i < 4; i++) await press('ArrowLeft');
  s = await look();
  ok(s.log_open === 1 && s.case_open === 0, '◀ off the left edge of the Case turns back to the Log');
  await press('Escape');
  s = await look();
  ok(s.log_open === 0 && s.case_open === 0 && s.phase === 2, '← on the Log is back on the field');

  // reload: the game and the Log's row are read back
  await boot();
  s = await look();
  ok(s.log_rows === 2, 'a reload keeps the Log\'s row (rows ' + s.log_rows + ')');

  // the cards: a press that crosses into dusk (light 500), into night (550) and over the night (600)
  const spendTo = async (n) => { const cur = (await look()).spent; await page.evaluate((k) => window.__mbw.spend(k), n - cur); };
  const walk_to_light = async (n) => { const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; for (let i = 0; i < 40; i++) { const r = await look(); if (r.spent >= n || r.card_up) return; await press(keys[i % 4]); } };   // a step into a wall or a creature costs no light, so the keys turn
  await spendTo(498);
  await walk_to_light(500);
  s = await look();
  ok(s.card_up === 0 && s.spent >= 500, 'a walk into dusk raises no card (spent ' + s.spent + ')');
  await page.evaluate(() => window.__mbw.card('dusk'));   // a rest at camp raises it (src/ui/card.test.mjs); the pad, ← and ✓ are played on it here
  await wait(300);
  s = await look();
  ok(s.card_up === 1, 'the dusk card is up');
  await still('card-dusk');
  const before = s.spent;
  await press('ArrowUp'); await press('Escape'); await press('ArrowLeft');
  s = await look();
  ok(s.card_up === 1 && s.spent === before, 'the pad and ← are spent on the card');
  await press('Enter');
  s = await look();
  ok(s.card_up === 0, '✓ passes the card');
  await spendTo(548);
  await walk_to_light(550);
  s = await look();
  ok(s.card_up === 0 && s.spent >= 550, 'a walk into night raises no card (spent ' + s.spent + ')');
  await spendTo(598);
  const days = (await look()).days;
  await walk_to_light(600);
  s = await look();
  ok(s.card_up === 0 && s.days === days + 1, 'a walk over the night raises no card (days ' + days + ' to ' + s.days + ')');
} finally {
  await browser.close();
  if (server) server.close();
}
ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors[0] : ''));
console.log(fails === 0 ? 'ALL' : fails + ' failed');
process.exit(fails === 0 ? 0 : 1);
