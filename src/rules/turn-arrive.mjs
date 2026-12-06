// What arrives in the world turn, after the storm's marks (the reference's regionTurn :4064-4082), on the turn's one stream: the bloom's
// far cell, then (not built yet) the ground pods' draws, the young and a missing kind's herd. Every arrival keeps away from where he last
// walked (the reference's arrival guard, awayFromLast :1403): more than ARRIVE_GAP steps (Manhattan) from every cell of the trail.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { TURN_ARRIVE_GAP } from '../data/turn.mjs';
import { dice_stream_pick } from './dice.mjs';

const AWAY = new Uint8Array(MAP_CELLS);   // 1 for each cell farther than the gap from the whole trail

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

// The arrivals of the turn on the turn's stream st.
export function turn_arrive(game, st) {
  away_fill(game.weather.trail);
  bloom_pick(game.world.realm, st);
}
