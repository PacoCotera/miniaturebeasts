// What arrives in the world turn, after the storm's marks (the reference's regionTurn :4064-4082), on the turn's one stream: the bloom's
// far cell, the ground pods' kept draws, the young, then a missing kind's herd. Every arrival keeps away from where
// he last walked (the reference's arrival guard, awayFromLast :1403): more than ARRIVE_GAP steps (Manhattan) from every cell of the trail.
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

const AWAY = new Uint8Array(MAP_CELLS);       // 1 for each cell farther than the gap from the whole trail
const OCCUPIED = new Int16Array(MAP_CELLS);   // the cells of creatures that are out of the cave, in the roster's order
const SEEN = new Uint8Array(MAP_CELLS);
const FAMILIES = new Int16Array(MAP_CELLS);   // the occupied cells where some kind has two out of the cave
const KINDS = new Uint8Array(SP_N);           // the kinds of the land, in the order its list gives them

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

// KINDS: the kinds the land holds, in the order the new game's list first has them (the reference's hereKinds: the land's kinds, each of
// which the new game's list holds; the baked lists of all 58 seeds give the kinds in that order). Returns how many.
function kinds_fill(realm) {
  let count = 0;
  for (let i = 0; i < realm.roam_n; i++) {
    const sp = realm.roam_cr[i * ROAM_FIELDS + ROAM_F_KIND];
    let at = 0;
    while (at < count && KINDS[at] !== sp) at++;
    if (at === count) KINDS[count++] = sp;
  }
  return count;
}

// How many creatures of kind `sp` out of the cave stand on `cell`.
function kind_at(roster, cell, sp) {
  let count = 0;
  for (let i = 0; i < roster.n; i++) if (roster.cell[i] === cell && roster.sp[i] === sp && roster.cv[i] === 0) count++;
  return count;
}

// The cells where some kind of the land has two or more out of the cave, among the occupied ones, in their order. Returns how many.
function families_fill(roster, occupied, kinds) {
  let count = 0;
  for (let at = 0; at < occupied; at++) {
    for (let k = 0; k < kinds; k++) {
      if (kind_at(roster, OCCUPIED[at], KINDS[k]) >= 2) {
        FAMILIES[count++] = OCCUPIED[at];
        break;
      }
    }
  }
  return count;
}

// The kind with most creatures out of the cave on `cell`; the first of the land's kinds when equal (`counts.indexOf(Math.max(...counts))`).
function kind_most_at(roster, cell, kinds) {
  let best = 0;
  let best_n = -1;
  for (let k = 0; k < kinds; k++) {
    const n = kind_at(roster, cell, KINDS[k]);
    if (n > best_n) {
      best = KINDS[k];
      best_n = n;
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

// The young: one or two draws, each a cell among the families' and, there, the kind most of them: a young one of it arrives on that
// cell, at the end of the list. The reference's list has no limit; a full roster (the save's CR_MAX) takes none, the draws still made.
function young_draw(game, st, occupied, kinds) {
  const roster = game.roster;
  const families = families_fill(roster, occupied, kinds);
  const young = 1 + dice_stream_below(st, 2);
  let id = id_next(roster);
  for (let i = 0; i < young && families > 0; i++, id++) {
    const cell = FAMILIES[dice_stream_pick(st, families)];
    const at = roster_add(roster, id, kind_most_at(roster, cell, kinds), cell, bold_of(game.trip.seed, id));
    if (at >= 0) roster_young(roster, at);
  }
}

// How many creatures of kind `sp` stand out of the cave anywhere in the realm.
function kind_out(roster, sp) {
  let count = 0;
  for (let i = 0; i < roster.n; i++) if (roster.sp[i] === sp && roster.cv[i] === 0) count++;
  return count;
}

// The cells a kind that is missing may surface on: the walkable part (comp is 1), ground a creature can stand on and of its habitat,
// away from the trail. Returns how many (the cells are in OCCUPIED, which the herd's draws no longer need).
function surface_fill(realm, sp) {
  let count = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (realm.comp[cell] === 0 || realm.pass[cell] === 0 || realm.land[cell] === LAND_WATER || AWAY[cell] === 0) continue;
    if (((SP_HAB[sp] >> realm.land[cell]) & 1) !== 0) OCCUPIED[count++] = cell;
  }
  return count;
}

// A kind of the land with no creature out of the cave anywhere (an old save from before every land held every kind, or a kind all in
// the cave) surfaces as one herd of three or more on one of its cells, and nothing is said. It draws on a stream of its own, so the turn's
// other draws never move; a land that holds every kind draws nothing.
function herd_draw(game, kinds) {
  const { roster, trip, world } = game;
  for (let k = 0; k < kinds; k++) {
    const sp = KINDS[k];
    if (kind_out(roster, sp) > 0) continue;
    const rg = dice_stream_new(dice_draw_isii(trip.seed, SURFACE_TAG, trip.turn, sp));
    const cells = surface_fill(world.realm, sp);
    if (cells === 0) continue;   // nowhere away from the trail this turn: it waits for the next
    const cell = OCCUPIED[dice_stream_pick(rg, cells)];
    const herd = TURN_HERD_SIZE + dice_stream_below(rg, TURN_HERD_EXTRA);
    let id = id_next(roster);
    for (let i = 0; i < herd; i++, id++) roster_add(roster, id, sp, cell, bold_of(trip.seed, id));
  }
}

// The arrivals of the turn on the turn's stream st.
export function turn_arrive(game, st) {
  const realm = game.world.realm;
  away_fill(game.weather.trail);
  bloom_pick(realm, st);
  const occupied = occupied_fill(game.roster, realm);
  pods_draw(game.roster, st, occupied);
  const kinds = kinds_fill(realm);
  young_draw(game, st, occupied, kinds);
  herd_draw(game, kinds);
}
