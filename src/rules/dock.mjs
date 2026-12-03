// The dock as rules: the Companion is seated at the Station or lifted, what it says at a dock (dock_offer fills dock_out) and what it takes
// from what the Station says back (dock_take applies dock_in), the freeze while docked in the middle of an expedition, and the trip an
// expedition leaves for the Station. The reference's syncStation, carryApply, fieldFrozen, frozenRefuses and startBlock
// (exploration/index.html and src/logic/care.mjs, commit f901589), in whole numbers. Reads and writes the game only through state/; events
// out: the EV_* of the dock. It knows nothing of pages, storage or JSON: the adapter (platform/station-old.mjs) turns the two records into
// the Station's own file, and main hands them over. Applied once by its number (the Station's ARCHITECTURE 2.7): a crate leaves the Bay
// when the Station took it, whatever the dock count; everything else only at a dock (the Station says docked, or its count is above the one
// the Companion has taken); a Probe number, a carry request and a returned pod each by their own number.
import { PHASE_START, PHASE_MAP, PHASE_PLACE, MAP_CELLS } from '../data/expedition.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, EV_DOCKED, EV_LIFTED, EV_CRATES_TAKEN, EV_PROBE_MENDED, EV_TIER_UP,
  EV_MIBI_HOME, EV_CARRY_TOOK, EV_CARRY_LEFT, EV_CARRY_REFUSED, MSG_DOCKED,
} from '../data/codes.mjs';
import { MIBI_MAX, KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import {
  REFUSE_FULL, REFUSE_CARRIED, REFUSE_RELEASED, REFUSE_UNKNOWN, REQ_ADD, REQ_HOME, TIER_MAX, TIER_SHIELD, DOCK_SAY_FIRST, DOCK_SAY_AGAIN,
  DOCK_SAY_START
} from '../data/dock.mjs';
import { game_emit, game_events_clear, game_set_msg } from '../state/game.mjs';
import { roster_kinds } from '../state/roster.mjs';
import { bay_take, report_set_sealed } from '../state/bay.mjs';
import {
  dock_set_seated, dock_set_said, dock_set_dock_seen, dock_set_carry_seen, dock_set_probe, dock_set_out, dock_set_exp_shield, dock_set_lead,
  dock_known_add, dock_mibi_add, dock_mibi_set,
  dock_mibi_release, dock_carry_add, dock_carry_remove, dock_refused_put, dock_trip_put, dock_mibi_find, dock_carried_find, dock_known_has,
  dock_out_fill,
} from '../state/dock.mjs';
import { dock_take_returned } from './dock-return.mjs';
import { dark_relight } from './dark.mjs';

// An expedition is under way on the reach view or in a place (the reference's S.exp); the start map and the sealed screen have none.
export function dock_on_exp(g) {
  return g.phase === PHASE_MAP || g.phase === PHASE_PLACE ? 1 : 0;
}

// Docked in the middle of an expedition: the field is frozen (the reference's fieldFrozen), and the expedition goes on as it was when the
// Companion is lifted.
export function dock_frozen(g) {
  return g.dock.seated !== 0 && dock_on_exp(g) !== 0 ? 1 : 0;
}

// The presses that would move him, spend or act in the field (the reference's frozenRefuses: arrows, ✓ and Call on the reach view and in a
// place). The views, the menu and End expedition stay.
function field_action(action) {
  return action === ACT_UP || action === ACT_DOWN || action === ACT_LEFT || action === ACT_RIGHT || action === ACT_CALL ||
    action === ACT_CONFIRM ?
    1 :
    0;
}

// What the refusal of this press says: the first of a dock gives the reason, the later ones are short, and setting out while docked has its
// own line; -1 when the press is not refused.
function refusal(g, action) {
  if (dock_frozen(g) && field_action(action)) return g.dock.said ? DOCK_SAY_AGAIN : DOCK_SAY_FIRST;
  if (g.dock.seated && g.phase === PHASE_START && action === ACT_CONFIRM) return DOCK_SAY_START;
  return -1;
}

// A field press while docked is refused: nothing is spent and nothing is written but the line (the reference's refuseFrozen). Returns 1
// when it was refused; the caller then goes no further.
export function dock_refuses(g, action) {
  const say = refusal(g, action);
  if (say < 0) return 0;
  game_events_clear(g);
  game_set_msg(g, MSG_DOCKED, say, 0);
  if (say !== DOCK_SAY_START) dock_set_said(g.dock, 1);
  return 1;
}

// The Dock control pressed: the Companion is seated. Returns 1 when it was not already. EV_DOCKED a = 1 when an expedition runs, so
// the field freezes.
export function dock_seat(g) {
  if (g.dock.seated) return 0;
  game_events_clear(g);
  dock_set_seated(g.dock, 1);
  game_emit(g, EV_DOCKED, dock_on_exp(g), 0);
  return 1;
}

// Lift pressed: out of the cradle; the expedition, if one runs, goes on as it was, and the next freeze says why again.
export function dock_lift(g) {
  if (!g.dock.seated) return 0;
  game_events_clear(g);
  dock_set_seated(g.dock, 0);
  dock_set_said(g.dock, 0);
  game_emit(g, EV_LIFTED, 0, 0);
  return 1;
}

// An expedition sets out with the Probe as it is: its tier's plates, or the ones the Station left it if fewer (the reference's
// startExpedition: clamp(S.shield, 1, tier.shield)).
export function dock_expedition_out(g) {
  const d = g.dock;
  const smax = TIER_SHIELD[d.tier];
  let shield = d.shield === 0 ? smax : d.shield;
  if (shield < 1) shield = 1;
  if (shield > smax) shield = smax;
  dock_set_out(d, shield, smax);
}

// What the Companion says at a dock: the record the Station reads. Reads the game, changes nothing.
export function dock_offer(g, out) {
  const d = g.dock;
  const own = dock_on_exp(g) && d.exp_smax > 0;
  dock_out_fill(out, d, g.bay, g.trip, g.exp_n, own ? d.exp_shield : d.shield, g.night.name_no);
  roster_kinds(g.roster, out.kinds);
}

// An expedition that explored has ended: it is a trip for the Station (the reference's tripRecord: its number, the grounds entered on this
// expedition (tripPlace :2435), whether a storm was over the Probe, who was with him). w: the world.
export function dock_trip_note(g, w, num) {
  let places = 0;
  for (let i = 0; i < MAP_CELLS; i++) if (g.place[i].exp_in !== 0) places |= 1 << w.lv[i].ground;
  dock_trip_put(g.dock, num, places, g.weather.trip);
}

// ---------------------------------------------------------------- what the Station says back
// The crates the Station took leave the Bay, whatever its dock count (a crate already gone is skipped). One line says how many and how many pods.
function take_crates(g, inn) {
  let crates = 0;
  let pods = 0;
  for (let k = 0; k < inn.taken_n; k++) {
    let at = -1;
    for (let i = 0; i < g.bay.n; i++) if (g.bay.num[i] === inn.taken_num[k] && g.bay.trip[i] === inn.taken_trip[k]) at = i;
    if (at < 0) continue;
    crates += 1;
    pods += g.bay.pod_n[at];
    if (g.report.sealed === at) report_set_sealed(g.report, -1);
    else if (g.report.sealed > at) report_set_sealed(g.report, g.report.sealed - 1);
    bay_take(g.bay, at);
  }
  if (crates > 0) game_emit(g, EV_CRATES_TAKEN, crates, pods);
}

// The plates the Probe has after the Station's word. Between expeditions they are the Station's; mid-expedition they only rise, up to this
// expedition's own most (and the expedition's are written).
function probe_plates(g, inn) {
  const d = g.dock;
  if (!dock_on_exp(g)) return inn.probe_shield;
  const smax = d.exp_smax > 0 ? d.exp_smax : TIER_SHIELD[d.tier];
  let shield = d.exp_shield > inn.probe_shield ? d.exp_shield : inn.probe_shield;
  if (shield > smax) shield = smax;
  dock_set_exp_shield(d, shield);
  dark_relight(g);   // docked mid-expedition the cradle mends the plates: a dark Probe lights again (its pods stay fallen)
  return shield;
}

// The Probe as the Station mended or upgraded it, once by its number. A new tier waits for the next set-out (the expedition's
// own most stays).
function take_probe(g, inn) {
  const d = g.dock;
  if (inn.probe_seq <= d.probe_seen) return;
  const was = d.tier;
  const before = dock_on_exp(g) ? d.exp_shield : d.shield;
  const tier = inn.probe_tier >= 1 && inn.probe_tier <= TIER_MAX ? inn.probe_tier : was;
  const shield = probe_plates(g, inn);
  dock_set_probe(d, inn.probe_seq, tier, shield);
  if (shield > before) game_emit(g, EV_PROBE_MENDED, shield, 0);
  if (tier > was) game_emit(g, EV_TIER_UP, tier, dock_on_exp(g));
}

// A mibi the Station hatched comes home; one it knew already takes its name, birth, growing time, and bond. One released before the
// Companion ever knew it is not made.
function take_mibis(g, inn) {
  const d = g.dock;
  for (let i = 0; i < inn.mibi_n; i++) {
    let at = dock_mibi_find(d, inn.mibi_id[i]);
    if (at < 0) {
      if (inn.mibi_released[i] || d.mibi_n >= MIBI_MAX) continue;
      at = dock_mibi_add(d, inn.mibi_id[i], inn.mibi_sp[i], inn.mibi_from[i]);
      game_emit(g, EV_MIBI_HOME, inn.mibi_id[i], 1);
    }
    dock_mibi_set(
      d, at, inn.mibi_born[i], inn.mibi_grow_at[i], inn.mibi_since[i], inn.mibi_since_floor[i], inn.mibi_bonded[i], inn.mibi_name, i
    );
  }
}

function take_known(d, inn) {
  for (let i = 0; i < inn.known_n; i++) {
    if (d.known_n >= KNOWN_MAX || dock_known_has(d, inn.known[i])) continue;
    dock_known_add(d, inn.known[i]);
  }
}

// Why a request to take mibi `id` along is refused, or -1 when it is not (the reference's carryApply).
function why_not(g, inn, id) {
  const d = g.dock;
  if (dock_mibi_find(d, id) < 0) return REFUSE_UNKNOWN;
  for (let i = 0; i < inn.mibi_n; i++) if (inn.mibi_id[i] === id && inn.mibi_released[i]) return REFUSE_RELEASED;
  if (dock_carried_find(d, id) >= 0) return REFUSE_CARRIED;
  return d.carried_n >= CARRY_MAX ? REFUSE_FULL : -1;
}

// One request of the Station: take a mibi along (refused for a reason, which is kept), or leave it at home (nothing when it is
// not with him).
function answer_request(g, inn, k) {
  const d = g.dock;
  const id = inn.req_id[k];
  dock_set_carry_seen(d, inn.req_seq[k]);
  if (inn.req_op[k] === REQ_ADD) {
    const why = why_not(g, inn, id);
    if (why >= 0) {
      dock_refused_put(d, inn.req_seq[k], id, why);
      game_emit(g, EV_CARRY_REFUSED, id, why);
    } else {
      dock_carry_add(d, id);
      game_emit(g, EV_CARRY_TOOK, id, 0);
    }
    return;
  }
  const at = inn.req_op[k] === REQ_HOME ? dock_carried_find(d, id) : -1;
  if (at < 0) return;
  dock_carry_remove(d, at);
  if (d.lead === id) dock_set_lead(d, -1);
  game_emit(g, EV_CARRY_LEFT, id, 0);
}

// The Station's requests, between expeditions only, in the order of their numbers, each once (the ones at or below the number the Companion
// has answered are skipped).
function take_requests(g, inn) {
  for (;;) {
    let next = -1;
    for (let k = 0; k < inn.req_n; k++) {
      if (inn.req_seq[k] <= g.dock.carry_seen) continue;
      if (next < 0 || inn.req_seq[k] < inn.req_seq[next]) next = k;
    }
    if (next < 0) return;
    answer_request(g, inn, next);
  }
}

// A mibi the Station has released is gone from now on: it leaves the carried set, and the lead is cleared (between expeditions;
// mid-expedition it waits).
function take_released(g, inn) {
  const d = g.dock;
  for (let i = 0; i < inn.mibi_n; i++) {
    if (!inn.mibi_released[i]) continue;
    const at = dock_mibi_find(d, inn.mibi_id[i]);
    if (at < 0) continue;
    dock_mibi_release(d, at);
    const c = dock_carried_find(d, inn.mibi_id[i]);
    if (c >= 0) dock_carry_remove(d, c);
    if (d.lead === inn.mibi_id[i]) dock_set_lead(d, -1);
  }
}

// What the Station says back is applied, in the order of the design's table 2.2: the dock's state, the crates it took, the Probe, the
// mibis, the kinds known, the requests, the released. The events of it are the game's events until the next press. A record applied twice
// changes nothing the second time; one older than the dock the Companion has taken changes only the crates. The pods returned to the wild
// come last, between expeditions, each by its number (rules/dock-return.mjs).
export function dock_take(g, inn) {
  const d = g.dock;
  game_events_clear(g);
  dock_set_seated(d, inn.docked ? 1 : 0);
  take_crates(g, inn);
  if (!inn.docked && inn.dock_n <= d.dock_seen) return;
  if (inn.dock_n > d.dock_seen) dock_set_dock_seen(d, inn.dock_n);
  take_probe(g, inn);
  take_mibis(g, inn);
  take_known(d, inn);
  if (dock_on_exp(g)) return;
  take_requests(g, inn);
  take_released(g, inn);
  dock_take_returned(g, inn);
}
