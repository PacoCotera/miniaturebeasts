// What arrives in the world turn, after the storm's marks (the reference's regionTurn :4064-4099), on the turn's one stream: the bloom's
// far cell, the ground pods' kept draws, the young, then a missing kind's herd (on a stream of its own). Every arrival keeps away from
// where he last walked (the reference's arrival guard, awayFromLast :1403): more than ARRIVE_GAP steps (Manhattan) from the trail's cells.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { TURN_ARRIVE_GAP, TURN_HERD_SIZE, TURN_HERD_EXTRA, LAND_WATER } from '../data/turn.mjs';
import { ROAM_FIELDS, ROAM_F_KIND } from '../data/seed-file.mjs';
import { SP_N, SP_HAB } from '../data/species.mjs';
import { roster_add, roster_young } from '../state/roster.mjs';
import { dice_stream_new, dice_stream_pick, dice_stream_below, dice_draw_isi, dice_draw_isii } from './dice.mjs';

const BOLD_TAG = 'bold';
const SURFACE_TAG = 'surface';
const TWO_32 = 4294967296;
const HALF_2_32 = 2147483648;

// The scratch of one night's arrivals, made for the night and let go with it (nothing of it is held between turns): `away` is 1 for each
// cell farther than the gap from the whole trail; `cells` is a list of cells and `used` how many are in it; `seen` marks the cells
// listed; `kinds` are the kinds of the land, in the order its list first has them, `kinds_n` how many.
function scratch_new() {
  return {
    away: new Uint8Array(MAP_CELLS), seen: new Uint8Array(MAP_CELLS), cells: new Int16Array(MAP_CELLS), used: 0,
    kinds: new Uint8Array(SP_N), kinds_n: 0,
  };
}

// away: the cells more than the gap from every cell of the trail (state/weather.mjs `trail`, either bit).
function away_fill(scratch, trail) {
  scratch.away.fill(1);
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (trail[cell] === 0) continue;
    const x = cell % MAP_W;
    const y = (cell / MAP_W) | 0;
    for (let near = 0; near < MAP_CELLS; near++) {
      const steps = Math.abs((near % MAP_W) - x) + Math.abs(((near / MAP_W) | 0) - y);
      if (steps <= TURN_ARRIVE_GAP) scratch.away[near] = 0;
    }
  }
}

// A bloom passes through somewhere in the land's walkable part away from the trail: one pick among those cells. Only the draw is made:
// what the bloom does there (ripen the fruit trees of the places within three cells) is not built, the rewrite has no fruit tree to ripen.
function bloom_pick(scratch, realm, st) {
  let count = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) if (realm.comp[cell] !== 0 && scratch.away[cell] !== 0) count++;
  dice_stream_pick(st, count);
}

// cells: the cells in the walkable part, away from the trail, where a creature out of the cave stands, each once, in the roster's order.
function occupied_fill(scratch, roster, realm) {
  scratch.seen.fill(0);
  scratch.used = 0;
  for (let i = 0; i < roster.n; i++) {
    const cell = roster.cell[i];
    if (roster.cv[i] !== 0 || realm.comp[cell] === 0 || scratch.away[cell] === 0 || scratch.seen[cell] !== 0) continue;
    scratch.seen[cell] = 1;
    scratch.cells[scratch.used++] = cell;
  }
}

// How many creatures out of the cave stand on `cell` (anywhere when it is under 0), of kind `sp` (of every kind when it is under 0).
function out_at(roster, cell, sp) {
  let count = 0;
  for (let i = 0; i < roster.n; i++) {
    const here = cell < 0 || roster.cell[i] === cell;
    if (here && roster.cv[i] === 0 && (sp < 0 || roster.sp[i] === sp)) count++;
  }
  return count;
}

// The ground pods the land once made: two or three draws, each a cell among the occupied ones and a creature of it. The pods themselves
// are not made (a pod's id is the reference's counter, which nothing in the rewrite reads): the draws are kept so that the draws which
// come after them fall where they did in the reference.
function pods_draw(scratch, roster, st) {
  const pods = 2 + dice_stream_below(st, 2);
  for (let i = 0; i < pods && scratch.used > 0; i++) {
    const cell = scratch.cells[dice_stream_pick(st, scratch.used)];
    dice_stream_pick(st, out_at(roster, cell, -1));
  }
}

// kinds: the kinds the land holds, in the order the new game's list first has them (the reference's hereKinds: the land's kinds, each of
// which the new game's list holds; the baked lists of all 58 seeds give the kinds in that order).
function kinds_fill(scratch, realm) {
  scratch.kinds_n = 0;
  for (let i = 0; i < realm.roam_n; i++) {
    const sp = realm.roam_cr[i * ROAM_FIELDS + ROAM_F_KIND];
    let at = 0;
    while (at < scratch.kinds_n && scratch.kinds[at] !== sp) at++;
    if (at === scratch.kinds_n) scratch.kinds[scratch.kinds_n++] = sp;
  }
}

// cells: only those where some kind of the land has two or more out of the cave, in their order (the list is cut down in place).
function families_fill(scratch, roster) {
  let count = 0;
  for (let at = 0; at < scratch.used; at++) {
    const cell = scratch.cells[at];
    let family = false;
    for (let k = 0; k < scratch.kinds_n; k++) family = family || out_at(roster, cell, scratch.kinds[k]) >= 2;
    if (family) scratch.cells[count++] = cell;
  }
  scratch.used = count;
}

// The kind with most creatures out of the cave on `cell`; the first of the land's kinds when equal (`counts.indexOf(Math.max(...counts))`).
function kind_most_at(scratch, roster, cell) {
  let best = 0;
  let best_n = -1;
  for (let k = 0; k < scratch.kinds_n; k++) {
    const here = out_at(roster, cell, scratch.kinds[k]);
    if (here > best_n) {
      best = scratch.kinds[k];
      best_n = here;
    }
  }
  return best;
}

// The id after the highest the realm lists.
function id_next(roster) {
  let top = 0;
  for (let i = 0; i < roster.n; i++) if (roster.id[i] > top) top = roster.id[i];
  return top + 1;
}

// A creature's bold in hundredths, the reference's `Math.round(rnd(seed, 'bold', id) * 100)`: the hash over 2^32, rounded half up.
function bold_of(seed, id) {
  return Math.floor((dice_draw_isi(seed, BOLD_TAG, id) * 100 + HALF_2_32) / TWO_32);
}

// The young: one or two draws, each a cell among the families' and, there, the kind most of them: a young one of it arrives on that cell,
// at the end of the list. The reference's list has no limit; a full roster (the save's CR_MAX) takes none, the draws still made.
function young_draw(scratch, game, st) {
  const roster = game.roster;
  families_fill(scratch, roster);
  const young = 1 + dice_stream_below(st, 2);
  let id = id_next(roster);
  for (let i = 0; i < young && scratch.used > 0; i++, id++) {
    const cell = scratch.cells[dice_stream_pick(st, scratch.used)];
    const at = roster_add(roster, id, kind_most_at(scratch, roster, cell), cell, bold_of(game.trip.seed, id));
    if (at >= 0) roster_young(roster, at);
  }
}

// cells: where a missing kind may surface: the walkable part, ground a creature can stand on and of its habitat, away from the trail.
function surface_fill(scratch, realm, sp) {
  scratch.used = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const ground = realm.pass[cell] !== 0 && realm.land[cell] !== LAND_WATER && ((SP_HAB[sp] >> realm.land[cell]) & 1) !== 0;
    if (ground && realm.comp[cell] !== 0 && scratch.away[cell] !== 0) scratch.cells[scratch.used++] = cell;
  }
}

// A kind of the land with no creature out of the cave anywhere (an old save from before every land held every kind, or a kind all in the
// cave) surfaces as one herd of three or more on one of its cells, and nothing is said. It draws on a stream of its own, so the turn's
// other draws never move; a land that holds every kind draws nothing.
function herd_draw(scratch, game) {
  const { roster, trip, world } = game;
  for (let k = 0; k < scratch.kinds_n; k++) {
    const sp = scratch.kinds[k];
    if (out_at(roster, -1, sp) > 0) continue;
    const herd_stream = dice_stream_new(dice_draw_isii(trip.seed, SURFACE_TAG, trip.turn, sp));
    surface_fill(scratch, world.realm, sp);
    if (scratch.used === 0) continue;   // nowhere away from the trail this turn: it waits for the next
    const cell = scratch.cells[dice_stream_pick(herd_stream, scratch.used)];
    const herd = TURN_HERD_SIZE + dice_stream_below(herd_stream, TURN_HERD_EXTRA);
    let id = id_next(roster);
    for (let i = 0; i < herd; i++, id++) roster_add(roster, id, sp, cell, bold_of(trip.seed, id));
  }
}

// The arrivals of the turn on the turn's stream st.
export function turn_arrive(game, st) {
  const scratch = scratch_new();
  const realm = game.world.realm;
  away_fill(scratch, game.weather.trail);
  bloom_pick(scratch, realm, st);
  occupied_fill(scratch, game.roster, realm);
  pods_draw(scratch, game.roster, st);
  kinds_fill(scratch, realm);
  young_draw(scratch, game, st);
  herd_draw(scratch, game);
}
