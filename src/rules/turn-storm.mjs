// The storm's half of the world turn (the reference's regionTurn :4051-4063): each cell the storm marked, in the order of turnPending (the
// cells an earlier end of the day kept first, in their order, then the expedition's in rising cell order, each once), is passable land with
// a place: each stone of the place in its own order draws a share of 0.6 and takes a charge of at least 2; each cup fills (no draw);
// then the cell's strike mark draws its tile (freshStrike: one pick). The draws are made whatever places the game holds: the stones of a
// place it does not hold are the seed's baked ones (state/stones.mjs). A held place keeps the charge on its stone and the cups full; a
// place not held keeps them, and the strike mark's draw, in the far-place record (state/far.mjs) until it is first held.
import { MAP_CELLS } from '../data/expedition.mjs';
import { MAPFILE_CELLS } from '../data/mapfile.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { LANDMARK_HOLLOW, LANDMARK_SPLIT, LANDMARK_REEDPOOL, LANDMARK_STONE_NEAR, LANDMARK_BUSH_NEAR } from '../data/marks.mjs';
import { TURN_STONE_CHARGES, TURN_STONE_MIN } from '../data/turn.mjs';
import { game_place, game_set_bare } from '../state/game.mjs';
import { far_ch, far_ch_set, far_cup_set } from '../state/far.mjs';
import { far_strike_add } from '../state/far-strike.mjs';
import { strike_mark_land, strike_mark_pool } from './strike.mjs';
import { piece_set_ch, piece_set_full, stone_charge } from '../state/pieces.mjs';
import { dice_stream_chance, dice_stream_next } from './dice.mjs';
import { held_slot, stones_fit_range } from './stones-warm.mjs';
import { news_charged } from './turn-news.mjs';
import { landmark_found_kind } from './signs-marks.mjs';

const ORDER = new Int16Array(MAP_CELLS);   // the cells to visit, in order
const RANGE = { from: 0, to: 0 };

// The cells of this turn in the reference's order; returns how many. g.weather.marks holds every marked cell; kept lists those an
// earlier end kept, in their order.
function storm_order(world) {
  let count = 0;
  for (let i = 0; i < world.kept_n; i++) ORDER[count++] = world.kept[i];
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (world.marks[cell] === 0) continue;
    let at = 0;
    while (at < world.kept_n && world.kept[at] !== cell) at++;
    if (at === world.kept_n) ORDER[count++] = cell;
  }
  return count;
}

// Stone i of the baked record takes the charge of a storm in a place the game does not hold: at least TURN_STONE_MIN, or what the far-place
// record kept for it, else what it was made with.
function far_charge(game, cell, i) {
  const id = game.world.stones.id[i];
  const kept = far_ch(game.far, cell, id);
  const now = kept >= 0 ? kept : game.world.stones.ch[i];
  far_ch_set(game.far, cell, id, now > TURN_STONE_MIN ? now : TURN_STONE_MIN);
}

// The stones of the place of `cell` draw their share; a held place keeps the charge on its stone, a place not held in the far-place record
// (state/far.mjs), by the stone's number. Returns 1 when a stone drew a charge, held or not.
function storm_stones(game, world, cell, st) {
  const stones = world.stones;
  if (stones.has[cell] === 0) return 0;
  let hit = 0;
  stones_fit_range(game, world, cell, RANGE);
  const lv = world.lv[cell];
  for (let i = RANGE.from; i < RANGE.to; i++) {
    if (dice_stream_chance(st, TURN_STONE_CHARGES) === 0) continue;
    hit = 1;
    if (lv === null) { far_charge(game, cell, i); continue; }
    const slot = held_slot(lv, stones.id[i]);
    if (slot < 0) continue;
    const piece = game_place(game, cell).piece;
    const now = stone_charge(lv, piece, slot);
    piece_set_ch(piece, slot, now > TURN_STONE_MIN ? now : TURN_STONE_MIN);
  }
  return hit;
}

// What a found landmark gives at the world turn, things the game does elsewhere, tied to the landmark's place: the Reedpool's dew cups are
// full at every dawn, and a storm that passes over a Split Stone's place leaves its own stone charged. A landmark not found gives nothing.
// No draw is made, so the turn's stream moves nothing.
// The cups of the place of `cell` fill: a held place's at once, a place not held's when it is first held (state/far.mjs).
function cups_fill(game, world, cell) {
  const lv = world.lv[cell];
  if (lv === null) { far_cup_set(game.far, cell, 1); return; }
  const piece = game_place(game, cell).piece;
  for (let slot = 0; slot < lv.feat_n; slot++) if (lv.feat_kind[slot] === FEAT_CUP) piece_set_full(piece, slot, 1);
}

// At dawn every found Reedpool's cups are full, whatever the weather was.
export function gifts_dawn(game, world) {
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (landmark_found_kind(game, cell) === LANDMARK_REEDPOOL && world.realm.pass[cell] !== 0) cups_fill(game, world, cell);
  }
}

// The stone of the place of `cell` nearest the landmark's tile, within LANDMARK_STONE_NEAR tiles of it (the baked record's index), or -1.
function split_stone(game, world, cell) {
  const stones = world.stones;
  if (stones.has[cell] === 0) return -1;
  stones_fit_range(game, world, cell, RANGE);
  let best = -1;
  let near = LANDMARK_STONE_NEAR + 1;
  for (let i = RANGE.from; i < RANGE.to; i++) {
    const away = Math.max(Math.abs(stones.x[i] - game.world.map.lm_x[cell]), Math.abs(stones.y[i] - game.world.map.lm_y[cell]));
    if (away < near) { near = away; best = i; }
  }
  return best;
}

// A storm passed over the place of `cell`: a found Split Stone's own stone holds a charge, as one a storm draws it holds, to be taken as
// any charged stone. Returns 1 when it was charged.
export function gift_split(game, world, cell) {
  if (landmark_found_kind(game, cell) !== LANDMARK_SPLIT) return 0;
  const i = split_stone(game, world, cell);
  if (i < 0) return 0;
  const lv = world.lv[cell];
  const id = world.stones.id[i];
  if (lv === null) {
    const kept = far_ch(game.far, cell, id);
    const now = kept >= 0 ? kept : world.stones.ch[i];
    far_ch_set(game.far, cell, id, now > TURN_STONE_MIN ? now : TURN_STONE_MIN);
    return 1;
  }
  const slot = held_slot(lv, id);
  if (slot < 0) return 0;
  const piece = game_place(game, cell).piece;
  const now = stone_charge(lv, piece, slot);
  piece_set_ch(piece, slot, now > TURN_STONE_MIN ? now : TURN_STONE_MIN);
  return 1;
}

// The bush nearest the tile of the found Hollow Tree of the place `cell`, within LANDMARK_BUSH_NEAR tiles of it, or -1 (a feature slot).
export function hollow_bush(game, lv, cell) {
  const map = game.world.map;
  let best = -1;
  let near = LANDMARK_BUSH_NEAR + 1;
  for (let slot = 0; slot < lv.feat_n; slot++) {
    if (lv.feat_kind[slot] !== FEAT_BUSH) continue;
    const away = Math.max(Math.abs(lv.feat_x[slot] - map.lm_x[cell]), Math.abs(lv.feat_y[slot] - map.lm_y[cell]));
    if (away < near) { near = away; best = slot; }
  }
  return best;
}

// The part of the day turned (dawn, morning, midday, afternoon, dusk, night): the bush at the roots of every found Hollow Tree in a held
// place bears again. A place not held has no bush picked in it.
export function gift_hollow(game) {
  const world = game.world;
  if (world === null) return;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    const lv = world.lv[cell];
    if (!lv || landmark_found_kind(game, cell) !== LANDMARK_HOLLOW) continue;
    const slot = hollow_bush(game, lv, cell);
    if (slot >= 0) game_set_bare(game, cell, slot, 0);
  }
}

// The strike mark of the cell (freshStrike): one draw picks its tile. A held place lands it at once and makes no draw when it has no tile
// to pick from, as the reference makes none; a place not held keeps the draw for when it is first held (state/far.mjs), which it makes
// whatever the place holds: the 50 places of the 48 seeds with no reachable tile are water or shut cells the storm never visits.
function storm_mark(game, world, cell, st) {
  const lv = world.lv[cell];
  if (lv === null) { far_strike_add(game.far, cell, game.trip.turn, dice_stream_next(st)); return; }
  if (strike_mark_pool(lv) === 0) return;
  strike_mark_land(lv, game_place(game, cell).piece, game.trip.turn, dice_stream_next(st));
}

// The marked cells of the turn on its stream st; the tally `news` hears of the cells that took a charge. Returns the cells visited.
export function turn_storm(game, st, news) {
  const world = game.world;
  const order_count = storm_order(game.weather);
  news.marked_n = order_count;
  let visited = 0;
  for (let k = 0; k < order_count; k++) {
    const cell = ORDER[k];
    if (world.realm.pass[cell] === 0 || world.realm.water[cell] !== 0) continue;
    if (storm_stones(game, world, cell, st) === 1) news_charged(news, cell);
    cups_fill(game, world, cell);
    gift_split(game, world, cell);
    storm_mark(game, world, cell, st);
    visited += 1;
  }
  gifts_dawn(game, world);
  return visited;
}
