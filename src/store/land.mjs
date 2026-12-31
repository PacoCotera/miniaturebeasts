// Which places a game needs in hand, so the page can fetch them before a walk comes to them. Pure: it reads the game's state, the realm's
// facts and the seed's manifest; it fetches and adds nothing (main-load.mjs does, platform/browser.mjs reads the files). A cell the seed's
// manifest does not list is a cell the reference makes no place of: it is never wanted.
import { MAP_CELLS, MAP_W, MAP_H, PHASE_START, PHASE_MAP } from '../data/expedition.mjs';
import { realm_cheb, realm_revealed_start } from '../state/realm.mjs';

// (cr_cell is not here: it lists where the realm's wild Loikas live, in cells he has never been to; a place's Loikas are
// made when he first enters it.)
const CELL_ARRAYS = ['bare_cell', 'lc_cell', 'fr_cell', 'hold_pod_cell', 'bay_pod_cell', 'pend_cell'];

// Puts `cell` on the list once, when the seed has a place for it.
function want(has, cell, out) {
  if (cell >= 0 && cell < MAP_CELLS && has[cell] === 1 && out.indexOf(cell) < 0) out.push(cell);
}

// The cells a game standing as `g` wants held: on the start map, every place a first start offers and every revealed place a walk can
// start in; anywhere else the cell it stands in and
// the eight round it (the sides it can cross by, the corners the peek draws) that the Probe's reach covers. has: a byte a cell, 1 where
// the seed's manifest has a place (set.has). Returns a list of cells. With `sides` set, only the cell and the four
// it can step into (what an arrow needs at once); else the corners too.
export function land_need(game, realm, has, sides) {
  const out = [];
  if (game.phase === PHASE_START || game.cell < 0) {
    for (let i = 0; i < realm.start_n; i++) want(has, realm.start_cell[i], out);
    for (let cell = 0; cell < MAP_CELLS; cell++) if (realm_revealed_start(realm, game.rev, cell) === 1) want(has, cell, out);
    return out;
  }
  want(has, game.cell, out);
  want_round(game, has, sides, out);
  if (game.phase === PHASE_MAP && sides !== 1) want_reach(game, has, out);
  return out;
}

// On the reach view, every place the Probe's reach covers: Go in lands on a tile with a walk back that may run through any of them.
function want_reach(game, has, out) {
  if (game.start_cell < 0) return;
  const x = game.start_cell % MAP_W;
  const y = (game.start_cell / MAP_W) | 0;
  for (let ny = Math.max(0, y - game.range); ny <= Math.min(MAP_H - 1, y + game.range); ny++) {
    for (let nx = Math.max(0, x - game.range); nx <= Math.min(MAP_W - 1, x + game.range); nx++) want(has, ny * MAP_W + nx, out);
  }
}

// The cells round the one he stands in that the Probe's reach covers (every one when no start is set); with `sides`
// set the corners are left out.
function want_round(game, has, sides, out) {
  const x = game.cell % MAP_W;
  const y = (game.cell / MAP_W) | 0;
  for (let ny = Math.max(0, y - 1); ny <= Math.min(MAP_H - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(MAP_W - 1, x + 1); nx++) {
      if (sides === 1 && nx !== x && ny !== y) continue;
      if (game.start_cell < 0 || realm_cheb(ny * MAP_W + nx, game.start_cell) <= game.range) want(has, ny * MAP_W + nx, out);
    }
  }
}

// The cells a save record stands on: every place it has been in, walked or seen, where it stands and set out from, the cells its
// reach view names, and the cells its creatures, bushes, fruit and pods sit in. A cell nothing in the record names is fetched
// when the game comes to it.
export function land_of_record(rec, has) {
  const out = [];
  for (let cell = 0; cell < MAP_CELLS; cell++) if (rec.into[cell] || rec.been[cell] || rec.walked[cell]) want(has, cell, out);
  want(has, rec.exp_cell, out);
  want(has, rec.exp_start, out);
  for (let i = 0; i < rec.reach_count; i++) want(has, rec.reach[i], out);
  for (let k = 0; k < CELL_ARRAYS.length; k++) {
    const list = rec[CELL_ARRAYS[k]];
    for (let i = 0; i < list.length; i++) want(has, list[i], out);
  }
  return out;
}

// Of `cells`, those the world does not hold yet.
export function land_missing(world, cells) {
  const out = [];
  for (let i = 0; i < cells.length; i++) if (world.lv[cells[i]] === null) out.push(cells[i]);
  return out;
}
