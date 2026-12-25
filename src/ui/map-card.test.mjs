// The card under the menu's map: the line of each case in the editor's words, the order of the lines, the room of a line, and the cases the
// game keeps nothing for. Run: node --test src/ui/map-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAG, ABSENT, LM_CELL, LM_TILE, land_make } from '../render/map-fixture.test.mjs';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes } from '../land/map-pack.mjs';
import { mapfile_new, mapfile_load } from '../store/mapfile.mjs';
import { MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPCARD_LINES, SWEEP_BEAT, SWEEP_BOLT, MAPPIECE_BEAT_20, MAPPIECE_BOLT_20 } from '../data/map.mjs';
import {
  game_new, game_set_entered, game_cell_lift, game_sweep_put, game_kinds_put, game_fruit_known_put, game_trod_put, game_set_cell,
  game_set_target_who, game_set_pos, game_set_phase,
} from '../state/game.mjs';
import { her_seen_put, her_keep_put, her_keep_place } from '../state/her.mjs';
import { HINT_GROVE, HINT_REED, HINT_SHORE } from '../data/diet.mjs';
import { SP_N } from '../data/species.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { podw_put } from '../state/hold.mjs';
import { stones_new } from '../state/stones.mjs';
import { strike_skull_set } from '../state/strike.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { type_clean, type_w, MSG_ROOM } from './type.mjs';
import { WAY_N } from '../data/walk.mjs';
import { world_hold } from '../state/map-world-fixture.test.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { MSG_LANDMARK_PAID } from '../data/codes.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import { PART_FROM, PART_NIGHT } from '../data/day.mjs';
import { landmark_pay, landmark_count, camp_can_rest } from '../rules/landmark-pay.mjs';
import { keep_rest_left } from '../rules/keep.mjs';
import { MSG_COMPOSE } from './line-table.mjs';
import { status_new } from '../rules/status.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { save_new } from '../store/save/record.mjs';
import { write_place } from '../state/restore-place.mjs';
import { map_card_lines, map_card_finder, target_name, card_pieces } from './map-card.mjs';
import { peek_landmark_line } from './map.mjs';

const loaded = { realm: { land: new Uint8Array(MAPFILE_CELLS) }, map: land_make() };
const MANY = 20;
const WEST = 2;
const EAST = 3;

function card(game, cell, loaded_files = loaded, most = MANY) {
  const lines = [];
  map_card_lines(loaded_files, game, cell, lines, most);
  return lines;
}

function game_new_on(days) {
  const game = game_new();
  game.days = days;
  game.world = { stones: stones_new() };
  return game;
}

// Lifts the tile (x, y) of the place at `cell`.
const lift = (game, cell, x, y) => game_cell_lift(game, cell, x, y);

test('a place not known, one only told by the survey, one seen today and one seen on an earlier day', () => {
  const game = game_new_on(5);
  assert.deepEqual(card(game, ABSENT), ['Not known']);
  assert.deepEqual(card(game, FLAG), ['Surveyed · not seen yet']);
  game_set_entered(game, FLAG);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today']);
  game.days = 6;
  assert.deepEqual(card(game, FLAG), ['Meadow · seen before']);
  lift(game, FLAG + 2, 0, 0);
  assert.deepEqual(card(game, FLAG + 2), ['Meadow · seen today'], 'a lifted tile makes the place seen, on the turn it was lifted');
});

test('a landmark: told and not found, found and named; the place is then called by its name', () => {
  const game = game_new_on(1);
  game_set_entered(game, LM_CELL - 1);
  assert.deepEqual(card(game, LM_CELL), ['Surveyed · not seen yet', '? · a landmark · rest here once found']);
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.deepEqual(card(game, LM_CELL), ['Test Stone · seen today', 'Test Stone · a landmark · rest here at night']);
});

test('look around names a found landmark on his tile or within two tiles, and a landmark not found or farther off not at all', () => {
  const game = game_new_on(1);
  game_set_entered(game, LM_CELL - 1);
  game_set_cell(game, LM_CELL);
  game_set_pos(game, LM_TILE[0], LM_TILE[1]);
  assert.equal(peek_landmark_line(loaded, game), '', 'not found: nothing');
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(peek_landmark_line(loaded, game), 'Test Stone · a landmark', 'on its tile');
  game_set_pos(game, LM_TILE[0] + 2, LM_TILE[1] - 2);
  assert.equal(peek_landmark_line(loaded, game), 'Test Stone · a landmark', 'two tiles off');
  game_set_pos(game, LM_TILE[0] + 3, LM_TILE[1]);
  assert.equal(peek_landmark_line(loaded, game), '', 'three tiles off');
  game_set_cell(game, LM_CELL + 1);
  assert.equal(peek_landmark_line(loaded, game), '', 'another place');
});

test('a landmark found that the Station has not named', () => {
  const pack = mappack_new();
  mappack_start(pack, 61);
  const pic = Array.from({ length: 3 }, () => new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H * 9));
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    const landmark = cell === 0 ? { kind: 2, x: 1, y: 1, name: '' } : null;
    mappack_cell(pack, { told: 1, flag_x: 0, flag_y: 0, landmark, pic });
  }
  const map = mapfile_new();
  mapfile_load(map, Uint8Array.from(mappack_bytes(pack)));
  const game = game_new_on(1);
  lift(game, 0, 1, 1);
  assert.deepEqual(card(game, 0, { ...loaded, map }), ['Meadow · seen today', '? · a landmark, not named · rest here at night']);
});

test('a name too wide for the line stands alone', () => {
  const name = 'A landmark whose name is wider than the box can hold';
  const pack = mappack_new();
  mappack_start(pack, 61);
  const pic = Array.from({ length: 3 }, () => new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H * 9));
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    mappack_cell(pack, { told: 1, flag_x: 0, flag_y: 0, landmark: cell === 0 ? { kind: 2, x: 1, y: 1, name } : null, pic });
  }
  const map = mapfile_new();
  mapfile_load(map, Uint8Array.from(mappack_bytes(pack)));
  const game = game_new_on(1);
  lift(game, 0, 1, 1);
  const lines = card(game, 0, { ...loaded, map });
  assert.equal(lines[0], name);
  assert.ok(type_w(type_clean(name + ' · seen today'), 0) > MSG_ROOM);
});

test('who was seen here: a Loika by her name, today\'s first and then the latest turn; one seen elsewhere is not on it', () => {
  const game = game_new_on(9);
  game_set_entered(game, FLAG);
  game.night.name_no[87] = 1;
  game.night.name_no[88] = 2;
  game.night.name_no[89] = 3;
  her_seen_put(game.her, 87, FLAG, 4, 0);
  her_seen_put(game.her, 88, FLAG, 9, 0);
  her_seen_put(game.her, 89, FLAG + 1, 9, 0);
  const lines = card(game, FLAG);
  assert.deepEqual(lines, [
    'Meadow · seen today', `${loika_name_of(2)} · seen T9`, `${loika_name_of(1)} · seen before`,
  ]);
});

test('the finder\'s card on a Loika: her name, when and the way to her first, then her place without her line again', () => {
  const game = game_new_on(9);
  game_set_cell(game, FLAG, -1);
  game_set_entered(game, FLAG);
  game_set_entered(game, FLAG - 32);
  game.night.name_no[87] = 34;
  game.night.name_no[88] = 2;
  her_seen_put(game.her, 87, FLAG - 32, 9, 0);
  her_seen_put(game.her, 88, FLAG - 32, 4, 0);
  const lines = [];
  map_card_finder(loaded, game, 87, WAY_N, lines);
  assert.deepEqual(lines, [
    'Mallow · seen today · 2 places north', 'Meadow · seen today', `${loika_name_of(2)} · seen before`, 'Case · way back',
  ]);
  game.days = 10;
  map_card_finder(loaded, game, 87, WAY_N, lines);
  assert.equal(lines[0], 'Mallow · seen before · 2 places north');
  her_seen_put(game.her, 87, FLAG, 9, 0);
  map_card_finder(loaded, game, 87, WAY_N, lines);
  assert.equal(lines[0], 'Mallow · seen before · here', 'seen in his own place');
  game.target = FLAG - 32;
  assert.equal(target_name(loaded, game), 'Meadow', 'the band names a place target by its place');
  game_set_target_who(game, 87);
  assert.equal(target_name(loaded, game), 'Mallow', 'the band names the Loika');
});

test('a pod, fruit (one, then more), tracks and the trail, in that order, after the place', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  podw_put(game.place[FLAG].pod, 2, 3, 0, 0);
  lift(game, FLAG, 2, 3);
  game_fruit_known_put(game, FLAG, 1);
  game_sweep_put(game, FLAG, 1, 0, 3);
  game.place[FLAG].walked = 0;
  game_trod_put(game, FLAG, 2, 2);
  assert.deepEqual(card(game, FLAG), [
    'Meadow · seen today', 'Pod · found, not taken', 'Fruit · seen, not taken', 'Tracks · creatures here',
    'Trail · the way you walked',
  ]);
  game_fruit_known_put(game, FLAG, 12);
  assert.equal(card(game, FLAG)[2], '12 fruit · seen, not taken');
});

test('no kinds seen and no Loika that keeps here: no line for either', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today']);
});

test('the kinds seen and the Loikas that keep here: their names joined, a haunt of another place or a bed not counted', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game_kinds_put(game, FLAG, 3);
  game_kinds_put(game, FLAG, 1);
  game.night.name_no[87] = 34;
  game.night.name_no[88] = 7;
  game.night.name_no[89] = 2;
  her_keep_put(game.her, 87, 1, 0, HINT_GROVE);
  her_keep_place(game.her, 87, FLAG);
  her_keep_put(game.her, 88, 2, 0, HINT_REED);
  her_keep_put(game.her, 88, 4, 0, HINT_SHORE);
  her_keep_place(game.her, 88, FLAG);
  her_keep_put(game.her, 89, 2, 0, HINT_REED);
  her_keep_place(game.her, 89, FLAG + 1);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today', 'Keeps here · Mallow, Heron', 'Kinds seen · Tuikis, Hiljan']);
});

test('names that run past the line\'s room are cut at the last that fits and end with the count left out', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  for (let sp = 1; sp < SP_N; sp++) game_kinds_put(game, FLAG, sp);
  const line = card(game, FLAG)[1];
  assert.match(line, /^Kinds seen · Tuikis, Untuva, .* \+\d+$/);
  assert.equal(type_w(type_clean(line), 0) <= MSG_ROOM, true);
  const left = Number(line.slice(line.lastIndexOf('+') + 1));
  const shown = line.slice('Kinds seen · '.length, line.lastIndexOf(' +')).split(', ').length;
  assert.equal(shown + left, SP_N - 1, 'every name is either shown or counted');
  const next = line.slice(0, line.lastIndexOf(' +')) + ', ' + WORD_SPECIES[shown + 1] + ' +' + (left - 1);
  assert.equal(type_w(type_clean(next), 0) > MSG_ROOM, true, 'one name more would not fit');
});

test('a place with more than four lines: the card shows the first four, the pod and fruit before who keeps here', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game_kinds_put(game, FLAG, 1);
  game_fruit_known_put(game, FLAG, 1);
  podw_put(game.place[FLAG].pod, 2, 3, 0, 0);
  lift(game, FLAG, 2, 3);
  game.night.name_no[87] = 34;
  her_keep_put(game.her, 87, 1, 0, HINT_GROVE);
  her_keep_place(game.her, 87, FLAG);
  assert.deepEqual(card(game, FLAG), [
    'Meadow · seen today', 'Pod · found, not taken', 'Fruit · seen, not taken', 'Keeps here · Mallow', 'Kinds seen · Tuikis',
  ]);
  assert.deepEqual(card(game, FLAG, loaded, MAPCARD_LINES), [
    'Meadow · seen today', 'Pod · found, not taken', 'Fruit · seen, not taken', 'Keeps here · Mallow',
  ]);
});

test('a bolt and a slow beat the map marks stand on one line right after the place, each said by what it means', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game.place[FLAG].walked = 0;
  game_sweep_put(game, FLAG, 0, SWEEP_BOLT, 3);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today', 'a charged stone']);
  game_sweep_put(game, FLAG, 0, SWEEP_BOLT | SWEEP_BEAT, 3);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today', 'a pod not found yet, a charged stone']);
});

test('a skull the map marks says where the lost pods lie, first when a beat or a bolt share the tile', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game.place[FLAG].walked = 0;
  strike_skull_set(game.strike, FLAG);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today', 'your lost pods lie here']);
  game_sweep_put(game, FLAG, 0, SWEEP_BOLT, 3);
  // the two pieces before the words take 48 of the line's 400: the bolt's meaning would crowd it out, so it goes whole with its piece
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today', 'your lost pods lie here']);
});

test('the sign line and the landmark line stand on the map\'s own pieces', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game_sweep_put(game, FLAG, 0, SWEEP_BOLT | SWEEP_BEAT, 3);
  const lines = [];
  map_card_lines(loaded, game, FLAG, lines, MANY);
  assert.deepEqual(lines, ['Meadow · seen today', 'a pod not found yet, a charged stone']);
  assert.deepEqual(card_pieces, [[], [MAPPIECE_BEAT_20, MAPPIECE_BOLT_20]]);
});

test('a side whose code is scree, an earth bank or muddy water has no gate line, seen or not, with the place beyond seen or not', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game_set_entered(game, FLAG - 1);
  for (const code of [7, 8, 9]) game.world.stones.sides[FLAG * 4 + WEST] = code;
  lift(game, FLAG, 0, 0);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today']);
});

test('the card holds as many lines as it is asked for, the place first', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game_fruit_known_put(game, FLAG, 2);
  game_trod_put(game, FLAG, 2, 2);
  const lines = ['Meadow · seen today', '2 fruit · seen, not taken', 'Trail · the way you walked'];
  assert.deepEqual(card(game, FLAG, loaded, MAPCARD_LINES), lines);
  assert.deepEqual(card(game, FLAG, loaded, 1), ['Meadow · seen today']);
});

test('the target\'s card says the way: its crossings and light, then what the flag costs; nothing more when it is the flag', () => {
  const game = game_new_on(3);
  game.start_cell = FLAG;
  game.cell = FLAG;
  for (const cell of [FLAG, FLAG + 1, FLAG + 2]) game_set_entered(game, cell);
  world_hold(game, [FLAG, FLAG + 1, FLAG + 2, FLAG + 3]);
  game.target = FLAG + 3;
  assert.deepEqual(card(game, FLAG + 3), ['Surveyed · not seen yet', '3 crossings · 30 light · +30 to the flag']);
  assert.deepEqual(card(game, FLAG + 2), ['Meadow · seen today'], 'only the target\'s card has the way');
  game.target = FLAG + 1;
  assert.equal(card(game, FLAG + 1)[1], '1 crossing · 10 light · +10 to the flag');
  game.start_cell = FLAG + 1;
  assert.equal(card(game, FLAG + 1)[1], '1 crossing · 10 light', 'the flag is the target: nothing after it');
});

test('the target\'s card says so when no way over what he has seen is known', () => {
  const game = game_new_on(3);
  game.start_cell = FLAG;
  game.cell = FLAG;
  game_set_entered(game, FLAG);
  game.target = FLAG + 3;
  assert.deepEqual(card(game, FLAG + 3), ['Surveyed · not seen yet', 'No way known yet']);
});

test('the target\'s card says so when a side on the way is shut by water', () => {
  const game = game_new_on(3);
  game.cell = FLAG;
  for (const cell of [FLAG, FLAG + 1, FLAG + 2]) game_set_entered(game, cell);
  world_hold(game, [FLAG, FLAG + 1, FLAG + 2, FLAG + 3], [FLAG + 1]);
  game.target = FLAG + 3;
  assert.deepEqual(card(game, FLAG + 3), ['Surveyed · not seen yet', 'No way known yet']);
});

test('Go there\'s line shows the walked way\'s crossings and light, not the shorter way over places only seen', () => {
  const game = game_new_on(3);
  game.cell = FLAG;
  game.start_cell = FLAG;
  game.phase = PHASE_MAP;
  const walked = [FLAG, FLAG + 16, FLAG + 17, FLAG + 18, FLAG + 2];
  for (const cell of walked) { game_set_entered(game, cell); game.been[cell] = 1; }
  game_set_entered(game, FLAG + 1);   // seen, not walked: the short way FLAG, FLAG + 1, FLAG + 2
  world_hold(game, [FLAG, FLAG + 1, ...walked.slice(1)]);
  game.target = FLAG + 2;
  assert.equal(card(game, FLAG + 2)[1].startsWith('✓ Go there · 4 crossings · 40 light'), true, card(game, FLAG + 2)[1]);
});

// The landmark pays once and is a camp for the night (rules/landmark-pay.mjs): the same land and map as the cards above.
function field_on(days) {
  const game = game_new_on(days);
  game.world.map = loaded.map;
  game_set_phase(game, PHASE_PLACE);
  game_set_entered(game, LM_CELL - 1);
  game_set_cell(game, LM_CELL);
  return game;
}

test('a landmark found pays 3 Data once, with its name, and never again', () => {
  const game = field_on(1);
  assert.equal(landmark_pay(game, 1), 0, 'not found: nothing');
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(landmark_pay(game, 1), 1);
  assert.equal(game.hold.mat[MAT_D], 3);
  assert.deepEqual([game.note_kind[0], game.note_a[0], game.note_b[0]], [MSG_LANDMARK_PAID, 1, LM_CELL]);
  assert.equal(landmark_pay(game, 1), 0, 'paid once');
  assert.equal(game.hold.mat[MAT_D], 3);
  const st = { ...status_new(), msg_kind: MSG_LANDMARK_PAID, msg_a: 1, msg_b: LM_CELL, lm_name: 'Test Stone' };
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_PAID](st), 'Test Stone · found · +3 Data');
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_PAID]({ ...st, lm_name: '' }), 'A landmark · found · +3 Data');
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_PAID]({ ...st, msg_a: 3 }), '3 landmarks found · +9 Data');
});

test('an old save pays what it found: the paid bits are 0, so one pay, and a second load pays none', () => {
  const game = field_on(1);
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(game.place[LM_CELL].paid, 0, 'a save of an older format has no paid bit');
  assert.equal(landmark_pay(game, 0), 1);
  assert.equal([game.msg_kind, game.msg_a, game.msg_b].join(), [MSG_LANDMARK_PAID, 1, LM_CELL].join(), 'the load says it as the box line');
  const rec = save_new();
  write_place(rec, game, LM_CELL);
  assert.equal(rec.pl_paid[LM_CELL], 1);
  const back = field_on(1);
  lift(back, LM_CELL, LM_TILE[0], LM_TILE[1]);
  back.place[LM_CELL].paid = rec.pl_paid[LM_CELL];
  assert.equal(landmark_pay(back, 0), 0);
  assert.equal(back.hold.mat[MAT_D], 0);
});

test('full Data pays nothing and keeps the landmark unpaid until there is room', () => {
  const game = field_on(1);
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  hold_set_mat(game.hold, MAT_D, CAP - 2);
  assert.equal(landmark_pay(game, 1), 0);
  assert.equal(game.place[LM_CELL].paid, 0);
  hold_set_mat(game.hold, MAT_D, CAP - 3);
  assert.equal(landmark_pay(game, 1), 1);
  assert.equal(game.hold.mat[MAT_D], CAP);
});

test('the night rests at a found landmark within two tiles; by day, away or before it is found nothing changes', () => {
  const game = field_on(1);
  game.spent = PART_FROM[PART_NIGHT];
  game_set_pos(game, LM_TILE[0], LM_TILE[1]);
  assert.equal(camp_can_rest(game), 0, 'not found');
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(camp_can_rest(game), 1, 'on it');
  game_set_pos(game, LM_TILE[0] + 2, LM_TILE[1] - 2);
  assert.equal(camp_can_rest(game), 1, 'two tiles off');
  game_set_pos(game, LM_TILE[0] + 3, LM_TILE[1]);
  assert.equal(camp_can_rest(game), 0, 'three tiles off');
  game_set_pos(game, LM_TILE[0], LM_TILE[1]);
  game.spent = PART_FROM[PART_NIGHT] - 1;
  assert.equal(camp_can_rest(game), 0, 'by day');
  game.spent = PART_FROM[PART_NIGHT];
  assert.equal(keep_rest_left(game), 1800 - game.spent, 'one press to dawn');
});

test('the count of landmarks found and of all the land has', () => {
  const game = field_on(1);
  const out = new Uint16Array(2);
  landmark_count(game, out);
  assert.deepEqual([...out], [0, 1]);
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  landmark_count(game, out);
  assert.deepEqual([...out], [1, 1]);
});
