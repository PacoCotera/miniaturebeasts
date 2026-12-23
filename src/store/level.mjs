// The reader that fills state/level.mjs's record from one place's record (store/place.mjs), once when it is loaded: fit 0 in force, the
// tiles no Call could ever reach, and the tiles a decal stands on. The fits themselves are the record's own.
import { CALL_R, CALL_D2, TILE, APRON } from '../data/walk.mjs';
import { FACE_ROWS, GAP_SITES_MAX } from '../data/round.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_new, level_fit_put } from '../state/level.mjs';

// The reference's veilable(): a tile is under the veil only when a Call from some walkable tile reaches it, and never on steep ground.
function veilable_make(grid, lv) {
  const reach = CALL_R;
  for (let i = 0; i < grid.width * grid.height; i++) {
    if (!grid.reach[i]) continue;
    lv.walk_n += 1;
    const x0 = i % grid.width;
    const y0 = (i / grid.width) | 0;
    for (let y = Math.max(0, y0 - reach); y <= Math.min(grid.height - 1, y0 + reach); y++) {
      for (let x = Math.max(0, x0 - reach); x <= Math.min(grid.width - 1, x0 + reach); x++) {
        if ((x - x0) * (x - x0) + (y - y0) * (y - y0) <= CALL_D2) lv.veilable[y * grid.width + x] = 1;
      }
    }
  }
  for (let i = 0; i < grid.width * grid.height; i++) if (grid.steep[i]) lv.veilable[i] = 0;
}

// The tiles a decal stands on (a flower clump, a tuft, a stone), 1 for each, as the reference's printMark reads them: the decal's foot is a
// pixel of the place's picture, which has an apron round the grid.
function decal_tiles_make(place, lv) {
  for (let i = 0; i < place.decal_n; i++) {
    const x = Math.floor(place.decal_x[i] / TILE) - APRON;
    const y = Math.floor(place.decal_y[i] / TILE) - APRON;
    if (x >= 0 && y >= 0 && x < place.width && y < place.height) lv.decal_on[y * place.width + x] = 1;
  }
}

// Is (x, y) steep rock, or raised land: off the place neither.
const steep_at = (grid, x, y) => (grid_holds(grid, x, y) && grid.steep[y * grid.width + x] !== 0 ? 1 : 0);
const raised_at = (grid, x, y) => (grid_holds(grid, x, y) && grid.raised[y * grid.width + x] === 1 ? 1 : 0);

// Is there an open way up with its lip row at `lip` and its left column at x: raised land on the lip row over both columns, then FACE_ROWS
// rows of low ground that is no rock between two columns of rock (the face on both sides of the gap).
function gap_at(grid, x, lip) {
  if (raised_at(grid, x, lip) === 0 || raised_at(grid, x + 1, lip) === 0) return 0;
  for (let row = lip + 1; row <= lip + FACE_ROWS; row++) {
    const open = steep_at(grid, x, row) + steep_at(grid, x + 1, row) + raised_at(grid, x, row) + raised_at(grid, x + 1, row) === 0;
    if (!open || steep_at(grid, x - 1, row) === 0 || steep_at(grid, x + 2, row) === 0) return 0;
  }
  return 1;
}

// The open ways up of the place, found once from its grid (the lands are not baked again and nothing is saved): the pattern the face
// pieces leave a hole in. A dug way or an earth bank has rock in its columns, so it is none; a stair with a piece of its own has no rock
// beside it. At most GAP_SITES_MAX, by lip row then column.
function gaps_make(grid, lv) {
  for (let lip = 0; lip < grid.height && lv.gap_n < GAP_SITES_MAX; lip++) {
    for (let x = 0; x < grid.width && lv.gap_n < GAP_SITES_MAX; x++) {
      if (gap_at(grid, x, lip) === 0) continue;
      lv.gap_x[lv.gap_n] = x;
      lv.gap_y[lv.gap_n] = lip;
      lv.gap_n += 1;
    }
  }
}

// place: a place record filled by place_view (or made by hand, store/place-hand.test.mjs); blocked: the walk table's blocked list.
// Returns the level record; its ground gives the shell of a pod lying in the place, the word for the place
// is data/hold-words.mjs's WORD_LAND_OF_GROUND by that ground.
export function level_make(place, blocked) {
  const lv = level_new(place, blocked, place.ground);
  level_fit_put(lv, null, 0, 1);   // the place's own lists in force: the one writer fills the level's lists from fit 0
  veilable_make(place, lv);
  decal_tiles_make(place, lv);
  gaps_make(place, lv);
  return lv;
}
