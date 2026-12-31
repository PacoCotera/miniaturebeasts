// The stones of every place of a seed, the far ones too (baked/land/<version>/seeds/<seed>/stones.bin, land/seed-pack.mjs; store/stones.mjs
// reads it here once, when the realm is read). The warm choice at a set-out reads the stones of every place of the reach and the game
// holds only the places near him, so a place's stones are kept here by its cell, for each fit the place has: a stone's number, tile and
// the charge it was made with. A cell with none has no entry. The record made here holds no stones; stones_load (store/stones.mjs) is its
// one writer, and read-only after; what a game does to a stone is game.place[cell].piece (state/pieces.mjs).
import { MAP_CELLS } from '../data/expedition.mjs';
import { STONES_FIT_SETS } from '../data/stones.mjs';
import { fit_sides_of } from './realm.mjs';

export function stones_new() {
  return {
    has: new Uint8Array(MAP_CELLS),                                    // 1 for a cell with a stone in some fit
    w: new Uint8Array(MAP_CELLS),                                      // the place's width and height, for the doors of the sun's choice
    h: new Uint8Array(MAP_CELLS),
    sides: new Uint8Array(MAP_CELLS * 4),                              // the manifest's kind of each side N, S, W, E (0 open)
    // the fit each set of shut sides picks (grid.fits.by); all 0 for a place with one fit
    by: new Uint8Array(MAP_CELLS * STONES_FIT_SETS),
    fit_n: new Uint8Array(MAP_CELLS),                                  // how many fits the place has
    // fit f of cell c holds the stones first[c*17+f] up to first[c*17+f+1] of the lists below
    first: new Uint16Array(MAP_CELLS * (STONES_FIT_SETS + 1)),
    count: 0,                                                              // stones in the lists below, over all cells and fits
    id: new Uint8Array(0),                                             // the stone's number (its id is k<number>)
    x: new Uint8Array(0),
    y: new Uint8Array(0),
    ch: new Uint8Array(0),                                             // the charge it was made with (2 or 3 for a storm stone, else 0)
  };
}

// The fit of the cell that a set of shut sides (a four-bit number) calls for, as state/level.mjs level_fit_of says it of a place the game
// holds: 0 is the grid's own.
export function stones_fit_of(stones, cell, sides) {
  if (sides < 0 || sides >= STONES_FIT_SETS) return 0;
  const pick = stones.by[cell * STONES_FIT_SETS + sides];
  return pick < stones.fit_n[cell] ? pick : 0;
}

// Where the stones of fit `fit` of the cell lie in the lists: from stones_first to stones_end (exclusive).
export function stones_first(stones, cell, fit) {
  return stones.first[cell * (STONES_FIT_SETS + 1) + fit];
}

export function stones_end(stones, cell, fit) {
  return stones.first[cell * (STONES_FIT_SETS + 1) + fit + 1];
}

const KIND = new Uint8Array(4);       // the kinds of the four sides of the cell asked about

// Where the stones of the place of `cell` lie in the record's lists, as out.from and out.to (exclusive): those of the fit in force
// at a set-out from `start` with the Probe's `range` (the expedition's, game.start_cell and game.range, or the one the start map asks of).
export function stones_fit_range(world, cell, start, range, out) {
  const stones = world.stones;
  for (let k = 0; k < 4; k++) KIND[k] = stones.sides[cell * 4 + k];
  const fit = stones_fit_of(stones, cell, fit_sides_of(cell, KIND, start, range));
  out.from = stones_first(stones, cell, fit);
  out.to = stones_end(stones, cell, fit);
}
