// The rewrite's side of the step 9e replay (section 6 of the step-9 brief): the keys recorded on the pin's play page (parity/record-ref-9e.mjs) pressed on the rewrite's own page, in headless Chromium, with the
// staged Station beside it (tools/serve-pair.mjs), and every line of the walkthrough compared with the reference's. The wild Loika is stood where the reference has her before each press (her hearing and habits are later
// steps'); the afternoon is the recorder's own poke, told here as light that passes. What is read: the page's numbers (window.__mbw.look()), the stored save decoded in node, and the Station's part of the shared save.
// usage: node parity/play-9e.mjs <replay.json> [--stills <folder>] [--url <page url>] [--report <out.json>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servePair } from '../tools/serve-pair.mjs';
import { world_of_chain, game_of_save } from './dock-facts.mjs';
import { compare_lines } from './compare-9e.mjs';
import { hatch_in_station } from './hatch-op.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const plain = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const doc = JSON.parse(readFileSync(plain[0], 'utf8'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stills = flag('--stills');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter', back: 'Escape' };
const STORE_KEY = 'mbrw-companion-save-1';
const w = world_of_chain();

const pair = flag('--url') ? null : await servePair({ rewrite: root, station: join(root, '.scratch/station-stage/station-ref'), portA: 0, portB: 0 });
const base = flag('--url') || pair.rewriteOrigin + '/src/index.html';
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: 'reduce' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/no-caddy|404/.test(m.text())) errors.push(m.text()); });

const look = () => page.evaluate(() => window.__mbw.look());
const still = async (name) => { if (stills) { await page.waitForTimeout(250); await page.screenshot({ path: join(stills, name) }); } };
const stored_game = async () => game_of_save(await page.evaluate((k) => localStorage.getItem(k), STORE_KEY), w);
const station_doc = () => page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('mbrw-save-v8@')); return k ? JSON.parse(localStorage.getItem(k)) : null; });
const until = async (fn, ms = 20000) => { try { await page.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
const station_frame = () => page.frames().find((f) => f.url().includes('/station/'));

const walk = { total: 0, same: 0, diffs: [], navs: 0, skips: 0 };
const same_step = (s, r) => (s.phase === 'patch' ? r.phase === 2 && r.x === s.x && r.y === s.y && String(r.cell) === s.place : true) && r.spent === s.spent && r.days === s.days;

// One recorded press: the wild Loika stood where she was before it, the key, the page's numbers beside the reference's
async function press_step(i, s, prev) {
  if (s.nav) { walk.navs += 1; return null; }   // the menu's Leave row (the reference's first) is a later step's: the rewrite's End is the first row already
  await page.evaluate((list) => window.__mbw.stand(list), prev.cr.filter((q) => !q.hide).map((q) => [q.id, q.x, q.y, q.face]));
  const r0 = await look();
  if (s.key === 'confirm' && r0.end_case === 1) await page.evaluate(() => window.__mbw.tally(-1));   // the tally has counted up: the first ✓ would only skip it
  await page.keyboard.press(KEY[s.key]);
  await page.waitForTimeout(45);
  let r = await look();
  if (s.key === 'confirm' && r0.end_case === 1 && r.end_case === 1) {   // the reference's page (reduced motion: its count is at its end at once) ends on this ✓; the rewrite's ✓ skips the count first
    walk.skips += 1;
    await page.keyboard.press(KEY.confirm);
    await page.waitForTimeout(45);
    r = await look();
  }
  if (process.env.TRACE && i >= Number(process.env.TRACE)) console.log('trace', i + 1, s.key, 'phase', r.phase, 'menu', r.menu, 'end_case', r.end_case, 'bay', r.bay, 'exp', r.exp_n, 'report', r.report, 'spent', r.spent);
  if (s.phase === 'patch' || s.phase === 'map') { walk.total += 1; if (same_step(s, r)) walk.same += 1; else if (walk.diffs.length < 12) walk.diffs.push({ press: i + 1, key: s.key, ref: [s.place, s.x, s.y, s.spent, s.days], page: [r.cell, r.x, r.y, r.spent, r.days] }); }
  return r;
}

const facts = {};
const when = {};
for (const [n, l] of Object.entries(doc.lines)) (when[l.after] ||= []).push(Number(n));

async function gather(n) {
  const r = await look(), g = await stored_game();
  facts[n] = { look: r, game: g, station: n >= 7 ? await station_doc() : null };
}

try {
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.keyboard.press(KEY.confirm);   // set out
  await page.waitForTimeout(60);
  let prev = doc.start;
  for (let i = 0; i < doc.steps.length; i++) {
    const s = doc.steps[i];
    if (s.op === 'spent') { const r = await look(); await page.evaluate((n) => window.__mbw.spend(n), s.to - r.spent); }
    else if (s.op === 'dock' || s.op === 'lift') {
      await page.click('#dock-key');
      if (s.op === 'dock') { await until(() => window.__mbw.look().bay === 0 && window.__mbw.look().dock_seen >= 1); await page.waitForTimeout(2500); await still('9e-dock.png'); }
      else { await until(() => window.__mbw.look().seated === 0); await page.waitForTimeout(900); }
    } else if (s.op === 'open') {
      await station_frame().evaluate(() => window.__st.openBay());
      await page.waitForTimeout(1500);
      await still('9e-open.png');
    } else if (s.op === 'hatch') {   // the Station hatches the pod and is asked to take her along: the same text the recorder ran (parity/hatch-op.mjs)
      facts.hatch_made = await station_frame().evaluate(([src]) => (0, eval)('(' + src + ')')(null, window), [hatch_in_station.toString()]);
      await page.waitForTimeout(1500);
      await still('9e-hatch.png');
    } else { await press_step(i, s, prev); if (s.cr) prev = s; }
    for (const n of when[i + 1] || []) await gather(n);
    if (i === 30 || i === 66 || i === 154 || i === 159) await still('9e-after-' + (i + 1) + '.png');
  }
} catch (e) { errors.push('player: ' + String(e.stack || e).slice(0, 500)); }

const results = compare_lines(doc, facts);
const summary = { walk, results, errors };
if (flag('--report')) writeFileSync(flag('--report'), JSON.stringify(summary, null, 1));
const matched = results.filter((r) => r.ok).length;
console.log(`walk: ${walk.same} of ${walk.total} presses with the reference's tile, place, light and nights (${walk.navs} menu presses of the reference's Leave row left out; ${walk.skips} extra ✓ to skip the tally's count)`);
for (const d of walk.diffs.slice(0, 6)) console.log('  walk diff ' + JSON.stringify(d));
for (const r of results) console.log(`${r.ok ? 'ok  ' : 'DIFF'} line ${r.line} ${r.what}${r.ok ? '' : ': reference ' + String(JSON.stringify(r.ref)).slice(0, 220) + '; rewrite ' + String(JSON.stringify(r.rew)).slice(0, 220)}`);
console.log(`compared: ${matched} of ${results.length} match; page errors ${JSON.stringify(errors)}`);
await browser.close();
if (pair) pair.close();
process.exit(0);
