// Unit tests of rules/turn-storm.mjs: the storm's marked cells in the turn's stream. Run: node --test src/rules/turn-storm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_storm, gifts_dawn, gift_split } from './turn-storm.mjs';
import { news_new } from './turn-news.mjs';
import { dice_stream_new, dice_stream_next, dice_stream_chance, dice_pick_index } from './dice.mjs';
import { TURN_STONE_CHARGES } from '../data/turn.mjs';
import { game_new, game_set_world, game_place, game_cell_lift } from '../state/game.mjs';
import { far_ch, far_ch_set, far_cup, far_hold } from '../state/far.mjs';
import { place_hand, place_hand_piece, place_hand_bare } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { game_set_cell, game_set_pos } from '../state/game.mjs';
import { gift_windstep, gift_knoll } from './call-next.mjs';
import { LAND_BESIDE } from '../data/land-beside.mjs';
import { LAND_BAKED } from '../data/map.mjs';
import { weather_mark, weather_keep, weather_marks_clear } from '../state/weather.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { far_hold_cells } from './far-hold.mjs';
import { stones_load } from '../store/stones.mjs';
import { stones_bytes } from '../store/seed-hand.test.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes } from '../land/map-pack.mjs';
import { mapfile_new, mapfile_load } from '../store/mapfile.mjs';
import { MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';

// A realm of passable land with a lake at cell 12, three cells with 2, 1 and 0 stones.
function game_make() {
  const realm = { land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), water: new Uint8Array(MAP_CELLS), island: new Uint8Array(MAP_CELLS), edge: new Uint8Array(2 * MAP_CELLS) };
  realm.water[12] = 1;
  realm.pass[12] = 0;
  realm.pass[13] = 0;
  const w = world_new(realm);
  stones_load(w.stones, stones_bytes({ seed: 1, cells: [
    { cell: 5, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, 3, 3, 0], [1, 4, 4, 0]]] },
    { cell: 9, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, 3, 3, 0]]] },
  ] }));
  const g = game_new();
  game_set_world(g, w);
  return g;
}

// The draws the turn makes for the cells given in order: a draw for each stone and one for each cell's strike mark.
function expected(cells, stones) {
  const st = dice_stream_new(11);
  for (const c of cells) for (let i = 0; i < stones[c] + 1; i++) dice_stream_next(st);
  return st[0];
}

const STONES = { 5: 2, 9: 1, 3: 0 };

test('the kept cells come first in their order, then the rest rising: the draws made are those of that order', () => {
  const g = game_make();
  for (const c of [3, 5, 9]) weather_mark(g.weather, c);
  g.weather.kept[0] = 9;
  g.weather.kept_n = 1;
  const st = dice_stream_new(11);
  assert.equal(turn_storm(g, st, news_new()), 3);
  assert.equal(st[0], expected([9, 3, 5], STONES));
});

test('a cell that is water or cannot be stood on draws nothing and is not visited', () => {
  const g = game_make();
  weather_mark(g.weather, 12);
  weather_mark(g.weather, 13);
  const st = dice_stream_new(11);
  assert.equal(turn_storm(g, st, news_new()), 0);
  assert.equal(st[0], 11);
});

test('weather_keep keeps the marked cells once, in rising order after those already kept; a spent turn clears both', () => {
  const g = game_make();
  const w = g.weather;
  for (const c of [8, 2]) weather_mark(w, c);
  weather_keep(w);
  assert.deepEqual(Array.from(w.kept.slice(0, w.kept_n)), [2, 8]);
  weather_mark(w, 1);
  weather_mark(w, 2);
  weather_keep(w);
  assert.deepEqual(Array.from(w.kept.slice(0, w.kept_n)), [2, 8, 1]);
  weather_marks_clear(w);
  assert.equal(w.kept_n, 0);
});

// The stones of cell 5 that the stream's draws charge, in the order of its list (two stones, one draw each).
function charged_of_cell_5() {
  const replay = dice_stream_new(11);
  return [dice_stream_chance(replay, TURN_STONE_CHARGES) === 1, dice_stream_chance(replay, TURN_STONE_CHARGES) === 1];
}

test('a place not held keeps the charge by the stone\'s number in the far-place record, at least 3, and its cups for later', () => {
  const g = game_make();
  weather_mark(g.weather, 5);
  turn_storm(g, dice_stream_new(11), news_new());
  const hit = charged_of_cell_5();
  assert.deepEqual(hit, [true, true], 'the fixed seed 11 charges both stones; change the seed if the draws change');
  assert.equal(far_ch(g.far, 5, 0), 3);
  assert.equal(far_ch(g.far, 5, 1), 3);
  assert.equal(far_cup(g.far, 5), 1);
  assert.equal(far_cup(g.far, 9), 0);
});

test('a stone made with a charge of 3 keeps 3, and a charge the record kept is not lowered', () => {
  const g = game_make();
  g.world.stones.ch[0] = 3;
  far_ch_set(g.far, 5, 1, 3);
  weather_mark(g.weather, 5);
  turn_storm(g, dice_stream_new(11), news_new());
  assert.equal(far_ch(g.far, 5, 0), 3);
  assert.equal(far_ch(g.far, 5, 1), 3);
});

test('a held place keeps the charge on its stone and fills its cups, wherever he stands; the record keeps none', () => {
  const g = game_make();
  const p = place_hand(9, 9);
  place_hand_piece(p, 0, FEAT_STONE, 0, 3, 3);
  place_hand_piece(p, 0, FEAT_CUP, 0, 5, 3);
  g.world.lv[5] = level_make(p, Uint8Array.from([0, 1]));
  weather_mark(g.weather, 5);
  turn_storm(g, dice_stream_new(11), news_new());
  const piece = game_place(g, 5).piece;
  assert.equal(piece.ch[0], 3);
  assert.equal(piece.full[1], 1);
  assert.equal(far_ch(g.far, 5, 0), -1);
  assert.equal(far_cup(g.far, 5), 0);
});

test('a place that is first held takes what the record kept and then forgets it', () => {
  const g = game_make();
  weather_mark(g.weather, 5);
  turn_storm(g, dice_stream_new(11), news_new());
  const p = place_hand(9, 9);
  place_hand_piece(p, 0, FEAT_STONE, 1, 3, 3);
  place_hand_piece(p, 0, FEAT_CUP, 0, 5, 3);
  const lv = level_make(p, Uint8Array.from([0, 1]));
  far_hold(g.far, 5, lv, game_place(g, 5).piece);
  const piece = game_place(g, 5).piece;
  assert.equal(piece.ch[0], 3);
  assert.equal(piece.full[1], 1);
  assert.equal(far_ch(g.far, 5, 1), -1);
  assert.equal(far_ch(g.far, 5, 0), 3, 'the stone this fit does not hold stays kept');
  assert.equal(far_cup(g.far, 5), 0);
});

test('the tally hears of the marked cells and of those where a stone drew a charge, in the order visited', () => {
  const g = game_make();
  for (const c of [3, 5, 9]) weather_mark(g.weather, c);
  const news = news_new();
  turn_storm(g, dice_stream_new(11), news);
  const replay = dice_stream_new(11);
  const hits = [];
  for (const c of [3, 5, 9]) {
    let hit = false;
    for (let stone = 0; stone < STONES[c]; stone++) hit = dice_stream_chance(replay, TURN_STONE_CHARGES) === 1 || hit;
    dice_stream_next(replay);
    if (hit) hits.push(c);
  }
  assert.equal(news.marked_n, 3);
  assert.deepEqual(Array.from(news.charged.slice(0, news.charged_n)), hits);
});

// A 9 x 9 place with a stone at (3, 3), bare ground at the tiles given, held as the place of cell 3 (which has no stone of the realm's: the
// strike mark's draw is the first the stream makes).
function hold_cell_3(g, bare, open) {
  const p = place_hand(9, 9);
  place_hand_piece(p, 0, FEAT_STONE, 0, 3, 3);
  for (const [x, y] of bare) place_hand_bare(p, x, y);
  if (open !== undefined) p.reach.fill(0);
  for (const [x, y] of open || []) p.reach[y * 9 + x] = 1;
  g.world.lv[3] = level_make(p, Uint8Array.from([0, 1]));
  return g.world.lv[3];
}

test('a held place lands the strike mark on the bare open tile the draw picks, in tile order, as the reference\'s one pick', () => {
  const g = game_make();
  const lv = hold_cell_3(g, [[6, 7], [2, 2], [3, 3]]);   // (3, 3) is bare but a stone stands on it
  weather_mark(g.weather, 3);
  turn_storm(g, dice_stream_new(11), news_new());
  const draw = dice_stream_next(dice_stream_new(11));
  const tile = [[2, 2], [6, 7]][dice_pick_index(draw, 2)];
  const piece = game_place(g, 3).piece;
  assert.equal(piece.fresh_n, 1);
  assert.deepEqual([piece.fresh_x[0], piece.fresh_y[0], piece.fresh_born[0]], [tile[0], tile[1], 0]);
  const slot = lv.feat_n - 1;
  assert.deepEqual([lv.feat_kind[slot], lv.feat_x[slot], lv.feat_y[slot]], [FEAT_MARK, tile[0], tile[1]]);
});

test('a place with no bare tile picks among every open tile, and not a tile that is closed, unreached or taken', () => {
  const g = game_make();
  const lv = hold_cell_3(g, [], [[1, 1], [3, 3], [4, 4], [8, 8]]);   // (3, 3) holds the stone
  lv.line[4 * 9 + 4] = 1;   // a line over (4, 4)
  weather_mark(g.weather, 3);
  turn_storm(g, dice_stream_new(11), news_new());
  const draw = dice_stream_next(dice_stream_new(11));
  const tile = [[1, 1], [8, 8]][dice_pick_index(draw, 2)];
  const piece = game_place(g, 3).piece;
  assert.deepEqual([piece.fresh_n, piece.fresh_x[0], piece.fresh_y[0]], [1, tile[0], tile[1]]);
});

test('a held place with no open tile makes no draw, as the reference makes none; a place not held draws', () => {
  const g = game_make();
  hold_cell_3(g, [], []);
  weather_mark(g.weather, 3);
  const st = dice_stream_new(11);
  turn_storm(g, st, news_new());
  assert.equal(st[0], 11);
  assert.equal(game_place(g, 3).piece.fresh_n, 0);
  const far = game_make();
  weather_mark(far.weather, 3);
  turn_storm(far, dice_stream_new(11), news_new());
  assert.equal(far.far.strike_n, 1);
});

test('a place not held keeps the draw and the turn, and lands the same mark when it is first held as a held place would have', () => {
  const held = game_make();
  const lv = hold_cell_3(held, [[6, 7], [2, 2]]);
  weather_mark(held.weather, 3);
  held.trip.turn = 7;
  turn_storm(held, dice_stream_new(11), news_new());
  const far = game_make();
  weather_mark(far.weather, 3);
  far.trip.turn = 7;
  turn_storm(far, dice_stream_new(11), news_new());
  assert.deepEqual([far.far.strike_n, far.far.strike_cell[0], far.far.strike_born[0]], [1, 3, 7]);
  const p = place_hand(9, 9);
  place_hand_piece(p, 0, FEAT_STONE, 0, 3, 3);
  for (const [x, y] of [[6, 7], [2, 2]]) place_hand_bare(p, x, y);
  const later = level_make(p, Uint8Array.from([0, 1]));
  world_add(far.world, 3, later);
  far_hold_cells(far, far.world, [3]);
  const a = game_place(held, 3).piece;
  const b = game_place(far, 3).piece;
  assert.deepEqual([b.fresh_n, b.fresh_x[0], b.fresh_y[0], b.fresh_born[0]], [a.fresh_n, a.fresh_x[0], a.fresh_y[0], a.fresh_born[0]]);
  assert.equal(far.far.strike_n, 0);
  assert.equal(lv.feat_n, later.feat_n);
});

// The map file of a land whose cell 5 holds a landmark of `kind` (0 hollow tree, 1 windstep, 2 split stone, 3 reedpool) at tile (4, 4).
function map_with(kind) {
  const pack = mappack_new();
  mappack_start(pack, 61);
  const pic = Array.from({ length: 3 }, () => new Uint8Array(MAPFILE_TILES_W * MAPFILE_TILES_H * 9));
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    mappack_cell(pack, { told: 1, flag_x: 0, flag_y: 0, landmark: cell === 5 ? { kind, x: 4, y: 4, name: 'Gift' } : null, pic });
  }
  const map = mapfile_new();
  mapfile_load(map, Uint8Array.from(mappack_bytes(pack)));
  return map;
}

test('a found Split Stone charges its own stone, the one nearest its tile, for a storm over its place; not found, none', () => {
  const g = game_make();
  g.world.map = map_with(2);                            // the landmark's tile (4, 4); the stones stand at (3, 3) and (4, 4)
  assert.equal(gift_split(g, g.world, 5), 0, 'not found');
  assert.equal(far_ch(g.far, 5, 1), -1);
  game_cell_lift(g, 5, 4, 4);
  assert.equal(gift_split(g, g.world, 5), 1);
  assert.equal(far_ch(g.far, 5, 1), 3, 'the stone on its tile');
  assert.equal(far_ch(g.far, 5, 0), -1, 'the other stone is the storm\'s to draw');
  assert.equal(gift_split(g, g.world, 9), 0, 'a place with no landmark');
});

test('a found Reedpool fills the cups of its place at dawn with no storm; one not found fills none', () => {
  const g = game_make();
  g.world.map = map_with(3);
  gifts_dawn(g, g.world);
  assert.equal(far_cup(g.far, 5), 0, 'not found: nothing');
  game_cell_lift(g, 5, 4, 4);
  gifts_dawn(g, g.world);
  assert.equal(far_cup(g.far, 5), 1);
  assert.equal(far_cup(g.far, 9), 0, 'only the landmark\'s own place');
});

test('beside a found Windstep the Call reads the eight places round it onto the map; two tiles off, or not found, it does not', () => {
  const g = game_make();
  g.world.map = map_with(1);                            // the landmark's picture tile (4, 4) in cell 5: its walk tile is (3, 3)
  game_cell_lift(g, 5, 4, 4);
  game_set_cell(g, 5, 0);
  game_set_pos(g, 1, 3);
  gift_windstep(g, g.world);
  assert.equal(g.rev[4] + g.rev[6], 0, 'two tiles from its walk tile: nothing');
  game_set_pos(g, 5, 5);
  gift_windstep(g, g.world);
  assert.equal(g.rev[4] + g.rev[6], 0, 'two tiles from its walk tile (the picture tile is not the walk tile): nothing');
  game_set_pos(g, 4, 4);
  gift_windstep(g, g.world);
  for (const c of [4, 6]) assert.equal(g.rev[c], 1, 'a neighbour is on the map');
  for (const c of [4, 6]) g.rev[c] = 0;
  game_set_pos(g, 3, 3);
  gift_windstep(g, g.world);
  for (const c of [4, 6]) assert.equal(g.rev[c], 1, 'on its walk tile too');
  assert.equal(g.rev[8], 0, 'a place two away is not');
  game_set_cell(g, 9, 0);
  g.rev[4] = 0;
  gift_windstep(g, g.world);
  assert.equal(g.rev[4], 0, 'a place with no Windstep: nothing');
});

test('on raised ground in the Hills the Call reads the eight places round; low ground in the Hills, or a knoll in another land, it does not', () => {
  const g = game_make();
  g.world.realm.seed = 1;                               // realm 1's first side is its Hills (LAND_BESIDE_KIND 2), its second the Cliffs
  const hills = LAND_BESIDE[0] - LAND_BAKED;
  const cliffs = LAND_BESIDE[1] - LAND_BAKED;
  const raised = new Uint8Array(64);
  raised[4 * 8 + 4] = 1;                                // a knoll top at (4, 4)
  const own = (slot) => { g.world.slot = slot; g.world.lv[slot] = { grid: { width: 8, height: 8, raised } }; game_set_cell(g, 5, slot); };
  own(hills);
  game_set_pos(g, 3, 4);
  gift_knoll(g, g.world);
  assert.equal(g.rev[4] + g.rev[6], 0, 'low ground in the Hills: nothing');
  game_set_pos(g, 4, 4);
  gift_knoll(g, g.world);
  for (const c of [4, 6]) assert.equal(g.rev[c], 1, 'a neighbour is on the map');
  g.rev[4] = 0;
  own(cliffs);
  gift_knoll(g, g.world);
  assert.equal(g.rev[4], 0, 'a knoll top in another land: nothing');
});
