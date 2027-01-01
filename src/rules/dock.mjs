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
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, ACT_WAIT, ACT_BEAT, EV_DOCKED, EV_LIFTED, EV_CRATES_TAKEN, EV_PROBE_MENDED,
  EV_TIER_UP,
  EV_MIBI_HOME, EV_CARRY_TOOK, EV_CARRY_LEFT, EV_CARRY_REFUSED, MSG_DOCKED,
} from '../data/codes.mjs';
import { MIBI_MAX, KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import {
  REFUSE_FULL, REFUSE_CARRIED, REFUSE_RELEASED, REFUSE_UNKNOWN, REQ_ADD, REQ_HOME, TIER_MAX, TIER_SHIELD, DOCK_SAY_FIRST, DOCK_SAY_AGAIN,
  DOCK_SAY_START
} from '../data/dock.mjs';
import { game_emit, game_events_clear, game_msg_clear, game_set_msg } from '../state/game.mjs';
import { bay_take, report_set_sealed } from '../state/bay.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_BEYOND } from '../data/once.mjs';
import {
  dock_set_seated, dock_set_said, dock_set_dock_seen, dock_set_carry_seen, dock_set_probe, dock_set_out, dock_set_exp_shield, dock_set_lead,
  dock_known_add, dock_mibi_add, dock_mibi_set,
  dock_mibi_release, dock_carry_add, dock_carry_remove, dock_refused_put, dock_trip_put, dock_trip_span, dock_trip_learned, dock_mibi_find,
  dock_carried_find, dock_known_has,
  dock_out_fill,
} from '../state/dock.mjs';
import { dock_take_returned } from './dock-return.mjs';
import { dark_relight } from './dark.mjs';

// An expedition is under way on the reach view or in a place (the reference's S.exp); the start map and the sealed screen have none.
export function dock_on_exp(game) {
  return game.phase === PHASE_MAP || game.phase === PHASE_PLACE ? 1 : 0;
}

// Docked in the middle of an expedition: the field is frozen (the reference's fieldFrozen), and the expedition goes on as it
// was when the Companion is lifted.
export function dock_frozen(game) {
  return game.dock.seated !== 0 && dock_on_exp(game) !== 0 ? 1 : 0;
}

// The presses that would move him, spend or act in the field (the reference's frozenRefuses: arrows, ✓ and Call on the reach view and in a
// place, and the menu's Wait row). The views, the menu and End expedition stay.
function field_action(action) {
  return action === ACT_UP || action === ACT_DOWN || action === ACT_LEFT || action === ACT_RIGHT || action === ACT_CALL ||
    action === ACT_CONFIRM || action === ACT_WAIT || action === ACT_BEAT ?
    1 :
    0;
}

// What the refusal of this press says: the first of a dock gives the reason, the later ones are short, and setting out while docked has its
// own line; -1 when the press is not refused.
function refusal(game, action) {
  if (dock_frozen(game) && field_action(action)) return game.dock.said ? DOCK_SAY_AGAIN : DOCK_SAY_FIRST;
  if (game.dock.seated && game.phase === PHASE_START && action === ACT_CONFIRM) return DOCK_SAY_START;
  return -1;
}

// 1 once the Probe's upgrade is fitted (msg_a of MSG_RANGE: its words then name nothing further), else 0.
export function dock_fitted(game) {
  return game.dock.tier >= TIER_MAX ? 1 : 0;
}

// A field press while docked is refused: nothing is spent and nothing is written but the line (the reference's refuseFrozen). Returns 1
// when it was refused; the caller then goes no further.
export function dock_refuses(game, action) {
  const say = refusal(game, action);
  if (say < 0) return 0;
  game_events_clear(game);
  game_set_msg(game, MSG_DOCKED, say, 0);
  if (say !== DOCK_SAY_START) dock_set_said(game.dock, 1);
  return 1;
}

// The Dock control pressed: the Companion is seated. Returns 1 when it was not already. EV_DOCKED a = 1 when an
// expedition runs, so the field freezes.
export function dock_seat(game) {
  if (game.dock.seated) return 0;
  game_events_clear(game);
  dock_set_seated(game.dock, 1);
  game_emit(game, EV_DOCKED, dock_on_exp(game), 0);
  return 1;   // the box is left as it was: the docked card says why, and the lift gives the same line back
}

// The dock's box ("Docked · the field waits · ...") goes when the Companion is lifted: it said what the dock does, and he is out again.
function dock_msg_gone(game) {
  if (game.msg_kind === MSG_DOCKED) game_msg_clear(game);
}

// Lift pressed: out of the cradle; the expedition, if one runs, goes on as it was, and the next freeze says why again.
export function dock_lift(game) {
  if (!game.dock.seated) return 0;
  game_events_clear(game);
  dock_set_seated(game.dock, 0);
  dock_set_said(game.dock, 0);
  dock_msg_gone(game);
  game_emit(game, EV_LIFTED, 0, 0);
  return 1;
}

// An expedition sets out with the Probe as it is: its tier's plates, or the ones the Station left it if fewer
// (the reference's startExpedition: clamp(S.shield, 1, tier.shield)).
export function dock_expedition_out(game) {
  const dock = game.dock;
  const smax = TIER_SHIELD[dock.tier];
  let shield = dock.shield === 0 ? smax : dock.shield;
  if (shield < 1) shield = 1;
  if (shield > smax) shield = smax;
  dock_set_out(dock, shield, smax);
}

// 1 when the hold carries any Energy, Data or Essence.
export function dock_carries_supplies(game) {
  return game.hold.mat.some((count) => count > 0) ? 1 : 0;
}
// 1 when the hold carries a pod, a keepsake (a sample) or supplies: what stays in the hold while docked mid-expedition.
export function dock_carries(game) {
  return game.hold.pod_n > 0 || game.hold.sample_n > 0 || dock_carries_supplies(game) === 1 ? 1 : 0;
}

// What the Companion says at a dock: the record the Station reads. Reads the game, changes nothing.
export function dock_offer(game, out) {
  const dock = game.dock;
  const own = dock_on_exp(game) && dock.exp_smax > 0;
  dock_out_fill(out, game, own ? dock.exp_shield : dock.shield);
  out.exp_out = dock_on_exp(game);
  if (out.exp_out === 0) return;
  out.hold_pods = game.hold.pod_n;
  out.hold_keepsakes = game.hold.sample_n;
  out.hold_supplies = dock_carries_supplies(game);
}

// An expedition has ended: it is a trip for the Station (the reference's tripRecord: its number, the grounds entered on this
// expedition (tripPlace :2435), whether a storm was over the Probe, who was with him; and its days and the places it walked,
// whether or not it carried anything home). w: the world.
export function dock_trip_note(game, world, num, days, walked) {
  let places = game.away.grounds;
  for (let i = 0; i < MAP_CELLS; i++) if (game.place[i].exp_in !== 0) places |= 1 << world.lv[i].ground;
  dock_trip_put(game.dock, num, places, game.weather.trip);
  dock_trip_span(game.dock, days, walked);
  dock_trip_learned(game.dock, game.trip.habits, game.trip.lm);
}

// ---------------------------------------------------------------- what the Station says back
// The crates the Station took leave the Bay, whatever its dock count (a crate already gone is skipped). One line says
// how many and how many pods. The first pod to reach the Station is kept as a once-flag (the start map's land beyond reads it).
function take_crates(game, inn) {
  let crates = 0;
  let pods = 0;
  for (let k = 0; k < inn.taken_n; k++) {
    let at = -1;
    for (let i = 0; i < game.bay.count; i++) if (game.bay.num[i] === inn.taken_num[k] && game.bay.trip[i] === inn.taken_trip[k]) at = i;
    if (at < 0) continue;
    crates += 1;
    pods += game.bay.pod_n[at];
    if (game.report.sealed === at) report_set_sealed(game.report, -1);
    else if (game.report.sealed > at) report_set_sealed(game.report, game.report.sealed - 1);
    bay_take(game.bay, at);
  }
  if (pods > 0) once_spend(game.once, ONCE_BEYOND);
  if (crates > 0) game_emit(game, EV_CRATES_TAKEN, crates, pods);
}

// The plates the Probe has after the Station's word. Between expeditions they are the Station's; mid-expedition they only rise, up to this
// expedition's own most (and the expedition's are written).
function probe_plates(game, inn) {
  const dock = game.dock;
  if (!dock_on_exp(game)) return inn.probe_shield;
  const smax = dock.exp_smax > 0 ? dock.exp_smax : TIER_SHIELD[dock.tier];
  let shield = dock.exp_shield > inn.probe_shield ? dock.exp_shield : inn.probe_shield;
  if (shield > smax) shield = smax;
  dock_set_exp_shield(dock, shield);
  dark_relight(game);   // docked mid-expedition the cradle mends the plates: a dark Probe lights again (its pods stay fallen)
  return shield;
}

// The Probe as the Station mended or upgraded it, once by its number. A new tier waits for the next
// set-out (the expedition's own most stays).
function take_probe(game, inn) {
  const dock = game.dock;
  if (inn.probe_seq <= dock.probe_seen) return;
  const was = dock.tier;
  const before = dock_on_exp(game) ? dock.exp_shield : dock.shield;
  const tier = inn.probe_tier >= 1 && inn.probe_tier <= TIER_MAX ? inn.probe_tier : was;
  const shield = probe_plates(game, inn);
  dock_set_probe(dock, inn.probe_seq, tier, shield);
  if (shield > before) game_emit(game, EV_PROBE_MENDED, shield, 0);
  if (tier > was) game_emit(game, EV_TIER_UP, tier, dock_on_exp(game));
}

// A mibi the Station hatched comes home; one it knew already takes its name, birth, growing time, and bond. One released before the
// Companion ever knew it is not made.
function take_mibis(game, inn) {
  const dock = game.dock;
  for (let i = 0; i < inn.mibi_n; i++) {
    let at = dock_mibi_find(dock, inn.mibi_id[i]);
    if (at < 0) {
      if (inn.mibi_released[i] || dock.mibi_n >= MIBI_MAX) continue;
      at = dock_mibi_add(dock, inn.mibi_id[i], inn.mibi_sp[i], inn.mibi_from[i]);
      game_emit(game, EV_MIBI_HOME, inn.mibi_id[i], 1);
    }
    dock_mibi_set(dock, at, {
      born: inn.mibi_born[i],
      grow_at: inn.mibi_grow_at[i],
      since: inn.mibi_since[i],
      vigour: inn.mibi_vigour[i],
      bonded: inn.mibi_bonded[i],
      name: inn.mibi_name,
      name_at: i,
    });
  }
}

function take_known(dock, inn) {
  for (let i = 0; i < inn.known_n; i++) {
    if (dock.known_n >= KNOWN_MAX || dock_known_has(dock, inn.known[i])) continue;
    dock_known_add(dock, inn.known[i]);
  }
}

// Why a request to take mibi `id` along is refused, or -1 when it is not (the reference's carryApply).
function why_not(game, inn, id) {
  const dock = game.dock;
  if (dock_mibi_find(dock, id) < 0) return REFUSE_UNKNOWN;
  for (let i = 0; i < inn.mibi_n; i++) if (inn.mibi_id[i] === id && inn.mibi_released[i]) return REFUSE_RELEASED;
  if (dock_carried_find(dock, id) >= 0) return REFUSE_CARRIED;
  return dock.carried_n >= CARRY_MAX ? REFUSE_FULL : -1;
}

// One request of the Station: take a mibi along (refused for a reason, which is kept), or leave it at home (nothing
// when it is not with him).
function answer_request(game, inn, k) {
  const dock = game.dock;
  const id = inn.req_id[k];
  dock_set_carry_seen(dock, inn.req_seq[k]);
  if (inn.req_op[k] === REQ_ADD) {
    const why = why_not(game, inn, id);
    if (why >= 0) {
      dock_refused_put(dock, inn.req_seq[k], id, why);
      game_emit(game, EV_CARRY_REFUSED, id, why);
    } else {
      dock_carry_add(dock, id);
      game_emit(game, EV_CARRY_TOOK, id, 0);
    }
    return;
  }
  const at = inn.req_op[k] === REQ_HOME ? dock_carried_find(dock, id) : -1;
  if (at < 0) return;
  dock_carry_remove(dock, at);
  if (dock.lead === id) dock_set_lead(dock, -1);
  game_emit(game, EV_CARRY_LEFT, id, 0);
}

// The Station's requests, between expeditions only, in the order of their numbers, each once (the ones at or below the number
// the Companion has answered are skipped).
function take_requests(game, inn) {
  for (;;) {
    let next = -1;
    for (let k = 0; k < inn.req_n; k++) {
      if (inn.req_seq[k] <= game.dock.carry_seen) continue;
      if (next < 0 || inn.req_seq[k] < inn.req_seq[next]) next = k;
    }
    if (next < 0) return;
    answer_request(game, inn, next);
  }
}

// A mibi the Station has released is gone from now on: it leaves the carried set, and the lead is cleared (between expeditions;
// mid-expedition it waits).
function take_released(game, inn) {
  const dock = game.dock;
  for (let i = 0; i < inn.mibi_n; i++) {
    if (!inn.mibi_released[i]) continue;
    const at = dock_mibi_find(dock, inn.mibi_id[i]);
    if (at < 0) continue;
    dock_mibi_release(dock, at);
    const carried = dock_carried_find(dock, inn.mibi_id[i]);
    if (carried >= 0) dock_carry_remove(dock, carried);
    if (dock.lead === inn.mibi_id[i]) dock_set_lead(dock, -1);
  }
}

// The Station holds this Companion as lost: every mibi it carried is home, even in the middle of a walk (the walk is lost with it).
function take_lost(game, inn) {
  const dock = game.dock;
  if (!inn.lost || dock.carried_n === 0) return;
  while (dock.carried_n > 0) {
    const id = dock.carried[dock.carried_n - 1];
    dock_carry_remove(dock, dock.carried_n - 1);
    game_emit(game, EV_CARRY_LEFT, id, 0);
  }
  dock_set_lead(dock, -1);
}

// What the Station says back is applied, in the order of the design's table 2.2: the dock's state, the crates it took, the Probe, the
// mibis, the kinds known, the requests, the released. The events of it are the game's events until the next press. A record applied twice
// changes nothing the second time; one older than the dock the Companion has taken changes only the crates. The pods returned to the wild
// come last, between expeditions, each by its number (rules/dock-return.mjs).
export function dock_take(game, inn) {
  const dock = game.dock;
  game_events_clear(game);
  const lifted = dock.seated && !inn.docked;
  dock_set_seated(dock, inn.docked ? 1 : 0);
  if (lifted) { dock_msg_gone(game); }
  take_crates(game, inn);
  if (!inn.docked && inn.dock_n <= dock.dock_seen) return;
  const fresh = inn.dock_n > dock.dock_seen;
  if (fresh) dock_set_dock_seen(dock, inn.dock_n);
  take_probe(game, inn);
  take_mibis(game, inn);
  take_known(dock, inn);
  if (fresh) take_lost(game, inn);   // only at the dock itself: a mibi asked along since is not sent home again
  if (dock_on_exp(game)) return;
  take_requests(game, inn);
  take_released(game, inn);
  dock_take_returned(game, inn);
}
