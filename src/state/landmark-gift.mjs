// What a found landmark's gift has to act on in its place, the one question behind the card's gift line and the world turn
// (rules/turn-storm.mjs): the Split Stone's own stone, the Reedpool's dew cup. Read-only.
import { FEAT_CUP } from '../data/pieces.mjs';
import { LANDMARK_STONE_NEAR } from '../data/marks.mjs';
import { stones_fit_range } from './stones.mjs';

const RANGE = { from: 0, to: 0 };

// The stone of the place of `cell` nearest the landmark's tile, within LANDMARK_STONE_NEAR tiles of it (the baked record's index), or -1.
export function split_stone(game, world, cell) {
  const stones = world.stones;
  if (stones.has[cell] === 0) return -1;
  stones_fit_range(world, cell, game.start_cell, game.range, RANGE);
  let best = -1;
  let near = LANDMARK_STONE_NEAR + 1;
  for (let i = RANGE.from; i < RANGE.to; i++) {
    const away = Math.max(Math.abs(stones.x[i] - world.map.lm_x[cell]), Math.abs(stones.y[i] - world.map.lm_y[cell]));
    if (away < near) { near = away; best = i; }
  }
  return best;
}

// Has the Split Stone's place a stone near its tile for a storm to charge?
export function gift_split_has(game, world, cell) {
  return split_stone(game, world, cell) >= 0;
}

// Has the Reedpool's place a dew cup the dawn can fill? The cups of a place are in its level, which the game has once the place is in the
// save or has been walked to; a place not held has no cup list in the data, so it has none known.
export function gift_reed_has(world, cell) {
  const lv = world.lv[cell];
  if (lv === null) return false;
  for (let slot = 0; slot < lv.feat_n; slot++) if (lv.feat_kind[slot] === FEAT_CUP) return true;
  return false;
}

// The Call read the eight places round from the knoll top of `cell` (-1: he is off the knoll again). Not saved.
export function game_knoll_read(game, cell) {
  game.knoll_read = cell;
}
