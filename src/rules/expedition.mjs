// The expedition as rules: the start map's set-out, the way into a place from the reach view, and a step across a place's edge into the next one and back. One press goes to one of them by the screen the
// explorer is on. The reference's startExpedition, enterPatch, entryPoint and crossEdge, in whole numbers. Writes only through state/; events out: EV_SET_OUT, EV_ENTERED, EV_CROSSED.
import { CALL_R, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_EDGE } from '../data/walk.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, EV_REFUSED, EV_SET_OUT, EV_ENTERED, EV_CROSSED, CHECK_SET_OUT, CHECK_LIFT,
  CHECK_ENTER, MSG_NONE, MSG_RANGE, MSG_NOT_ABOARD, MSG_PLACE_NAMED, MSG_SHORE, MSG_DOCK_TEACH,
} from '../data/codes.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { PHASE_SEALED } from '../data/end.mjs';
import { COST_MAP_STEP, CALL_R_NIGHT, PART_NIGHT } from '../data/day.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_facing, game_set_why, game_set_msg, game_emit, game_set_phase, game_set_cell, game_set_out, game_set_cursor, game_set_pos,
  game_map_been, game_set_entered, game_set_last_dir, game_count_crossing, game_cr_acts_clear,
} from '../state/game.mjs';
import { trip_set_seed } from '../state/bay.mjs';
import { realm_neighbour, realm_start_index } from '../state/realm.mjs';
import { named_fill_start } from '../state/named.mjs';
import { world_slot } from '../state/world.mjs';
import { level_feat_at } from '../state/level.mjs';
import { day_spend, day_part } from './day.mjs';
import { weather_set_out } from './weather.mjs';
import { press_action } from './press.mjs';
import { dock_refuses, dock_expedition_out } from './dock.mjs';
import { dock_pods_place } from './dock-return.mjs';
import { status_fill } from './status.mjs';
import { walk_check, walk_arrive } from './walk.mjs';
import { edge_landing, edge_refusal_message } from './edge.mjs';
import { landing_of } from './landing.mjs';
import { map_reveal_square, map_sweep, map_in_range, map_cursor_move, map_step } from './map.mjs';
import { call_next_door } from './call-next.mjs';
import { creatures_arrive } from './creatures.mjs';
import { turn_arrive } from './turn.mjs';
import { feed_name_sight } from './feed.mjs';
import { lines_apply } from './lines.mjs';
import { fit_enter } from './fit.mjs';
import { TIER_RANGE } from '../data/fit.mjs';

const COMP_SIDE_OF_DIR = [1, 0, 3, 2];   // the way in by a step up is the south side's ground, down the north's, left the east's, right the west's (grid.comp_side: north, south, west, east)

function dir_of(action) {
  if (action === ACT_UP) return DIR_UP;
  if (action === ACT_DOWN) return DIR_DOWN;
  if (action === ACT_LEFT) return DIR_LEFT;
  if (action === ACT_RIGHT) return DIR_RIGHT;
  return -1;
}

// The game starts on the start map with its cursor on the first place a first start offers that the game holds.
export function expedition_start(g, w) {
  const realm = w.realm;
  trip_set_seed(g.trip, realm.seed);
  game_set_phase(g, PHASE_START);
  let first = realm.start_cell[0];
  for (let i = 0; i < realm.start_n; i++) {
    if (world_slot(w, realm.start_cell[i]) >= 0) { first = realm.start_cell[i]; break; }
  }
  game_set_cursor(g, first);
}

// ✓ on the sealed screen, "Next expedition" (the reference's sealed ✓: the expedition choice): the start map again, its cursor on the cell the last one set out from. Setting out from it is refused while docked
// (dock_refuses), as the reference's startBlock. Returns 1 when the start map is up, 0 when the screen was not the sealed one.
export function expedition_next(g, w) {
  if (g.phase !== PHASE_SEALED) return 0;
  game_events_clear(g);
  game_msg_clear(g);
  game_set_phase(g, PHASE_START);
  const kept = g.start_cell >= 0 && world_slot(w, g.start_cell) >= 0;
  if (kept) game_set_cursor(g, g.start_cell);
  else expedition_start(g, w);
  return 1;
}

// The reference's entryPoint for a way in from the map (or a first one): the walkable tile no crown hangs over, on the ground the way in leads to, nearest the middle of the side he came by (the foot of the
// place when there was no side). Whole numbers: coordinates are doubled so half a tile counts. Returns y * 256 + x.
function entry_point(lv, dir) {
  const grid = lv.grid;
  const tx2 = dir === DIR_RIGHT ? 0 : dir === DIR_LEFT ? 2 * (grid.w - 1) : grid.w;
  const ty2 = dir === DIR_DOWN ? 0 : dir === DIR_UP ? 2 * (grid.h - 1) : dir >= 0 ? grid.h : 2 * (grid.h - 3);
  const want = dir >= 0 ? grid.comp_side[COMP_SIDE_OF_DIR[dir]] : 0;
  let best = -1;
  let best_d = 1 << 30;
  for (let pass = 0; pass < 2 && best < 0; pass++) {
    for (let y = 0; y < grid.h; y++) {
      for (let x = 0; x < grid.w; x++) {
        const i = y * grid.w + x;
        if (!grid.reach[i] || level_feat_at(lv, x, y) >= 0 || (pass === 0 && !grid.clear[i]) || (want && grid.compId[i] !== want)) continue;
        const d = (2 * x - tx2) * (2 * x - tx2) + (2 * y - ty2) * (2 * y - ty2);
        if (d < best_d) { best_d = d; best = y * 256 + x; }
      }
    }
  }
  return best >= 0 ? best : grid.spawn_y * 256 + grid.spawn_x;
}

// He is in the place of the cell he stands in, at its way in: its veil is as he left it, the veil lifts round him, and the first time the place is named.
function arrive(g, w, x, y, dir, along) {
  const slot = world_slot(w, g.cell);
  game_set_cell(g, g.cell, slot);
  fit_enter(g, w, slot);
  lines_apply(g, w, slot);
  game_set_phase(g, PHASE_PLACE);
  if (along >= 0) {   // a crossing: the place's Loikas stand before he does (the reference's ensureLive comes before entryPoint), and a tile taken moves him to the nearest free one
    game_set_pos(g, -1, -1);
    creatures_arrive(g, w.lv[slot]);
    const at = landing_of(g, w.lv[slot], dir, y * 256 + x, along);
    x = at & 255;
    y = at >> 8;
  }
  game_set_pos(g, x, y);
  game_set_facing(g, dir);
  game_map_been(g, g.cell);
  const first = g.place[slot].entered === 0 ? 1 : 0;
  game_set_entered(g, slot);
  walk_arrive(g, w.lv[slot]);
  creatures_arrive(g, w.lv[slot]);   // the place's wild Loikas, made the first time
  turn_arrive(g, w.lv[slot], slot);   // a place that lay through a night without him is turned now: its bushes bear, a pod of hers opens
  dock_pods_place(g, w.lv[slot], x, y);   // a pod the Station returned to this place is buried now, near where he came in
  feed_name_sight(g, w.realm);      // a Loika in sight on arrival is named at once
  game_emit(g, EV_ENTERED, g.cell, first);
  if (first && g.msg_kind === MSG_NONE) game_set_msg(g, MSG_PLACE_NAMED, 0, 0);
}

// The check button on the start map: set out from the cell the cursor is on, if the game holds its place.
function set_out(g, w) {
  const realm = w.realm;
  const cell = g.cursor;
  if (realm_start_index(realm, cell) < 0 || world_slot(w, cell) < 0) { game_set_msg(g, MSG_NOT_ABOARD, 0, 0); return; }
  dock_expedition_out(g);   // the Probe's plates and tier as they stand
  game_set_out(g, cell, TIER_RANGE[g.dock.tier]);   // the range is the tier's (the reference's startExpedition)
  named_fill_start(g, realm);   // the cells the reach names, for a Call's wave next door
  game_set_cell(g, cell, world_slot(w, cell));
  game_cr_acts_clear(g);   // the expedition's action count starts at none
  weather_set_out(g, realm.seed, realm.start_cell[0]);   // the band and the bank of this expedition
  game_set_phase(g, PHASE_MAP);
  map_reveal_square(g, cell, 1);
  game_map_been(g, cell);
  game_emit(g, EV_SET_OUT, cell, 0);
}

// The check button on the reach view: go into the place of the cell he stands in.
function go_in(g, w) {
  const slot = world_slot(w, g.cell);
  if (slot < 0) { game_set_msg(g, MSG_NOT_ABOARD, 0, 0); return; }
  game_set_cell(g, g.cell, slot);
  fit_enter(g, w, slot);   // the place is laid for the sides shut now before the entry point is chosen on it
  lines_apply(g, w, slot);
  const at = entry_point(w.lv[slot], g.last_dir);
  arrive(g, w, at & 255, at >> 8, g.last_dir >= 0 ? g.last_dir : DIR_UP, -1);
}

// Why a step off the place's edge toward dir cannot cross, as the words' code, or 0 when it can; `land` takes the tile it would land on (y * 256 + x) and `to` the cell across.
const verdict = { why: 0, land: -1, to: -1, slot: -1 };

function cross_verdict(g, w, dir) {
  const realm = w.realm;
  const here = w.lv[g.slot];
  verdict.why = 0;
  verdict.land = -1;
  verdict.slot = -1;
  verdict.to = realm_neighbour(realm, g.cell, dir);
  if (verdict.to < 0 || !realm.pass[verdict.to] || realm.island[verdict.to] || realm.water[verdict.to]) { verdict.why = MSG_SHORE; return; }
  if (!map_in_range(g, realm, verdict.to)) { verdict.why = MSG_RANGE; return; }
  verdict.slot = world_slot(w, verdict.to);
  if (verdict.slot < 0) { verdict.why = MSG_NOT_ABOARD; return; }
  verdict.land = edge_landing(here, w.lv[verdict.slot], dir, g.x, g.y);
  if (verdict.land < 0) verdict.why = edge_refusal_message(w.lv[verdict.slot], dir, g.x, g.y);
}

// Would the next step cross into the next place? (The bottom line says what it costs.) Facing the edge of a place across which the grids open.
export function expedition_edge_crosses(g, w) {
  if (g.phase !== PHASE_PLACE) return 0;
  const lv = w.lv[g.slot];
  if (walk_check(lv, g.x, g.y, g.facing) !== WHY_EDGE) return 0;
  cross_verdict(g, w, g.facing);
  return verdict.why === 0 ? 1 : 0;
}

// A step off the edge: the press of a direction that walk_check calls the place's edge. It crosses into the next place, or says why not.
function cross_edge(g, w, dir) {
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_facing(g, dir);
  game_set_why(g, WHY_EDGE);
  cross_verdict(g, w, dir);
  if (verdict.why !== 0) {
    if (verdict.why !== MSG_RANGE && verdict.to >= 0) map_reveal_square(g, verdict.to, 0);
    game_set_msg(g, verdict.why, 0, 0);
    game_emit(g, EV_REFUSED, WHY_EDGE, dir);
    return;
  }
  const from = g.cell;
  const left = w.lv[g.slot];
  const along = dir === DIR_LEFT || dir === DIR_RIGHT ? g.y : g.x;   // the row or column he leaves on: the reference's alongOf
  game_count_crossing(g);
  game_set_last_dir(g, dir);
  game_set_cell(g, verdict.to, g.slot);
  game_map_been(g, verdict.to);
  day_spend(g, left, COST_MAP_STEP);
  map_sweep(g, verdict.to);
  arrive(g, w, verdict.land & 255, verdict.land >> 8, dir, along);
  game_emit(g, EV_CROSSED, from, g.cell);
}

// What the screens say of the screen he is on: in a place the place's record plus whether the next step crosses; on the maps the one check label and the message.
export function expedition_status(out, g, w) {
  out.phase = g.phase;
  out.cell = g.phase === PHASE_START ? g.cursor : g.cell;
  if (g.phase === PHASE_PLACE) {
    status_fill(out, g, w.lv[g.slot], w);
    out.phase = g.phase;
    out.edge = expedition_edge_crosses(g, w);
    return;
  }
  out.check = g.phase === PHASE_START ? (g.dock.seated !== 0 ? CHECK_LIFT : CHECK_SET_OUT) : CHECK_ENTER;   // docked, the start map's ✓ says to lift: the set-out is refused (dock_refuses)
  out.edge = 0;
  out.front = -1;
  const teach = g.msg_kind === MSG_NONE && g.phase === PHASE_START && g.bay.n > 0 && g.dock.seated === 0;   // a crate waits and nothing else is said: the start map points at the Dock key (the reference's teachStep)
  out.msg_kind = teach ? MSG_DOCK_TEACH : g.msg_kind;
  out.msg_a = g.msg_a;
  out.msg_b = g.msg_b;
}

// One press, to the rule of the screen he is on. A key on the start map moves its cursor or sets out; on the reach view it steps from cell to cell or goes in; in a place a direction that meets
// the edge crosses it, and anything else is the place's own (walk, Call, check).
export function expedition_press(g, w, action) {
  if (dock_refuses(g, action)) return;   // docked: the field is frozen (the reach view, a place's edge), and an expedition does not set out
  screen_press(g, w, action);
}

function screen_press(g, w, action) {
  if (g.phase === PHASE_START) {
    game_events_clear(g);
    game_msg_clear(g);
    game_count_press(g);
    if (action === ACT_CONFIRM) set_out(g, w);
    else if (dir_of(action) >= 0) map_cursor_move(g, w.realm, dir_of(action));
    return;
  }
  if (g.phase === PHASE_MAP) {
    const dir = dir_of(action);
    if (dir >= 0) { map_step(g, w, dir); return; }
    game_events_clear(g);
    game_msg_clear(g);
    game_count_press(g);
    if (action === ACT_CONFIRM) go_in(g, w);
    return;
  }
  const dir = dir_of(action);
  const lv = w.lv[g.slot];
  if (dir >= 0 && walk_check(lv, g.x, g.y, dir) === WHY_EDGE) { cross_edge(g, w, dir); return; }
  const reach = day_part(g.spent) === PART_NIGHT ? CALL_R_NIGHT : CALL_R;
  press_action(g, lv, action, w);
  if (action === ACT_CALL) call_next_door(g, w, reach);
}
