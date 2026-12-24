// Where the Probe's sweep says a thing lies in the place he stands in, while it is out of sight and not taken: a charged stone (the
// sweep's bolt) on a tile he has not seen, or a pod not found yet (its slow beat). The bottom line says its way ("charged stone north")
// and the map's card its side of the place ("a charged stone · north side"). Reads only: nothing is drawn and nothing changes.
import { SWEEP_BEAT, SWEEP_BOLT } from '../data/map.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge } from '../state/pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { cheb } from './cheb.mjs';
import { WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW, WAY_CLOSE } from '../data/walk.mjs';

export const SWEEP_NONE = 0;
export const SWEEP_STONE = 1;   // a charged stone out of sight
export const SWEEP_POD = 2;     // a pod not found yet

// The nearest of each kind by the larger leg (as the take list measures), into out: the tile, or x -1 for none.
export function sweep_find_new() {
  return { stone_x: -1, stone_y: -1, pod_x: -1, pod_y: -1 };
}

export function sweep_find(game, lv, out) {
  out.stone_x = -1; out.stone_y = -1; out.pod_x = -1; out.pod_y = -1;
  if (lv === null) return out;
  const here = game_here(game);
  const signs = here.signs;
  if ((signs & SWEEP_BOLT) !== 0) {
    let best = -1;
    for (let slot = 0; slot < lv.feat_n; slot++) {
      if (lv.feat_kind[slot] !== FEAT_STONE || stone_charge(lv, here.piece, slot) <= 0) continue;
      const x = lv.feat_x[slot];
      const y = lv.feat_y[slot];
      if (seen_is_seen(game, lv, x, y)) continue;
      const distance = cheb(x, y, game.x, game.y);
      if (best < 0 || distance < best) { best = distance; out.stone_x = x; out.stone_y = y; }
    }
  }
  if ((signs & SWEEP_BEAT) !== 0) {
    let best = -1;
    for (let i = 0; i < here.pod.count; i++) {
      if (here.pod.hid[i] === 0) continue;
      const distance = cheb(here.pod.x[i], here.pod.y[i], game.x, game.y);
      if (best < 0 || distance < best) { best = distance; out.pod_x = here.pod.x[i]; out.pod_y = here.pod.y[i]; }
    }
  }
  return out;
}

// The side of the place a tile lies in, the place cut in a 3 x 3 (a WAY_ code; WAY_CLOSE for the middle).
const SIDE_OF = [WAY_NW, WAY_N, WAY_NE, WAY_W, WAY_CLOSE, WAY_E, WAY_SW, WAY_S, WAY_SE];
export function sweep_side(lv, x, y) {
  const col = Math.floor((x * 3) / lv.grid.width);
  const row = Math.floor((y * 3) / lv.grid.height);
  return SIDE_OF[Math.min(row, 2) * 3 + Math.min(col, 2)];
}
