// The check button when nothing stands in front (the reference's idleAct and nextThing, index.html f901589): "Keep still" spends one wait; "Face the pod", "Turn <way>" and "Way back: <way>" turn him toward a thing
// and spend nothing. The word names what the press does: facing nothing it never just says "Wait". What he turns toward, in the reference's order: the nearest pod in view while the Case holds none, the Call's lead
// (rules/idle-lead.mjs), the way back to the start when he is away from it. A turn toward what he already faces changes nothing, so the check button keeps still instead.
// Writes only through state/. Not here, waiting for their things: "Face the stone" (a stone the storm charged), "Face the strike mark" and "Face the beat" with the first walk's "Turn" toward a buried pod;
// "Keep still" when a creature near has noticed him (her ease and hearing); and with a wild Loika in sight the check button says nothing, as it did, until her own "Keep still" (a hold) is built.
import {
  CHECK_NONE, CHECK_STILL, CHECK_FACE_POD, CHECK_TURN, CHECK_WAY_BACK, MSG_NOTHING_MOVING,
} from '../data/codes.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { COST_WAIT, NOTE_PRI_QUIET } from '../data/day.mjs';
import { T_DEEP, T_WADE, T_SCREE, T_BANK } from '../data/walk.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_facing, game_note_add, game_here } from '../state/game.mjs';
import { day_spend } from './day.mjs';
import { seen_is_seen, seen_next_door } from './seen.mjs';
import { feed_in_sight } from './feed.mjs';
import { idle_lead } from './idle-lead.mjs';
import { idle_way_of, idle_way_vx, idle_way_vy, idle_face_of } from './idle-way.mjs';

const TARGET_NONE = 0;
const TARGET_POD = 1;
const TARGET_LEAD = 2;
const TARGET_FLAG = 3;

// What the last check made of the tile in front, as the press that follows reads it: what he would turn toward (a tile, and the way for the words).
const target = { kind: TARGET_NONE, x: 0, y: 0, way: 0 };

// The nearest pod in view (Manhattan distance; the first of the nearest in the place's list wins a tie).
function target_pod(g, lv) {
  const pl = game_here(g);
  let best = -1;
  let best_d = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (!seen_is_seen(g, lv, pl.pod.x[i], pl.pod.y[i])) continue;
    const d = Math.abs(pl.pod.x[i] - g.x) + Math.abs(pl.pod.y[i] - g.y);
    if (best < 0 || d < best_d) { best = i; best_d = d; }
  }
  if (best < 0) return 0;
  target.kind = TARGET_POD;
  target.x = pl.pod.x[best];
  target.y = pl.pod.y[best];
  return 1;
}

// The next thing to face, in the reference's order of nextThing: a pod in view while the Case holds none, then the lead, then the start.
function target_next(g, w, lv) {
  target.kind = TARGET_NONE;
  target.way = 0;
  if (g.hold.pod_n === 0 && target_pod(g, lv)) return;
  const lead = idle_lead(g, w, lv);
  if (lead !== 0) {
    target.kind = TARGET_LEAD;
    target.way = lead;
    target.x = g.x + 60 * idle_way_vx(lead);   // a lead has no tile: a long way off in its direction
    target.y = g.y + 60 * idle_way_vy(lead);
    return;
  }
  if (g.start_cell >= 0 && g.cell !== g.start_cell) {   // away from the start: the flag is the way back (the reference's nearestSend)
    const dx = (g.start_cell % MAP_W) - (g.cell % MAP_W);
    const dy = ((g.start_cell / MAP_W) | 0) - ((g.cell / MAP_W) | 0);
    target.kind = TARGET_FLAG;
    target.way = idle_way_of(dx, dy);
    target.x = g.x + dx;
    target.y = g.y + dy;
  }
}

// Whether the tile in front has nothing of its own to say: no set piece the rewrite does not hold yet (a stone, a cup, a mark: each has its own words), and not ground with a word of its own. Past the place's
// edge there is no tile: where the place next door has that tile lifted the word is the idle one (the reference's occupant says "out"); under the veil it is the reference's "Veiled · Call to see", or nothing
// where the step crosses, which is the bottom line's to say (not built here: the check button says nothing there, as before).
function front_plain(g, lv, x, y) {
  const grid = lv.grid;
  if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) return seen_next_door(g, lv, x, y);
  for (let i = 0; i < grid.feats.length; i++) {
    if (grid.feats[i].x === x && grid.feats[i].y === y && grid.feats[i].kind !== 'b' && grid.feats[i].kind !== 's') return 0;
  }
  const t = grid.tiles[y * grid.w + x];
  return t === T_DEEP || t === T_WADE || t === T_SCREE || t === T_BANK ? 0 : 1;
}

// A wild Loika stands in his sight: the reference's check button is then hers ("Keep still" as a hold on her), which is a later step's.
function loika_in_sight(g, lv) {
  const pl = game_here(g);
  for (let i = 0; i < pl.cr_n; i++) {
    if (feed_in_sight(g, pl.cr_x[i], pl.cr_y[i]) && seen_is_seen(g, lv, pl.cr_x[i], pl.cr_y[i])) return 1;
  }
  return 0;
}

// What the check button is on the tile (fx, fy) in front when nothing stands there to act on (or a bush with no fruit, or a blocked tile with no words of its own): a CHECK_ code, CHECK_NONE where the
// reference's word is another step's. With fruit in the hand it is the fruit's ("Put down the fruit"), which is not built.
export function idle_check(g, w, lv, fx, fy) {
  if (g.carry || !front_plain(g, lv, fx, fy)) return CHECK_NONE;
  target_next(g, w, lv);
  if (target.kind !== TARGET_NONE && idle_face_of(g.x, g.y, target.x, target.y) !== g.facing) {
    if (target.kind === TARGET_POD) return CHECK_FACE_POD;
    return target.kind === TARGET_LEAD ? CHECK_TURN : CHECK_WAY_BACK;
  }
  return loika_in_sight(g, lv) ? CHECK_NONE : CHECK_STILL;
}

// The way the words of the last check name (a WAY_ code), for the two checks that carry one.
export function idle_way(check) {
  return check === CHECK_TURN || check === CHECK_WAY_BACK ? target.way : 0;
}

// Keep still: one wait. The clock moves one and the world turns as it does on any action; when nothing the press made, the day said or an earlier press left waiting is to be said, it says nothing is moving.
function idle_still(g, lv) {
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  day_spend(g, lv, COST_WAIT);
  if (g.note_n === 0) game_note_add(g, MSG_NOTHING_MOVING, 0, 0, NOTE_PRI_QUIET, 0);   // notes that waited from the press before count: they are said first
}

// Turning to face a thing: only his facing changes; no light is spent, and the box is cleared as after any act.
function idle_face(g) {
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_facing(g, idle_face_of(g.x, g.y, target.x, target.y));
}

// The check button pressed with `action` (finds_action's answer): returns 1 when one of these acts was it.
export function idle_confirm(g, lv, action) {
  if (action === CHECK_STILL) idle_still(g, lv);
  else if (action === CHECK_FACE_POD || action === CHECK_TURN || action === CHECK_WAY_BACK) idle_face(g);
  else return 0;
  return 1;
}
