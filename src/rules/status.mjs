// What the screens say, as plain numbers: the rule queries gathered into one record that main hands to the ui after each press. The ui
// never calls a rule; it reads this. Writes nothing in the game; the record is the caller's own (made once, filled again each time).
import { HOLD_PODS, POD_MAX, LEFT_FRUIT, LEFT_KINDS, CAP, MAT_E } from '../data/hold.mjs';
import { WAY_CLOSE } from '../data/walk.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { cassette_new } from '../state/cassette.mjs';
import { cassettes_under } from './cassette.mjs';
import { her_screen, tag_screen } from './her-screen.mjs';
import { wild_line_new, wild_line_fill } from './wild-line.mjs';
import { creature_of, night_confirm_who, night_swap_fill } from './night.mjs';
import { nap_beat_flag } from './nap-offer.mjs';
import { teach_fruit_due, teach_take_due } from './teach.mjs';
import { cold_due, cold_reach } from './cold.mjs';
import { game_here } from '../state/game.mjs';
import { game_knoll_read } from '../state/landmark-gift.mjs';
import { MSG_SWEEP_SAYS } from '../data/codes.mjs';
import { target_place } from '../state/map-target.mjs';
import { knoll_top } from './call-next.mjs';
import { known_sighting_today, known_sighting_kind } from '../state/map-known.mjs';
import {
  CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, CHECK_DIG_POD, CHECK_TAKE_HER, CHECK_SWAP, CHECK_OFFER, CHECK_KEEP,
  CHECK_KEEP_TO, CHECK_OFFER_HOLD, CHECK_BRING_FRUIT, CHECK_HER_NAME, CHECK_READ_MARK, CHECK_READ_PRINTS, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW,
  CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE, GOAL_FIND, GOAL_FEED, GOAL_FED, GOAL_POD, GOAL_HOME, GOAL_TARGET, GOAL_LAST,
  GOAL_FRUIT, LAST_NO_WAY,
} from '../data/codes.mjs';
import { MSG_NONE, MSG_TAKE_ASK, MSG_CASSETTE_CARD, MSG_TEACH_FRUIT, MSG_TEACH_GO, MSG_TEACH_END, MSG_TEACH_STONE,
  MSG_TEACH_STRIKE, MSG_TEACH_WARM, MSG_TEACH_COLD } from '../data/codes.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { cheb } from './cheb.mjs';
import { TILE_KEY } from '../data/creatures.mjs';
import { prints_tile, prints_marks } from './prints.mjs';
import { PRINT_MAX } from '../data/prints.mjs';
import { takemarks_new, takemarks_fill } from './takemarks.mjs';
import { finds_action, finds_front, finds_way_of } from './finds.mjs';
import { bed_kept, bed_near, bed_way, bed_far_fill } from './bed.mjs';
import { check_label_slot } from './check-her.mjs';
import { idle_way } from './idle.mjs';
import { idle_way_of, way_to_cell } from './idle-way.mjs';
import { fed_keeps, follow_fed, follow_best, follow_pod_of, follow_told_tile, follow_tell_away, follow_heard_tile } from './follow.mjs';
import { follow_any_kind, follow_named_near } from './follow.mjs';
import { map_way_next } from '../state/map-way.mjs';
import { feed_sees } from './feed.mjs';
import { MAP_CELLS, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { PARTNER_HEEL } from '../data/partner.mjs';
import { marks_check_a } from './marks.mjs';
import { stones_check_a } from './stones.mjs';
import { day_level } from './day.mjs';
import { left_new, left_fill, left_feed_fruit, left_way_round, left_hold_fruit, left_stone_line, way_to } from './left.mjs';
import { sweep_find, sweep_find_new, SWEEP_NONE, SWEEP_POD, SWEEP_WARMTH } from '../state/sweep-find.mjs';
import { front_new, front_find } from './front.mjs';
import { conditions_new } from './conditions.mjs';
import { GAP_NONE } from '../data/weather.mjs';
import { day_part, day_is_light } from '../state/night.mjs';

const scan = left_new();
// The teaching line takes the message box only when no other line holds it (it needs out.her, so it is filled after her).
function teach_fill(out, game, lv, world) {
  sweep_arrival_fill(out, game, lv);   // before the teaching line: that one comes back at the next press
  if (out.msg_kind !== MSG_NONE) return;
  if (teach_fruit_due(game, out.her) === 1) {
    out.msg_kind = MSG_TEACH_FRUIT;
    out.msg_a = out.her;
    return;
  }
  out.msg_kind = teach_take_due(game, lv);
  // the cold stones' line comes last: a creature's, a block's, the arrival's or the stone's own line is worth more at that moment
  if (out.msg_kind === MSG_NONE && cold_due(game, world) === 1) {
    out.msg_kind = MSG_TEACH_COLD;
    out.msg_a = cold_reach(game, world) === 1 ? 0 : 1;   // 1: no stone he can walk to gives, the line stops after its first half
  }
}

const COLD_OUT = { msg_kind: MSG_NONE, msg_a: 0, msg_b: 0, her: -1 };

// A press begins: when the box shows the cold stones' line now (nothing else holds it), it is said for this expedition.
function status_cold_shows(game, lv, world) {
  if (cold_due(game, world) === 0 || game.night.confirm >= 0 || game.cassette.card >= 0) return 0;
  COLD_OUT.msg_kind = game.msg_kind;
  COLD_OUT.her = her_screen(game, lv);
  teach_fill(COLD_OUT, game, lv, world);
  return COLD_OUT.msg_kind === MSG_TEACH_COLD ? 1 : 0;
}

export function status_cold_spend(game, lv, world) {
  if (status_cold_shows(game, lv, world) === 1) game.cold_exp = game.exp_n;
}

// Is the line in the message box a standing one (a first-walk teaching line, the sweep's arrival line)? No menu or map shows it.
export function status_is_teach(out) {
  const kind = out.msg_kind;
  return kind === MSG_TEACH_FRUIT || kind === MSG_TEACH_GO || kind === MSG_TEACH_END || kind === MSG_TEACH_STONE ||
    kind === MSG_TEACH_WARM || kind === MSG_TEACH_COLD || kind === MSG_TEACH_STRIKE || kind === MSG_SWEEP_SAYS ? 1 : 0;
}

// The way to where Loika `id` was last seen (the reference's targetLine): by the tiles when it was in the place he stands in, else by the
// places across and down. WAY_CLOSE is where he stands; LAST_NO_WAY when she was seen here on a tile the save does not hold.
function last_seen_way(game, lv, id) {
  const her = game.her;
  const told = follow_told_tile(game, id);
  if (told >= 0) return idle_way_of((told & 255) - game.x, (told >> 8) - game.y);
  if (game.phase !== PHASE_PLACE || her.seen_cell[id] !== game.cell) return way_to_cell(game, her.seen_cell[id]);
  const tile = her.last_tile[id];
  if (tile < 0) return LAST_NO_WAY;
  const way = idle_way_of((tile & 255) - game.x, (tile >> 8) - game.y);
  return !lv ? way : left_way_round(game, lv, tile & 255, tile >> 8, way);   // round water or a wall: the walking way's first step
}

// 1 when the line reads "her prints lead": her prints moved the lead, and he is in her own place, by day (else it reads "last seen").
function prints_lead(game, id) {
  const here = game.phase === PHASE_PLACE && game.her.seen_cell[id] === game.cell && day_is_light(game.spent);
  return Number(here && game.her.prints.has(id));
}

// Makes the goal the last-seen line when he has seen Loika `id` and she is not in sight now: 1, else 0 and the goal is as it was. Sets
// out.goal_way, out.goal_seen (1 for a sighting of today, 0 for an earlier day) and out.goal_kind (her kind, for her mini on the chip).
function last_seen_fill(out, game, lv, id) {
  if (game.phase !== PHASE_PLACE && game.phase !== PHASE_MAP) return 0;   // the band is on those two screens only
  if (game.her.seen_cell[id] < 0 || game.cell < 0) return 0;
  if (game.phase === PHASE_PLACE && feed_sees(game, id) === 1) return 0;
  out.goal = GOAL_LAST;
  // within hearing, in the place she was last seen in: "heard to the <side>" of where she stands now; else the side of her last tile
  // (follow.mjs: it is where she was last heard)
  const heard = game.her.seen_cell[id] === game.cell ? follow_heard_tile(game, id, lv) : -1;
  if (heard >= 0) {
    const way = idle_way_of((heard & 255) - game.x, (heard >> 8) - game.y);
    out.goal_heard = 1;
    out.goal_way = !lv ? way : left_way_round(game, lv, heard & 255, heard >> 8, way);
  } else {
    out.goal_way = last_seen_way(game, lv, id);
    out.goal_prints = prints_lead(game, id);
  }
  out.goal_seen = known_sighting_today(game, id);
  out.goal_kind = known_sighting_kind(game, id);
  return 1;
}

// The goal line (the reference's goalLine on the first walk, which lasts until a pod is home; here the line is filled on every walk, with
// no first-walk limit): the Case holds a pod, or the Loika he follows (rules/follow.mjs) is out of sight and was seen (the last-seen line)
// or wants feeding, or none is met. Sets out.goal (a GOAL_ code) and out.goal_id (her id).
// The reference's own-pod and her-pod-in-sight forms are not made.
// The side of the start as "Take her up" has its side: the map way-finder's first step, else the compass; close by in the start's own place
// (the whole place is the start: End expedition works anywhere in it).
function home_way(game) {
  if (game.cell === game.start_cell) return WAY_CLOSE;
  const next = map_way_next(game, game.cell, game.start_cell);
  return way_to_cell(game, next >= 0 ? next : game.start_cell);
}

// A pod in the Case makes the line "Bring it home", unless the Loika he follows was fed today with her pod still to take and a cradle is
// free for it: the line stays hers until then.
function home_first(game, id) {
  if (game.hold.pod_n === 0) return false;
  return !(id >= 0 && game.hold.pod_n < HOLD_PODS && fed_keeps(game, id));
}

export function goal_fill(out, game, lv = null) {
  out.goal_id = 0;
  out.goal_way = 0;
  out.goal_seen = 1;
  out.goal_heard = 0;
  out.goal_prints = 0;
  out.goal_stone = 0;
  const target = target_place(game);
  if (target >= 0 && game.cell >= 0) {
    // the target he chose on the map (a place, or the place a Loika was last seen in) comes before any other goal: its way from the place
    // he is in, by the places across and down. The band's arrow is cream for a place and for a Loika last seen today, mist for one last
    // seen on an earlier day (the reference's targetLine).
    out.goal = GOAL_TARGET;
    out.goal_id = way_to_cell(game, target);
    if (game.target_who >= 0) out.goal_seen = known_sighting_today(game, game.target_who);
    return;
  }
  const id = follow_best(game, lv);
  out.goal = home_first(game, id) ? GOAL_HOME : GOAL_FIND;
  if (out.goal === GOAL_HOME) {
    out.goal_way = home_way(game);
    return;
  }
  if (id < 0) { out.goal_any = follow_any_kind(game); if (out.goal_any === 1) out.goal_id = follow_named_near(game); return; }
  out.goal_id = id;
  // a Loika fed today stays the line's until her pod is taken, where it can say where she sleeps (her pod lies, or he is in her bed's
  // place, or the way to it is known); else the last-seen line, as it was, and never a bare "Tonight she sleeps"
  if (follow_fed(game, id)) { goal_fed_line(out, game, lv, id); return; }
  if (last_seen_fill(out, game, lv, id) === 1) return;
  out.goal = GOAL_FEED;
}

// The line of a Loika fed today. The told one whose habit plays, out of the picture: "heard to the <side>", as an unfed one's. Else
// where she sleeps, or the last-seen line when that cannot say.
function goal_fed_line(out, game, lv, id) {
  if (follow_told_tile(game, id) >= 0 && last_seen_fill(out, game, lv, id) === 1) return;
  if (goal_fed_fill(out, game, lv, id) === 0) last_seen_fill(out, game, lv, id);
  else if (out.goal === GOAL_FED && out.goal_dusk === 0 && lv && game.hold.mat[MAT_E] < CAP) {
    out.goal_stone = left_stone_line(out, game, lv, id);   // by day a stone first
  }
}

// She was fed today: until night the line says where she sleeps (the side of her bed from where he stands, or the way to her bed's place);
// once her pod lies on the ground it points at the pod: by its tile in his own place, else by the first step the map's way-finder knows
// toward its place, else by the compass to that place; in his own place the side is the first step of the walking way when water or a
// wall lies between, and so for the bed's side before night. Returns 1 when the line can say where, else 0
// (the bare line, GOAL_FED with no way).
function goal_fed_fill(out, game, lv, id) {
  out.goal = GOAL_FED;
  out.goal_way = LAST_NO_WAY;
  out.goal_dusk = day_is_light(game.spent) ? 0 : 1;   // dusk has started: until she sleeps (then GOAL_POD) the line says "At her bed now"
  if (follow_pod_of(game, id, pod_at) === 1) {
    out.goal = GOAL_POD;
    if (pod_at.cell === game.cell) {
      const pods = game_here(game).pod;
      const way = finds_way_of(pods.x[pod_at.row] - game.x, pods.y[pod_at.row] - game.y);
      // round water or a wall: the walking way's first step
      out.goal_way = !lv ? way : left_way_round(game, lv, pods.x[pod_at.row], pods.y[pod_at.row], way);
    } else {
      const next = map_way_next(game, game.cell, pod_at.cell);
      out.goal_way = way_to_cell(game, next >= 0 ? next : pod_at.cell);
    }
    return 1;
  }
  const bed = bed_kept(game, id);
  if (bed < 0) return 0;
  if (game.her.keep_cell[id] !== game.cell) return bed_far_fill(out, game, id);   // her bed lies in another place
  // within two tiles (as left.mjs way_to) the side flips as he steps: no side (WAY_CLOSE); else the compass side of the bed, or the first
  // step of the walking way when water or a wall lies between (the fed line in the box keeps the compass: bed_told)
  if (bed_near(game, id) === 1) { out.goal_way = WAY_CLOSE; return 1; }
  const way = bed_way(bed, game.x, game.y);
  out.goal_way = !lv ? way : left_way_round(game, lv, bed & 255, bed >> 8, way);
  return 1;
}
const pod_at = { cell: 0, row: 0 };
const faced = front_new();

export function status_new() {
  return {
    // the game's name numbers by creature id: status_fill points it at game.night.name_no (read only), no copy, so none is held here
    names: new Uint16Array(0),
    cassettes: cassette_new(),                              // the game's cassettes (state/cassette.mjs), read only: the looks' words
    dark: 0,                                   // 1 while the Probe is dark: the bottom line's middle starts "Probe dark" (ui/lines.mjs)
    put: 0,   // what the Case's check button is on a pod (rules/pods.mjs PUT_*), read by the Case alone
    check: 0, check_a: 0, goal: 0, goal_id: 0, goal_seen: 1,   // goal_seen: 0 for the target a Loika last seen on an earlier day
    pick_bush: 0,                              // 1 when the check button picks the bush he faces (else fruit on the ground)
    fruit_way: 0,                             // 1 while the bar names the way to fruit: a Loika met and not fed, nothing in his hand
    goal_dusk: 0,                              // 1: GOAL_FED's dusk has started (the fed line says "At her bed now")
    goal_way: 0,                               // the way to where she was last seen (GOAL_LAST), a WAY_* code or LAST_NO_WAY
    goal_heard: 0,                             // 1: the line reads "heard to the <side>" (she is within hearing)
    goal_any: 0,                               // GOAL_FIND: 1 = any creature, not a Loika (goal_id: named, else -1)
    goal_prints: 0,                            // 1: the line reads "her prints lead <side>" (the lead moved on from an empty spot)
    goal_stone: 0,                             // GOAL_FED: LEFT_CHARGE / LEFT_WARM: the line names that stone first
    goal_kind: 0,                              // her kind (GOAL_LAST), whose mini stands on the band's chip
    knoll: 0,                                  // 1 on a knoll top in the Hills: the bottom line says what Call does there
    send: 0, front: -1, left: 0, way: 0, walked: 0, carry: 0, msg_kind: 0, msg_a: 0, msg_b: 0,
    swap_n: 0, swap_row: 0, swap_who: new Int32Array(POD_MAX), swap_shell: new Uint8Array(POD_MAX),   // MSG_SWAP_ASK's rows
    tell_away: 0,                              // 1: the tell line's one is out of the picture; it says no "keep still"
    pt_kind: -1,                               // the kind of the mibi that walks with him (SP_*), -1 for none; her top-bar face
    docked: 0,                                 // 1 while docked in the middle of an expedition: no face or sheet lies over the docked card
    pt_stays: 0,                               // 1 while she waits (told to stay, or on a pod she smelled): the top bar says so
    pt_name: '',                               // her name (main-scene.mjs partner_fill_name)
    lm_name: '',                               // the landmark that paid, named in its line (main-scene.mjs goal_fill_name)
    goal_name: '',                             // the place the goal band names when it is the target (main-scene.mjs goal_fill_name)
    spent: 0, days: 0, part: 0, level: 0, exp_n: 1, edge: 0, phase: 2, cell: 0,
    near: LEFT_FRUIT,                          // the kind of the nearest thing in sight to take (pods, slab finds and fruit)
    sweep: 0, sweep_way: 0,                   // the sweep's stone or beat out of sight (SWEEP_* kind, 0 for none) and the way to it
    lcount: new Uint8Array(LEFT_KINDS),        // how many of each kind are in sight, and the way to the nearest of each
    lway: new Uint8Array(LEFT_KINDS),
    wild: -1,                                  // the named one while her kind is unidentified, else -1: "a wild Loika" (spName :1090)
    // the conditions at the bottom line's right end (rules/conditions.mjs), filled by the caller that knows the seed
    wx: conditions_new(),
    // the start map's storm words for the cell under the cursor (rules/weather.mjs weather_start_gap), GAP_NONE on every other screen; and
    // start_cold, 1 on the start map after the first expedition when the ring is on a place with no bolt (no charged, no warm stone)
    storm: GAP_NONE, start_cold: 0,
    start_signs: new Array(MAP_CELLS).fill(0),   // the start map's marks of the set-out from the cursor's place, by realm cell (SIGN_*)
    start_beyond: [-1, -1, -1, -1], start_clear: [], start_toward: -1,   // beyond N, S, W, E (LANDK_, -1 none); clear; toward (-1 none)
    far_kind: -1, far_way: 0,   // in a border place that opens into a land: its LANDK_ kind (-1 none) and the way (WAY_)
    // the reach view's bottom line: what lies in the cell he faces (map-ahead.mjs, ahead an AHEAD_ code) and whether the side to it is shut
    // (ahead_cliff is a SIDE_ code; the signs are SIGN_ bits of his own cell and the faced one; the names are the landmarks'
    // of the two cells when he has been in them, main-scene.mjs goal_fill_name)
    ahead: 0, ahead_land: 0, ahead_kind: 0, ahead_cliff: 0, ahead_cell: -1, here_signs: 0, ahead_signs: 0, here_name: '', ahead_name: '',
    // the id of the named Loika the screen names (rules/her-screen.mjs) whose name tag stands by her, else -1
    her: -1,
    // the id the name label stands over: her, or a named one of a kind with no routine (her-screen.mjs tag_screen), else -1
    tag: -1,
    wl: wild_line_new(),                       // what the bottom line says under her (rules/wild-line.mjs)
    // the tile of a slab, a pod, a slab's leftovers or a wild Loika the check button acts on: it is marked with the amber corners
    mark_x: -1, mark_y: -1,
    // the prints the place draws (rules/prints.mjs prints_marks): the tile of each and how faded it is
    paw_n: 0, paw_x: new Uint8Array(PRINT_MAX), paw_y: new Uint8Array(PRINT_MAX), paw_age: new Uint8Array(PRINT_MAX),
    // the bolts and glints the place lays over what can be taken (rules/takemarks.mjs)
    take: takemarks_new(),
  };
}

// The checks that act on the tile in front (a slab, what a slab left, a pod, a Loika, a stone's charge, a cup's dew, a strike mark, a
// cassette): that tile is marked with the amber corners, as the reference marks every action that runs (index.html :5814).
const CHECKS_MARKING_FRONT = new Set([
  CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, CHECK_DIG_POD, CHECK_TAKE_HER, CHECK_SWAP, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW,
  CHECK_READ_MARK, CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE,
]);

function check_marks_front(check) {
  return CHECKS_MARKING_FRONT.has(check) ? 1 : 0;
}

// A check about a creature: the amber corners stand on her tile (check_label_slot), and her name's label needs her id.
function check_of_creature(check) {
  return check === CHECK_KEEP || check === CHECK_KEEP_TO || check === CHECK_OFFER || check === CHECK_OFFER_HOLD ||
    check === CHECK_BRING_FRUIT || check === CHECK_HER_NAME ? 1 : 0;
}

// The clock the top bar's day strip and the start map's title read: the light spent, the day, the part of day and its level, and the
// expedition's number. Every screen has them, so the maps fill them as a place does.
export function status_clock(out, game) {
  out.spent = game.spent;
  out.days = game.days;
  out.part = day_part(game.spent);
  out.level = day_level(game.spent);
  out.exp_n = game.exp_n;
}

// The check button: its label and the number the label says. Returns the creature the label is about (read at once: the lines after ask the
// label again for other things), or -1.
function check_fill(out, game, lv, world) {
  out.check = finds_action(game, lv, world);
  const creature = check_of_creature(out.check) === 1 ? check_label_slot() : -1;   // another check leaves the slot as it last was
  out.check_a = idle_way(out.check);
  if (out.check === CHECK_READ_MARK) {   // the Data the read would add, for the label's context forms
    front_find(game, lv, faced);
    out.check_a = marks_check_a(game, lv, faced.slot);
  }
  if (out.check === CHECK_TAKE_CHARGE) {   // 1 on a stone that is only warm: its label says the Energy
    front_find(game, lv, faced);
    out.check_a = stones_check_a(lv, game, faced.slot);
  }
  return creature;
}

// The bar of what lies out of sight to the left, and the way to the nearest.
function left_bar_fill(out, game, lv) {
  out.front = finds_front(game, lv);
  out.pick_bush = Number(out.front >= 0 && lv.feat_kind[out.front] === FEAT_BUSH);
  left_fill(game, lv, scan);
  out.left = scan.bar_n;
  out.way = scan.near_way;
  out.near = scan.near_kind;
  out.lcount.set(scan.count);
  out.lway.set(scan.way);
}

// What the sweep read in the place and he cannot see yet: the nearer of a charged stone and a pod not found, and the way to it. Said only
// while it stays out of sight, with things to take or not (ui/lines.mjs middle_forms).
const SWEEP_AT = sweep_find_new();
function sweep_far(game, x, y) {
  return x < 0 ? -1 : cheb(x, y, game.x, game.y);
}
// The stone is said before the pod's beat when it is the nearer; a warm stone is the least, said only when no beat is read.
function sweep_stone_first(stone, pod, kind) {
  if (stone < 0) return false;
  if (pod < 0) return true;
  return kind !== SWEEP_WARMTH && stone <= pod;
}
function sweep_fill(out, game, lv) {
  out.sweep = SWEEP_NONE;
  out.sweep_way = WAY_CLOSE;
  if (game_here(game).walked === 1) return;
  sweep_find(game, lv, SWEEP_AT);
  const stone = sweep_far(game, SWEEP_AT.stone_x, SWEEP_AT.stone_y);
  const pod = sweep_far(game, SWEEP_AT.pod_x, SWEEP_AT.pod_y);
  if (sweep_stone_first(stone, pod, SWEEP_AT.stone_kind)) sweep_say(out, game, SWEEP_AT.stone_kind, SWEEP_AT.stone_x, SWEEP_AT.stone_y);
  else if (pod >= 0) sweep_say(out, game, SWEEP_POD, SWEEP_AT.pod_x, SWEEP_AT.pod_y);
}

// One thing of the arrival line: its kind x 16 + the way to its tile, 0 when it is not there (far < 0).
function sweep_part(game, far, kind, x, y) {
  return far < 0 ? 0 : kind * 16 + way_to(game, x, y);
}

// The arrival line: coming into a place whose sweep reading holds a charged stone or a slow beat out of sight, the box says it once, when
// nothing else holds it (press_action spends it at the next press). Both: two lines, the nearer first (a = the nearer, b = the other).
export function sweep_arrival_fill(out, game, lv) {
  if (out.msg_kind !== MSG_NONE || game.sweep_told === game.cell) return;
  sweep_find(game, lv, SWEEP_AT);
  const stone = sweep_far(game, SWEEP_AT.stone_x, SWEEP_AT.stone_y);
  const pod = sweep_far(game, SWEEP_AT.pod_x, SWEEP_AT.pod_y);
  if (stone < 0 && pod < 0) return;
  const warm_least = SWEEP_AT.stone_kind === SWEEP_WARMTH && pod >= 0;  // a warm stone is said only where no beat is read
  const stone_say = warm_least ? 0 : sweep_part(game, stone, SWEEP_AT.stone_kind, SWEEP_AT.stone_x, SWEEP_AT.stone_y);
  const pod_say = sweep_part(game, pod, SWEEP_POD, SWEEP_AT.pod_x, SWEEP_AT.pod_y);
  const stone_first = sweep_stone_first(stone, pod, SWEEP_AT.stone_kind);
  out.msg_kind = MSG_SWEEP_SAYS;
  out.msg_a = stone_first ? stone_say : pod_say;
  out.msg_b = stone_first ? pod_say : stone_say;
}

function sweep_say(out, game, kind, x, y) {
  out.sweep = kind;
  out.sweep_way = way_to(game, x, y);
}

// The tile the check button marks with the amber corners: the one in front, the creature's (its id is what the label says), or the
// print it reads; -1 for none.
function check_mark_fill(out, game, lv, creature) {
  out.mark_x = -1;
  out.mark_y = -1;
  if (check_marks_front(out.check) === 1) {
    front_find(game, lv, faced);
    cassettes_under(game, faced);   // a cassette under his feet: the corners are on his tile
    out.mark_x = faced.x;
    out.mark_y = faced.y;
  }
  if (check_of_creature(out.check) === 1 && creature >= 0) {
    const place = game_here(game);
    out.mark_x = place.cr_x[creature];
    out.mark_y = place.cr_y[creature];
    out.check_a = place.cr_id[creature];
  }
  if (out.check === CHECK_READ_PRINTS) {   // the print the check reads: the amber corners stand on its tile
    const at = prints_tile();
    out.mark_x = at % TILE_KEY;
    out.mark_y = (at / TILE_KEY) | 0;
  }
}

// A Loika met and not fed, nothing in his hand ("feed her", or "last seen" off the screen): the bar says where fruit is.
function fruit_unfed(out, game) {
  const unfed = out.goal === GOAL_FEED || (out.goal === GOAL_LAST && game.night.fed[out.goal_id] === 0);
  return unfed && game.carry === 0;
}

// The one test of the fruit line: the followed Loika met and not fed, his hand empty, by day in a place.
function fruit_line_on(out, game) {
  return fruit_unfed(out, game) && game.phase === PHASE_PLACE && day_is_light(game.spent);
}

const HOLD_OUT = status_new();

// After a press: the bush the fruit line leads to is held (left.mjs) only while the line's own test holds.
export function status_hold_fruit(game, lv) {
  goal_fill(HOLD_OUT, game, lv);
  left_hold_fruit(game, lv, fruit_line_on(HOLD_OUT, game));
}

function fruit_way_fill(out, game, lv) {
  out.fruit_way = fruit_unfed(out, game) ? left_feed_fruit(out, game, lv) : 0;   // on only when a bush was named
  // by day in a place, with no fruit in hand the top line leads to the fruit, her in the picture or not (hers again once he holds fruit)
  if (out.fruit_way === 1 && fruit_line_on(out, game)) {
    out.goal = GOAL_FRUIT;
    out.goal_way = out.way;
    out.goal_heard = 0;
    out.goal_prints = 0;
  }
}

// Her partner's kind (her face on the top bar, -1 for none) and whether she waits where she was told to stay.
function partner_fill(out, game) {
  out.pt_kind = game.partner >= 0 && game.phase === PHASE_PLACE ? game.dock.mibi_sp[game.partner] : -1;
  out.pt_stays = out.pt_kind >= 0 && game_here(game).pt_stay !== PARTNER_HEEL ? 1 : 0;
}

// 1 on a knoll top in the Hills (no world, no knoll) until he has Called from it on this visit: the bottom line says what Call does there.
// Off the knoll the visit is over, and the next one says it again.
function here_fill(out, game, world) {
  out.walked = game_here(game).walked;
  const top = world !== null && knoll_top(game, world);
  if (!top) game_knoll_read(game, -1);
  out.knoll = top && game.knoll_read !== game.cell ? 1 : 0;
}

export function status_fill(out, game, lv, world = null) {
  out.dark = game.strike.dark;
  const creature = check_fill(out, game, lv, world);
  left_bar_fill(out, game, lv);
  sweep_fill(out, game, lv);
  check_mark_fill(out, game, lv, creature);
  prints_marks(out, game, lv);
  takemarks_fill(out.take, game, lv);
  here_fill(out, game, world);
  partner_fill(out, game);
  out.carry = game.carry;
  out.names = game.night.name_no;
  out.cassettes = game.cassette;
  // the take-her-up confirm has the message box's place (the reference's chooser covers it) and asks in it
  const asking = game.night.confirm >= 0;
  const card = game.cassette.card >= 0;   // a cassette's card has the box too, with what it carries
  out.msg_kind = asking ? MSG_TAKE_ASK : card ? MSG_CASSETTE_CARD : game.msg_kind;
  out.msg_a = asking ? game_here(game).pod.loika[game.night.confirm] : card ? game.cassette.card : game.msg_a;
  out.msg_b = asking ? night_confirm_who(game) : card ? 0 : game.msg_b | nap_beat_flag(game, out.msg_kind);   // her nap's last beat
  night_swap_fill(out, game);   // no cradle free: the question has a row for each pod of the Case
  out.tell_away = follow_tell_away(game, out.msg_kind);
  status_clock(out, game);
  goal_fill(out, game, lv);
  fruit_way_fill(out, game, lv);
  const her = her_screen(game, lv);
  const at = creature_of(game, her);
  // the one place this reads `known`: spName :1090
  out.wild = at >= 0 && !dock_known_has(game.dock, game_here(game).cr_sp[at]) ? her : -1;
  out.her = her;
  out.tag = tag_screen(game, lv, her, creature);
  wild_line_fill(out.wl, game, lv, her);
  teach_fill(out, game, lv, world);
}
