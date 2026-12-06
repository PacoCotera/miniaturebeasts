// The played test of step 10 on the real page, in headless Chromium (a local folder, or a URL with --url): the event-to-effect table at work. Three games on seed 1:
//   1. with motion: the whole way of the replay parity/replays/end-s1-c196-journey-pod.json (into cell 195, 211, the slab pushed, the pod taken, the Call made). After each press what it set going is read
//      (window.__mbw.look().fx): the push sounds the slab and bursts, the pod's take sounds the pod, bursts and floats a pod chip, the Call rings, and a minute later nothing is left. Then a supply taken
//      (the table's row for what a slab left), the counter climbing and its bracket, the mute, the end tally's sounds, and a wild one standing with her bob.
//   2. with less motion asked for: the same way; nothing bursts, rings or bobs, the sounds still play.
// The keys are the keyboard's. Stills of the canvas at 450 x 600 go to --stills when asked (the bursts, the pulse, the chip, the counter).
// usage: node parity/play-10.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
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
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const SND = { fruit: 1, pod: 2, slab: 3, feed: 4, tally_pod: 5, tally_settle: 6 };
const EV = { took_pod: 12, took_left: 13, fed: 15 };
const MAT_S = 2;
const journey = JSON.parse(readFileSync(join(root, 'parity/replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;
if (stills) mkdirSync(stills, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
let failed = 0;
const say = (what, ok, detail) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };

async function open(motion) {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: motion ? 'no-preference' : 'reduce' })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list (seed 1, start cell 196)
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(40); return look(); };
  const still = async (name) => { if (stills) await page.locator('#screen').screenshot({ path: join(stills, name + '.png') }); };
  const shot = async () => (await page.locator('#screen').screenshot()).toString('base64');
  return { page, errors, look, press, still, shot };
}

// 1. with motion
{
  const t = await open(true);
  let r = await t.press('Enter');
  let before = r.fx;
  const first = {};
  for (let i = 0; i < journey.length; i++) {
    const was = r;
    r = await t.press(KEY[journey[i]]);
    const sound = r.fx.played > before.played ? r.fx.last : 0;
    if (sound === SND.slab && !first.slab) { first.slab = { i, fx: r.fx }; await t.still('push-0040ms'); }
    if (sound === SND.pod && !first.pod) { first.pod = { i, fx: r.fx }; await t.still('pod-0040ms'); await t.page.waitForTimeout(110); await t.still('pod-0150ms'); await t.page.waitForTimeout(400); await t.still('pod-0550ms'); r = await t.look(); }
    if (r.calls > was.calls && !first.call) { first.call = { i, fx: r.fx }; await t.still('call-0040ms'); }
    if (r.fx.bump === 1 && !first.bump) first.bump = { i, fx: r.fx };
    before = r.fx;
  }
  say('1. the way in the replay ends in cell 196 with the pod in the case', r.cell === 196 && r.pods_in_case === 1 && r.phase === 2, `(cell ${r.cell}, pods ${r.pods_in_case})`);
  say('1. the push plays the slab\'s blip and bursts, with a glint', !!first.slab && first.slab.fx.bursts >= 1 && first.slab.fx.glints >= 1, JSON.stringify(first.slab));
  say('1. the pod\'s take plays the pod\'s blips, bursts and floats a pod chip', !!first.pod && first.pod.fx.bursts >= 1 && first.pod.fx.floats.some((f) => f[2] === -1), JSON.stringify(first.pod));
  say('1. the Call sends its ring out', !!first.call && first.call.fx.pulse === 1, JSON.stringify(first.call));
  await t.page.waitForTimeout(1500);
  r = await t.look();
  say('1. a moment later nothing is left of them', r.fx.bursts === 0 && r.fx.floats.length === 0 && r.fx.glints === 0 && r.fx.pulse === 0 && r.fx.bump === 0, JSON.stringify(r.fx));

  // a supply taken: the table's row for what a slab left: the +N chip, the counter climbing, its bracket
  const hold0 = r.hold[MAT_S];
  r = await (async () => { await t.page.evaluate(([k, a, b, m, n]) => window.__mbw.emit(k, a, b, m, n), [EV.took_left, MAT_S, 3, MAT_S, 3]); return t.look(); })();
  say('1. a take of 3 Essence floats +3 and rings the Essence counter', r.hold[MAT_S] === hold0 + 3 && r.fx.floats.some((f) => f[2] === MAT_S && f[3] === 3) && r.fx.pops[MAT_S] === 1, JSON.stringify(r.fx));
  await t.page.waitForTimeout(100);
  await t.still('counter-0140ms');
  await t.page.waitForTimeout(500);
  await t.still('counter-0640ms');
  // the mute
  const played = (await t.look()).fx.played;
  await t.page.evaluate(() => { const box = document.getElementById('op-mute'); box.checked = true; box.dispatchEvent(new Event('change')); });
  await t.page.evaluate(([k]) => window.__mbw.emit(k, 0, 0, 0, 0), [EV.took_pod]);
  r = await t.look();
  say('1. the mute plays nothing (the burst still shows)', r.fx.on === 0 && r.fx.played === played && r.fx.bursts >= 1, JSON.stringify(r.fx));
  await t.page.evaluate(() => { const box = document.getElementById('op-mute'); box.checked = false; box.dispatchEvent(new Event('change')); });
  // the wild ones alive: the picture beats between two stills of one place
  r = await t.look();
  await t.page.waitForTimeout(1500);
  const stills_seen = [];   // stills every 50 ms for two seconds: the beat shows as a second picture, and the first comes back
  for (let i = 0; i < 40; i++) { stills_seen.push(await t.shot()); await t.page.waitForTimeout(50); }
  const changed = stills_seen.findIndex((s) => s !== stills_seen[0]);
  say('1. she is in the place', r.cr.length > 0, '(' + r.cr.length + ' wild)');
  say('1. the view beats: it changes to a second picture and comes back to the first', changed > 0 && stills_seen.indexOf(stills_seen[0], changed) > changed, '');
  // the end tally: its counts tick, the settle comes
  r = await t.press('m');
  r = await t.press('ArrowDown');
  r = await t.press('ArrowDown');   // the place's menu: her page (a named Loika is in sight), the Map, End expedition
  r = await t.press('Enter');
  const tally_from = r.fx.played;
  await t.page.waitForTimeout(2600);
  r = await t.look();
  say('1. the end tally knocks for the pod and settles', r.end_case === 1 && r.fx.played >= tally_from + 2 && r.fx.last === SND.tally_settle, JSON.stringify([tally_from, r.fx.played, r.fx.last]));
  say('1. no page error', t.errors.length === 0, t.errors.join(' | '));
  await t.page.context().close();
}

// 2. with less motion asked for
{
  const t = await open(false);
  let r = await t.press('Enter');
  let sounds = 0;
  let before = r.fx.played;
  let shown = 0;
  for (const k of journey) {
    r = await t.press(KEY[k]);
    if (r.fx.played > before) sounds += 1;
    before = r.fx.played;
    if (r.fx.bursts > 0 || r.fx.pulse > 0 || r.fx.bump > 0) shown += 1;
  }
  say('2. less motion: no burst, ring or jitter', shown === 0, '(' + shown + ' presses)');
  say('2. less motion: the sounds still play', sounds >= 2, '(' + sounds + ' sounds)');
  const a = await t.shot();
  await t.page.waitForTimeout(450);
  const b = await t.shot();
  say('2. less motion: she stands still', a === b);
  say('2. no page error', t.errors.length === 0, t.errors.join(' | '));
  await t.page.context().close();
}

await browser.close();
if (server) server.close();
process.exit(failed);
