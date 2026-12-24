// Unit tests of rules/wild-line.mjs: what the bottom line says under the named Loika in sight, as numbers. A made-up open place (no baked land): a Loika at (5, 5) of average wariness, the explorer at (7, 5) in the morning.
// Run: node --test src/rules/wild-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wild_line_new, wild_line_fill } from './wild-line.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_cell, game_set_gait, game_light_spend, game_here } from '../state/game.mjs';
import { ease_env_fill, ease_part, ease_ear_new, ease_ear_of, ease_carry, ease_heard } from './ease.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { game_cr_ease_set, game_cr_crowd_set } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { night_fed_add, night_met_add, night_sleep_set } from '../state/night.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { EASE_UP, EASE_WATCH, EASE_GONE, EASE_WORD_ASLEEP, EASE_WORD_FED, GAIT_CREEP, GAIT_WALK } from '../data/ease.mjs';
import { DAY_PLAYED } from '../data/habit.mjs';
import { RT_MORNING, RT_NIGHT, TILE_KEY } from '../data/creatures.mjs';
import { DIR_LEFT, DIR_RIGHT, DIR_UP } from '../data/walk.mjs';
import { DIET_EATS_FRUIT, DIET_UNKNOWN, DIET_DEW, DIET_DEW_SETTLES, HINT_NONE, TAG_NONE, TAG_DATA, TAG_FULL } from '../data/diet.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { moment_mark } from '../state/moment.mjs';
import { CAP, MAT_D } from '../data/hold.mjs';
import { MOMENT_ACT_SETTLE } from '../data/creatures.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself
const TUIKIS_KIND = 1;  // drinks dew, settles by a burrow
const EATER_KIND = 2;   // eats fruit

const ID = 8;
const blocked = Uint8Array.from([0, 1]);

function field(w, h) {
  const lv = level_make(place_hand(w, h), blocked);
  lv.veilable.fill(1);
  return lv;
}

// `spent` light gone: 180 is the morning, 1680 the night (her bed's part).
function scene(spent = 180, facing = DIR_RIGHT) {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 7, 5);
  game_set_facing(g, facing);
  game_light_spend(g, spent);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 5, y: 5, wary: 50, drive: 60 }));
  game_cr_go(g, i, spent === 180 ? RT_MORNING : RT_NIGHT, 5 * TILE_KEY + 5);
  night_met_add(g.night, ID, 1);
  return { g, lv: field(20, 16), i, out: wild_line_new() };
}

test('the stage word is her ease; a bolted one in view reads "ears up" and has no hearing words', () => {
  const s = scene();
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.ear, s.out.hear], [0, 1]);
  game_cr_ease_set(s.g, s.i, EASE_WATCH, 0);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.ear, EASE_WATCH);
  game_cr_ease_set(s.g, s.i, EASE_GONE, 0);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.ear, s.out.hear, s.out.stay], [EASE_UP, 0, -1]);
});

test('the step in front is heard creeping when it lands within 2 tiles of her and walking within 4', () => {
  const s = scene(180, DIR_RIGHT);               // the tile in front is (8, 5): 3 tiles from her
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.hear_c, s.out.hear_w], [0, 1]);
  game_set_facing(s.g, DIR_LEFT);               // (6, 5): beside her
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.hear_c, s.out.hear_w], [1, 1]);
});

test('a tile in front he cannot step onto is not the one spoken of: his own tile is', () => {
  const s = scene(180, DIR_RIGHT);
  s.lv.grid.tiles[5 * 20 + 8] = 1;              // a blocking tile at (8, 5), the tile in front: 3 tiles from her, where a creep is not heard
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.hear_c, s.out.hear_w], [1, 1], 'his own tile (7, 5) is 2 tiles from her: a creep is heard there');
});

test('the stay is what she still lets him stay within 2 tiles, none beyond or when she is fed', () => {
  const s = scene();
  wild_line_fill(s.out, s.g, s.lv, ID);
  const whole = s.out.stay;
  assert.ok(whole > 0, 'a stay is counted within 2 tiles');
  game_cr_crowd_set(s.g, s.i, 3);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.stay, whole - 3);
  night_fed_add(s.g.night, ID);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.stay, -1, 'a fed Loika runs no stay');
  game_set_pos(s.g, 12, 5);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.stay, -1, 'beyond 2 tiles');
});

test('grazing and fed today reads "fed"; a sleeper at her bed reads "asleep"', () => {
  let s = scene();
  night_fed_add(s.g.night, ID);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.ear, EASE_WORD_FED);
  s = scene(1680);
  night_sleep_set(s.g.night, ID, DAY_PLAYED);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.ear, EASE_WORD_ASLEEP);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.ear, EASE_UP, 'ears up shows her ease, not her sleep');
});

test('the one he faces has her kind\'s diet words once the kind is identified; the one only in sight has none', () => {
  const s = scene(180, DIR_LEFT);
  game_here(s.g).cr_x[s.i] = 6;                 // she stands on the tile in front
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.faced, s.out.diet_short, s.out.diet_long], [1, DIET_UNKNOWN, DIET_UNKNOWN]);
  dock_known_add(s.g.dock, LOIKA_KIND);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.diet_short, s.out.diet_long], [DIET_EATS_FRUIT, DIET_EATS_FRUIT]);
  game_set_facing(s.g, DIR_UP);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.deepEqual([s.out.faced, s.out.hint], [0, HINT_NONE]);
});

// A Tuikis (a kind that settles, drinks dew and keeps no routine) on the tile he faces, no Loika named.
function settler_scene() {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 7, 5);
  game_set_facing(g, DIR_RIGHT);
  game_cr_add(g, cr_spec({ id: 30, sp: TUIKIS_KIND, x: 8, y: 5 }));
  return { g, lv: field(20, 16), out: wild_line_new() };
}

test('a creature of a kind without a routine in front: its diet words, and the Data its settle would pay', () => {
  const s = settler_scene();
  wild_line_fill(s.out, s.g, s.lv, -1);
  const first = [s.out.cf, s.out.kind, s.out.diet_long, s.out.cf_tag];
  assert.deepEqual(first, [1, TUIKIS_KIND, DIET_UNKNOWN, TAG_NONE], 'unidentified: no name, no tag');
  dock_known_add(s.g.dock, TUIKIS_KIND);
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.deepEqual([s.out.diet_short, s.out.diet_long, s.out.cf_tag], [DIET_DEW, DIET_DEW_SETTLES, TAG_DATA]);
  hold_set_mat(s.g.hold, MAT_D, CAP);
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.equal(s.out.cf_tag, TAG_FULL);
  moment_mark(s.g.moment, 30, MOMENT_ACT_SETTLE);
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.equal(s.out.cf_tag, TAG_NONE, 'its settle is paid');
});

test('a kind that eats pays no Data, so its tag is empty; nothing in front clears the record', () => {
  const s = settler_scene();
  game_cr_add(s.g, cr_spec({ id: 31, sp: EATER_KIND, x: 9, y: 5 }));
  dock_known_add(s.g.dock, EATER_KIND);
  game_set_pos(s.g, 8, 5);
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.deepEqual([s.out.cf, s.out.diet_long, s.out.cf_tag], [1, DIET_EATS_FRUIT, TAG_NONE]);
  game_set_facing(s.g, DIR_UP);
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.equal(s.out.cf, 0);
});

test('no Loika named: the record is cleared', () => {
  const s = scene();
  wild_line_fill(s.out, s.g, s.lv, ID);
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.deepEqual([s.out.faced, s.out.hear, s.out.stay, s.out.hint], [0, 0, -1, HINT_NONE]);
});

// The carry ring's radius (the status record's wl.ring) is the number the hearing is decided by: she hears a step on his tile when she
// stands within it, whatever his gait.
test('the ring is the carry: she is inside it exactly when his step on that tile is heard', () => {
  const s = scene();
  const ear = ease_ear_new();
  for (const gait of [GAIT_CREEP, GAIT_WALK]) {
    game_set_gait(s.g, gait);
    for (let x = 6; x <= 12; x++) {
      game_set_pos(s.g, x, 5);
      wild_line_fill(s.out, s.g, s.lv, ID);
      ease_env_fill(s.g, s.lv, ease_part(s.g, 0));
      ease_ear_of(ear, game_here(s.g), s.i);
      assert.equal(s.out.ring, ease_carry(ear, x, 5, gait), 'the ring is the carry of his gait on his tile');
      assert.equal(ease_heard(ear, x, 5, gait), x - 5 <= s.out.ring ? 1 : 0, 'heard when she is within the ring (open ground)');
    }
  }
});

test('no ring is asked for with no Loika named or with her bolted', () => {
  const s = scene();
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.ok(s.out.ring >= 1, 'a Loika in view: a ring');
  game_cr_ease_set(s.g, s.i, EASE_GONE, 0);
  wild_line_fill(s.out, s.g, s.lv, ID);
  assert.equal(s.out.ring, 0, 'a bolted one hears nothing more');
  wild_line_fill(s.out, s.g, s.lv, -1);
  assert.equal(s.out.ring, 0, 'no one named');
});
