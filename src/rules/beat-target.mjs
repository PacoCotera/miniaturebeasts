// The plant a Loika's act is at (the reference's plantTiles and beatTarget, index.html f901589 :3429-3452): a plant within BEAT_NEAR tiles
// of her that she can stand beside, and the tile she is drawn on. The plants are the scatter's flowers, tufts, clumps, shrubs and bushes
// (decals of the tile set, read by the tile their foot is on, as the level reads them) and the bushes of the place. Reads the level and the
// game; writes only the record it is handed.
import { TILE, APRON, FEAT_BUSH } from '../data/walk.mjs';
import { PLANT_RUNS, PLANT_BUSH, BEAT_NEAR } from '../data/beat.mjs';
import { game_here } from '../state/game.mjs';
import { cheb } from './cheb.mjs';
import { cr_can_stand, cr_manhattan, DX, DY } from './cr-step.mjs';
import { sight_reaches } from './sight.mjs';
import { beat_hash_target_start, beat_hash_target } from './beat-hash.mjs';

// What a plant stands near a Loika can be: only a plant within BEAT_NEAR + 1 of her counts, one that is her plant's neighbour and one that
// is a tile she cannot stand on. A 9 by 9 tile area holds 81 tiles; a decal is one to a tile in the land's own scatter, so the room of
// 256 is three times what the area can hold.
const PLANT_ROOM = 256;
const PLANT_X = new Int16Array(PLANT_ROOM);   // signed: a decal on the apron stands on a tile off the grid
const PLANT_Y = new Int16Array(PLANT_ROOM);
const PLANT_CLASS = new Uint8Array(PLANT_ROOM);
const PLANT_N = new Uint16Array(1);   // how many plants are listed (fixed, as a C static would be)

// The class of a tile set sprite as a plant (a PLANT_* code), -1 when it is none.
export function plant_class(sprite) {
  for (let run = 0; run < PLANT_RUNS.length; run++) {
    if (sprite >= PLANT_RUNS[run][0] && sprite <= PLANT_RUNS[run][1]) return PLANT_RUNS[run][2];
  }
  return -1;
}

function plant_add(x, y, plant) {
  if (PLANT_N[0] >= PLANT_ROOM) return;
  PLANT_X[PLANT_N[0]] = x;
  PLANT_Y[PLANT_N[0]] = y;
  PLANT_CLASS[PLANT_N[0]] = plant;
  PLANT_N[0] += 1;
}

// The plants within BEAT_NEAR + 1 tiles of (x, y), the decals in the place's order and then the bushes.
function plants_near(lv, x, y) {
  const place = lv.grid;
  PLANT_N[0] = 0;
  for (let i = 0; i < place.decal_n; i++) {
    const plant = plant_class(place.decal_kind[i]);
    if (plant < 0) continue;
    const px = Math.floor(place.decal_x[i] / TILE) - APRON;
    const py = Math.floor(place.decal_y[i] / TILE) - APRON;
    if (cheb(px, py, x, y) <= BEAT_NEAR + 1) plant_add(px, py, plant);
  }
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_BUSH || cheb(lv.feat_x[feature], lv.feat_y[feature], x, y) > BEAT_NEAR + 1) continue;
    plant_add(lv.feat_x[feature], lv.feat_y[feature], PLANT_BUSH);
  }
}

function plant_at(x, y) {
  for (let i = 0; i < PLANT_N[0]; i++) if (PLANT_X[i] === x && PLANT_Y[i] === y) return 1;
  return 0;
}

// Whether the tile (x, y) is in the place's grid and reachable.
function reach_ok(grid, x, y) {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return 0;
  return grid.reach[y * grid.width + x] === 0 ? 0 : 1;
}

// The tile under test, set by beat_target for stand_ok (fixed, as a C static would be): x, then y.
const STAND = new Int16Array(2);

// The tile STAND beside a plant she may be drawn on: in the place and reachable, in his sight, not his own tile, and (unless it is the
// tile she stands on) one she can stand on that no plant is on.
function stand_ok(game, lv, i) {
  const place = game_here(game);
  const x = STAND[0];
  const y = STAND[1];
  if (reach_ok(lv.grid, x, y) === 0) return 0;
  if (sight_reaches(game, x, y) === 0 || (x === game.x && y === game.y)) return 0;
  if (x === place.cr_x[i] && y === place.cr_y[i]) return 1;
  return cr_can_stand(game, lv, i, x, y) === 1 && plant_at(x, y) === 0 ? 1 : 0;
}

// The best option so far among all, and among those she has to walk to: its draw, its plant and its tile.
const best = { draw: 0, plant: 0, stand_x: 0, stand_y: 0, plant_x: 0, plant_y: 0, any: 0 };
const best_go = { draw: 0, plant: 0, stand_x: 0, stand_y: 0, plant_x: 0, plant_y: 0, any: 0 };

function option_offer(pick, draw, plant, stand_x, stand_y) {
  if (pick.any === 1 && draw >= pick.draw) return;
  pick.any = 1;
  pick.draw = draw;
  pick.plant = PLANT_CLASS[plant];
  pick.plant_x = PLANT_X[plant];
  pick.plant_y = PLANT_Y[plant];
  pick.stand_x = stand_x;
  pick.stand_y = stand_y;
}

// The picked option as the target: the plant, the tile beside it and the tiles she goes to it from (x, y).
function target_give(pick, out, x, y) {
  out.plant = pick.plant;
  out.plant_x = pick.plant_x;
  out.plant_y = pick.plant_y;
  out.stand_x = pick.stand_x;
  out.stand_y = pick.stand_y;
  out.walk = cr_manhattan(pick.stand_x, pick.stand_y, x, y);
}

// One she has to go to is picked first (by her seed), so she is seen to go there; one she is already beside only when no other is in
// reach. `out` gets the plant (plant_x, plant_y, plant), the tile (stand_x, stand_y) and the tiles she goes (walk). Returns 1 when
// there is a plant to go to or to stay beside, else 0.
export function beat_target(game, lv, i, out) {
  const place = game_here(game);
  const x = place.cr_x[i];
  const y = place.cr_y[i];
  plants_near(lv, x, y);
  best.any = 0;
  best_go.any = 0;
  const start = beat_hash_target_start(lv.cw.seed, place.cr_id[i]);
  for (let index = 0; index < PLANT_N[0]; index++) {
    if (cheb(PLANT_X[index], PLANT_Y[index], x, y) > BEAT_NEAR) continue;
    for (let k = 0; k < 4; k++) {
      const stand_x = PLANT_X[index] + DX[k];
      const stand_y = PLANT_Y[index] + DY[k];
      STAND[0] = stand_x;
      STAND[1] = stand_y;
      if (stand_ok(game, lv, i) === 0) continue;
      const draw = beat_hash_target(start, PLANT_X[index], PLANT_Y[index], stand_x, stand_y);
      const walk = cr_manhattan(stand_x, stand_y, x, y);
      option_offer(best, draw, index, stand_x, stand_y);
      if (walk >= 1 && walk <= BEAT_NEAR) option_offer(best_go, draw, index, stand_x, stand_y);
    }
  }
  const pick = best_go.any === 1 ? best_go : best;
  if (pick.any === 0) return 0;
  target_give(pick, out, x, y);
  return 1;
}
