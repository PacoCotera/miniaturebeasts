// The played test of step 5, in headless Chromium: loads the page (a local folder, or a URL with --url), sets out into the place the replay is in, and checks what the page holds against a replay recorded on the reference
// (record-ref-5.mjs): at arrival every wild Loika stands where the reference has her at this part of day; then the replay's keys are pressed on the real page (the keyboard, as a player would), and after each the
// pawn's tile and reason are the reference's, a step into a Loika is refused ("A Loika is there", nothing spent), and each Loika the reference has not moved off her tile is where it has her.
// The reference's hearing (a Loika that has heard him) is a later step's: the replay is short, a few presses at the start, before any Loika walks.
// usage: node parity/play-loikas-5.mjs <replay.json> [--url <page url>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { MSG_BLOCK_LOIKA } from '../src/data/codes.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const replay_path = args.find((a, i) => !a.startsWith('--') && (url_at < 0 || i !== url_at + 1));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const WHY = { open: 0, edge: 1, rim: 3, blocked: 4 };   // the page's reason codes (data/walk.mjs WHY_*)

const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  for (let tries = 0; tries < 4 && (await look()).phase !== 2; tries++) await page.keyboard.press(KEY.confirm);
  const first = await look();
  let bad = 0;
  const say = (what, want, got) => { bad += 1; console.error(`${what}: reference ${JSON.stringify(want)}; page ${JSON.stringify(got)}`); };
  if (first.cell !== doc.cell || first.x !== doc.start.x || first.y !== doc.start.y) say('the place and tile he starts on', [doc.cell, doc.start.x, doc.start.y], [first.cell, first.x, first.y]);
  const at = (look_cr, id) => look_cr.find((c) => c[0] === id);
  let arrival = 0;
  for (const c of doc.start.cr) {
    const mine = at(first.cr, c.id);
    if (mine && mine[1] === c.x && mine[2] === c.y) arrival += 1; else say('arrival of ' + c.id, [c.x, c.y], mine || null);
  }
  let tile = 0;
  let refused = 0;
  let wild = 0;
  let walked = 0;   // the press at which a page Loika first leaves the tile the reference holds her on: her hearing and habits are the creature gap (docs/differences.md, Step 1), so the replay is read to there
  let prev = doc.start.cr;
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    await page.keyboard.press(KEY[s.key]);
    const r = await look();
    const why = s.why === 'open' ? WHY.open : s.why.startsWith('blocked') ? WHY.blocked : WHY[s.why];
    if (r.x === s.x && r.y === s.y && r.why === why && r.spent === s.spent) tile += 1; else say(`press ${i + 1} (${s.key}) tile, reason, light`, [s.x, s.y, s.why, s.spent], [r.x, r.y, r.why, r.spent]);
    if (s.why === 'blocked:cr') { if (r.msg === MSG_BLOCK_LOIKA) refused += 1; else say(`press ${i + 1} the box`, MSG_BLOCK_LOIKA, r.msg); }
    for (const c of s.cr) {   // a Loika the reference did not move this press is where it has her
      const b = prev.find((q) => q.id === c.id);
      if (b.x !== c.x || b.y !== c.y) continue;
      const mine = at(r.cr, c.id);
      if (mine && mine[1] === c.x && mine[2] === c.y) wild += 1; else if (!walked) walked = i + 1;
    }
    prev = s.cr;
    if (walked) break;
  }
  console.log(`${replay_path}: read to press ${walked || doc.steps.length} of ${doc.steps.length} (a Loika walks off her tile there); arrival ${arrival} of ${doc.start.cr.length} Loikas where the reference has her; ${tile} presses with the reference's tile, reason and light; `
    + `${refused} refusals by a Loika with "A Loika is there"; ${wild} Loika positions held as the reference has them; page errors ${JSON.stringify(errors)}`);
  process.exitCode = bad === 0 && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); }
