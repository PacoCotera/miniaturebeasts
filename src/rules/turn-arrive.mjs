// What arrives in the world turn, after the storm's marks (the reference's regionTurn :4064-4082), on the turn's one stream: the bloom's
// far cell, the ground pods' kept draws, then (not built yet) the young and a missing kind's herd. Every arrival keeps away from where
// he last walked (the reference's arrival guard, awayFromLast :1403): more than ARRIVE_GAP steps (Manhattan) from every cell of the trail.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { TURN_ARRIVE_GAP } from '../data/turn.mjs';
import { dice_stream_pick, dice_stream_below } from './dice.mjs';

const AWAY = new Uint8Array(MAP_CELLS);       // 1 for each cell farther than the gap from the whole trail
const OCCUPIED = new Int16Array(MAP_CELLS);   // the cells of creatures that are out of the cave, in the roster's order
const SEEN = new Uint8Array(MAP_CELLS);

// AWAY for the trail of the day and of this expedition (state/weather.mjs `trail`, any bit).
function away_fill(trail) {
  AWAY.fill(1);
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (trail[cell] === 0) continue;
    const x = cell % MAP_W;
    const y = (cell / MAP_W) | 0;
    for (let near = 0; near < MAP_CELLS; near++) {
      const distance = Math.abs((near % MAP_W) - x) + Math.abs(((near / MAP_W) | 0) - y);
      if (distance <= TURN_ARRIVE_GAP) AWAY[near] = 0;
    }
  }
}

// A bloom passes through somewhere in the land's walkable part away from the trail: one pick among those cells. Only the draw is made:
// what the bloom does there (ripen the fruit trees of the places within three cells) is not built, the rewrite has no fruit tree to ripen.
function bloom_pick(realm, st) {
  let count = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) if (realm.comp[cell] !== 0 && AWAY[cell] !== 0) count++;
  dice_stream_pick(st, count);
}

// OCCUPIED: the cells in the walkable part, away from the trail, where a creature out of the cave stands, each once, in the roster's
// order. Returns how many.
function occupied_fill(roster, realm) {
  SEEN.fill(0);
  let count = 0;
  for (let i = 0; i < roster.n; i++) {
    const cell = roster.cell[i];
    if (roster.cv[i] !== 0 || realm.comp[cell] === 0 || AWAY[cell] === 0 || SEEN[cell] !== 0) continue;
    SEEN[cell] = 1;
    OCCUPIED[count++] = cell;
  }
  return count;
}

// How many creatures out of the cave stand on `cell`.
function out_at(roster, cell) {
  let count = 0;
  for (let i = 0; i < roster.n; i++) if (roster.cell[i] === cell && roster.cv[i] === 0) count++;
  return count;
}

// The ground pods the land once made: two or three draws, each a cell among the occupied ones and a creature of it. The pods themselves
// are not made (a pod's id is the reference's counter, which nothing in the rewrite reads); the draws are kept so the draws after them
// fall where they did.
function pods_draw(roster, st, occupied) {
  const pods = 2 + dice_stream_below(st, 2);
  for (let i = 0; i < pods && occupied > 0; i++) {
    const cell = OCCUPIED[dice_stream_pick(st, occupied)];
    dice_stream_pick(st, out_at(roster, cell));
  }
}

// The arrivals of the turn on the turn's stream st.
export function turn_arrive(game, st) {
  const realm = game.world.realm;
  away_fill(game.weather.trail);
  bloom_pick(realm, st);
  pods_draw(game.roster, st, occupied_fill(game.roster, realm));
}
