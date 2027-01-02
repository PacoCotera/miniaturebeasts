// Tests of the watch view's presses (main-watch.mjs): ✓ Note is the field's note and opens the card, a step nearer or farther spends one
// light and turns her one beat, ← leaves, and the view shuts by itself when her play ends.
// Run: node --test src/main-watch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { watch_or_press, watch_press } from './main-watch.mjs';
import { moves_dim, watch_open, watch_close, watch_is_open, watch_face, watch_card_close, watch_build, watch_show } from './ui/watch.mjs';
import { COL_BONE, COL_STONE } from './ui/parts.mjs';
import { screens_fixture, hud_pieces } from './ui/screens-fixture.mjs';
import { WATCH_PIC, NOTE_RULE_Y, NOTE_CHIP_Y, NOTE_CHIP_H } from './data/watch.mjs';
import { VIEW_W, VIEW_H, BAR_H } from './data/walk.mjs';
import { game_new, game_set_pos, game_here, game_set_phase, game_set_cell, game_set_carry, game_set_facing } from './state/game.mjs';
import { her_follow_put } from './state/her.mjs';
import { night_met_add } from './state/night.mjs';
import { game_cr_add } from './state/creature.mjs';
import { game_cr_hab_start } from './state/creature-routine.mjs';
import { sites_new } from './state/sites.mjs';
import { cr_spec } from './state/creature-fixture.mjs';
import { place_hand } from './store/place-hand.test.mjs';
import { level_make } from './store/level.mjs';
import { watch_read } from './rules/watch.mjs';
import { ACT_UP, ACT_DOWN, ACT_CONFIRM, ACT_BACK } from './data/codes.mjs';
import { MAP_W, MAP_CELLS, PHASE_PLACE } from './data/expedition.mjs';
import { HAB_SLEEP, HAB_NONE, RANGE_FAR, RANGE_MID, RANGE_NEAR } from './data/habit.mjs';
import { BOOK_HABIT } from './data/log.mjs';
import { DIR_RIGHT } from './data/walk.mjs';
import { screen_press } from './main-keys.mjs';
import { menu_open, menu_key } from './ui/menu.mjs';
import { ROW_WAIT } from './data/end.mjs';
import { SP_PEPLOS } from './data/species.mjs';

const ID = 8;

// A named Loika at (10, 5) playing the sleep habit (a tell of 2 first), him at (px, 5).
function scene(px, wary = 50) {
  const g = game_new();
  game_set_cell(g, 3 * MAP_W + 8, 0);
  game_set_pos(g, px, 5);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 10, y: 5, wary, drive: 60 }));
  night_met_add(g.night, ID, 1);
  game_cr_hab_start(g, i, HAB_SLEEP, 0, 2);
  game_set_phase(g, PHASE_PLACE);
  const lv = level_make(place_hand(20, 16), Uint8Array.from([0, 1]));
  lv.veilable.fill(0);   // nothing is veiled: every tile is seen
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  watch_open(ID, g.cell);
  return { g, i, held: { lv: [lv], realm: { land: new Uint8Array(MAP_CELLS) } } };
}

test('✓ Note makes the field\'s note, spends its one light and opens the card; the same range again writes nothing', () => {
  const s = scene(5);   // 5 tiles: mid
  const spent = s.g.spent;
  watch_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(s.g.book.kind[0], BOOK_HABIT);
  assert.equal(s.g.book.count >= 1, true);
  assert.equal(watch_face(), 1);
  assert.equal(s.g.spent > spent, true);
  watch_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(watch_face(), 0);
  assert.equal(watch_is_open(), 0, 'Keep goes back to the field');
  watch_open(ID, s.g.cell);
  const rows = s.g.book.count;
  watch_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(s.g.book.count, rows);
  assert.equal(watch_face(), 0, 'no card for a note that was not made');
  watch_close();
});

test('▲ is one step nearer and ▼ one step farther, one light each', () => {
  const s = scene(3);
  const spent = s.g.spent;
  const before = watch_read(s.g, s.held.lv[0], s.i).beat;
  watch_press(s.g, s.held, ACT_UP);
  assert.equal(s.g.x, 4);
  assert.equal(s.g.spent, spent + 1);
  assert.equal(game_here(s.g).cr_hab_n[s.i], before + 2 + 1, 'her play went on one beat');
  watch_press(s.g, s.held, ACT_DOWN);
  assert.equal(s.g.x, 3);
  assert.equal(s.g.spent, spent + 2);
  watch_close();
});

test('← leaves, and the view shuts by itself when her play ends', () => {
  const s = scene(5);
  watch_press(s.g, s.held, ACT_BACK);
  assert.equal(watch_is_open(), 0);
  watch_open(ID, s.g.cell);
  game_here(s.g).cr_hab[s.i] = HAB_NONE;
  watch_press(s.g, s.held, ACT_UP);
  assert.equal(watch_is_open(), 0);
  watch_card_close();
});

test('✓ on the field opens the view only on a named wild one at her habit; any other press is the expedition\'s', () => {
  const s = scene(5);
  watch_close();
  watch_or_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(watch_is_open(), 1);
  watch_close();
  const y = s.g.y;
  watch_or_press(s.g, s.held, ACT_UP);
  assert.equal(watch_is_open(), 0, 'only ✓ opens it');
  assert.equal(s.g.y, y - 1, 'the arrow walked');
  game_here(s.g).cr_hab[s.i] = HAB_NONE;
  watch_or_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(watch_is_open(), 0);
});

test('the dimmed Note key is one beat: her play goes on, no note is made, the light is spent', () => {
  const s = scene(5);
  watch_press(s.g, s.held, ACT_CONFIRM);   // the note, and its card
  watch_press(s.g, s.held, ACT_CONFIRM);   // Keep: back to the field
  watch_open(ID, s.g.cell);
  const rows = s.g.book.count;
  const spent = s.g.spent;
  const beats = game_here(s.g).cr_hab_n[s.i];
  watch_press(s.g, s.held, ACT_CONFIRM);   // the range is noted: the key is dimmed
  assert.equal(s.g.book.count, rows);
  assert.equal(s.g.spent > spent, true);
  assert.equal(game_here(s.g).cr_hab_n[s.i], beats + 1, 'her play went on by one beat');
  assert.equal(game_here(s.g).cr_hab[s.i], HAB_SLEEP);
  watch_close();
});

test('the Note press in Watching is about the watched one, with fruit in hand and another Loika in front', () => {
  const s = scene(5);
  const other = game_cr_add(s.g, cr_spec({ id: ID + 1, x: 6, y: 5, wary: 50, drive: 60 }));
  night_met_add(s.g.night, ID + 1, 1);
  her_follow_put(s.g.her, ID + 1);   // the line holds the other one
  game_set_carry(s.g, 1);
  game_set_facing(s.g, DIR_RIGHT);   // he faces east: the other one is directly in front
  const noted = (i) => game_here(s.g).cr_hab_notes[i];
  watch_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(noted(s.i) > 0, true, 'the watched one was noted');
  assert.equal(noted(other), 0, 'the one in front was not');
  assert.equal(s.g.carry, 1, 'the fruit stays in the hand');
  watch_close();
});

// Notes the range he stands in (the card is kept) and puts the view back up.
function noted_here(s) {
  watch_press(s.g, s.held, ACT_CONFIRM);
  watch_press(s.g, s.held, ACT_CONFIRM);
  watch_open(ID, s.g.cell);
}

// A press of ▲ (nearer) or ▼ from the tile px with that range noted: [tiles from her after, light spent].
function leap(px, nearer) {
  const s = scene(px, 0);   // an ear that hears little: the steps do not end her play
  noted_here(s);
  const spent = s.g.spent;
  watch_press(s.g, s.held, nearer ? ACT_UP : ACT_DOWN);
  watch_close();
  return [10 - s.g.x, s.g.spent - spent];
}

test('▲ ▼ while the range is noted go to the nearest tile of the next range, at the light the tiles cost one by one', () => {
  assert.deepEqual(leap(8, false), [3, 1], 'near to mid: 3 tiles, one step');
  assert.deepEqual(leap(7, false), [6, 3], 'mid to far: 6 tiles, three steps');
  assert.deepEqual(leap(4, true), [5, 1], 'far to mid: 5 tiles');
  assert.deepEqual(leap(7, true), [2, 1], 'mid to near: 2 tiles');
});

test('no next range, or an unnoted one: nothing nearer than near, one tile where the range is not noted', () => {
  assert.deepEqual(leap(9, true), [1, 0], 'nearer than near: no step, no cost');
  const s = scene(8);   // near, not noted
  watch_press(s.g, s.held, ACT_DOWN);
  assert.equal(10 - s.g.x, 3, 'one tile as always');
  watch_close();
});

test('a leap that a tile on the way blocks does nothing and costs nothing', () => {
  const s = scene(8);
  noted_here(s);
  const lv = s.held.lv[0];
  lv.line[5 * lv.grid.width + 7] = 1;   // the tile behind him does not take him
  const spent = s.g.spent;
  watch_press(s.g, s.held, ACT_DOWN);
  assert.deepEqual([s.g.x, s.g.spent], [8, spent]);
  watch_close();
});

test('the read records the leap each way, and a half whose way is blocked is dim as at the ends', () => {
  const s = scene(5);   // mid
  noted_here(s);
  const lv = s.held.lv[0];
  const open = watch_read(s.g, lv, s.i);
  assert.equal(open.near > 0 && open.far > 0, true);
  assert.deepEqual(moves_dim(open), {});
  lv.line[5 * lv.grid.width + 6] = 1;   // the tile nearer does not take him
  const shut = watch_read(s.g, lv, s.i);
  assert.deepEqual([shut.near, shut.far > 0], [0, true]);
  assert.deepEqual(moves_dim(shut), { head: '▲▼ nearer · ', cols: [COL_STONE, COL_BONE] });
  watch_close();
});

test('a leap that another Loika on the way stops does nothing and costs nothing (the same step as a press of the arrow)', () => {
  const s = scene(8);
  noted_here(s);
  game_cr_add(s.g, cr_spec({ id: ID + 1, x: 7, y: 5, wary: 50, drive: 60 }));   // behind him, on the way a ▼ takes
  const spent = s.g.spent;
  watch_press(s.g, s.held, ACT_DOWN);
  assert.deepEqual([s.g.x, s.g.spent], [8, spent]);
  watch_close();
});

test('the menu\'s Wait goes on through a beat of her dew in his sight: it runs to its part, only the foot\'s Keep still ends on one', () => {
  const s = scene(5);
  watch_close();
  const pl = game_here(s.g);
  pl.cr_sp[s.i] = SP_PEPLOS;
  pl.cr_hab_n[s.i] = 2;   // her tell is over: the next action is her first beat
  menu_open(s.g, false, -1, 1, 0);
  while (menu_key(0, true) !== ROW_WAIT) menu_key(ACT_DOWN, false);
  const beats = s.g.beats_made;
  screen_press(s.g, s.held, null, ACT_CONFIRM);
  assert.ok(s.g.beats_made > beats + 1, 'her beats were shown and the wait did not end on the first');
  assert.equal(s.g.rest.on, 1, 'the wait is still running its slices to the part');
});

test('the note card shows her picture of the beat she was noted on, above the rule, and no dashed slot', () => {
  const log = screens_fixture();
  watch_build(hud_pieces, [3, 3, 3, 3, 3, 3], []);
  const s = scene(5);
  watch_press(s.g, s.held, ACT_CONFIRM);
  assert.equal(watch_face(), 1);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  log.length = 0;
  watch_show(view, s.g, watch_read(s.g, s.held.lv[0], 0));
  const feet = NOTE_RULE_Y - 6 - 292;
  const placed = log.filter((c) => c.name === 'obj_set_pos' && c.args[1] === WATCH_PIC.x && c.args[2] === feet);
  assert.equal(placed.length, 1, 'one picture stands on the card');
  const plate = log.find((c) => c.name === 'obj_set_size' && c.args[2] === NOTE_CHIP_H);
  const word = log.find((c) => c.name === 'label_set_text' && c.args[0] > plate.args[0]);
  assert.ok(plate.args[0] > placed[0].args[0], 'the range chip plate is made after her picture: it stands over it');
  assert.ok(word && word.args[0] > plate.args[0], 'the range chip word is made after its plate');
  const at = log.findLast((c) => c.name === 'obj_set_pos' && c.args[0] === plate.args[0]);
  assert.equal(at.args[2], NOTE_CHIP_Y, 'the plate stands at the chip row');
  const edge = (NOTE_RULE_Y - 364 + 84 - BAR_H) * VIEW_W;   // the old slot's top edge: 84 under the card's top
  const top = view.slice(edge + 111, edge + 339);
  assert.equal(top.includes(11), false, 'no dashed clay slot where the box was');
  watch_card_close();
});

test('the half of "nearer · farther" with nothing left is dim: farther at far, nearer at near, once the range is noted', () => {
  assert.deepEqual(moves_dim({ noted: 1, near: 2, far: 0 }), { head: '▲▼ nearer', cols: [COL_BONE, COL_STONE] });
  assert.deepEqual(moves_dim({ noted: 1, near: 0, far: 2 }), { head: '▲▼ nearer · ', cols: [COL_STONE, COL_BONE] });
  assert.deepEqual(moves_dim({ noted: 1, near: 0, far: 0 }), { head: '▲▼ nearer · ', cols: [COL_STONE, COL_STONE] }, 'both can be');
  assert.deepEqual(moves_dim({ noted: 1, near: 1, far: 3 }), {});
  assert.deepEqual(moves_dim({ noted: 0, near: 0, far: 0 }), {}, 'not noted: a press still steps one tile');
});
