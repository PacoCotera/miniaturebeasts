// The reader of a seed's baked stones (tools/bake-stones.mjs): the parsed stones.json into the record of state/stones.mjs, once, when the
// realm is read. The bytes come in from the caller; a file that is not whole comes back as an error code, never a throw. A seed with no
// file (null) has no far stones: the warm choice then reads the places the game holds only.
import { MAP_CELLS } from '../data/expedition.mjs';
import { STONES_FORMAT } from '../data/stones.mjs';
import { stones_far_put } from '../state/stones.mjs';

export const STONES_OK = 0;
export const STONES_ERR_FORMAT = 1;
export const STONES_ERR_CELL = 2;
export const STONES_ERR_SIZE = 3;

// rec: the parsed JSON, or null. s: the record to fill (state/stones.mjs stones_new). Returns STONES_OK or the code it failed with.
export function stones_load(s, rec) {
  if (rec === null || rec === undefined) return STONES_OK;
  if (rec.format !== STONES_FORMAT) return STONES_ERR_FORMAT;
  for (let i = 0; i < rec.cells.length; i++) {
    const c = rec.cells[i];
    if (c.cell < 0 || c.cell >= MAP_CELLS || c.sides.length !== 4) return STONES_ERR_CELL;
    if (stones_far_put(s, c.cell, c.w, c.h, c.sides, c.by, c.fits) === 0) return STONES_ERR_SIZE;
  }
  return STONES_OK;
}
