// The stones of every place of a seed, the far ones too (baked/land/<version>/seeds/<seed>/stones.json, tools/bake-stones.mjs; store/stones.mjs reads it here once, when the realm is read). The warm choice at a
// set-out reads the stones of every place of the reach and the game holds only the places near him, so a place's stones are kept here by its cell, for each fit the place has: a stone's number, tile and the
// charge it was made with. A cell with none has no entry. Written once by stones_far_put and read-only after; what a game does to a stone is g.place[cell].piece (state/pieces.mjs).
import { MAP_CELLS } from '../data/expedition.mjs';
import { STONES_FIT_SETS, STONES_MAX } from '../data/stones.mjs';

export function stones_new() {
  return {
    has: new Uint8Array(MAP_CELLS),                                    // writer: stones_far_put. 1 for a cell with a stone in some fit
    w: new Uint8Array(MAP_CELLS),                                      // the place's width and height, for the doors of the sun's choice
    h: new Uint8Array(MAP_CELLS),
    sides: new Uint8Array(MAP_CELLS * 4),                              // the manifest's kind of each side N, S, W, E (0 open)
    by: new Uint8Array(MAP_CELLS * STONES_FIT_SETS),                   // the fit each set of shut sides picks (grid.fits.by); all 0 for a place with one fit
    fit_n: new Uint8Array(MAP_CELLS),                                  // how many fits the place has
    first: new Uint16Array(MAP_CELLS * (STONES_FIT_SETS + 1)),         // fit f of cell c holds the stones first[c*17+f] up to first[c*17+f+1] of the lists below
    n: 0,                                                              // stones put so far, over all cells and fits
    id: new Uint8Array(STONES_MAX),                                    // the stone's number (its id is k<number>)
    x: new Uint8Array(STONES_MAX),
    y: new Uint8Array(STONES_MAX),
    ch: new Uint8Array(STONES_MAX),                                    // the charge it was made with (2 or 3 for a storm stone, else 0)
  };
}

// One cell's entry: `sides` the four kinds, `by` the sixteen picks (an empty list: one fit), `fits` a list of fits each a list of [number, x, y, ch]. Returns 1, or 0 when the record has no room (nothing is put).
export function stones_far_put(s, cell, w, h, sides, by, fits) {
  let room = 0;
  for (let f = 0; f < fits.length; f++) room += fits[f].length;
  if (s.n + room > STONES_MAX || fits.length > STONES_FIT_SETS) return 0;
  s.has[cell] = 1;
  s.w[cell] = w;
  s.h[cell] = h;
  for (let k = 0; k < 4; k++) s.sides[cell * 4 + k] = sides[k];
  for (let k = 0; k < by.length && k < STONES_FIT_SETS; k++) s.by[cell * STONES_FIT_SETS + k] = by[k];
  s.fit_n[cell] = fits.length;
  const base = cell * (STONES_FIT_SETS + 1);
  for (let f = 0; f < fits.length; f++) {
    s.first[base + f] = s.n;
    for (let i = 0; i < fits[f].length; i++) {
      s.id[s.n] = fits[f][i][0];
      s.x[s.n] = fits[f][i][1];
      s.y[s.n] = fits[f][i][2];
      s.ch[s.n] = fits[f][i][3];
      s.n += 1;
    }
  }
  for (let f = fits.length; f <= STONES_FIT_SETS; f++) s.first[base + f] = s.n;
  return 1;
}

// The fit of the cell that a set of shut sides (a four-bit number) calls for, as state/level.mjs level_fit_of says it of a place the game holds: 0 is the grid's own.
export function stones_fit_of(s, cell, sides) {
  if (sides < 0 || sides >= STONES_FIT_SETS) return 0;
  const n = s.by[cell * STONES_FIT_SETS + sides];
  return n < s.fit_n[cell] ? n : 0;
}

// Where the stones of fit `fit` of the cell lie in the lists: from stones_first to stones_end (exclusive).
export function stones_first(s, cell, fit) {
  return s.first[cell * (STONES_FIT_SETS + 1) + fit];
}

export function stones_end(s, cell, fit) {
  return s.first[cell * (STONES_FIT_SETS + 1) + fit + 1];
}
