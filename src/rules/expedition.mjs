// The expedition as rules: the start map's set-out, the way into a place from the reach view, and a step across a place's edge into the
// next one and back. One press goes to one of them by the screen the explorer is on. The reference's startExpedition, enterPatch,
// entryPoint and crossEdge, in whole numbers. Writes only through state/; events out: EV_SET_OUT, EV_ENTERED, EV_CROSSED.
import { DIR_UP, DIR_LEFT, DIR_RIGHT, DIR_COUNT, DIR_DX, DIR_DY, WHY_EDGE, WHY_LINE } from '../data/walk.mjs';
import {
  ACT_CALL, ACT_CONFIRM, ACT_REST, EV_REFUSED, EV_SET_OUT, EV_ENTERED, EV_CROSSED, CHECK_SET_OUT, CHECK_LIFT,
  CHECK_ENTER, MSG_NONE, MSG_RANGE, MSG_NOT_ABOARD, MSG_PLACE_NAMED, MSG_SHORE, MSG_NO_WAY_BACK, MSG_DOCK_TEACH, MSG_TEACH_GO,
  MSG_TEACH_END, MSG_DOCKED,
  MSG_SET_OUT_DAWN, MSG_FIND_PICKED,
} from '../data/codes.mjs';
import { CHECK_NEEDS_TULIKO, MSG_BLOCK_WADE, MSG_BLOCK_SCREE } from '../data/codes.mjs';
import { check_is_idle } from './idle.mjs';
import { finds_action } from './finds.mjs';
import { pods_put_check, pods_hills_place } from './pods.mjs';
import { PUT_NONE } from '../data/hold.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { LANDK_HILLS, LANDK_TALLWOOD } from '../data/map.mjs';
import { PHASE_SEALED, REP_SEALED } from '../data/end.mjs';
import { COST_MAP_STEP, PART_NIGHT } from '../data/day.mjs';
import { night_fall_elsewhere } from './night.mjs';
import {
  game_events_clear, game_msg_clear, game_set_facing, game_set_why, game_set_msg, game_emit, game_set_phase, game_set_cell, game_set_out,
  game_set_cursor, game_set_pos, game_map_been, game_set_entered, game_set_last_dir, game_count_crossing, game_calls_clear, game_set_exp_in,
  game_exp_in_clear, game_rain_on_clear, game_turn_clear, game_acts_clear, game_trod_clear, game_press_start, game_set_cam,
} from '../state/game.mjs';
import { game_cross_ask, game_cross_clear, game_flag_is_start } from '../state/cross.mjs';
import { sweep_read, sweep_arrive } from './sweep.mjs';
import { camera_arrive } from './camera.mjs';
import { target_arrive, target_follow_arrive } from './target.mjs';
import { fruit_known_update } from './fruit-known.mjs';
import { known_landmark_arrival } from '../state/map-known.mjs';
import { trip_set_seed } from '../state/bay.mjs';
import { realm_crossable, realm_in_range, realm_land_kind } from '../state/realm.mjs';
import { realm_neighbour, realm_cell_across, realm_start_index, realm_revealed_start, realm_first_cell } from '../state/realm.mjs';
import { named_fill_start } from '../state/named.mjs';
import { world_slot } from '../state/world.mjs';
import { day_spend } from './day.mjs';
import { cold_start } from './cold.mjs';
import { weather_set_out, weather_start_gap, weather_cross } from './weather.mjs';
import { GAP_NONE } from '../data/weather.mjs';
import { map_ahead_fill } from './map-ahead.mjs';
import { first_walk } from './first-walk.mjs';
import { dug_set_out, dug_sync } from '../state/dug.mjs';
import { strike_set_out, strike_tick_map, strike_roll, strike_cross } from './strike.mjs';
import { stones_set_out, stones_cross_in, stones_start_signs } from './stones.mjs';
import { beyond_fill, beyond_land_named } from './beyond.mjs';
import { beyond_words_fill } from './beyond-words.mjs';
import { dark_check, dark_refuses, dark_refuse, dark_arrive } from './dark.mjs';
import { sight_call_reach, day_part } from '../state/night.mjs';
import { moment_clear } from '../state/moment.mjs';
import { game_cr_storms_clear } from '../state/creature-turn.mjs';
import { press_action, press_put_down, press_rest_slice } from './press.mjs';
import { dock_refuses, dock_expedition_out, dock_fitted } from './dock.mjs';
import { DOCK_SAY_BROKEN } from '../data/dock.mjs';
import { dock_pods_place } from './dock-return.mjs';
import { status_fill, status_clock, goal_fill, status_hold_fruit } from './status.mjs';
import { walk_arrive, walk_dir_of, walk_goes } from './walk.mjs';
import { walk_check } from '../state/edge.mjs';
import { soft_ask } from '../state/soft.mjs';
import { edge_landing, edge_refusal_message } from '../state/edge.mjs';
import { landing_of, landing_entry } from './landing.mjs';
import { joined_tiles, joined_refusal } from './joined.mjs';
import { map_cross_finish, map_reveal_square, map_sweep, map_cursor_move, map_step } from './map.mjs';
import { call_next_door } from './call-next.mjs';
import { spawn_arrive } from './spawn.mjs';
import { spawn_meets } from './spawn-meets.mjs';
import { turn_arrive, turn_world_pass, turn_catch_up } from './turn.mjs';
import { camp_find_dawn } from './prints.mjs';
import { feed_name_sight } from './feed.mjs';
import { follow_keep } from './follow.mjs';
import { lines_apply } from './lines.mjs';
import { fit_enter } from './fit.mjs';
import { ring_range } from '../state/ring.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_FLAG } from '../data/probe-tiles.mjs';
import { once_spend } from '../state/once.mjs';
import { partner_arrive } from './partner.mjs';


// The game starts on the start map with its cursor on the place a new game stands on first (state/realm.mjs realm_first_cell), or on the
// first place a first start offers that the game holds when it does not hold that one.
export function expedition_start(game, world) {
  const realm = world.realm;
  trip_set_seed(game.trip, realm.seed);
  game_set_phase(game, PHASE_START);
  let first = realm_first_cell(realm, world.slot);
  if (world_slot(world, first) < 0) {
    first = realm.start_cell[0];
    for (let i = 0; i < realm.start_n; i++) if (world_slot(world, realm.start_cell[i]) >= 0) { first = realm.start_cell[i]; break; }
  }
  game_set_cursor(game, first);
}

// ✓ on the sealed screen, "Next expedition" (the reference's sealed ✓: the expedition choice): the start map again, its cursor on the cell
// the last one ended on (the reference's `S.ui.lastPos = ex.pos`; after a night's end that follows a camp, the camp's cell: the band's
// anchor is the same cell). Setting out from it is refused while docked (dock_refuses), as the reference's startBlock. Returns 1 when the
// start map is up, 0 when the screen was not the sealed one or the Probe is broken.
export function expedition_next(game, world) {
  if (game.phase !== PHASE_SEALED) return 0;
  game_events_clear(game);
  game_msg_clear(game);
  // a broken Probe sets out no more until the cradle mends it (the reference's startBlock): the screen stays and says why
  if (game.dock.broken !== 0) {
    game_set_msg(game, MSG_DOCKED, DOCK_SAY_BROKEN, 0);
    return 0;
  }
  game_set_phase(game, PHASE_START);
  const ended = game.weather.anchor >= 0 ? game.weather.anchor : game.start_cell;
  if (ended >= 0 && world_slot(world, ended) >= 0) game_set_cursor(game, ended);
  else expedition_start(game, world);
  return 1;
}

// The Companion was lifted: when the sealed tally is still up and the Station has taken this expedition's cargo (the saved report's crate
// is gone), the tally is finished and the one thing left is Next expedition, so it is pressed. Returns 1 when it was.
export function expedition_lifted(game, world) {
  if (game.phase !== PHASE_SEALED || game.report.kind !== REP_SEALED || game.report.sealed >= 0) return 0;
  return expedition_next(game, world);
}

// A Loika in sight on arrival is named at once, and the nearest one unfed is the one the line follows.
function sight_arrive(game, realm) {
  feed_name_sight(game, realm);
  follow_keep(game);
}

// She comes in beside him: the tile behind him when he can step there, else the first free one round him (the tiles his own step takes),
// never his own tile (she would not be drawn) and never one a rock, water or a creature holds. None free: his own tile, as before.
export function partner_heel_in(game, lv) {
  let x = game.x, y = game.y;
  const back = game.facing ^ 1;
  for (let k = 0; k < DIR_COUNT; k++) {
    const dir = k === 0 ? back : (back + k) % DIR_COUNT;
    if (walk_goes(game, lv, game.x, game.y, dir) === 1) { x = game.x + DIR_DX[dir]; y = game.y + DIR_DY[dir]; break; }
  }
  partner_arrive(game, x, y);
}

// The place's wild creatures, made the first time; then she takes her tile at his heel, once they stand: never on one.
function wild_arrive(game, lv) {
  spawn_arrive(game, lv);
  partner_heel_in(game, lv);
}

// What the place does as he comes into it: its Loikas and bushes, a pod of the Hills laid on his first visit (rules/pods.mjs; about 4
// in 10 hold one in the ground), a pod the Station returned buried near where he came in.
function arrive_place(game, world, slot) {
  const hills_first = game.place[slot].entered === 0 && realm_land_kind(world.realm, world.slot) === LANDK_HILLS ? 1 : 0;
  game_set_entered(game, slot);
  game_set_exp_in(game, slot);
  dark_arrive(game);   // the place that holds the skull: it is cleared, "The pods you lost lie here"
  walk_arrive(game, world.lv[slot]);
  wild_arrive(game, world.lv[slot]);
  // a place that lay through a night without him is turned now: its bushes bear, a pod of hers opens
  turn_arrive(game, world.lv[slot], slot);
  if (hills_first) pods_hills_place(game, world.lv[slot]);
  dock_pods_place(game, world.lv[slot], game.x, game.y);
}

// He came into the Hills or the Tallwood from another land: the land's own kind stands where he can walk to her (rules/spawn-meets.mjs).
function meets_arrive(game, world, slot) {
  const land = realm_land_kind(world.realm, world.slot);
  if (land === LANDK_HILLS || land === LANDK_TALLWOOD) spawn_meets(game, world.lv[slot], land);
}

// He is in the place of the cell he stands in, at its way in (`entry`, as y * 256 + x): its veil is as he left it, the veil lifts round
// him, and the first time the place is named.
function arrive(game, world, entry, dir, along) {
  const slot = world_slot(world, game.cell);
  // its landmark as the place-name box says it, read before the place counts as entered (an entered place has every tile seen)
  const lm = world.map === undefined || world.map === null ? 0 : known_landmark_arrival(game, world.map, game.cell);
  game_set_cell(game, game.cell, slot);
  fit_enter(game, world, slot);
  lines_apply(game, world, slot);
  game_set_phase(game, PHASE_PLACE);
  // a crossing: the place's Loikas stand before he does (the reference's ensureLive comes before entryPoint), and a tile taken moves
  // him to the nearest free one
  let at = entry;
  if (along >= 0) {
    game_set_pos(game, -1, -1);
    spawn_arrive(game, world.lv[slot]);
    at = landing_of(game, world.lv[slot], dir, entry, along);
  }
  game_set_pos(game, at & 255, at >> 8);
  game_set_facing(game, dir);
  partner_arrive(game, game.x, game.y);   // her partner comes in with him, whatever she was told in another place
  game_map_been(game, game.cell);
  const first = game.place[slot].exp_in === 0 ? 1 : 0;   // the reference's firstIn (:2435): the first time on this expedition
  arrive_place(game, world, slot);
  game_set_cam(game, camera_arrive(game, world.lv[slot]));   // the rule asks this place's first picture, not the one he left
  sight_arrive(game, world.realm);
  sweep_arrive(game);   // the reference's recordSigns on coming into a place (:2441); the arrival line is due
  game_emit(game, EV_ENTERED, game.cell, first);
  if (game.msg_kind === MSG_NONE && (first || game.cell === game.start_cell)) game_set_msg(game, MSG_PLACE_NAMED, 1 - first, lm);
}

// Does a set-out now pass the night first: in the night's light after an end of the day (a camp).
function night_passes(game) {
  return game.trip.camps !== 0 && day_part(game.spent) === PART_NIGHT;
}

// The night passes first and the expedition starts at dawn.
function night_before_set_out(game) {
  if (!night_passes(game)) return;
  turn_world_pass(game);
  camp_find_dawn(game);   // the night left prints round the camp, where a wild one's way passed
  game_set_msg(game, MSG_SET_OUT_DAWN, 0, 0);
}

// The check button on the start map: set out from the cell the cursor is on, if the game holds its place.
function set_out(game, world) {
  const realm = world.realm;
  const cell = game.cursor;
  const offered = realm_start_index(realm, cell) >= 0 || realm_revealed_start(realm, game.rev, cell) === 1;
  if (!offered || world_slot(world, cell) < 0) { game_set_msg(game, MSG_NOT_ABOARD, 0, 0); return; }
  game.cross.landed = 0;   // a crossing of the last expedition does not move the kind on this one's first ✓
  dug_set_out(game.dug);   // what a Rupar left is gone; first, so the night below turns a way dug yesterday (not today's)
  night_before_set_out(game);
  dock_expedition_out(game);   // the Probe's plates and tier as they stand
  game_set_out(game, cell, ring_range(game, game.dock.tier));   // the tier's range, a ring more with a Tuliko
  named_fill_start(game, realm);   // the cells the reach names, for a Call's wave next door
  game_set_cell(game, cell, world_slot(world, cell));
  game_acts_clear(game);   // the expedition's action count starts at none
  game_turn_clear(game);   // and the place has turned for none of its actions
  game_calls_clear(game);   // so do the Calls made in each place
  game_cr_storms_clear(game);   // and the rain's sheds
  moment_clear(game.moment);   // and what the creatures did
  game_exp_in_clear(game);   // and the places entered (the reference's ex.entered is made new)
  game_rain_on_clear(game);   // and the rain each place last had (its live entry is made new)
  game_trod_clear(game);   // and the line he treads (not kept between expeditions: the proposal's 2.2)
  weather_set_out(game, realm.seed, realm_first_cell(realm, world.slot));   // the band and the bank of this expedition
  strike_set_out(game);   // no strike waits, no hit, no stone struck
  dug_sync(game);   // the place in play with it
  stones_set_out(game, world);   // the warm stones of the places in reach (rules/stones.mjs)
  once_spend(game.once, once_met(TILE_FLAG));   // the flag joins the Probe (the reference's meet('flag') :1737)
  game_set_phase(game, PHASE_MAP);
  map_reveal_square(game, cell, 1);
  game_map_been(game, cell);
  game_emit(game, EV_SET_OUT, cell, 0);
}

// The check button on the reach view: go into the place of the cell he stands in.
function go_in(game, world) {
  const why = joined_refusal(game, world);
  if (why !== MSG_NONE) {
    game_set_msg(game, why, 0, 0);
    if (why !== MSG_NOT_ABOARD) game_emit(game, EV_REFUSED, WHY_LINE, game.facing);
    return;
  }
  const slot = world_slot(world, game.cell);
  const away = world === game.world && game.cell !== game.start_cell;
  const back = away ? joined_tiles(game, world)[slot] : null;
  game_set_cell(game, game.cell, slot);
  fit_enter(game, world, slot);   // the place is laid for the sides shut now before the entry point is chosen on it
  lines_apply(game, world, slot);
  const at = landing_entry(game, world.lv[slot], game.last_dir, back);
  arrive(game, world, at, game.last_dir >= 0 ? game.last_dir : DIR_UP, -1);
  if (game.cross.landed === 1) meets_arrive(game, world, slot);
  game.cross.landed = 0;
}

// Why a step off the place's edge toward dir cannot cross, as the words' code, or 0 when it can; `land` takes the tile it would land on (y
// * 256 + x) and `to` the cell across.
const verdict = { why: 0, land: -1, to: -1, slot: -1, far: null };

// The world the cell across lies in: this one, or the land in hand beyond the map's edge (verdict.far, the cell
// across is then its facing edge's).
function cross_verdict(game, world, dir) {
  const here = world.lv[game.slot];
  verdict.why = 0;
  verdict.land = -1;
  verdict.slot = -1;
  verdict.far = null;
  verdict.to = realm_neighbour(game.cell, dir);
  let there = world;
  if (verdict.to < 0) {
    there = world.beside[dir];
    if (there === null) { verdict.why = MSG_SHORE; return; }
    verdict.far = there;
    verdict.to = realm_cell_across(game.cell, dir);
  }
  const realm = there.realm;
  if (!realm_crossable(realm, verdict.to)) { verdict.why = MSG_SHORE; return; }
  if (verdict.far === null && !realm_in_range(game, verdict.to)) { verdict.why = MSG_RANGE; return; }
  verdict.slot = world_slot(there, verdict.to);
  if (verdict.slot < 0) { verdict.why = MSG_NOT_ABOARD; return; }
  verdict.land = edge_landing(here, there.lv[verdict.slot], dir, game.y * 256 + game.x, soft_ask(game, game.slot, verdict.slot));
  if (verdict.land < 0) verdict.why = edge_refusal_message(there.lv[verdict.slot], dir, game.x, game.y);
}

// Would the next step cross into the next place? (The bottom line says what it costs.) Facing the edge of a
// place across which the grids open.
export function expedition_edge_crosses(game, world) {
  if (game.phase !== PHASE_PLACE) return 0;
  const lv = world.lv[game.slot];
  if (walk_check(lv, game.x, game.y, game.facing) !== WHY_EDGE) return 0;
  cross_verdict(game, world, game.facing);
  return verdict.why === 0 ? 1 : 0;
}

// Does mud or scree lie across the edge he faces, with no Tuliko to take him over? (0 where the step crosses, is no edge, or other words.)
// The check button then says "Needs a Tuliko" and, pressed, the line a step gives.
// Only where the button would be empty or idle (`check`): a pick up, a creature's button or a print to read keeps its words.
function edge_needs_tuliko(game, world, check) {
  if (game.phase !== PHASE_PLACE || check_is_idle(check) === 0) return 0;
  if (walk_check(world.lv[game.slot], game.x, game.y, game.facing) !== WHY_EDGE) return 0;
  cross_verdict(game, world, game.facing);
  return verdict.why === MSG_BLOCK_WADE || verdict.why === MSG_BLOCK_SCREE ? 1 : 0;
}

// A step off the edge: the press of a direction that walk_check calls the place's edge. It crosses into the next place, or
// says why not. A step into the land in hand beyond the map's edge only asks for it (game.cross): main changes the land
// and the step is finished by expedition_cross_finish.
function cross_edge(game, world, dir) {
  game_press_start(game);
  game_set_facing(game, dir);
  game_set_why(game, WHY_EDGE);
  cross_verdict(game, world, dir);
  if (verdict.why !== 0) {
    if (verdict.why !== MSG_RANGE && verdict.to >= 0 && verdict.far === null) map_reveal_square(game, verdict.to, 0);
    game_set_msg(game, verdict.why, verdict.why === MSG_RANGE ? dock_fitted(game) : 0, 0);   // msg_a 1: nothing further to name
    game_emit(game, EV_REFUSED, WHY_EDGE, dir);
    return;
  }
  const from = game.cell;
  if (verdict.far === null) game_count_crossing(game);   // a step into another land is counted once it is made (cross_finish)
  sweep_read(game, from);   // the reference's recordSigns on leaving the place across its edge (:2787)
  game_set_last_dir(game, dir);
  game_cross_ask(game, verdict.far === null ? world.slot : verdict.far.slot, verdict.to, verdict.land, from);
  if (verdict.far !== null) return;   // main changes the land and the rule finishes the step (expedition_cross_finish)
  cross_step(game, world, game.cross, 0);
  game_cross_clear(game);
}

// The rest of a step across the edge, in the world he steps into (`world`): the cost of the step in the light of the place he comes from,
// the map's own turns and the arrival. `ask` is the request (state/cross.mjs): the cell across, the tile he lands on, the way, the row or
// column he left on and the cell he left.
function cross_step(game, world, ask, from_land) {
  const left = world.lv[game.slot];
  const slot = world_slot(world, ask.cell);
  game_set_cell(game, ask.cell, slot);
  game_map_been(game, ask.cell);
  target_arrive(game);
  day_spend(game, left, COST_MAP_STEP, 1);
  strike_tick_map(game);
  map_sweep(game, ask.cell);
  strike_roll(game, 0);
  // a crossing is a map action: the pods fall in the place across, before he comes down into it
  dark_check(game, world.lv[slot], 1);
  arrive(game, world, ask.tile, ask.dir, ask.along);
  if (from_land === 1) meets_arrive(game, world, game.slot);
  // the crossing returns before the press's own hold: the tile he crossed on is the one remembered
  status_hold_fruit(game, world.lv[game.slot]);
  game_emit(game, EV_CROSSED, ask.from, game.cell);
}

// The land has been changed (main-change.mjs): `game` stands in the land beyond, in the cell across, its fields as the save keeps them. The
// step is finished as any crossing, the cost in the light of the place he comes to. A land new to the expedition (`fresh` 1) has its
// reach named from where he came in; the land crossed into is named, and one that joined the list of open lands (`opened` 1) as new
// ground; the land was away for `missed` world turns (`made` is what land_change in main-change.mjs returned). `ask` is game.cross as
// the rules made it, copied before the change. The land's line never covers one the arrival said (the pods lost here).
export function expedition_cross_finish(game, world, ask, made) {
  const { fresh, opened, missed } = made;
  game_cross_clear(game);
  game_count_crossing(game);
  if (missed > 0) turn_catch_up(game, missed);   // the world turns the land was away for, at most the last three, no lines
  if (fresh === 1) {
    game_flag_is_start(game);
    named_fill_start(game, world.realm);
    stones_cross_in(game, world);   // its warm stones, once for the expedition: a land walked before is not fresh
  }
  game_set_last_dir(game, ask.dir);
  weather_cross(game, ask.dir);   // the rain over him is the rain over him on the far side
  strike_cross(game);   // a strike that waited for him is made none
  if (ask.tile < 0) map_cross_finish(game, world, ask);
  else cross_step(game, world, ask, 1);
  beyond_land_named(game, world, opened);
}

// The start map's marks of the set-out from the cursor's place, and whether its foot says no warm stone comes there: one answer for both.
function start_fill(out, game, world) {
  const turn = game.trip.turn + (night_passes(game) ? 1 : 0);   // the world turn the set-out is made in
  if (game.phase === PHASE_START) stones_start_signs(game, world, game.cursor, turn, out.start_signs);
  out.start_cold = cold_start(game, out.start_signs, game.cursor);
  beyond_fill(out, game, world.realm, world.slot);
  beyond_words_fill(out, game, world);
}

// What the screens say of the screen he is on: in a place the place's record plus whether the next step crosses; on the maps the
// one check label and the message.
export function expedition_status(out, game, world) {
  out.phase = game.phase;
  out.cell = game.phase === PHASE_START ? game.cursor : game.cell;
  out.dark = game.phase === PHASE_MAP ? game.strike.dark : 0;   // the start map is before any expedition; a place's fill sets its own
  const first = realm_first_cell(world.realm, world.slot);
  out.put = PUT_NONE;
  out.storm = game.phase === PHASE_START ? weather_start_gap(game, world.realm.seed, first, game.cursor) : GAP_NONE;
  start_fill(out, game, world);
  if (game.phase === PHASE_PLACE) {
    status_fill(out, game, world.lv[game.slot], world);
    out.put = pods_put_check(game, world.lv[game.slot]);
    out.phase = game.phase;
    out.edge = expedition_edge_crosses(game, world);
    if (edge_needs_tuliko(game, world, out.check) === 1) out.check = CHECK_NEEDS_TULIKO;
    return;
  }
  status_clock(out, game);
  goal_fill(out, game);   // the goal stands on the map and on the sealed screen too, not only in a place (the sealed top bar names it)
  // docked, the start map's ✓ says to lift: the set-out is refused (dock_refuses)
  out.check = game.phase === PHASE_START ? (game.dock.seated !== 0 ? CHECK_LIFT : CHECK_SET_OUT) : CHECK_ENTER;
  out.edge = 0;
  out.front = -1;
  if (game.phase === PHASE_MAP) map_ahead_fill(out, game, world);
  const teach = map_teach(game, world);
  out.msg_kind = teach !== MSG_NONE ? teach : game.msg_kind;
  out.msg_a = game.msg_a;
  out.msg_b = game.msg_b;
}

// The teaching line due on the start map or the reach view when nothing else holds the message box (the reference's teachStep): a crate
// waits, so the start map points at the Dock key; on the first walk the reach view says how to go in, or, with a pod in the Case and
// him on the cell he set out from, to end the expedition (the reference's "End here" form).
function map_teach(game, world) {
  if (game.msg_kind !== MSG_NONE || game.dock.seated !== 0) return MSG_NONE;
  if (game.phase === PHASE_START) return game.bay.count > 0 ? MSG_DOCK_TEACH : MSG_NONE;
  if (game.phase !== PHASE_MAP || first_walk(game) === 0) return MSG_NONE;
  if (game.hold.pod_n > 0 && game.cell === game.start_cell) return MSG_TEACH_END;
  return joined_refusal(game, world) === MSG_NONE ? MSG_TEACH_GO : MSG_NONE;   // the box asks go_in's own question
}

// One press, to the rule of the screen he is on. A key on the start map moves its cursor or sets out; on the reach view it steps from cell
// to cell or goes in; in a place a direction that meets the edge crosses it, and anything else is the place's own (walk, Call, check).
export function expedition_press(game, world, action) {
  // docked: the field is frozen (the reach view, a place's edge), and an expedition does not set out
  if (dock_refuses(game, action)) return;
  const part = day_part(game.spent);
  screen_press(game, world, action);
  press_after(game, world, part);
}

// The pod `k` of the Case put down in the place he stands in, as a press of the check button: the place's turn and the day's lines follow.
// Returns 1 when it was put down.
export function expedition_put_down(game, world, k) {
  if (dock_refuses(game, ACT_CONFIRM)) return 0;
  const part = day_part(game.spent);
  const put = press_put_down(game, world.lv[game.slot], k, world);
  press_after(game, world, part);
  return put;
}

// What follows every press, the part of day it began in being `part`.
function press_after(game, world, part) {
  // the press that fell into night closes the fed Loikas of the places he is not in, as it closed those of the place he stands in
  if (part !== PART_NIGHT && day_part(game.spent) === PART_NIGHT) night_fall_elsewhere(game, world);
  // the one call where a press's results are made: what he has seen of the fruit in the place he stands in (a step into another land waits
  // for the change of land: its rule finishes the step)
  if (game.phase === PHASE_PLACE && game.cross.slot < 0) {
    fruit_known_update(game, world.lv[game.slot]);
    target_follow_arrive(game);
  }
}

// A press on the reach view that is not a step: a Call a dark Probe refuses, or the check button going into the place.
function map_other(game, world, action) {
  if (dark_refuses(game, action, -1) !== 0) { dark_refuse(game, 1); return; }
  game_press_start(game);
  if (action === ACT_CONFIRM) go_in(game, world);
}

function screen_press(game, world, action) {
  if (game.phase === PHASE_START) {
    const paid = game.msg_kind === MSG_FIND_PICKED ? 1 : 0;   // the paid pick's line stands: ✓ only closes it; the next ✓ sets out
    game_press_start(game);
    if (action === ACT_CONFIRM) { if (paid === 0) set_out(game, world); }
    else if (walk_dir_of(action) >= 0) map_cursor_move(game, world.realm, walk_dir_of(action));
    return;
  }
  if (game.phase === PHASE_MAP) {
    const dir = walk_dir_of(action);
    if (dir >= 0) map_step(game, world, dir);
    else map_other(game, world, action);
    return;
  }
  place_press(game, world, action);
}

// A press in a place: a step off the edge crosses or says why not; the check button at an edge with scree or mud across says what lacks.
function place_press(game, world, action) {
  const dir = walk_dir_of(action);
  const lv = world.lv[game.slot];
  if (dir >= 0 && walk_check(lv, game.x, game.y, dir) === WHY_EDGE) { cross_edge(game, world, dir); return; }
  const tuliko = action === ACT_CONFIRM && edge_needs_tuliko(game, world, finds_action(game, lv, world)) === 1;
  if (tuliko) {   // "Needs a Tuliko": the words of the step, nothing spent
    game_press_start(game);
    game_set_msg(game, verdict.why, 0, 0);
    return;
  }
  const reach = sight_call_reach(game);
  if (action === ACT_REST) press_rest_slice(game, lv, world);   // the next slice of a rest at camp: the press that began it goes on
  else press_action(game, lv, action, world);
  if (action === ACT_CALL) call_next_door(game, world, reach);
}
