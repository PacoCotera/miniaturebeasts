// Can a walk on foot from where he stands reach a tile beside tile (tx, ty) of his own place? The walk is asked as the game asks it when he
// presses: inside a place walk_check, across a side the landing the grids give (edge_landing) into a place held and in the Probe's reach,
// with the partner's help (state/soft.mjs: a Tuliko over mud and scree, the tiles he has trodden). The top line asks it of a Loika before
// it points at her (rules/follow.mjs). A read of the game and the level records; writes nothing but its own scratch.
import { DIR_COUNT, DIR_DX, DIR_DY, WHY_OPEN, WHY_EDGE, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { walk_check, edge_landing } from '../state/edge.mjs';
import { realm_neighbour, realm_crossable, realm_in_range } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { soft_ask } from '../state/soft.mjs';

const TILES = PLACE_MAX_W * PLACE_MAX_H;
const seen = new Uint32Array(MAP_CELLS * TILES);   // the call that last reached each tile (place * TILES + y * PLACE_MAX_W + x)
const queue = new Int32Array(MAP_CELLS * TILES);
let call = 0;

// The tile (place * TILES + y * PLACE_MAX_W + x) a step from (x, y) of the place `slot` toward `dir` lands on, or -1: a step inside the
// place, or across a side into a place held and in the Probe's reach.
function far_step(game, slot, x, y, dir) {
  const world = game.world;
  const lv = world.lv[slot];
  const why = walk_check(lv, x, y, dir, soft_ask(game, slot));
  if (why === WHY_OPEN) return slot * TILES + (y + DIR_DY[dir]) * PLACE_MAX_W + x + DIR_DX[dir];
  if (why !== WHY_EDGE) return -1;
  const cell = realm_neighbour(slot, dir);
  if (cell < 0 || world_slot(world, cell) < 0 || realm_in_range(game, cell) === 0 || !realm_crossable(world.realm, cell)) return -1;
  const at = edge_landing(lv, world.lv[cell], dir, y * 256 + x, soft_ask(game, slot, cell));
  return at < 0 ? -1 : cell * TILES + (at >> 8) * PLACE_MAX_W + (at & 255);
}

// 1 when a walk from his tile reaches a tile beside (tx, ty) of the place he stands in (or his own tile is beside it), else 0. 1 too where
// the question is not his to ask: no world in hand, or he is not in a place.
export function far_reaches(game, tx, ty) {
  const world = game.world;
  if (world === null || game.phase !== PHASE_PLACE) return 1;
  call += 1;
  let tail = 0;
  const first = game.slot * TILES + game.y * PLACE_MAX_W + game.x;
  seen[first] = call;
  queue[tail++] = first;
  for (let head = 0; head < tail; head++) {
    const slot = (queue[head] / TILES) | 0;
    const x = queue[head] % PLACE_MAX_W;
    const y = (((queue[head] % TILES) / PLACE_MAX_W) | 0);
    if (slot === game.slot && Math.abs(x - tx) + Math.abs(y - ty) <= 1) return 1;
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const to = far_step(game, slot, x, y, dir);
      if (to < 0 || seen[to] === call) continue;
      seen[to] = call;
      queue[tail++] = to;
    }
  }
  return 0;
}
