// The played test of step 6 on the real page, in headless Chromium (a local folder, or a URL with --url): a fed day and its night as a player has it. It sets out at the first start place of seed 1, picks fruit from the nearest bush,
// walks to a wild Loika and offers it (the check button reads "Offer fruit"), lets the day run on by creeping to and fro until dusk and night (her pod closes where she stands), then either takes her up into the case
// (--takeup, the check button twice) or leaves her, and goes on through the turn to first light (she wakes on her pod's tile, or her pod rides on in the case). Keys are the keyboard's; after every press the game's
// numbers are read (window.__mbw.look()) and checked. Stills at 450 x 600 when asked: the dusk, the night with her pod, the take-up, first light.
// usage: node parity/play-6.mjs <out-folder> [--url <page url>] [--takeup]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { tile_set } from './set-files.mjs';
import { CHECK_OFFER, CHECK_TAKE_HER } from '../src/data/codes.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const takeup = args.includes('--takeup');
const [out_dir] = args.filter((a, i) => !a.startsWith('--') && (url_at < 0 || i !== url_at + 1));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const RIM_BIT = { up: 0, down: 1, left: 2, right: 3 };
const FACE_OF = { up: 0, down: 1, left: 2, right: 3 };

const blocked = tile_set().blocked;
let grid = null;   // the grid of the place he starts in, read once the page has set out
const at = (x, y) => y * grid.w + x;

// A route over the tiles a step can take as key names, round the bushes, the Loikas and the pods now in the place; to any tile of `goals`.
function route(from, goals, others) {
  const taken = new Set([...grid.feats.filter((f) => f.kind === 'b' || f.kind === 'k').map((f) => at(f.x, f.y)), ...others.map((o) => at(o.x, o.y))]);
  const walkable = (x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h && !blocked[grid.tiles[at(x, y)]] && !taken.has(at(x, y));
  const want = new Set(goals.map((g) => at(g.x, g.y)));
  const prev = new Map([[at(from.x, from.y), null]]);
  const q = [from];
  let hit = want.has(at(from.x, from.y)) ? from : null;
  while (q.length && !hit) {
    const c = q.shift();
    for (const name of Object.keys(DIRS)) {
      const x = c.x + DIRS[name][0], y = c.y + DIRS[name][1];
      if (!walkable(x, y) || prev.has(at(x, y)) || (grid.rimSteps[at(c.x, c.y)] >> RIM_BIT[name]) & 1) continue;
      prev.set(at(x, y), { c, name });
      if (want.has(at(x, y))) { hit = { x, y }; break; }
      q.push({ x, y });
    }
  }
  if (!hit) return null;
  const keys = [];
  for (let s = prev.get(at(hit.x, hit.y)); s; s = prev.get(at(s.c.x, s.c.y))) keys.unshift(s.name);
  return keys;
}

mkdirSync(out_dir, { recursive: true });
const server = url ? null : await serve(root, 0);
const browser = await chromium.launch();
let failed = 0;
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: the first of the list, seed 1, the world this walk is routed on
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });   // the local server has no Station files and no build.json: a 404 is not a page error
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  const typed = [], marks = {};
  const still = async (name) => { marks[name] = typed.length; await page.waitForTimeout(200); await page.locator('#screen').screenshot({ path: join(out_dir, `rewrite-${name}.png`) }); };
  const say = (what, ok, detail) => { if (!ok) failed = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };
  const tap = async (key) => { typed.push(key === 'Enter' ? 'confirm' : key.replace('Arrow', '').toLowerCase()); await page.keyboard.press(key); await page.waitForTimeout(30); return look(); };
  // a card (dusk, night, dawn) spends every key but the check button: it is passed first, as a player would
  const press = async (key) => {
    let s = await look();
    if (s.card_up && key !== 'Enter') s = await tap('Enter');
    return tap(key);
  };

  let r = await look();
  r = await press('Enter');
  r = await press('Enter');
  say('the check button goes into the first start place', r.phase === 2, `(phase ${r.phase}, cell ${r.cell}, at ${r.x},${r.y})`);
  const seed_dir = join(root, 'baked/land/f901589-3/seeds/1');
  const places = JSON.parse(readFileSync(join(seed_dir, 'creatures.json'), 'utf8')).places;
  grid = JSON.parse(readFileSync(join(seed_dir, 'places', Object.keys(places).find((id) => places[id].cell === r.cell) + '.json'), 'utf8')).grid;
  typed.length = 0;   // the keys in the place are the ones the reference is played with (parity/shoot-ref-6.mjs)
  const others = (s, except) => [...s.cr.filter((c) => c[0] !== except).map((c) => ({ x: c[1], y: c[2] })), ...s.hers.map((p) => ({ x: p[1], y: p[2] }))];
  const facing = (s, t) => { const dx = t.x - s.x, dy = t.y - s.y; return Math.abs(dx) + Math.abs(dy) === 1 ? (dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up') : null; };
  const face_idx = { 0: 'up', 1: 'down', 2: 'left', 3: 'right' };

  // goes beside the thing `target(r)` names and faces it; the way is made again at each press (she walks the day)
  const go_to = async (target, except) => {
    for (let guard = 0; guard < 300; guard++) {
      const t = target(r);
      if (!t) throw new Error('the target is gone');
      const f = facing(r, t);
      if (f) { if (face_idx[r.facing] !== f) r = await press(KEY[f]); return; }
      const goals = Object.values(DIRS).map(([dx, dy]) => ({ x: t.x - dx, y: t.y - dy }));
      const way = route({ x: r.x, y: r.y }, goals, others(r, except));
      r = await press(KEY[way && way.length ? way[0] : Object.keys(DIRS)[guard % 4]]);
    }
    throw new Error('could not reach the target');
  };
  const shuttle = async (until) => {
    let i = 0;
    for (let guard = 0; guard < 1500 && !until(r); guard++) {
      const was = r.spent;
      r = await press(KEY[['left', 'right', 'up', 'down'][i % 4]]);
      if (r.spent === was && r.days === 0) i += 1; else i += i % 2 === 0 ? 1 : 3;
    }
  };

  // fruit from the nearest bush
  const bushes = grid.feats.filter((f) => f.kind === 'b').map((f) => ({ x: f.x, y: f.y }));
  const near = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const bush = bushes.sort((a, b) => near(a, r) - near(b, r))[0];
  await go_to(() => bush, -1);
  r = await press('Enter');
  say('the check button picks the fruit', r.carry === 1, `(carry ${r.carry})`);

  // a Loika that is named and near; feed her
  const loika = r.cr.filter((c) => r.named.includes(c[0])).sort((a, b) => near({ x: a[1], y: a[2] }, r) - near({ x: b[1], y: b[2] }, r))[0];
  const id = loika[0];
  say('a wild Loika in the place is named at first sight', r.named.includes(id), `(named ${r.named.join()})`);
  await go_to((s) => { const c = s.cr.find((q) => q[0] === id); return c ? { x: c[1], y: c[2] } : null; }, id);
  say('facing her with fruit in the hand the check button reads Offer fruit', r.check === CHECK_OFFER, `(check ${r.check})`);
  await still('1-offer');
  const spent0 = r.spent;
  r = await press('Enter');
  say('she takes the fruit: the hand is empty, she is fed, one light spent', r.carry === 0 && r.fed.includes(id) && r.spent === spent0 + 1, `(carry ${r.carry}, fed ${r.fed.join()}, spent ${r.spent - spent0})`);
  await still('2-fed');

  // the day runs on: dusk names her, nightfall closes her pod where she stands
  await shuttle((s) => s.spent >= 505);
  await still('3-dusk');
  await shuttle((s) => s.spent >= 560);
  const pod = r.hers.find((p) => p[0] === id);
  say('at night her pod lies on the ground and she is out of the place\'s Loikas', !!pod && !r.cr.some((c) => c[0] === id), `(pods ${JSON.stringify(r.hers)}, spent ${r.spent}, days ${r.days}, cell ${r.cell}, wild ${r.cr.length}, card ${r.card_up})`);
  await still('4-night-pod');

  if (takeup) {
    await go_to(() => ({ x: pod[1], y: pod[2] }), -1);
    say('facing her pod the check button reads Take her up', r.check === CHECK_TAKE_HER, `(check ${r.check})`);
    r = await press('Enter');
    say('the first press opens the confirm and spends nothing', r.confirm >= 0, `(confirm ${r.confirm})`);
    await still('5-confirm');
    const spent_confirm = r.spent;
    r = await press('i');
    say('the Case key does nothing while the confirm waits: the confirm stays, no Case opens', r.confirm >= 0 && !r.case_open, `(confirm ${r.confirm}, case ${r.case_open})`);
    r = await press('Escape');
    say('back while the confirm waits leaves her asleep: the confirm is shut, the light the same, her pod on the ground, no menu',
      r.confirm === -1 && r.spent === spent_confirm && r.hers.some((p) => p[0] === id) && !r.menu, `(confirm ${r.confirm}, spent ${r.spent - spent_confirm}, menu ${r.menu})`);
    r = await press('Enter');
    say('the check button opens the confirm again', r.confirm >= 0, `(confirm ${r.confirm})`);
    r = await press('Enter');
    say('the second takes her up: her pod is in the case, not on the ground', r.case_hers.includes(id) && r.hers.length === 0, `(case ${r.case_hers.join()}, ground ${r.hers.length})`);
    await still('6-took-her');
  }

  // through the turn to first light
  await shuttle((s) => s.days >= 1 && (takeup || s.hers.length === 0));   // her pod opens at the start of morning, after the day turns (docs/differences.md, rewrite-night-pod-1)
  for (let k = 0; k < 3; k++) r = await press(KEY.left);
  const woke = r.cr.some((c) => c[0] === id);
  if (takeup) say('first light: her pod stays asleep in the case, she is not in the place', r.case_hers.includes(id) && !woke, `(case ${r.case_hers.join()}, in the place ${woke})`);
  else say('first light: her pod opened and she stands in the place again', woke && r.hers.length === 0, `(in the place ${woke}, pods ${r.hers.length})`);
  say('a new day: nobody is fed', r.days === 1 && r.fed.length === 0, `(days ${r.days}, fed ${r.fed.length})`);
  await still('7-first-light');
  say('no page error', errors.length === 0, errors.length ? errors.join(' | ') : '');
  writeFileSync(join(out_dir, 'keys.json'), JSON.stringify({ cell: r.cell, takeup, keys: typed, marks }));
} finally {
  await browser.close();
  if (server) server.close();
}
process.exit(failed);
