// The card under the menu's map: the line of each case in the editor's words, the order of the lines, the room of a line, and the cases the
// game keeps nothing for. Run: node --test src/ui/map-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAG, ABSENT, LM_CELL, LM_TILE, land_make } from '../render/map-fixture.test.mjs';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes } from '../land/map-pack.mjs';
import { mapfile_new, mapfile_load } from '../store/mapfile.mjs';
import { MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPCARD_LINES, MAPCARD_ICON_STEP, SWEEP_BEAT, SWEEP_BOLT, MAPPIECE_BEAT_20, MAPPIECE_BOLT_20 } from '../data/map.mjs';
import {
  game_new, game_set_entered, game_cell_lift, game_sweep_put, game_kinds_put, game_fruit_known_put, game_trod_put, game_set_cell,
  game_set_target_who, game_here, game_set_pos,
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
import { FEAT_STONE, FEAT_CUP } from '../data/pieces.mjs';
import { world_hold } from '../state/map-world-fixture.test.mjs';
import { stones_load } from '../store/stones.mjs';
import { stones_bytes } from '../store/seed-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { PHASE_MAP } from '../data/expedition.mjs';
import { map_card_lines, map_card_finder, target_name, card_pieces, land_word, place_where } from './map-card.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { LAND_BESIDE } from '../data/land-beside.mjs';
import { LAND_BAKED } from '../data/map.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { LAND_OPEN } from '../data/turn.mjs';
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
  game.world = { stones: stones_new(), realm: { seed: 0 }, slot: LAND_MEADOWS };
  return game;
}

// A stone at tile (x, y) of the place at `cell`, and the land's map in the world, so a Split Stone has something to charge.
function stone_put(game, map, cell, x, y) {
  game.world.map = map;
  stones_load(game.world.stones, stones_bytes({ seed: 1, cells: [
    { cell, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, x, y, 0]]] },
  ] }));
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

test('in the Hills the open ground is the heath; the Meadows keep the meadow', () => {
  const game = game_new_on(5);
  game_set_entered(game, FLAG);
  game.world = { realm: { seed: SET_SEEDS[0], land: loaded.realm.land }, slot: LAND_BESIDE[0] - LAND_BAKED };
  assert.deepEqual(card(game, FLAG), ['Heath · the Hills · seen today']);
  assert.equal(land_word(game, LAND_OPEN), 'heath');
  assert.equal(land_word(game, 1), 'pond edge', 'only open ground is renamed');
  game.world.slot = LAND_MEADOWS;
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today']);
});

test('a landmark: told and not found, found and named; the place is then called by its name', () => {
  const game = game_new_on(1);
  game_set_entered(game, LM_CELL - 1);
  assert.deepEqual(card(game, LM_CELL), ['Surveyed · not seen yet', '? · a landmark', 'rest here once found']);
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.deepEqual(card(game, LM_CELL), ['Test Stone · seen today', 'a landmark · rest here at night'], 'no stone: no gift line');
  stone_put(game, loaded.map, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.deepEqual(card(game, LM_CELL), ['Test Stone · seen today', 'a landmark · rest here at night', 'charged by every storm']);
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
  stone_put(game, map, 0, 1, 1);
  const lines = card(game, 0, { ...loaded, map });
  assert.deepEqual(lines, ['Meadow · seen today', '? · a landmark, not named', 'rest here at night', 'charged by every storm'],
    'the two promises do not fit one line beside the piece, so as before they stand on two');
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

test('the longest landmark name: the place line, the landmark line and the gift stand inside the card\'s width', () => {
  const name = 'Stone at the Crossing';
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
  stone_put(game, map, 0, 1, 1);
  const lines = card(game, 0, { ...loaded, map });
  assert.deepEqual(lines, [name + ' · seen today', 'a landmark · rest here at night', 'charged by every storm']);
  // the line stands after a piece of the map: its room is the card's less the piece's step
  for (const line of lines.slice(1)) assert.ok(type_w(type_clean(line), 0) + MAPCARD_ICON_STEP <= MSG_ROOM, line);
});

// The land's map with one landmark of `kind` (2 Split Stone, 3 Reedpool) at cell 0, tile (1, 1).
function gift_map(kind) {
  const pack = mappack_new();
  mappack_start(pack, 61);
  const pic = Array.from({ length: 3 }, () => new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H * 9));
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    mappack_cell(pack, { told: 1, flag_x: 0, flag_y: 0, landmark: cell === 0 ? { kind, x: 1, y: 1, name: 'Gift' } : null, pic });
  }
  const map = mapfile_new();
  mapfile_load(map, Uint8Array.from(mappack_bytes(pack)));
  return map;
}

test('a Split Stone says "charged by every storm" only where a stone lies near its tile; else the plain card', () => {
  const map = gift_map(2);
  const game = game_new_on(1);
  game.world.map = map;
  lift(game, 0, 1, 1);
  assert.deepEqual(card(game, 0, { ...loaded, map }), ['Gift · seen today', 'a landmark · rest here at night']);
  stone_put(game, map, 0, 1, 1);
  assert.deepEqual(card(game, 0, { ...loaded, map }), ['Gift · seen today', 'a landmark · rest here at night', 'charged by every storm']);
});

test('the Watch Stone and the Great Root: picture and name only, no gift line; "the" in a sentence', () => {
  for (const [kind, name] of [[4, 'Watch Stone'], [5, 'Great Root']]) {
    const pack = mappack_new();
    mappack_start(pack, 61);
    const pic = Array.from({ length: 3 }, () => new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H * 9));
    for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
      mappack_cell(pack, { told: 1, flag_x: 0, flag_y: 0, landmark: cell === 0 ? { kind, x: 1, y: 1, name } : null, pic });
    }
    const map = mapfile_new();
    mapfile_load(map, Uint8Array.from(mappack_bytes(pack)));
    const game = game_new_on(1);
    game.world.map = map;
    lift(game, 0, 1, 1);
    assert.deepEqual(card(game, 0, { ...loaded, map }), [name + ' · seen today', 'a landmark · rest here at night']);
    assert.equal(place_where({ ...loaded, map }, game, 0), 'the ' + name);
  }
});

test('a Reedpool says "dew cups every dawn" only where its place holds a dew cup; else the plain card', () => {
  const map = gift_map(3);
  const game = game_new_on(1);
  game.world.lv = new Array(320).fill(null);
  lift(game, 0, 1, 1);
  assert.deepEqual(card(game, 0, { ...loaded, map }), ['Gift · seen today', 'a landmark · rest here at night'], 'place not held');
  const bare = level_make(place_hand(28, 32), new Uint8Array(256));
  game.world.lv[0] = bare;
  assert.deepEqual(card(game, 0, { ...loaded, map }), ['Gift · seen today', 'a landmark · rest here at night'], 'held, no cup');
  bare.feat_n = 1;
  bare.feat_kind[0] = FEAT_CUP;
  assert.deepEqual(card(game, 0, { ...loaded, map }), ['Gift · seen today', 'a landmark · rest here at night', 'dew cups every dawn']);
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
    'Meadow · seen today', `${loika_name_of(2)} · seen T10`, `${loika_name_of(1)} · seen before`,
  ]);
});

test('the finder\'s card on a Loika: her name, when and the way to her first, then her place without her line again', () => {
  const game = game_new_on(9);
  game_set_cell(game, FLAG, -1);
  game_set_entered(game, FLAG);
  game_set_entered(game, FLAG - 32);
  game.start_cell = FLAG + 1;
  game.night.name_no[87] = 34;
  game.night.name_no[88] = 2;
  her_seen_put(game.her, 87, FLAG - 32, 9, 0);
  her_seen_put(game.her, 88, FLAG - 32, 4, 0);
  const lines = [];
  map_card_finder(loaded, game, 87, WAY_N, lines);
  assert.deepEqual(lines, [
    'Mallow · seen today · 2 places north', 'Meadow · seen today', `${loika_name_of(2)} · seen before`, '✓ on the flag · way back',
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

test('a place framed for the kind he is finding says "Here today" under its name; a later line gives way, not that one', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  podw_put(game.place[FLAG].pod, 2, 3, 0, 0);
  lift(game, FLAG, 2, 3);
  game_fruit_known_put(game, FLAG, 1);
  game_sweep_put(game, FLAG, 1, 0, 3);
  game.place[FLAG].walked = 0;
  game_trod_put(game, FLAG, 2, 2);
  const plain = card(game, FLAG);
  assert.ok(plain.length > MAPCARD_LINES, 'the place has more lines than the card holds');
  game.roster.count = 1;
  game.roster.sp[0] = 2;
  game.roster.cell[0] = FLAG;
  game.roster.cv[0] = 0;
  game.find_kind = 2;
  const here = 'Here today · ' + WORD_SPECIES[2];
  const framed = card(game, FLAG, undefined, MAPCARD_LINES);
  assert.deepEqual(framed, [plain[0], here, ...plain.slice(1, MAPCARD_LINES - 1)]);
  game.find_kind = 1;
  assert.deepEqual(card(game, FLAG, undefined, MAPCARD_LINES), plain.slice(0, MAPCARD_LINES));
});

test('with a target set, a full card keeps one order: the top line, what ✓ does (the price and the ✓ line), "Here today", a sign', () => {
  const game = game_new_on(3);
  game.start_cell = FLAG;
  for (const cell of [FLAG, FLAG + 1, FLAG + 2]) game_set_entered(game, cell);
  world_hold(game, [FLAG, FLAG + 1, FLAG + 2, FLAG + 3]);
  game_set_cell(game, FLAG + 2, -1);
  game_sweep_put(game, FLAG + 1, 0, SWEEP_BOLT, 3);
  game_fruit_known_put(game, FLAG + 1, 2);
  game.roster.count = 1;
  game.roster.sp[0] = 2;
  game.roster.cell[0] = FLAG + 1;
  game.roster.cv[0] = 0;
  game.find_kind = 2;
  const here = 'Here today · ' + WORD_SPECIES[2];
  const sign = card(game, FLAG + 1, loaded, MANY)[2];
  assert.equal(sign, 'a charged stone');
  game.target = FLAG + 1;
  const price = '1 crossing · 10 light · +10 to the flag';
  const top = 'Test Stone · seen today';
  const back = '✓ on the flag · way back';
  assert.deepEqual(card(game, FLAG + 1, loaded, MAPCARD_LINES), [top, here, price, back],
    'the sign goes first; the price and the ✓ line stay');
  assert.deepEqual(card(game, FLAG + 1, loaded, 3), [top, price, back],
    'room for three: the sign, then "Here today", but never the price or the ✓ line');
  game.target = FLAG + 3;
  game_set_entered(game, FLAG + 3);
  assert.deepEqual(card(game, FLAG + 1, loaded, MAPCARD_LINES), [top, here, sign, back], 'not the target: way back, as before');
  game_set_entered(game, FLAG + 5);
  game_sweep_put(game, FLAG + 5, 0, SWEEP_BOLT, 3);
  game.roster.cell[0] = FLAG + 5;
  game.target = FLAG + 5;
  assert.deepEqual(card(game, FLAG + 5, loaded, MAPCARD_LINES), ['Meadow · seen today', here, 'No way known yet', back],
    'a target with no way known and a sign: "No way known yet" stays on the full card, the sign gives way');
  assert.deepEqual(card(game, FLAG + 5, loaded, 3), ['Meadow · seen today', 'No way known yet', back],
    'room for three: "Here today" gives way, never "No way known yet"');
  game.roster.cell[0] = FLAG + 1;
  her_seen_put(game.her, 87, FLAG + 1, 3, 0);
  game.night.name_no[87] = 34;
  game_set_target_who(game, 87);
  const lines = [];
  map_card_finder(loaded, game, 87, WAY_N, lines);
  assert.deepEqual(lines, ['Mallow · seen today · 1 place north', here, price, back],
    'her card, ✓ on her: her place line gives way first, then the sign; her line, the price and the ✓ line stay');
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

test('both a bolt and a slow beat out of sight here: sides too long, the same meanings stand without them', () => {
  const game = game_new_on(3);
  game_set_entered(game, FLAG);
  game_sweep_put(game, FLAG, 0, SWEEP_BOLT | SWEEP_BEAT, 3);
  const W = 28;
  const H = 32;
  const lv = { grid: { width: W, height: H }, feat_n: 1, veilable: new Uint8Array(W * H).fill(1) };
  lv.feat_kind = [FEAT_STONE]; lv.feat_x = [10]; lv.feat_y = [8]; lv.feat_ch = [2]; lv.feat_id = [2];
  game.world = { lv: [lv], realm: { seed: 0 }, slot: LAND_MEADOWS };
  game.slot = 0;
  game.cell = FLAG;
  game.x = 3; game.y = 26;
  const here = game_here(game);
  here.signs = SWEEP_BOLT | SWEEP_BEAT;
  podw_put(here.pod, 20, 5, 0, 0);
  here.pod.hid[0] = 1;
  const lines = [];
  map_card_lines(loaded, game, FLAG, lines, MANY);
  assert.equal(lines[1], 'a pod not found yet, a charged stone');
  assert.deepEqual(card_pieces[1], [MAPPIECE_BEAT_20, MAPPIECE_BOLT_20]);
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

test('away from the flag the way-back line is never lost to a full card: the last line gives way to it, never the place\'s own', () => {
  const game = game_new_on(3);
  game_set_cell(game, FLAG, -1);
  game_set_entered(game, FLAG);
  game.start_cell = FLAG + 1;
  game_fruit_known_put(game, FLAG, 2);
  game_trod_put(game, FLAG, 2, 2);
  assert.deepEqual(card(game, FLAG, loaded, 3), ['Meadow · seen today', '2 fruit · seen, not taken', '✓ on the flag · way back']);
  assert.deepEqual(card(game, FLAG, loaded, 1), ['Meadow · seen today']);
  game.target = game.start_cell;
  assert.equal(card(game, FLAG, loaded, MANY).includes('✓ on the flag · way back'), false, 'none while the flag is the target: ✓ there clears it');
  game.target = -1;
  game.start_cell = FLAG;
  assert.equal(card(game, FLAG, loaded, MANY).includes('✓ on the flag · way back'), false, 'none at the flag\'s place');
});

test('a full card of the target keeps its price line: way back takes the line before it, never the price or the first', () => {
  const game = game_new_on(3);
  game.start_cell = FLAG;
  for (const cell of [FLAG, FLAG + 1, FLAG + 2]) game_set_entered(game, cell);
  world_hold(game, [FLAG, FLAG + 1, FLAG + 2, FLAG + 3]);
  game_set_cell(game, FLAG + 2, -1);
  game.target = FLAG + 1;
  game_fruit_known_put(game, FLAG + 1, 2);
  game_trod_put(game, FLAG + 1, 2, 2);
  assert.deepEqual(card(game, FLAG + 1, loaded, MANY), [
    'Test Stone · seen today', '1 crossing · 10 light · +10 to the flag', 'a landmark · rest here at night', '2 fruit · seen, not taken',
    'Trail · the way you walked', '✓ on the flag · way back',
  ]);
  assert.deepEqual(card(game, FLAG + 1, loaded, 4), [
    'Test Stone · seen today', '1 crossing · 10 light · +10 to the flag', 'a landmark · rest here at night', '✓ on the flag · way back',
  ]);
  assert.deepEqual(card(game, FLAG + 1, loaded, 2), ['Test Stone · seen today', '1 crossing · 10 light · +10 to the flag'], 'room for two');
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

test('the start place\'s card says it is the camp: the words a landmark has for a night\'s rest', () => {
  const game = game_new_on(3);
  game.start_cell = FLAG;
  game.cell = FLAG;
  game_set_entered(game, FLAG);
  assert.deepEqual(card(game, FLAG), ['Meadow · seen today', 'rest here at night']);
  game_set_entered(game, FLAG + 2);
  assert.deepEqual(card(game, FLAG + 2), ['Meadow · seen today'], 'another place is not the camp');
});
