// The storm's half of the world turn (the reference's regionTurn :4051-4063): each cell the storm marked, in the order of turnPending (the cells an earlier end of the day kept first, in their order, then the
// expedition's in rising cell order, each once), is passable land with a place: each stone of the place in its own order draws a share of 0.6 and takes a charge of at least 2; each cup fills (no draw;
// rules/cups.mjs); then the cell's strike mark draws its tile (freshStrike: one pick). The draws are made whatever places the game holds: the stones of a place it does not hold are the seed's baked ones
// (state/stones.mjs). A held place keeps the charge on its stone; a place not held keeps none (left: docs/differences.md). The strike mark's draw is made and its tile is not placed (left, the same).
import { MAP_CELLS } from '../data/expedition.mjs';
import { TURN_STONE_CHARGES, TURN_STONE_MIN } from '../data/turn.mjs';
import { game_place } from '../state/game.mjs';
import { piece_set_ch, stone_charge } from '../state/pieces.mjs';
import { dice_stream_chance, dice_stream_next } from './dice.mjs';
import { held_slot, stones_fit_range } from './stones-warm.mjs';
import { news_charged } from './turn-news.mjs';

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

// The stones of the place of `cell` draw their share; a held place keeps the charge. Returns 1 when a stone drew a charge, held or not.
function storm_stones(game, world, cell, st) {
  const stones = world.stones;
  if (stones.has[cell] === 0) return 0;
  let hit = 0;
  stones_fit_range(game, world, cell, RANGE);
  const lv = world.lv[cell];
  for (let i = RANGE.from; i < RANGE.to; i++) {
    if (dice_stream_chance(st, TURN_STONE_CHARGES) === 0) continue;
    hit = 1;
    const slot = held_slot(lv, stones.id[i]);
    if (slot < 0) continue;
    const piece = game_place(game, cell).piece;
    const now = stone_charge(lv, piece, slot);
    piece_set_ch(piece, slot, now > TURN_STONE_MIN ? now : TURN_STONE_MIN);
  }
  return hit;
}

// The marked cells of the turn, on the turn's stream st; the tally `news` hears of the cells that took a charge. Returns how many cells
// were visited.
export function turn_storm(game, st, news) {
  const world = game.world;
  const order_count = storm_order(game.weather);
  news.marked_n = order_count;
  let visited = 0;
  for (let k = 0; k < order_count; k++) {
    const cell = ORDER[k];
    if (world.realm.pass[cell] === 0 || world.realm.water[cell] !== 0) continue;
    if (storm_stones(game, world, cell, st) === 1) news_charged(news, cell);
    dice_stream_next(st);   // the strike mark's pick of its tile
    visited += 1;
  }
  return visited;
}
