// The stones of every place of a seed, the far ones too (baked/land/<version>/seeds/<seed>/stones.json, tools/bake-stones.mjs;
// store/stones.mjs reads it here once, when the realm is read). The warm choice at a set-out reads the stones of every place of the reach
// and the game holds only the places near him, so a place's stones are kept here by its cell, for each fit the place has: a stone's number,
// tile and the charge it was made with. A cell with none has no entry. Written once by stones_far_put and read-only after; what a game does
// to a stone is game.place[cell].piece (state/pieces.mjs).
import { MAP_CELLS } from '../data/expedition.mjs';
import { STONES_FIT_SETS, STONES_MAX } from '../data/stones.mjs';

export function stones_new() {
  return {
    has: new Uint8Array(MAP_CELLS),                                    // writer: stones_far_put. 1 for a cell with a stone in some fit
    w: new Uint8Array(MAP_CELLS),                                      // the place's width and height, for the doors of the sun's choice
    h: new Uint8Array(MAP_CELLS),
    sides: new Uint8Array(MAP_CELLS * 4),                              // the manifest's kind of each side N, S, W, E (0 open)
    // the fit each set of shut sides picks (grid.fits.by); all 0 for a place with one fit
    by: new Uint8Array(MAP_CELLS * STONES_FIT_SETS),
    fit_n: new Uint8Array(MAP_CELLS),                                  // how many fits the place has
    // fit f of cell c holds the stones first[c*17+f] up to first[c*17+f+1] of the lists below
    first: new Uint16Array(MAP_CELLS * (STONES_FIT_SETS + 1)),
    n: 0,                                                              // stones put so far, over all cells and fits
    id: new Uint8Array(STONES_MAX),                                    // the stone's number (its id is k<number>)
    x: new Uint8Array(STONES_MAX),
    y: new Uint8Array(STONES_MAX),
    ch: new Uint8Array(STONES_MAX),                                    // the charge it was made with (2 or 3 for a storm stone, else 0)
  };
}

// One cell's entry: `far` is { cell, w, h, sides, by, fits }: `sides` the four kinds, `by` the sixteen picks (an empty list: one fit),
// `fits` a list of fits each a list of [number, x, y, ch]. Returns 1, or 0 when the record has no room (nothing is put).
export function stones_far_put(stones, far) {
  const { cell, fits } = far;
  let room = 0;
  for (let fit = 0; fit < fits.length; fit++) room += fits[fit].length;
  if (stones.n + room > STONES_MAX || fits.length > STONES_FIT_SETS) return 0;
  stones.has[cell] = 1;
  stones.w[cell] = far.w;
  stones.h[cell] = far.h;
  for (let k = 0; k < 4; k++) stones.sides[cell * 4 + k] = far.sides[k];
  for (let k = 0; k < far.by.length && k < STONES_FIT_SETS; k++) stones.by[cell * STONES_FIT_SETS + k] = far.by[k];
  stones.fit_n[cell] = fits.length;
  const base = cell * (STONES_FIT_SETS + 1);
  for (let fit = 0; fit < fits.length; fit++) {
    stones.first[base + fit] = stones.n;
    for (let i = 0; i < fits[fit].length; i++) {
      stones.id[stones.n] = fits[fit][i][0];
      stones.x[stones.n] = fits[fit][i][1];
      stones.y[stones.n] = fits[fit][i][2];
      stones.ch[stones.n] = fits[fit][i][3];
      stones.n += 1;
    }
  }
  for (let fit = fits.length; fit <= STONES_FIT_SETS; fit++) stones.first[base + fit] = stones.n;
  return 1;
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
