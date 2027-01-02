// The end of an expedition as rules: where it may be ended, what it will do with the hold, the tally "Brought home" and how it
// counts up, and the end itself: the hold sealed as one crate into the Bay, or why not. The reference's canSend, sealBranch,
// tallyTotals, tallyShown and endExpedition('sent') (index.html sections 9 and the Case, commit f901589), in whole numbers. Writes
// only through state/; events out: EV_ENDED.
import { PHASE_PLACE, MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { BAY } from '../data/cargo.mjs';
import {
  PHASE_SEALED, END_NIGHT, END_BREAK, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY, REP_BREAK, REP_BREAK_WAITED, GROUND_TIER,
} from '../data/end.mjs';
import { EV_ENDED, MSG_END_FAR } from '../data/codes.mjs';
import { HOW_NIGHT } from '../data/night.mjs';
import {
  game_events_clear, game_msg_clear, game_set_msg, game_emit, game_set_phase, game_set_carry, game_count_exp, game_here, game_last_in_take,
} from '../state/game.mjs';
import { GS_NONE, MAT_D } from '../data/hold.mjs';
import {
  hold_clear, hold_pod_take, podw_put_her, podw_set_id, podw_set_night, end_places, end_hold_empty, end_sleeper, end_branch
} from '../state/hold.mjs';
import { night_home_set } from '../state/night.mjs';
import { her_seen_clear, her_fruit_put } from '../state/her.mjs';
import { dock_break, dock_set_plates } from '../state/dock.mjs';
import { target_clear } from './target.mjs';
import { free_around } from './stand.mjs';
import { idle_way_of } from './idle-way.mjs';

import { dock_trip_note } from './dock.mjs';
import { weather_set_anchor, weather_keep } from '../state/weather.mjs';
import { cassette_seal } from '../state/cassette-seal.mjs';
import { CASSETTE_CRATE_MAX, CASSETTE_CARRIED } from '../data/cassette.mjs';
import { bay_seal, report_set, trip_camp, trip_walk_clear } from '../state/bay.mjs';
import { world_slot } from '../state/world.mjs';
import { reach_of, REACH_CELLS } from '../state/reach.mjs';
import { FIND_NONE } from '../data/find.mjs';
import { find_set } from '../state/find-kind.mjs';

// End was pressed away from the start: the message says where the start lies, by the way in a place and by the count
// of cells on the reach view.
export function end_far(game) {
  game_events_clear(game);
  game_msg_clear(game);
  if (game.phase === PHASE_PLACE) { game_set_msg(game, MSG_END_FAR, end_way(game), 0); return; }
  const dx = (game.start_cell % MAP_W) - (game.cell % MAP_W);
  const dy = ((game.start_cell / MAP_W) | 0) - ((game.cell / MAP_W) | 0);
  game_set_msg(game, MSG_END_FAR, 0, (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy));
}

// The way to the start from the place he stands in, on the straight line between the cells (the End row's dim words say it).
export function end_way(game) {
  return idle_way_of((game.start_cell % MAP_W) - (game.cell % MAP_W), ((game.start_cell / MAP_W) | 0) - ((game.cell / MAP_W) | 0));
}

// The reach of the walk and how much of it is explored (the reference's reachCounts: found and total): the cells within range of the start,
// a place explored once he has been in it and seen most of it.
function reach_counts(game, world, out) {
  out.found = game.away.found;   // the lands he left on this expedition count with it
  const count = reach_of(world.realm, game.start_cell, game.range);
  out.total = game.away.total + count;
  for (let k = 0; k < count; k++) {
    const cell = REACH_CELLS[k];
    const slot = world_slot(world, cell);
    if (slot < 0 || !game.been[cell]) continue;
    if (game.place[slot].walked !== 0) out.found += 1;
  }
}

// The highest tier of the places he has been in on this expedition (the reference's walkTier: ex.placeTier, noted at each entry).
function walk_tier(game, world) {
  let tier = 0;
  for (let ground = 0; ground < GROUND_TIER.length; ground++) {
    if ((game.away.grounds >> ground & 1) !== 0 && GROUND_TIER[ground] > tier) tier = GROUND_TIER[ground];
  }
  for (let i = 0; i < MAP_CELLS; i++) {
    if (game.place[i].exp_in === 0) continue;
    const ground_tier = GROUND_TIER[world.lv[i].ground];
    if (ground_tier > tier) tier = ground_tier;
  }
  return tier;
}

// what end_seal counts, the crate it made, the hold's Data, the cassettes sealed with it
const SEAL = { found: 0, total: 0, sealed: -1, pods: 0, data: 0, cass_n: 0, cass: new Uint8Array(CASSETTE_CRATE_MAX) };
const NO_CRATE = { sealed: -1, pods: 0, cass_n: 0 };                   // the card of an end that sealed none

// The Bay is full and nothing seals: the sleeper is set on the ground, asleep, beside him in a place (the reference's leaveSleepers); from
// the reach view at her bed. She wakes there at first light.
function leave_sleeper(game, world) {
  const at = end_sleeper(game.hold);
  if (at < 0) return;
  const id = game.hold.pod_loika[at];
  const pods = game_here(game).pod;
  let x = game.hold.pod_bx[at];
  let y = game.hold.pod_by[at];
  if (game.phase === PHASE_PLACE) {
    const free = free_around(game, world.lv[game.slot], game.x, game.y);
    x = free >= 0 ? free % 64 : game.x;
    y = free >= 0 ? (free / 64) | 0 : game.y;
  }
  podw_put_her(pods, x, y, {
    ground: game.hold.pod_ground[at], how: HOW_NIGHT, loika: id, bx: game.hold.pod_bx[at], by: game.hold.pod_by[at],
  });
  // the genome seed is lost, as the reference's leaveSleepers loses it
  const held = game.hold;
  podw_set_id(pods, pods.count - 1, {
    sp: held.pod_sp[at], idk: held.pod_idk[at], ida: held.pod_ida[at], idb: held.pod_idb[at], name: held.pod_name[at], gs: GS_NONE,
  });
  podw_set_night(pods, pods.count - 1, game.days);
  hold_pod_take(game.hold, at);
}

// The sleeper's pod goes home in the crate: the realm never makes her again (the reference's sendSleepersHome).
function sleeper_home(game, expedition_count) {
  const at = end_sleeper(game.hold);
  if (at < 0) return;
  // a pod of another land marks hers when that land is brought in (state/restore-bay.mjs)
  if (game.hold.pod_atlas[at] === game.trip.atlas) night_home_set(game.night, game.hold.pod_loika[at], expedition_count);
  her_seen_clear(game.her, game.hold.pod_loika[at]);   // the reference forgets where she was last seen when her pod goes home (:1828)
}

// The plates the end leaves the Station (the reference's endExpedition, :3903-3905). A dark Probe's End is the break: what was in the hold
// was lost where it went dark (the pods lie on the ground, the supplies are gone, the samples with them) and the plates are 0 until the
// cradle mends the Probe. Any other end leaves the plates the expedition has now.
function end_plates(game, branch) {
  if (branch !== END_BREAK) {
    dock_set_plates(game.dock, game.dock.exp_shield);
    return;
  }
  hold_clear(game.hold);
  dock_break(game.dock);
}

// What the card says: for a dark Probe's End the break's (its waited form when nothing was explored), else the kind the hold gave
// (`plain`: REP_WAITED, or REP_EMPTY for an empty walk).
function report_kind(branch, plain) {
  if (branch !== END_BREAK) return plain;
  return plain === REP_WAITED ? REP_BREAK_WAITED : REP_BREAK;
}

// Does the end carry nothing home: an empty hold and no cassette in the satchel? A dark Probe's End seals none (its hold is emptied;
// a cassette stays in the satchel).
function end_empty(game, branch) {
  return end_hold_empty(game.hold) === 1 && (branch === END_BREAK || !game.cassette.state.includes(CASSETTE_CARRIED));
}

// What the hold came to at the end: the report's kind, and in SEAL.sealed the crate's number (-1 for none). An empty hold seals none (after
// a break it is empty: the card is the break's); a full Bay keeps the finds in the hold; else, a night that passed with nothing explored
// too, the hold goes into the next place of the Bay as one crate, as the reference's end does.
function end_seal(game, world, branch, expedition_count, trip) {
  SEAL.sealed = -1;
  SEAL.pods = 0;
  SEAL.cass_n = 0;
  SEAL.data = game.hold.mat[MAT_D];   // the card's '+N Data' is what the crate's tile says
  if (end_empty(game, branch)) return report_kind(branch, REP_EMPTY);
  if (game.bay.count >= BAY) {
    leave_sleeper(game, world);
    return REP_KEPT;
  }
  reach_counts(game, world, SEAL);
  sleeper_home(game, expedition_count);
  SEAL.cass_n = cassette_seal(game.cassette, SEAL.cass);   // the satchel's cassettes go in the crate
  SEAL.sealed = bay_seal(game.bay, game.hold, game.trip, { num: expedition_count, day_end: trip, explored: SEAL.found, of: SEAL.total,
    cass_n: SEAL.cass_n, cass: SEAL.cass });
  SEAL.pods = game.bay.pod_n[SEAL.sealed];   // the card keeps them after the Station takes the crate
  hold_clear(game.hold);
  return REP_SEALED;
}

// The weather at the end: the cells the storm marked wait in the day for the night's turn, ahead of the next expedition's (not at a night's
// end), and the next band is laid from where he ended (S.ui.lastPos); a night's end that follows a camp keeps that camp's cell.
function end_weather(game, branch, trip) {
  if (branch !== END_NIGHT) weather_keep(game.weather);
  if (branch !== END_NIGHT || trip === 0) weather_set_anchor(game.weather, game.cell);
}

// What the walk held and chose does not outlast it: the fruit in the hand is eaten or dropped, and the target is chosen again at home.
function end_clear(game) {
  game_set_carry(game, 0);
  target_clear(game);
  her_fruit_put(game.her, -1, -1);   // what the walk held does not outlast it
  find_set(game, FIND_NONE);   // the kind the Map marked was for this expedition
}

// The days the expedition lasted, counted from the day it set out on; 0 when that day is not known (an old save's), never a wrong number.
function end_days(game) {
  return game.out_day >= 0 ? game.days - game.out_day + 1 : 0;
}

// No night passed since the set-out; an unknown set-out day is the day the game was loaded on, for this test only.
function waited_day(game) {
  return game.days === (game.out_day >= 0 ? game.out_day : game.load_day);
}

// "End expedition", ✓ in the Case: the expedition ends and the report is on view. Nothing explored seals nothing and the finds stay; an
// empty hold seals none; a full Bay keeps the finds in the hold; else the hold goes into the next place of the Bay as one crate. A Loika's
// pod that slept through the night goes home in the crate (END_NIGHT), or, with the Bay full, is set on the ground beside him.
export function end_run(game, world) {
  game_events_clear(game);
  game_msg_clear(game);
  end_clear(game);
  const expedition_count = game.exp_n;
  const trip = game.trip.camps;   // which end of the day this is, said before this end counts (the reference's tripOfDay)
  trip_camp(game.trip);
  const places = end_places(game);
  const branch = end_branch(game);
  end_weather(game, branch, trip);
  const days = end_days(game);
  const tier = walk_tier(game, world);
  game_set_phase(game, PHASE_SEALED);
  end_plates(game, branch);   // a break: nothing is sealed, the hold is emptied and the plates are 0, explored or not
  // nothing explored and no night passed: the world waits, the finds stay in the hold (a break loses them), the expedition's number holds
  if (places === 0 && waited_day(game)) {
    report_set(game.report, { kind: report_kind(branch, REP_WAITED), number: expedition_count, days, places, tier,
      data: game.hold.mat[MAT_D], acts: game.moments }, NO_CRATE);
    trip_walk_clear(game.trip);
    game_emit(game, EV_ENDED, branch, -1);
    return branch;
  }
  game_count_exp(game);
  game_last_in_take(game);   // this expedition's places are the last expedition's (:3919); a waited end, returned above, leaves them
  dock_trip_note(game, world, expedition_count, days, places);   // every ended expedition is a trip for the Station, an empty one too
  const kind = end_seal(game, world, branch, expedition_count, trip);
  trip_walk_clear(game.trip);
  report_set(game.report, { kind, number: expedition_count, days, places, tier, data: SEAL.data, acts: game.moments }, SEAL);
  game_emit(game, EV_ENDED, branch, SEAL.sealed);
  return branch;
}
