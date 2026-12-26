// Unit tests of rules/keep.mjs: keeping still is the note, then the hold, then the note's line last. One test a stop (ten, her ease, a tell, the
// weather, the part of day), the beat while a habit plays, and the order of the lines. Made-up open places.
// Run: node --test src/rules/keep.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { keep_still } from './keep.mjs';
import { game_new, game_set_pos, game_set_cell, game_light_spend, game_notes_reset, game_note_add, game_here } from '../state/game.mjs';
import { game_note_top } from '../state/note-say.mjs';
import { night_met_add, night_fed_add } from '../state/night.mjs';
import { sites_new } from '../state/sites.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_DUSK, RT_MORNING } from '../data/creatures.mjs';
import {
  KEEP_TEN, KEEP_EASE, KEEP_TELL, KEEP_WEATHER, KEEP_PART, KEEP_TELL_KIND_SHIFT, KEEP_TELL_WHO_SHIFT, KEEP_SAY_GLOW, KEEP_SAY_ENDED,
  KEEP_SAY_CURL,
} from '../data/ease.mjs';
import { SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { MSG_KEPT, MSG_HAB_NOTE, MSG_HAB_TELL } from '../data/codes.mjs';
import { HAB_SLEEP } from '../data/habit.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go, game_cr_move } from '../state/creature-turn.mjs';
import { game_cr_hab_start } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { keep_line } from '../ui/keep-lines.mjs';

const blocked = Uint8Array.from([0, 1]);
const ID = 8;
const COLUMN = 8;

// A named Loika at her bed (5, 5), the explorer at (px, 5) in the cell of column 8, the clock at `spent`; no fruit in the hand, so keeping
// still writes no note unless `noting` (her tile is veiled, so there is nothing seen to note).
function scene(px, spent, rt, noting = 0) {
  const game = game_new();
  game_set_cell(game, 3 * MAP_W + COLUMN, 0);
  game_set_pos(game, px, 5);
  game_light_spend(game, spent);
  const i = game_cr_add(game, cr_spec({ id: ID, x: 5, y: 5, wary: 50, drive: 60 }));
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, slot === SLOT_BED ? 0 : NO_SITE);
  game_cr_go(game, i, rt, 5 * TILE_KEY + 5);
  night_met_add(game.night, ID, 1);
  const lv = level_make(place_hand(20, 16), blocked);
  lv.veilable.fill(0);   // nothing is veiled: every tile is seen
  if (noting === 0) lv.veilable[5 * 20 + 5] = 1;
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  game_notes_reset(game);
  return { game, lv, i };
}
const kinds = (game) => Array.from(game.note_kind.subarray(0, game.note_n));
const why_of = (game) => game.note_a[kinds(game).indexOf(MSG_KEPT)];

test('far from her and nothing turning, the hold runs ten light and says so', () => {
  const s = scene(11, 300, RT_MORNING);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 310);
  assert.equal(why_of(s.game), KEEP_TEN);
  assert.equal(keep_line({ msg_a: KEEP_TEN }), 'Kept still · ten light gone');
});

test('within two tiles her stay runs out and her ease changes: the hold stops there', () => {
  const s = scene(6, 300, RT_MORNING);
  keep_still(s.game, s.lv, null, s.i);
  assert.ok(s.game.spent < 310);   // she looks up before the tenth light: the stay ran out
  assert.equal(why_of(s.game), KEEP_EASE);
});

test('a tell that starts in the place stops the hold', () => {
  const s = scene(11, 1545, RT_DUSK);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(why_of(s.game), KEEP_TELL);
  assert.ok(s.game.spent < 1560);
});

test('a fed late Loika is at her bed when the dusk begins: one keep still near it, and her tell is what comes', () => {
  const s = scene(7, 1500, RT_DUSK);
  game_here(s.game).cr_late[s.i] = 100;   // a late one keeps her water haunt in the dusk, her bed in its last 60 light
  night_fed_add(s.game.night, ID);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(why_of(s.game), KEEP_TELL);
  assert.ok(kinds(s.game).includes(MSG_HAB_TELL));
  assert.ok(s.game.spent <= 1502);
  const late = scene(7, 1500, RT_DUSK);
  game_here(late.game).cr_late[late.i] = 100;   // not fed: her bed still waits for the dusk's last light
  keep_still(late.game, late.lv, null, late.i);
  assert.equal(kinds(late.game).includes(MSG_HAB_TELL), false);
});

test('the part of day turning stops the hold', () => {
  const s = scene(11, 598, RT_MORNING);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 600);
  assert.equal(why_of(s.game), KEEP_PART);
});

test('rain that starts over the column stops the hold', () => {
  const s = scene(11, 300, RT_MORNING);
  weather_band_set(s.game.weather, 5.5, 1, 0);   // one wait puts the rain over column 8
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(why_of(s.game), KEEP_WEATHER);
  assert.ok(s.game.spent <= 303);
});

test('while a habit plays in the place keeping still is one beat and says nothing of its own', () => {
  const s = scene(11, 1545, RT_DUSK);
  game_cr_hab_start(s.game, s.i, HAB_SLEEP, 0, 2);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 1546);
  assert.equal(kinds(s.game).includes(MSG_KEPT), false);
});

test('the note comes first, its light and the hold\'s are spent, and its line is made last so it stands over the hold\'s', () => {
  const s = scene(11, 300, RT_MORNING, 1);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 311);   // one light of the note, ten of the hold
  const last = kinds(s.game);
  assert.equal(last[last.length - 1], MSG_HAB_NOTE);
  assert.equal(last[last.length - 2], MSG_KEPT);
  assert.equal(s.game.presses, 1);
});

test('a repeat of the same range writes no note and the hold still runs', () => {
  const s = scene(11, 300, RT_MORNING, 1);
  keep_still(s.game, s.lv, null, s.i);
  game_notes_reset(s.game);
  game_cr_move(s.game, s.i, 5, 5, 0);   // her routine steps moved her in the hold: back where she was, the same range
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 321);   // 311 and then ten more
  assert.equal(kinds(s.game).includes(MSG_HAB_NOTE), false);
  assert.equal(s.game.presses, 2);
});

test('the tell line that stopped a hold is made the loudest note, over a louder line of the same step', () => {
  const g = game_new();
  game_note_add(g, { kind: MSG_HAB_TELL, first: 1, second: 2, pri: 2, age: 0 });
  game_note_add(g, { kind: MSG_KEPT, first: 0, second: 0, pri: 3, age: 0 });
  game_note_top(g, MSG_HAB_TELL);
  assert.equal(g.note_pri[0], 4);
  assert.equal(g.note_pri[1], 3, 'the other line is as it was');
});

test('a full list of quiet notes gives way to a louder note, and not to an equal one', () => {
  const g = game_new();
  for (let i = 0; i < 8; i++) game_note_add(g, { kind: MSG_KEPT, first: i, second: 0, pri: 1, age: 0 });
  game_note_add(g, { kind: MSG_KEPT, first: 9, second: 0, pri: 1, age: 0 });
  assert.equal(g.note_n, 8);
  assert.equal(g.note_a[7], 7, 'an equal note is dropped');
  game_note_add(g, { kind: MSG_HAB_TELL, first: 1, second: 2, pri: 2, age: 0 });
  assert.equal(g.note_n, 8);
  assert.equal(g.note_kind[7], MSG_HAB_TELL);
  assert.equal(g.note_a[0], 1, 'the oldest quiet one went');
});

test('a tell started out of his sight (night, ten tiles at most) still says whose it was: no "something is starting"', () => {
  const s = scene(8, 1655, RT_DUSK);   // night: he sees 3.5 tiles; she goes to her haunt at (1, 1), seven tiles off, and lies down there
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(why_of(s.game), KEEP_TELL);
  assert.ok(kinds(s.game).includes(MSG_HAB_TELL));
  const at = kinds(s.game).indexOf(MSG_KEPT);
  assert.notEqual(s.game.note_b[at], 0);
  assert.equal((s.game.note_b[at] >> KEEP_TELL_WHO_SHIFT) - 1, ID);
});

test('the kept-still line names her kind whole (a Wickle, a Tuliko: twenty kinds) and what she did when no habit plays', () => {
  const names = new Uint8Array(40);
  const pack = (row, sp, id) => row | (sp << KEEP_TELL_KIND_SHIFT) | ((id + 1) << KEEP_TELL_WHO_SHIFT);
  const say = (row, sp, id) => keep_line({ msg_a: KEEP_TELL, msg_b: pack(row, sp, id), names });
  assert.equal(say(KEEP_SAY_GLOW, SP_WICKLE, 3), 'Kept still · a wild Wickle · starting to glow');
  assert.equal(say(KEEP_SAY_ENDED, SP_TULIKO, 31), 'Kept still · a wild Tuliko · finishing up');
  assert.equal(say(KEEP_SAY_CURL, 0, 0), 'Kept still · a wild Loika · curling up against the rain');
});
