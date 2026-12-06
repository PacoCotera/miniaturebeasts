// The creatures roam between cells in the world turn (the reference's regionTurn :4040-4050, index.html f901589), over the realm's list
// (state/roster.mjs) in its order, drawing from the turn's own stream (rules/dice.mjs). One in a cave: 0.12 to come out, no more. A
// creature of the kind that keeps the nest, on the gate's cell,: 0.3 to go into the cave, no more. Else 0.45 to move; if it moves, the
// cells it may step to are the four ways in the order up, down, left, right where the edge is open or a ramp and the cell beside is ground,
// never water and on the same island (the reference's canStepIn with no partner along: a cliff edge is for a partner who crosses it, and
// none is along in the rewrite); those of its kind's habitat are preferred with 0.8 (a draw only when there is one), then a pick. A
// creature with nowhere to step after its 0.45 makes no more draws. Writes only through state/roster.mjs.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { dice_stream_chance, dice_stream_pick } from './dice.mjs';
import { roster_move, roster_cave } from '../state/roster.mjs';
import { news_moved } from './turn-news.mjs';
import {
  TURN_COME_OUT, TURN_TO_CAVE, TURN_MOVES, TURN_HABITAT, ROAM_DX, ROAM_DY, LAND_WATER, EDGE_OPEN, EDGE_RAMP,
} from '../data/turn.mjs';
import { SP_HAB, SP_FLAGS, SPF_NEST } from '../data/species.mjs';

const OPTS = new Int16Array(4);   // the cells creature i may step to, in the order of the ways
const GOOD = new Int16Array(4);   // those of its habitat

// The edge between cell a and its neighbour toward way d (the reference's edgeIndex): the east and south sides are kept for each cell.
function roam_edge(realm, cell, way) {
  if (way === 3) return realm.edge[2 * cell];
  if (way === 2) return realm.edge[2 * (cell - 1)];
  if (way === 1) return realm.edge[2 * cell + 1];
  return realm.edge[2 * (cell - MAP_W) + 1];
}

// The reference's canStepIn (no partner) with the roam's own tests: the cell beside, or -1 when creature of cell `a` may not step that way.
function roam_step(realm, cell, way) {
  const x = (cell % MAP_W) + ROAM_DX[way];
  const y = ((cell / MAP_W) | 0) + ROAM_DY[way];
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1;
  const next_cell = y * MAP_W + x;
  const k = roam_edge(realm, cell, way);
  if (realm.pass[next_cell] === 0 || (k !== EDGE_OPEN && k !== EDGE_RAMP)) return -1;
  return realm.land[next_cell] !== LAND_WATER && realm.island[next_cell] === realm.island[cell] ? next_cell : -1;
}

// Where creature i steps to from `a`, drawing as the reference does; -1 for nowhere.
function roam_pick(roam, realm, st, i, cell) {
  let count = 0;
  let good = 0;
  for (let way = 0; way < 4; way++) {
    const next_cell = roam_step(realm, cell, way);
    if (next_cell < 0) continue;
    OPTS[count++] = next_cell;
    if ((SP_HAB[roam.sp[i]] >> realm.land[next_cell]) & 1) GOOD[good++] = next_cell;
  }
  if (good > 0 && dice_stream_chance(st, TURN_HABITAT) === 1) return GOOD[dice_stream_pick(st, good)];
  return count > 0 ? OPTS[dice_stream_pick(st, count)] : -1;
}

// One creature's turn: one in a cave may come out; a nest kind at the gate may go in; any other may move to a neighbouring cell. Returns 1
// when it moved to another cell.
function roam_one(roam, realm, st, news, i) {
  if (roam.cv[i] !== 0) {
    if (dice_stream_chance(st, TURN_COME_OUT) === 1) roster_cave(roam, i, 0);
    return 0;
  }
  if ((SP_FLAGS[roam.sp[i]] & SPF_NEST) !== 0 && roam.cell[i] === realm.gate) {
    if (dice_stream_chance(st, TURN_TO_CAVE) === 1) roster_cave(roam, i, 1);
    return 0;
  }
  if (dice_stream_chance(st, TURN_MOVES) === 0) return 0;
  const to = roam_pick(roam, realm, st, i, roam.cell[i]);
  if (to < 0) return 0;
  news_moved(news, roam.sp[i], roam.cell[i], to);
  roster_move(roam, i, to);
  return 1;
}

// Every creature of the realm's list takes its turn; the stream st is the world turn's, and each step is told to the night's tally
// `news`. Returns how many moved to another cell.
export function roam_turn(roam, realm, st, news) {
  let moved = 0;
  for (let i = 0; i < roam.n; i++) moved += roam_one(roam, realm, st, news, i);
  return moved;
}
