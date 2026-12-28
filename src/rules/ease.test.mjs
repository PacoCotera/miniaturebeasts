// Unit tests of rules/ease.mjs: the carry table, sight, the stay, the ease's ticks, the writers called from creatures_tick (a creeping
// step, a walking step, a Call, a fed Loika, fruit in the hand), her bolt and
// its end, the sleeper, and the night's close. Made-up open places (no baked land). Run: node --test src/rules/ease.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ease_env_fill, ease_carry, ease_los, ease_heard, ease_stay_at, ease_stay_left, ease_tick, ease_wary_row, ease_gone_step, ease_step,
} from './ease.mjs';
import { creatures_tick } from './creatures.mjs';
import { MSG_EASE_SAY } from '../data/codes.mjs';
import { EASE_SAY_HEARD, EASE_SAY_STAYED, EASE_SAY_GONE, EASE_PRI, EASE_PRI_GONE } from '../data/ease.mjs';
import { game_cr_ease_set } from '../state/creature-routine.mjs';
import { habit_ease } from './habit.mjs';
import { wind_at } from './wind.mjs';
import { game_new, game_set_pos, game_set_cell, game_light_spend, game_here, game_set_carry } from '../state/game.mjs';
import { night_fed_add, night_met_add, night_sleep_set } from '../state/night.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { GAIT_CREEP, GAIT_WALK, EASE_GRAZE, EASE_UP, EASE_WATCH, EASE_GONE, EASE_EV_NONE, EASE_EV_HEARD, EASE_EV_GONE, EASE_EV_SETTLED, EASE_EV_STIRRED, GONE_NIGHT_AT, GONE_NONE, GONE_REST } from '../data/ease.mjs';
import { FAM_TREES, RT_DAWN, RT_MORNING, RT_DUSK, RT_NIGHT, TILE_KEY, ST_EAT, ST_IDLE, ST_WATCH } from '../data/creatures.mjs';
import { FAM_SWEEPS } from '../data/tileset.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { DAY_PLAYED } from '../data/habit.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { WD_BAND_X, WD_BANK_X, WD_BANK_Y } from '../data/weather.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_go, game_cr_state, game_cr_slide } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { sites_new } from '../state/sites.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, tiles) {
  const p = place_hand(w, h);
  if (tiles) p.tiles.set(tiles);
  const lv = level_make(p, blocked);
  lv.veilable.fill(1);
  // a bolt sends her to her next haunt and her routine walks: the place's sites (none here) and the walk's fields
  lv.cw = {
    sites: sites_new(), seed: 7, field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(w * h),
    scratch: new Int16Array(w * h), loika_n: 0, loika_id: new Int16Array(12),
  };
  return lv;
}
const ID = 8;

// A Loika (wary w) at (5, 5), the explorer at (px, 5), the clock at `spent` (the morning: 180).
function scene(px, wary = 50, spent = 180, lv = field(20, 16), rt = RT_MORNING) {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, px, 5);
  game_light_spend(g, spent);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 5, y: 5, wary, drive: 60 }));
  game_cr_go(g, i, rt, 5 * TILE_KEY + 5);
  return { g, lv, i };
}
// A seed whose wind at part 1 of the land of cell 40 blows north: a step to the east or west of her is across it.
function north_seed() {
  for (let seed = 1; ; seed++) if (wind_at(seed, 40, 1) === 0) return seed;
}
const step = (moved, gait, px, py) => ({ moved, gait, px, py, turned: 0 });
const ease = (s) => game_here(s.g).cr_ease[s.i];

test('a step carries by its gait: a creep 2 tiles, a walk 4, never under 1; her wariness is a row of the table', () => {
  const s = scene(9, 50);
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_CREEP), 2);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 4);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 1 }, 9, 5, GAIT_CREEP), 3);
  assert.equal(ease_carry({ x: 5, y: 5, wary: -1 }, 9, 5, GAIT_CREEP), 1);
  assert.equal([0, 33, 34, 66, 67, 100].map(ease_wary_row).join(), '-1,-1,0,0,1,1');
});

test('the ground the step lands on: tall grass takes a tile off, sand adds one, a prop of grass is cover too', () => {
  const tiles = new Uint8Array(20 * 16);
  tiles[5 * 20 + 8] = 1;   // tall grass
  tiles[5 * 20 + 9] = 4;   // sand
  const s = scene(9, 50, 180, field(20, 16, tiles));
  s.lv.cw = { sites: sites_new(), seed: north_seed(), prop_n: 1, prop_x: [10], prop_y: [5], prop_fam: [FAM_SWEEPS] };
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 8, 5, GAIT_WALK), 3);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 5);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 10, 5, GAIT_WALK), 3);
});

test('the wind: with it blowing from her to the step the carry is a tile less, against it two more, across it as is', () => {
  const s = scene(9, 50);
  s.lv.cw = { sites: sites_new(), seed: 7, prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  const wind = wind_at(7, s.g.cell, 1);   // 0 north, 1 east, 2 south, 3 west
  ease_env_fill(s.g, s.lv, 1);
  const along = [[5, 4], [6, 5], [5, 6], [4, 5]][wind];
  const against = [[5, 6], [4, 5], [5, 4], [6, 5]][wind];
  const across = [[6, 5], [5, 6], [6, 5], [5, 4]][wind];
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, along[0], along[1], GAIT_CREEP), 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, against[0], against[1], GAIT_CREEP), 4);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, across[0], across[1], GAIT_CREEP), 2);
});

test('rain takes a tile off the carry and a fog bank two; a cave has neither', () => {
  const s = scene(9, 50);
  s.lv.cw = { sites: sites_new(), seed: 7, prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 4);
  s.g.weather.band_on = 1;
  s.g.weather.values[WD_BAND_X] = 7;   // the band's centre is the column of cell 40 (8)
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 3, 'rain');
  s.g.weather.bank_on = 1;
  s.g.weather.bank_at = 0;
  s.g.weather.values[WD_BANK_X] = 8.5;
  s.g.weather.values[WD_BANK_Y] = 2.5;
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 1, 'rain and fog: 4 - 1 - 2');
  s.lv.ground = GROUND_CAVE;
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 4, 'a cave has neither');
});

test('sight is blocked by a prop or a rock on a tile between, never by the two ends', () => {
  const tiles = new Uint8Array(20 * 16);
  tiles[5 * 20 + 7] = 7;   // a rock
  const s = scene(9, 50, 180, field(20, 16, tiles));
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_los(9, 5, 5, 5), 0);
  assert.equal(ease_los(7, 5, 5, 5), 1, 'the rock is the end of the line');
  assert.equal(ease_los(9, 8, 5, 8), 1);
  const p = scene(9, 50);
  p.lv.cw = { sites: sites_new(), seed: north_seed(), prop_n: 1, prop_x: [7], prop_y: [5], prop_fam: [FAM_TREES] };
  ease_env_fill(p.g, p.lv, 1);
  assert.equal(ease_los(9, 5, 5, 5), 0);
  assert.equal(ease_heard({ x: 5, y: 5, wary: 0 }, 9, 5, GAIT_WALK), 0);
  assert.equal(ease_heard({ x: 5, y: 5, wary: 0 }, 8, 6, GAIT_WALK), 1);
});

test('she hears a step inside the ring (round) and not outside it', () => {
  const s = scene(9, 50);
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_heard({ x: 5, y: 5, wary: 0 }, 7, 5, GAIT_CREEP), 1);
  assert.equal(ease_heard({ x: 5, y: 5, wary: 0 }, 8, 5, GAIT_CREEP), 0);
  assert.equal(ease_heard({ x: 5, y: 5, wary: 0 }, 7, 7, GAIT_CREEP), 0, 'the corner is 2.83 tiles off');
  assert.equal(ease_heard({ x: 5, y: 5, wary: 0 }, 8, 5, GAIT_WALK), 1);
});

test('the stay is 10 less twice the creeping carry, counted down from the light he has stayed', () => {
  const s = scene(6, 50);
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_stay_at({ x: 5, y: 5, wary: 0 }, 6, 5), 6);
  assert.equal(ease_stay_at({ x: 5, y: 5, wary: 1 }, 6, 5), 4);
  assert.equal(ease_stay_left(s.g, s.i, 6, 5), 6, 'wary 50 is steady: a creeping carry of 2');
  assert.equal(ease_stay_left(s.g, s.i, 9, 5), -1, 'further than 2 tiles: no count');
});

test('her ease: a first heard step is watching, a second a bolt; two quiet actions lower ears up, three lower watching', () => {
  const s = scene(9);
  assert.equal(ease_tick(s.g, s.i, 1, 0), EASE_EV_HEARD);
  assert.equal(ease(s), EASE_WATCH);
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_NONE);
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_NONE);
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_SETTLED);
  assert.equal(ease(s), EASE_UP);
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_NONE);
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_SETTLED);
  assert.equal(ease(s), EASE_GRAZE);
  assert.equal(ease_tick(s.g, s.i, 1, 0), EASE_EV_HEARD);
  assert.equal(ease_tick(s.g, s.i, 1, 0), EASE_EV_GONE);
  assert.equal(ease(s), EASE_GONE);
  assert.equal(ease_tick(s.g, s.i, 1, 0), EASE_EV_NONE, 'a bolted one is not heard again');
});

test('a sleeper\'s first heard step only stirs her; after that she is heard as awake', () => {
  const s = scene(9);
  assert.equal(ease_tick(s.g, s.i, 1, 1), EASE_EV_STIRRED);
  assert.equal(ease(s), EASE_UP);
  assert.equal(ease_tick(s.g, s.i, 1, 1), EASE_EV_HEARD);
  assert.equal(ease(s), EASE_WATCH);
});

test('a creeping step into her ring raises her ease from creatures_tick; one outside does not', () => {
  const near = scene(7);
  creatures_tick(near.g, near.lv, 0, step(1, GAIT_CREEP, 8, 5));
  assert.equal(ease(near), EASE_WATCH);
  assert.equal(habit_ease(near.g, near.i), EASE_WATCH);
  const far = scene(9);
  creatures_tick(far.g, far.lv, 0, step(1, GAIT_CREEP, 10, 5));
  assert.equal(ease(far), EASE_GRAZE);
  const walk = scene(9);
  creatures_tick(walk.g, walk.lv, 0, step(1, GAIT_WALK, 10, 5));
  assert.equal(ease(walk), EASE_WATCH, 'a walking step carries 4 tiles');
});

test('her ease changing in sight is said: a heard step, a heard stay, and the second heard step; nothing when unseen', () => {
  const said = (g) => Array.from({ length: g.note_n }, (_, k) => [g.note_kind[k], g.note_a[k], g.note_b[k], g.note_pri[k]]);
  const near = scene(7);
  creatures_tick(near.g, near.lv, 0, step(1, GAIT_CREEP, 8, 5));
  assert.deepEqual(said(near.g), [[MSG_EASE_SAY, ID, EASE_SAY_HEARD, EASE_PRI]]);
  const again = scene(7);
  game_cr_ease_set(again.g, again.i, EASE_WATCH, 0);
  creatures_tick(again.g, again.lv, 0, step(1, GAIT_CREEP, 8, 5));
  assert.deepEqual(said(again.g), [[MSG_EASE_SAY, ID, EASE_SAY_GONE, EASE_PRI_GONE]]);
  const stay = scene(6);
  for (let k = 0; k < 7; k++) creatures_tick(stay.g, stay.lv, 0, step(0, 0, 6, 5));
  assert.deepEqual(said(stay.g), [[MSG_EASE_SAY, ID, EASE_SAY_STAYED, EASE_PRI]]);
  const dark = scene(9, 50, 1680);
  creatures_tick(dark.g, dark.lv, 0, step(1, GAIT_WALK, 9, 5));
  assert.equal(ease(dark), EASE_WATCH, 'a walking step 4 tiles off is heard');
  assert.deepEqual(said(dark.g).filter((n) => n[0] === MSG_EASE_SAY), [], 'a night, outside the lamp: not in sight');
});

test('a Call (no step) runs only the stay: within 2 tiles it counts, the count past the stay is a heard step; beyond 2 tiles the count is reset', () => {
  const s = scene(6);
  const none = step(0, 0, 6, 5);
  for (let k = 0; k < 6; k++) creatures_tick(s.g, s.lv, 0, none);
  assert.equal(game_here(s.g).cr_crowd[s.i], 6);
  assert.equal(ease(s), EASE_GRAZE);
  creatures_tick(s.g, s.lv, 0, none);
  assert.equal(ease(s), EASE_WATCH, 'the seventh light is past the stay');
  assert.equal(game_here(s.g).cr_crowd[s.i], 0);
  game_set_pos(s.g, 12, 5);
  game_here(s.g).cr_crowd[s.i] = 3;
  creatures_tick(s.g, s.lv, 0, none);
  assert.equal(game_here(s.g).cr_crowd[s.i], 0);
});

test('a fed Loika is not heard for his creeping steps or the stay, but a walking step still counts', () => {
  const a = scene(7);
  night_fed_add(a.g.night, ID);
  creatures_tick(a.g, a.lv, 0, step(1, GAIT_CREEP, 8, 5));
  assert.equal(ease(a), EASE_GRAZE);
  creatures_tick(a.g, a.lv, 0, step(0, 0, 7, 5));
  assert.equal(game_here(a.g).cr_crowd[a.i], 0, 'no count for a fed one');
  creatures_tick(a.g, a.lv, 0, step(1, GAIT_WALK, 8, 5));
  assert.equal(ease(a), EASE_WATCH);
});

test('holding fruit, his creeping steps toward her are not heard (nor counted); steps away are', () => {
  const toward = scene(7);
  game_set_carry(toward.g, 1);
  creatures_tick(toward.g, toward.lv, 0, step(1, GAIT_CREEP, 8, 5));
  assert.equal(ease(toward), EASE_GRAZE);
  assert.equal(game_here(toward.g).cr_crowd[toward.i], 0);
  const away = scene(7);
  game_set_carry(away.g, 1);
  creatures_tick(away.g, away.lv, 0, step(1, GAIT_CREEP, 6, 5));
  assert.equal(ease(away), EASE_WATCH);
});

test('a bolt is kept with its end: a day\'s ends at the next part of day, a night\'s at the next night', () => {
  const day = scene(7);
  bolt_now(day);
  const pl = game_here(day.g);
  assert.equal(pl.cr_ease[day.i], EASE_GONE);
  assert.equal(pl.cr_gone[day.i], 1);
  assert.equal(pl.cr_gone_key[day.i], 1, 'made in the morning');
  ease_gone_step(day.g, day.i, 0);
  assert.equal(pl.cr_gone[day.i], 1, 'the same part of day: still gone');
  game_light_spend(day.g, 420);   // midday
  ease_gone_step(day.g, day.i, 0);
  assert.equal(pl.cr_gone[day.i], 0);
  assert.equal(pl.cr_ease[day.i], EASE_GRAZE);
  assert.equal(pl.cr_gone_key[day.i], GONE_NONE);
  const night = scene(7, 50, 1680, field(20, 16), RT_NIGHT);
  bolt_now(night);
  assert.equal(game_here(night.g).cr_gone_key[night.i], GONE_NIGHT_AT + night.g.days);
  night.g.days += 1;
  creatures_tick(night.g, night.lv, 0, step(0, 0, 7, 5));
  assert.equal(game_here(night.g).cr_gone[night.i], 0);
});

test('a night\'s bolt is still hers in the action that turns the day, and ends in the next', () => {
  const s = scene(7, 50, 1770, field(20, 16), RT_NIGHT);
  bolt_now(s);
  const pl = game_here(s.g);
  s.g.days += 1;   // the action's light ended the day
  ease_gone_step(s.g, s.i, 1);
  assert.equal(pl.cr_gone[s.i], 1, 'the press that turns the day');
  ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 0, 'the next action');
});

test('a day\'s bolt ends once he has stayed more than 4 tiles off for six actions; nearer resets the count', () => {
  const s = scene(7);
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_WALK, 8, 5));
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_WALK, 7, 5));
  game_set_pos(s.g, 12, 5);
  const pl = game_here(s.g);
  for (let k = 0; k < GONE_REST - 1; k++) ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 1);
  assert.equal(pl.cr_gone_rest[s.i], GONE_REST - 1);
  game_set_pos(s.g, 7, 5);
  ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone_rest[s.i], 0);
  game_set_pos(s.g, 12, 5);
  for (let k = 0; k < GONE_REST; k++) ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 0);
});

test('a sleeper at her bed whose sleep is recorded is stirred by a first heard step, not watching', () => {
  const s = scene(7, 50, 1680);
  const pl = game_here(s.g);
  night_met_add(s.g.night, ID, 1);
  night_sleep_set(s.g.night, ID, DAY_PLAYED);
  assert.equal(pl.cr_ease[s.i], 0);
  assert.equal(ease_tick(s.g, s.i, 1, 1), EASE_EV_STIRRED);
});

// A Loika who has bolted from two walking steps heard from the east: gone, her ease and counts as the bolt left them.
test('a bolt with no key ends at once: she is at ease again (index.html:2323)', () => {
  const s = scene(7);
  bolt_now(s);
  const pl = game_here(s.g);
  assert.equal(pl.cr_gone[s.i], 1);
  pl.cr_gone_key[s.i] = GONE_NONE;
  ease_gone_step(s.g, s.i, 0);
  assert.deepEqual([pl.cr_gone[s.i], pl.cr_ease[s.i]], [0, EASE_GRAZE]);
});

// Two heard steps bolt her; she runs from him (rules/flight.mjs) and then watches, which is not what these tests are about, so she is put
// back on her tile, idle, with her bolt kept.
function bolt_now(s) {
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_WALK, 8, 5));
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_WALK, 7, 5));
  game_cr_state(s.g, s.i, ST_IDLE, 0);
  game_cr_slide(s.g, s.i, 5, 5, 1);
}

test('the carry is never under 1, with cover, the wind, rain and a calm Loika all taking from it', () => {
  const tiles = new Uint8Array(20 * 16);
  tiles[4 * 20 + 5] = 1;   // tall grass, north of her
  const s = scene(9, 50, 180, field(20, 16, tiles));
  s.lv.cw = { seed: north_seed(), prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  s.g.weather.band_on = 1;
  s.g.weather.values[WD_BAND_X] = 7;   // rain over the column of cell 40
  ease_env_fill(s.g, s.lv, 1);
  assert.equal(ease_carry({ x: 5, y: 5, wary: -1 }, 5, 4, GAIT_CREEP), 1, '2 creeping - 1 cover - 1 downwind - 1 rain - 1 calm is -2');
});

test('the stay count is reset when he is beyond 2 tiles, and 3 tiles off is beyond: by a Call and by a heard step', () => {
  const call = scene(8);
  game_here(call.g).cr_crowd[call.i] = 5;
  creatures_tick(call.g, call.lv, 0, step(0, 0, 8, 5));
  assert.equal(game_here(call.g).cr_crowd[call.i], 0);
  const walk = scene(8);
  game_here(walk.g).cr_crowd[walk.i] = 5;
  creatures_tick(walk.g, walk.lv, 0, step(1, GAIT_WALK, 9, 5));
  assert.equal(ease(walk), EASE_WATCH, 'the walking step carries 4 tiles');
  assert.equal(game_here(walk.g).cr_crowd[walk.i], 0, 'a heard step from 3 tiles off ends the count');
});

test('a heard step starts her quiet count again', () => {
  const s = scene(9);
  ease_tick(s.g, s.i, 0, 0);   // one quiet action at grazing
  assert.equal(ease_tick(s.g, s.i, 1, 1), EASE_EV_STIRRED);
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_NONE, 'one quiet action since the step: ears up stays');
  assert.equal(ease_tick(s.g, s.i, 0, 0), EASE_EV_SETTLED, 'the second lowers it');
});

test('a bolt made at dusk ends with the night, not with the dusk', () => {
  const s = scene(7, 50, 1500, field(20, 16), RT_DUSK);
  bolt_now(s);
  const pl = game_here(s.g);
  assert.equal(pl.cr_gone_key[s.i], GONE_NIGHT_AT + s.g.days);
  game_light_spend(s.g, 180);   // the night begins
  ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 1, 'the night has begun and the bolt is still on');
});

test('a day\'s bolt: 4 tiles off is not far and 5 is; the sixth far action ends it, the fifth does not', () => {
  const s = scene(7);
  bolt_now(s);
  const pl = game_here(s.g);
  game_set_pos(s.g, 9, 5);   // 4 tiles off
  for (let k = 0; k < 10; k++) ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone_rest[s.i], 0);
  game_set_pos(s.g, 10, 5);   // 5 tiles off
  for (let k = 0; k < 5; k++) ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 1);
  assert.equal(pl.cr_gone_rest[s.i], 5);
  ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 0);
});

test('at ease again, her stay count is none; a new bolt starts its far count at none', () => {
  const s = scene(7);
  bolt_now(s);
  const pl = game_here(s.g);
  pl.cr_crowd[s.i] = 4;
  game_light_spend(s.g, 420);   // the next part of day
  ease_gone_step(s.g, s.i, 0);
  assert.equal(pl.cr_gone[s.i], 0);
  assert.equal(pl.cr_crowd[s.i], 0);
  pl.cr_gone_rest[s.i] = 3;   // left from an earlier bolt
  const walking = step(1, GAIT_WALK, 8, 5);
  ease_step(s.g, s.i, walking, 0, 0);
  assert.equal(ease_step(s.g, s.i, walking, 0, 0), EASE_EV_GONE);
  assert.equal(pl.cr_gone_rest[s.i], 0);
});

test('holding fruit, a creeping step that keeps the same distance from her is not heard', () => {
  const s = scene(6);
  game_set_pos(s.g, 6, 6);
  game_set_carry(s.g, 1);
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_CREEP, 6, 5));   // from (6, 5) to (6, 6): one tile off her either way
  assert.equal(ease(s), EASE_GRAZE);
});

test('she eating hears no step, but his stay still counts', () => {
  const s = scene(7);
  game_here(s.g).cr_st[s.i] = ST_EAT;
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_WALK, 8, 5));
  assert.equal(ease(s), EASE_GRAZE);
  assert.equal(game_here(s.g).cr_crowd[s.i], 1);
});

test('creatures_tick fills the place for each action: a rock left in the picture by the last place does not stop her hearing', () => {
  const tiles = new Uint8Array(20 * 16);
  tiles[5 * 20 + 7] = 7;   // a rock between (9, 5) and (5, 5)
  const last = scene(9, 50, 180, field(20, 16, tiles));
  ease_env_fill(last.g, last.lv, 1);
  const s = scene(9);
  creatures_tick(s.g, s.lv, 0, step(1, GAIT_WALK, 10, 5));
  assert.equal(ease(s), EASE_WATCH);
});

// A scene whose Loika watches, her routine's target made for the part before the morning; the level holds the walk's own records.
function watching_scene() {
  const s = scene(15);
  s.lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  game_cr_go(s.g, s.i, RT_DAWN, 5 * TILE_KEY + 5);
  game_cr_state(s.g, s.i, ST_WATCH, 3);
  return s;
}

test('at a part-of-day turn a Loika who is watching is let go to her routine; one that is bolted is not', () => {
  const s = watching_scene();
  creatures_tick(s.g, s.lv, 0, step(0, 0, 15, 5));
  assert.equal(game_here(s.g).cr_st[s.i], ST_IDLE);
  const bolted = watching_scene();
  game_here(bolted.g).cr_gone[bolted.i] = 1;
  creatures_tick(bolted.g, bolted.lv, 0, step(0, 0, 15, 5));
  assert.equal(game_here(bolted.g).cr_st[bolted.i], ST_WATCH);
});
