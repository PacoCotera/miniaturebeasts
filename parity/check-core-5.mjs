// Plays a step 5 replay (record-ref-5.mjs) on the rewrite's own core (store, state, rules; no LVGL, no browser) and compares every press with the reference: where each wild Loika stands after it.
// The first positions (the arrival) and her four haunts are compared once. After each press a Loika is compared when she was at ease on her routine both before and after it on the reference
// (state idle, no ease, no habit, not gone, not hidden); a Loika the reference's hearing, habit or bolt has taken is not the routine's, so the rewrite is set to where the reference has her and she is counted as not compared.
// The routine's own target tile is compared whenever both have one.
// usage: node parity/check-core-5.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference (ALL=1 lists every one)
import { readFileSync } from 'node:fs';
import { game_here } from '../src/state/game.mjs';
import { baked_place_load, baked_walk_load, BAKED_OK } from '../src/store/baked.mjs';
import { level_make } from '../src/store/level.mjs';
import { creatures_load, CREATURES_OK } from '../src/store/creatures.mjs';
import { game_new, game_set_pos, game_set_facing, game_light_spend, game_cr_go, game_cr_move, game_cr_face, game_cr_held } from '../src/state/game.mjs';
import { walk_arrive } from '../src/rules/walk.mjs';
import { press_action } from '../src/rules/press.mjs';
import { creatures_enter } from '../src/rules/creatures.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL } from '../src/input/keys.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';
import { SLOT_N, TILE_KEY } from '../src/data/creatures.mjs';

const RT = { dawn: 0, morning: 1, midday: 2, afternoon: 3, dusk: 4, dusk2: 5, night: 6 };
const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL };

const [file, ...replays] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const here = (rel) => new URL(rel, import.meta.url).pathname;
const loaded = baked_place_load(json(file));
const walk = baked_walk_load(json(here('../baked/walk.json')));
const tiles = json(here('../baked/tiles/ninja-test.json'));
const made = loaded.err === BAKED_OK ? creatures_load(loaded.place, tiles.sprites, json(here('../baked/creatures.json'))) : { err: 1 };
if (loaded.err !== BAKED_OK || walk.err !== BAKED_OK || made.err !== CREATURES_OK) { console.error('a baked file is not whole: ' + file); process.exit(2); }
const cw = made.cw;

// A Loika at ease on her routine: nothing but the day's part is moving her.
const routine = (c) => c.st === 'idle' && !c.ease && !c.hide && !c.gone && !c.hb && !c.visit && !c.visitor;

let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const lv = level_make(loaded.place.grid, walk.blocked);
  lv.cw = cw;
  cw.field_n = 0;
  cw.field.length = 0;
  const g = game_new();
  game_set_pos(g, doc.start.x, doc.start.y);
  game_set_facing(g, DIRS[doc.start.dir]);
  game_light_spend(g, doc.start.spent);
  walk_arrive(g, lv);
  creatures_enter(g, lv);
  const say = (what, i, key, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const index = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
  const tally = { start: 0, start_all: 0, haunts: 0, haunts_all: 0, tile: 0, light: 0, days: 0, match: 0, compared: 0, target: 0, target_all: 0, quiet: 0, stir: 0, busy: 0, went: 0, went_all: 0, stirred_n: 0, parts: {} };
  // the arrival: who stands where, and her four haunts as tiles of the place's sites
  for (const c of doc.start.cr) {
    tally.start_all += 1;
    const i = index(c.id);
    if (i >= 0 && game_here(g).cr_x[i] === c.x && game_here(g).cr_y[i] === c.y) tally.start += 1; else say('arrival', -1, 'start', [c.id, c.x, c.y], i < 0 ? 'not placed' : [c.id, game_here(g).cr_x[i], game_here(g).cr_y[i]]);
    tally.haunts_all += 1;
    const mine = [];
    for (let s = 0; i >= 0 && s < SLOT_N; s++) { const site = game_here(g).cr_hs[i * SLOT_N + s]; mine.push(site < 0 ? null : [cw.sites.x[site], cw.sites.y[site]]); }
    if (JSON.stringify(mine) === JSON.stringify(c.hs)) tally.haunts += 1; else say('haunts', -1, 'start', c.hs, mine);
  }
  let prev = doc.start.cr;
  doc.steps.forEach((s, n) => {
    press_action(g, lv, keys_action(KEYS[s.key]));
    const why = s.why === 'open' ? WHY_OPEN : s.why.startsWith('blocked') ? WHY_BLOCKED : s.why === 'rim' ? WHY_RIM : -1;
    if (g.x === s.x && g.y === s.y && g.last_why === why) tally.tile += 1; else say('tile', n, s.key, [s.x, s.y, s.why], [g.x, g.y, g.last_why]);
    if (g.spent === s.spent) tally.light += 1; else say('light spent', n, s.key, s.spent, g.spent);
    if (g.days === s.days) tally.days += 1; else say('days passed', n, s.key, s.days, g.days);
    // a press is the routine's own when every Loika is at ease on it both before and after; any other press is a hearing, habit, visit or stir press and is not compared
    const busy = s.cr.some((c) => { const b = prev.find((q) => q.id === c.id); return !routine(c) || !b || !routine(b); });
    const mism = [];
    if (!busy) {
      for (const c of s.cr) {
        const i = index(c.id);
        if (i < 0) { say('creature missing', n, s.key, c.id, null); continue; }
        tally.compared += 1;
        const b = prev.find((q) => q.id === c.id);
        const went = b.x !== c.x || b.y !== c.y;
        if (game_here(g).cr_x[i] === c.x && game_here(g).cr_y[i] === c.y) { tally.match += 1; if (went) { tally.went += 1; tally.went_all += 1; } tally.parts[s.part] = (tally.parts[s.part] || 0) + 1; } else mism.push(c);
        if (c.go && c.go.t) {
          tally.target_all += 1;
          const t = game_here(g).cr_go_tile[i];
          if (game_here(g).cr_go_part[i] === RT[c.go.part] && t === c.go.t[1] * TILE_KEY + c.go.t[0]) tally.target += 1; else say('target of ' + c.id, n, s.key, [c.go.part, c.go.t], [game_here(g).cr_go_part[i], t % TILE_KEY, (t / TILE_KEY) | 0]);
        }
      }
    }
    // the reference's idle stir: a Loika at her haunt in sight takes one tile off it by chance (step 10's wild ones alive, tied to her hearing). It is told by the one-tile move within one tile of her target.
    // (it keeps within a tile of the haunt she stands at, which is her target while the tile is free: so within two of the target before and after). The Loikas after the first one to stir ran after it,
    // and may take the tile it left: they are its consequence, counted with it.
    const stirred = (c) => { const b = prev.find((q) => q.id === c.id); const t = c.go && c.go.t; return b && t && Math.abs(c.x - b.x) + Math.abs(c.y - b.y) === 1 && Math.abs(c.x - t[0]) + Math.abs(c.y - t[1]) <= 2 && Math.abs(b.x - t[0]) + Math.abs(b.y - t[1]) <= 2; };
    const first_stir = mism.findIndex(stirred);
    const wrong = mism.filter((c, k) => first_stir < 0 || (k < first_stir && !stirred(c)));
    const stir = mism.length > 0 && wrong.length === 0;
    for (const c of wrong) tally.went_all += 1;
    for (const c of wrong) say('where ' + c.id + ' stands', n, s.key, [c.x, c.y, c.go && c.go.part], [game_here(g).cr_x[index(c.id)], game_here(g).cr_y[index(c.id)], game_here(g).cr_go_part[index(c.id)]]);
    if (busy) tally.busy += 1; else if (stir) { tally.stir += 1; tally.compared -= mism.length; tally.stirred_n += mism.length; } else if (mism.length === 0) tally.quiet += 1;
    if (busy || mism.length > 0) {
      // the reference has them elsewhere than the routine alone gives: they are stood where it has them
      for (const c of s.cr) {
        const i = index(c.id);
        if (i < 0) continue;
        game_cr_move(g, i, c.x, c.y, 0);
        game_cr_face(g, i, c.face);
        game_cr_held(g, i, c.held);
        game_cr_go(g, i, c.go && c.go.t ? RT[c.go.part] : -1, c.go && c.go.t ? c.go.t[1] * TILE_KEY + c.go.t[0] : -1);
      }
    }
    prev = s.cr;
  });
  const n = doc.steps.length;
  const ok = tally.start === tally.start_all && tally.haunts === tally.haunts_all && tally.match === tally.compared && tally.target === tally.target_all && tally.tile === n && tally.light === n && tally.days === n;
  console.log(`${path}: ${doc.presses} presses: arrival ${tally.start} of ${tally.start_all}, haunts ${tally.haunts} of ${tally.haunts_all}; where each Loika stands after a press: ${tally.match} of ${tally.compared} (in the ${tally.quiet + tally.stir} presses with every Loika at ease on her routine; `
    + `${tally.stir} of them had an idle stir of one tile off her haunt (step 10's), ${tally.stirred_n} Loikas not counted in that figure; ${tally.went} of ${tally.went_all} of the Loikas that walked a step; by part ${JSON.stringify(tally.parts)}); target tile ${tally.target} of ${tally.target_all}; pawn tile ${tally.tile}, light ${tally.light}, days ${tally.days} of ${n}; `
    + `not compared: ${tally.busy} presses in which the reference's hearing, a habit or a visit had a Loika${ok ? '  ALL' : ''}`);
}
process.exit(failed);
