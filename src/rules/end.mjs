// The end of an expedition as rules: where it may be ended, what it will do with the hold, the tally "Brought home" and how it counts up, and the end itself: the hold sealed as one crate into the Bay, or why not.
// The reference's canSend, sealBranch, tallyTotals, tallyShown and endExpedition('sent') (index.html sections 9 and the Case, commit f901589), in whole numbers. Writes only through state/; events out: EV_ENDED.
import { PHASE_MAP, PHASE_PLACE, MAP_CELLS, REACH_MAX, MAP_W } from '../data/expedition.mjs';
import { BAY } from '../data/cargo.mjs';
import {
  PHASE_SEALED, END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY, TALLY_N, TALLY_MS,
  TALLY_FROM, TALLY_TO, GROUND_TIER, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW,
} from '../data/end.mjs';
import { EV_ENDED, MSG_END_FAR } from '../data/codes.mjs';
import { NO_LOIKA, HOW_NIGHT } from '../data/night.mjs';
import { game_events_clear, game_msg_clear, game_set_msg, game_emit, game_set_phase, game_set_carry, game_count_exp, game_here } from '../state/game.mjs';
import { GS_NONE } from '../data/hold.mjs';
import { hold_clear, hold_pod_take, podw_put_her, podw_set_id, podw_set_night } from '../state/hold.mjs';
import { night_home_set } from '../state/night.mjs';
import { free_around } from './night.mjs';
import { dock_trip_note } from './dock.mjs';
import { bay_seal, report_set, evl_new, trip_camp, trip_met_clear } from '../state/bay.mjs';
import { realm_start_index } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';

// The expedition may be ended where it was set out from (the reference's ex.pos === ex.start): on the reach view at the start, or in the start's own place.
export function end_can_send(g) {
  return (g.phase === PHASE_MAP || g.phase === PHASE_PLACE) && g.cell === g.start_cell ? 1 : 0;
}

// The way from (0, 0) toward (dx, dy) as the reference's dirWord says it: 1 to 8 for north round to north-west, 0 when it leans no way. A lean under .15 of the distance is none, one more than twice the other
// is said alone; the squares are compared (.15 squared is 225 over 10000) so no root is taken.
function way_of(dx, dy) {
  const d2 = dx * dx + dy * dy;
  if (d2 === 0) return 0;
  const lean_y = dy * dy * 10000 > 225 * d2 ? (dy < 0 ? -1 : 1) : 0;
  const lean_x = dx * dx * 10000 > 225 * d2 ? (dx < 0 ? -1 : 1) : 0;
  if (lean_y === 0 && lean_x === 0) return 0;
  if (lean_y !== 0 && lean_x !== 0) {
    if (dx * dx > 4 * dy * dy) return lean_x < 0 ? WAY_W : WAY_E;
    if (dy * dy > 4 * dx * dx) return lean_y < 0 ? WAY_N : WAY_S;
    if (lean_y < 0) return lean_x < 0 ? WAY_NW : WAY_NE;
    return lean_x < 0 ? WAY_SW : WAY_SE;
  }
  if (lean_y !== 0) return lean_y < 0 ? WAY_N : WAY_S;
  return lean_x < 0 ? WAY_W : WAY_E;
}

// End was pressed away from the start: the message says where the start lies, by the way in a place and by the count of cells on the reach view.
export function end_far(g) {
  game_events_clear(g);
  game_msg_clear(g);
  const dx = (g.start_cell % MAP_W) - (g.cell % MAP_W);
  const dy = ((g.start_cell / MAP_W) | 0) - ((g.cell / MAP_W) | 0);
  if (g.phase === PHASE_PLACE) game_set_msg(g, MSG_END_FAR, way_of(dx, dy), 0);
  else game_set_msg(g, MSG_END_FAR, 0, (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy));
}

// The places he has been in (the reference's ex.entered).
export function end_places(g) {
  let n = 0;
  for (let i = 0; i < MAP_CELLS; i++) n += g.place[i].entered;
  return n;
}

export function end_hold_empty(h) {
  return h.mat[0] === 0 && h.mat[1] === 0 && h.mat[2] === 0 && h.pod_n === 0 && h.sample_n === 0 ? 1 : 0;
}

// The place in the case of the sleeper's pod (the reference's isNightPod: a Loika's pod that slept through the night), or -1.
export function end_sleeper(h) {
  for (let i = 0; i < h.pod_n; i++) if (h.pod_loika[i] !== NO_LOIKA) return i;
  return -1;
}

// What End does with the hold (the reference's sealBranch). Nothing has been dug yet (the burrows are a later step's), so only a walk into a place counts as exploring.
export function end_branch(g) {
  if (end_places(g) === 0) return END_NOTHING;
  if (end_hold_empty(g.hold)) return END_EMPTY;
  if (g.bay.n >= BAY) return END_FULL;
  return end_sleeper(g.hold) >= 0 ? END_NIGHT : END_SEAL;
}

// The tally draws only where End seals a crate.
export function end_seals(g) {
  const b = end_branch(g);
  return b === END_NIGHT || b === END_SEAL ? 1 : 0;
}

// What the tally brings home: the pods in the case, the samples in the satchel, and the pages the walk wrote in the Log. out: TALLY_N numbers.
export function end_tally(g, out) {
  out[0] = g.hold.pod_n;
  out[1] = g.hold.sample_n;
  out[2] = g.pages;
}

// What each count shows e milliseconds into the tally: a stretch counts 0 to N evenly, one step more than N values so the last lands at its end. out: TALLY_N numbers.
export function end_tally_shown(tot, e, out) {
  for (let i = 0; i < TALLY_N; i++) {
    const a = TALLY_FROM[i];
    const b = TALLY_TO[i];
    if (e >= b) out[i] = tot[i];
    else if (e <= a) out[i] = 0;
    else {
      const n = Math.floor(((e - a) * (tot[i] + 1)) / (b - a));
      out[i] = n < tot[i] ? n : tot[i];
    }
  }
}

export function end_tally_done(e) {
  return e >= TALLY_MS ? 1 : 0;
}

// The reach of the walk and how much of it is explored (the reference's reachCounts: found and total): the cells within range of the start, a place explored once he has been in it and seen most of it.
function reach_counts(g, w, out) {
  const realm = w.realm;
  const at = realm_start_index(realm, g.start_cell);
  out.found = 0;
  out.total = 0;
  if (at < 0) return;
  out.total = realm.reach_n[at];
  for (let k = 0; k < out.total; k++) {
    const cell = realm.reach[at * REACH_MAX + k];
    const slot = world_slot(w, cell);
    if (slot < 0 || !g.been[cell]) continue;
    if (g.place[slot].walked !== 0) out.found += 1;
  }
}

// The highest tier of the places he has been in (the reference's walkTier).
function walk_tier(g, w) {
  let tier = 0;
  for (let i = 0; i < MAP_CELLS; i++) {
    if (g.place[i].entered === 0) continue;
    const t = GROUND_TIER[w.lv[i].ground];
    if (t > tier) tier = t;
  }
  return tier;
}

const counts = { found: 0, total: 0 };

// The events the world turn at the end of a crate's day makes. The reference makes that turn only when the light itself ends the expedition (its reason 'night'); the End the player presses never does, so a crate
// sealed here carries none. The night's end is a later step's (DECISIONS.md, step 9a).
const no_events = evl_new();

// The Bay is full and nothing seals: the sleeper is set on the ground, asleep, beside him in a place (the reference's leaveSleepers); from the reach view at her bed. She wakes there at first light.
function leave_sleeper(g, w) {
  const at = end_sleeper(g.hold);
  if (at < 0) return;
  const id = g.hold.pod_loika[at];
  const p = game_here(g).pod;
  let x = g.hold.pod_bx[at];
  let y = g.hold.pod_by[at];
  if (g.phase === PHASE_PLACE) {
    const free = free_around(g, w.lv[g.slot], g.x, g.y);
    x = free >= 0 ? free % 64 : g.x;
    y = free >= 0 ? (free / 64) | 0 : g.y;
  }
  podw_put_her(p, x, y, g.hold.pod_ground[at], HOW_NIGHT, id, g.hold.pod_bx[at], g.hold.pod_by[at]);
  podw_set_id(p, p.n - 1, g.hold.pod_sp[at], g.hold.pod_idk[at], g.hold.pod_ida[at], g.hold.pod_idb[at], g.hold.pod_name[at], GS_NONE);   // the genome seed is lost, as the reference's leaveSleepers loses it
  podw_set_night(p, p.n - 1, g.days);
  hold_pod_take(g.hold, at);
}

// The sleeper's pod goes home in the crate: the realm never makes her again (the reference's sendSleepersHome).
function sleeper_home(g) {
  const at = end_sleeper(g.hold);
  if (at >= 0) night_home_set(g.night, g.hold.pod_loika[at]);
}

// "End expedition", ✓ in the Case: the expedition ends and the report is on view. Nothing explored seals nothing and the finds stay; an empty hold seals none; a full Bay keeps the finds in the hold; else the hold
// goes into the next place of the Bay as one crate. A Loika's pod that slept through the night goes home in the crate (END_NIGHT), or, with the Bay full, is set on the ground beside him.
export function end_run(g, w) {
  game_events_clear(g);
  game_msg_clear(g);
  game_set_carry(g, 0);   // the fruit in the hand is eaten or dropped at the end
  const n = g.exp_n;
  const trip = g.trip.camps;   // which end of the day this is, said before this end counts (the reference's tripOfDay)
  trip_camp(g.trip);
  const places = end_places(g);
  const branch = end_branch(g);
  const days = g.days + 1;
  const tier = walk_tier(g, w);
  game_set_phase(g, PHASE_SEALED);
  if (places === 0 && g.days === 0) {   // nothing explored and no night passed: the world waits, the finds stay in the hold, the expedition's number holds
    report_set(g.report, REP_WAITED, n, days, places, g.habits, tier, 0, g.moments, -1);
    trip_met_clear(g.trip);
    game_emit(g, EV_ENDED, branch, -1);
    return branch;
  }
  game_count_exp(g);
  if (places > 0) dock_trip_note(g, w, n);   // an expedition that explored is a trip for the Station
  let kind = REP_EMPTY;
  let sealed = -1;
  if (end_hold_empty(g.hold)) kind = REP_EMPTY;
  else if (g.bay.n >= BAY) {
    kind = REP_KEPT;
    leave_sleeper(g, w);
  } else {   // a night that passed with nothing explored still seals what the hold holds, as the reference's end does
    reach_counts(g, w, counts);
    sleeper_home(g);
    sealed = bay_seal(g.bay, g.hold, g.trip, n, trip, counts.found, counts.total, no_events);
    hold_clear(g.hold);
    kind = REP_SEALED;
  }
  trip_met_clear(g.trip);
  report_set(g.report, kind, n, days, places, g.habits, tier, 0, g.moments, sealed);
  game_emit(g, EV_ENDED, branch, sealed);
  return branch;
}
