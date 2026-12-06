// The played test of step 9d on the real page, in headless Chromium, with the Station beside it (served by tools/serve-pair.mjs, or the deployed URL with --url): a player ends an expedition, docks, the crate crosses to
// the Station, lifts the Companion and sets out again.
//   1. the way of parity/replays/end-s1-c196-journey-pod.json (the pod taken), the menu, End expedition, ✓ to skip the count and ✓ to end: a crate in the Bay, the Companion's sealed screen;
//   2. the Dock control: the Companion is seated, the page turns to the Station, the Station's own page opens (the Dock key reads "Docked"), the crate leaves the Companion's Bay ("The Station has them · 1 pod");
//   3. the Station's own keys (Pods, Home) are pressed on the page: the Station answers (its own screen changes), and the Companion's keys are not the keyboard's while it is in view;
//   4. Lift: the Companion is back, not seated; ✓ on the sealed screen is "Next expedition" (the start map), ✓ again sets out: expedition 2, the Probe's plates as the Station left them;
//   5. the freeze: set out, Dock mid-expedition, an arrow is refused with the dock's line and nothing moves, the chip "Docked" is in the top bar; Lift and the arrow walks.
// Stills at 450 x 600 (the Companion) and at 412 x 915 (the whole page, as a phone shows it), when a folder is given.
// usage: node parity/play-9d.mjs <out-folder> [--url <page url>] [--station-root <folder of the staged Station>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servePair } from '../tools/serve-pair.mjs';
import { MSG_DOCKED, MSG_STATION_HAS } from '../src/data/codes.mjs';   // the message codes, read from the page's own table

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const station_root = flag('--station-root') || join(root, '.scratch/station-stage/station-ref');
const out_dir = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const PHASE_START = 0;
const PHASE_MAP = 1;
const PHASE_PLACE = 2;
const PHASE_SEALED = 3;
const journey = JSON.parse(readFileSync(join(root, 'parity/replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;

mkdirSync(out_dir, { recursive: true });
const pair = url ? null : await servePair({ rewrite: root, station: station_root, portA: 0, portB: 0 });
const base = url || pair.rewriteOrigin + '/src/index.html';
const browser = await chromium.launch();
let failed = 0;
const say = (what, ok, detail) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };

async function open(width, height) {
  const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/no-caddy|404/.test(m.text())) errors.push(m.text()); });
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  return { page, errors };
}
const tools = (page, tag = '') => ({
  look: () => page.evaluate(() => window.__mbw.look()),
  press: async (key) => { await page.keyboard.press(key); await page.waitForTimeout(40); return page.evaluate(() => window.__mbw.look()); },
  still: async (name, whole) => { await page.waitForTimeout(300); await (whole ? page : page.locator('#screen')).screenshot({ path: join(out_dir, tag + name) }); },
  until: async (fn, arg, ms = 20000) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } },
  key: (id) => page.locator(id),
});

async function end_expedition(page, t) {
  let r = await t.press('Enter');
  for (const k of journey) r = await t.press(KEY[k]);
  r = await t.press('m');
  r = await t.press('ArrowDown');
  r = await t.press('ArrowDown');   // her page (a named Loika is in sight), the Map, End expedition
  r = await t.press('Enter');
  await page.evaluate(() => window.__mbw.tally(-1));   // the count-up is at its end
  r = await t.press('Enter');
  if (r.phase !== PHASE_SEALED) r = await t.press('Enter');
  return r;
}

// One whole game at a window's size: the stills go in the folder with `tag` before their names.
async function play(width, height, tag) {
  const { page, errors } = await open(width, height);
  const t = tools(page, tag);
  const present = (await page.locator('#tab-station').getAttribute('aria-disabled')) !== 'true';
  say('0. the Station is on this server (its half of the switch is lit)', present);
  if (!present) throw new Error('no Station: nothing more to play');
  let r = await end_expedition(page, t);
  say('1. the expedition ends: sealed screen, one crate in the Bay, the number moves on', r.phase === PHASE_SEALED && r.bay === 1 && r.exp_n === 2, `(phase ${r.phase}, bay ${r.bay}, expedition ${r.exp_n})`);
  say('1. the Dock key is lit with the crate aboard', (await t.key('#dock-key').textContent()).includes('1 of 3 crates aboard'), await t.key('#dock-key').textContent());
  await t.still('9d-1-sealed.png');
  await t.still('9d-1-page-sealed.png', true);

  // 2. Dock
  await t.key('#dock-key').click();
  r = await t.look();
  say('2. Dock: the Companion is seated', r.seated === 1);
  say('2. the page turns to the Station (a crate went with the dock)', await page.locator('#station-view').isVisible() && !(await page.locator('#companion-view').isVisible()));
  const took = await t.until(() => window.__mbw.look().bay === 0 && window.__mbw.look().dock_seen >= 1);
  r = await t.look();
  say('2. the crate crosses: it leaves the Companion\'s Bay once the Station has it', took && r.bay === 0, `(bay ${r.bay}, dock count ${r.dock_seen})`);
  say('2. the Station says it has them (the line of the dock)', r.msg === MSG_STATION_HAS, `(msg ${r.msg})`);
  say('2. the Dock key reads docked', (await t.key('#dock-key').textContent()).startsWith('Docked'), await t.key('#dock-key').textContent());
  await page.waitForTimeout(1500);
  await t.still('9d-2-page-station.png', true);

  // 3. the Station's own keys
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(600);
  await t.still('9d-3-station-pods.png', true);
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(600);
  await t.still('9d-3-station-home.png', true);
  r = await t.look();
  say('3. the Companion did not hear the Station\'s keys', r.phase === PHASE_SEALED && r.bay === 0);
  await page.keyboard.press('ArrowUp');
  r = await t.look();
  say('3. a keyboard arrow while the Station is in view is the Station\'s, not the Companion\'s', r.phase === PHASE_SEALED);

  // 4. Lift, Next expedition, set out
  await t.key('#dock-key').click();
  r = await t.look();
  say('4. Lift: the Companion is not seated and is in view again', r.seated === 0 && await page.locator('#companion-view').isVisible());
  await t.until(() => document.getElementById('dock-word').textContent.startsWith('Dock'));
  await t.still('9d-4-lifted.png');
  r = await t.press('Enter');
  say('4. ✓ on the sealed screen, "Next expedition": the start map', r.phase === PHASE_START, `(phase ${r.phase})`);
  await t.still('9d-4-next.png');
  r = await t.press('Enter');
  say('4. ✓ sets out: expedition 2, the reach view', r.phase === PHASE_MAP && r.exp_n === 2 && r.seated === 0, `(phase ${r.phase}, expedition ${r.exp_n}, seated ${r.seated}, plates ${r.exp_shield} of ${r.exp_smax})`);
  await t.still('9d-4-expedition-2.png');
  await t.still('9d-4-page-expedition-2.png', true);

  // 5. the freeze
  r = await t.press('Enter');
  say('5. into the place', r.phase === PHASE_PLACE, `(phase ${r.phase})`);
  const at = [r.x, r.y];
  await t.key('#dock-key').click();
  r = await t.look();
  say('5. Dock in the middle of the expedition: seated', r.seated === 1);
  await page.waitForTimeout(400);   // a Dock with nothing aboard stays on the Companion
  r = await t.press('ArrowUp');
  say('5. an arrow while docked is refused with the dock\'s line and nothing moves', r.msg === MSG_DOCKED && r.x === at[0] && r.y === at[1], `(msg ${r.msg}, at ${r.x},${r.y})`);
  await t.still('9d-5-frozen.png');
  await t.key('#dock-key').click();
  r = await t.press('ArrowUp');
  say('5. Lift: the arrow walks again', r.seated === 0 && (r.x !== at[0] || r.y !== at[1]), `(at ${r.x},${r.y})`);
  say('no page error', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

try {
  await play(450, 600, '450x600-');
  await play(412, 915, '412x915-');
} catch (e) {
  failed = 1;
  console.log('FAIL ' + e.message);
} finally {
  await browser.close();
  if (pair) pair.close();
}
process.exit(failed);
