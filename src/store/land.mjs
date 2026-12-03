// Which places a game needs in hand, so the page can fetch them before a walk comes to them. Pure: it reads the game's state, the realm's
// facts and the seed's manifest; it fetches and adds nothing (main-load.mjs does, platform/browser.mjs reads the files). A cell the seed's
// manifest does not list is a cell the reference makes no place of: it is never wanted.
import { MAP_CELLS, MAP_W, MAP_H, PHASE_START } from '../data/expedition.mjs';
import { realm_cheb } from '../state/realm.mjs';
import { game_range } from '../state/game.mjs';

// (cr_cell is not here: it lists where the realm's wild Loikas live, in cells he has never been to; a place's Loikas are made when he
// first enters it.)
const CELL_ARRAYS = ['bare_cell', 'lc_cell', 'fr_cell', 'hold_pod_cell', 'bay_pod_cell', 'pend_cell'];

// Puts `cell` on the list once, when the seed has a place for it.
function want(manifest_ids, cell, out) {
  if (cell >= 0 && cell < MAP_CELLS && manifest_ids[cell] !== undefined && out.indexOf(cell) < 0) out.push(cell);
}

// The cells a game standing as `g` wants held: on the start map, every place a first start offers; anywhere else the cell it stands in and
// the eight round it (the sides it can cross by, the corners the peek draws) that the Probe's reach covers. manifest_ids: the id of the
// place of each cell the seed has one for (undefined for the others). Returns a list of cells. With `sides` set, only the cell and the four
// it can step into (what an arrow needs at once); else the corners too.
export function land_need(g, realm, manifest_ids, sides) {
  const out = [];
  if (g.phase === PHASE_START || g.cell < 0) {
    for (let i = 0; i < realm.start_n; i++) want(manifest_ids, realm.start_cell[i], out);
    return out;
  }
  want(manifest_ids, g.cell, out);
  const x = g.cell % MAP_W;
  const y = (g.cell / MAP_W) | 0;
  for (let ny = Math.max(0, y - 1); ny <= Math.min(MAP_H - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(MAP_W - 1, x + 1); nx++) {
      if (sides === 1 && nx !== x && ny !== y) continue;
      if (g.start_cell < 0 || realm_cheb(ny * MAP_W + nx, g.start_cell) <= game_range(g)) want(manifest_ids, ny * MAP_W + nx, out);
    }
  }
  return out;
}

// The cells a save record stands on: every place it has been in, walked or seen, where it stands and set out from, the cells its reach
// view names, and the cells its creatures, bushes, fruit and pods sit in. A cell nothing in the record names is fetched when the game
// comes to it.
export function land_of_record(rec, manifest_ids) {
  const out = [];
  for (let c = 0; c < MAP_CELLS; c++) if (rec.into[c] || rec.been[c] || rec.walked[c]) want(manifest_ids, c, out);
  want(manifest_ids, rec.exp_cell, out);
  want(manifest_ids, rec.exp_start, out);
  for (let i = 0; i < rec.reach_count; i++) want(manifest_ids, rec.reach[i], out);
  for (let k = 0; k < CELL_ARRAYS.length; k++) {
    const list = rec[CELL_ARRAYS[k]];
    for (let i = 0; i < list.length; i++) want(manifest_ids, list[i], out);
  }
  return out;
}

// Of `cells`, those the world does not hold yet.
export function land_missing(world, cells) {
  const out = [];
  for (let i = 0; i < cells.length; i++) if (world.lv[cells[i]] === null) out.push(cells[i]);
  return out;
}
