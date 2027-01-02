// The check button when nothing stands in front (the reference's idleAct and nextThing, index.html f901589): "Keep still" spends one wait;
// "Face the pod", "Turn <way>" and "Way back: <way>" turn him toward a thing and spend nothing. The word names what the press does: facing
// nothing it never just says "Wait". What he turns toward, in the reference's order: the nearest pod in view while the Case holds none, the
// Call's lead (rules/idle-lead.mjs), the way back to the start when he is away from it. A turn toward what he already faces changes
// nothing, so the check button keeps still instead. Writes only through state/. "Face the stone", "Face the strike mark" and "Face the
// beat" are here (target_stone_mark, rules/idle-beat.mjs). Not here: "Keep still" when a creature near has noticed him. The rewrite's
// Loikas never notice (no ease or hearing), so a Loika in sight does not change the word, as it does not in the reference until she has.
import {
  CHECK_NONE, CHECK_STILL, CHECK_FACE_POD, CHECK_FACE_STONE, CHECK_FACE_MARK, CHECK_FACE_BEAT, CHECK_TURN, CHECK_WAY_BACK,
  CHECK_HOLE_TURF, CHECK_HOLE_ROCK, CHECK_NEEDS_TULIKO, CHECK_GO_ACROSS, CHECK_DIG_UP, CHECK_DIG_DOWN, CHECK_PUT_DOWN, CHECK_PRESS_DIM,
  MSG_PRESS_BUMP,
  MSG_BLOCK_WADE, MSG_BLOCK_SCREE,
} from '../data/codes.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { FRUIT_PLACE_MAX, GROUND_ROCK } from '../data/hold.mjs';
import { DUG_HOLE } from '../data/dug.mjs';
import { DIR_DX, DIR_DY, T_DEEP, T_WADE, T_SCREE, T_BANK, T_TRUNK } from '../data/walk.mjs';
import { game_set_facing, game_here, game_set_msg, game_press_start } from '../state/game.mjs';
import { grid_holds } from '../state/grid.mjs';
import { dug_at } from '../state/dug.mjs';
import { level_kind, level_walks, level_piece_at, level_rim } from '../state/level.mjs';
import { seen_is_seen, seen_next_door } from './seen.mjs';
import { wait_light } from './wait.mjs';
import { walk_goes, walk_press } from './walk.mjs';
import { in_view } from './wait-creatures.mjs';
import { idle_lead } from './idle-lead.mjs';
import { beat_here, beat_way } from './idle-beat.mjs';
import { first_walk } from './first-walk.mjs';
import { stones_near, stones_press_check } from './stones.mjs';
import { marks_near } from './marks.mjs';
import { partner_dig_check, partner_dig_press } from './partner-dig.mjs';
import { idle_way_of, idle_way_vx, idle_way_vy, idle_face_of } from './idle-way.mjs';
import { landmark_rest, night_or_dawn } from './keep.mjs';
import { hold_pod_room } from './hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';

const TARGET_NONE = 0;
const TARGET_POD = 1;
const TARGET_LEAD = 2;
const TARGET_FLAG = 3;
const TARGET_STONE = 4;
const TARGET_MARK = 5;
const TARGET_BEAT = 6;

// What the last check made of the tile in front, as the press that follows reads it: what he would turn toward (a tile,
// and the way for the words).
const target = { kind: TARGET_NONE, x: 0, y: 0, way: 0, hers: 0 };

// Is the pod the last check offered to face a Loika's? (rules/check-her.mjs: her pod comes before a creature in view.)
export const idle_pod_hers = () => target.hers;

// A pod at `distance` tiles that is no thing to face: none under his own feet (no way to face it); at night and dawn her pod is faced
// only from beside it, where the next press takes her (farther the button is Keep still).
function not_faced(game, loika, distance) {
  return distance === 0 || (loika !== NO_LOIKA && distance > 1 && night_or_dawn(game));
}

// The nearest pod in view (Manhattan distance; the first of the nearest in the place's list wins a tie); `hers`: only a Loika's pod.
function target_pod(game, lv, hers) {
  const pl = game_here(game);
  let best = -1;
  let best_d = 0;
  for (let i = 0; i < pl.pod.count; i++) {
    if (pl.pod.hid[i] !== 0 || !seen_is_seen(game, lv, pl.pod.x[i], pl.pod.y[i])) continue;
    if (hers === 1 && pl.pod.loika[i] === NO_LOIKA) continue;
    const distance = Math.abs(pl.pod.x[i] - game.x) + Math.abs(pl.pod.y[i] - game.y);
    if (not_faced(game, pl.pod.loika[i], distance)) continue;
    if (best < 0 || distance < best_d) { best = i; best_d = distance; }
  }
  if (best < 0) return 0;
  target.kind = TARGET_POD;
  target.hers = +(pl.pod.loika[best] !== NO_LOIKA);
  target.x = pl.pod.x[best];
  target.y = pl.pod.y[best];
  return 1;
}

const beat_tile = { x: 0, y: 0 };

// With no pod in view and none carried: on the first walk the way toward the nearest hidden pod ("Turn <way>", a way and no tile), after it
// the nearest hidden pod of this place when the place's sign is the beat ("Face the beat"): rules/idle-beat.mjs.
function target_beat(game, world) {
  if (first_walk(game) === 1) {
    const way = beat_way(game, world);
    if (way === 0) return 0;
    target.kind = TARGET_LEAD;
    target.way = way;
    target.x = game.x + 60 * idle_way_vx(way);
    target.y = game.y + 60 * idle_way_vy(way);
    return 1;
  }
  if (!beat_here(game, beat_tile)) return 0;
  target.kind = TARGET_BEAT;
  target.x = beat_tile.x;
  target.y = beat_tile.y;
  return 1;
}

const near_stone = { x: 0, y: 0, distance: 0 };
const near_mark = { x: 0, y: 0, distance: 0 };

// The nearest strike mark or stone to face (the reference's nextThing: a mark nearer than the stone, or as near, wins): the modules
// answer where they are (rules/marks.mjs, rules/stones.mjs).
function target_stone_mark(game, lv) {
  const mark = marks_near(game, lv, near_mark);
  const stone = stones_near(game, lv, near_stone);
  if (mark === 0 && stone === 0) return 0;
  const is_mark = mark !== 0 && (stone === 0 || near_mark.distance <= near_stone.distance);
  target.kind = is_mark ? TARGET_MARK : TARGET_STONE;
  target.x = is_mark ? near_mark.x : near_stone.x;
  target.y = is_mark ? near_mark.y : near_stone.y;
  return 1;
}

// With a pod in the Case: at night or dawn, with a cradle free, her pod in view is a target.
function target_pod_held(game, lv) {
  return night_or_dawn(game) && hold_pod_room(game) === 1 && target_pod(game, lv, 1);
}

// The next thing to face, in the reference's order of nextThing: a pod in view while the Case holds none (with a pod in the Case and a
// cradle free, at night or dawn only a Loika's pod: hers is takeable whatever the Case holds), then a strike mark or a stone, then the
// lead, then the start, which is where the walk began.
function target_next(game, world, lv) {
  target.kind = TARGET_NONE;
  target.way = 0;
  const held = game.hold.pod_n > 0;
  if (held ? target_pod_held(game, lv) : target_pod(game, lv, 0) || target_beat(game, world)) return;
  if (target_stone_mark(game, lv)) return;
  const lead = idle_lead(game, world, lv);
  if (lead !== 0) {
    target.kind = TARGET_LEAD;
    target.way = lead;
    target.x = game.x + 60 * idle_way_vx(lead);   // a lead has no tile: a long way off in its direction
    target.y = game.y + 60 * idle_way_vy(lead);
    return;
  }
  // away from the start: the flag is the way back (the reference's nearestSend); not at night by a found landmark (the rest)
  if (game.start_cell >= 0 && game.cell !== game.start_cell && landmark_rest(game) === 0) {
    const dx = (game.start_cell % MAP_W) - (game.cell % MAP_W);
    const dy = ((game.start_cell / MAP_W) | 0) - ((game.cell / MAP_W) | 0);
    target.kind = TARGET_FLAG;
    target.way = idle_way_of(dx, dy);
    target.x = game.x + dx;
    target.y = game.y + dy;
  }
}

// Whether the tile in front has nothing of its own to say: no stone, cup or cave piece on it (each has its own words), and not ground with
// a word of its own. A strike mark does not count: its words (rules/marks.mjs) are asked first, and a faded or read one is plain. Past the
// place's edge there is no tile: where the place next door has that tile lifted the word is the idle one (the reference's occupant says
// "out"); under the veil it is the reference's "Veiled · Call to see", or nothing where the step crosses, which is the bottom line's to say
// (not built here: the check button says nothing there, as before).
function front_plain(game, lv, x, y) {
  const grid = lv.grid;
  if (!grid_holds(grid, x, y)) return seen_next_door(game, lv, x, y);
  if (level_piece_at(lv, x, y, 0) >= 0) return 0;   // a stone, a cup or the cave's piece (marks: 0 leaves a strike mark out, see above)
  const kind = grid.tiles[y * grid.width + x];
  return kind === T_DEEP || kind === T_WADE || kind === T_SCREE || kind === T_BANK ? 0 : 1;
}

// The reference's occupant 'tile' for ground that needs a partner: mud and scree a Tuliko; and the Rupar's spade at an earth bank
// (rules/partner-dig.mjs). Where the Tuliko is at his heel, or he has stepped on the tile already, the button is "Go across" (walk_goes:
// nothing else shuts the step); else it says what lacks. Over a rim line no Tuliko helps, so the button is Keep still.
function soft_check(game, lv, fx, fy) {
  const dig = partner_dig_check(game, lv);
  if (dig !== CHECK_NONE) return dig;
  const grid = lv.grid;
  if (!grid_holds(grid, fx, fy)) return CHECK_NONE;
  const kind = level_kind(lv, fy * grid.width + fx);
  if (kind !== T_WADE && kind !== T_SCREE) return CHECK_NONE;
  // a rim line shuts the step whoever walks with him: the box says rock
  if (level_rim(lv, game.x, game.y, game.facing) === 1) return CHECK_STILL;
  return walk_goes(game, lv, game.x, game.y, game.facing) === 1 ? CHECK_GO_ACROSS : CHECK_NEEDS_TULIKO;
}

// Fruit in the hand and nothing of its own in front (the reference's patchAction, last block): open ground is "Put down the fruit";
// something that blocks and is no stone, tree or set piece the rewrite does not hold is the dimmed "Press on a stone or tree". A stone or a
// tree trunk (the reference's "Press fruit on the stone / tree") and deep water stay CHECK_NONE: those words are other steps'.
function fruit_check(game, lv, fx, fy) {
  const grid = lv.grid;
  if (!grid_holds(grid, fx, fy)) return CHECK_NONE;
  const i = fy * grid.width + fx;
  // fruit on a stone or a tree: the stones' words (rules/stones.mjs), nothing until they are filled
  const press = stones_press_check(lv, fx, fy);
  if (press !== CHECK_NONE) return press;
  if (!level_walks(lv, i)) return fruit_blocked(lv, i);
  // a place holds so many fruit on its ground (data/hold.mjs)
  if (front_plain(game, lv, fx, fy)) return game_here(game).fruit.count < FRUIT_PLACE_MAX ? CHECK_PUT_DOWN : CHECK_NONE;
  return CHECK_NONE;
}

// The word for a tile that holds the fruit back: dim where it is no stone or tree, nothing where the word is another step's.
function fruit_blocked(lv, i) {
  if (level_piece_at(lv, i % lv.grid.width, (i / lv.grid.width) | 0, 0) >= 0) return CHECK_NONE;
  const kind = level_kind(lv, i);
  if (kind === T_DEEP || kind === T_TRUNK || lv.grid.press[i] !== 0) return CHECK_NONE;
  return CHECK_PRESS_DIM;
}

// A bush with no fruit in front, fruit in the hand: it is no tree (the press mask says a tree), so the press is dimmed; a tree is the
// reference's "Press fruit on the tree" (not built).
export function idle_bare_check(lv, fx, fy) {
  const i = fy * lv.grid.width + fx;
  return lv.grid.press[i] === 0 && level_kind(lv, i) !== T_TRUNK ? CHECK_PRESS_DIM : CHECK_NONE;
}

// Whether a creature of any kind stands on the tile (fx, fy) in front, not hiding and in his sight: he faces her, so the check keeps still
// and does not turn him to another thing.
function creature_faced(game, fx, fy) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if (place.cr_x[i] === fx && place.cr_y[i] === fy && in_view(game, place, i) === 1) return 1;
  }
  return 0;
}

// What the check button is on the tile (fx, fy) in front when nothing stands there to act on (or a bush with no fruit, or a blocked tile
// with no words of its own): a CHECK_ code, CHECK_NONE where the reference's word is another step's. With fruit in the hand it is the
// fruit's ("Put down the fruit"), which is not built.
export function idle_check(game, world, lv, fx, fy) {
  const soft = soft_check(game, lv, fx, fy);
  if (soft !== CHECK_NONE) return soft;   // mud and scree say what they need, and the spade is offered, whatever is in the hand
  if (game.carry) return fruit_check(game, lv, fx, fy);
  if (hole_left(game, game.x, game.y) === 1 || hole_left(game, fx, fy) === 1) {
    return lv.ground === GROUND_ROCK ? CHECK_HOLE_ROCK : CHECK_HOLE_TURF;
  }
  if (!front_plain(game, lv, fx, fy)) return CHECK_NONE;
  // the creature he faces comes first; what lies beside him is read by turning to it
  if (creature_faced(game, fx, fy)) return CHECK_STILL;
  target_next(game, world, lv);
  if (target.kind !== TARGET_NONE && idle_face_of(game.x, game.y, target.x, target.y) !== game.facing) {
    return target_check();
  }
  return CHECK_STILL;
}

// Does a hole a Rupar left lie on tile (x, y) of this place?
const hole_left = (game, x, y) => (dug_at(game.dug, DUG_HOLE, game.cell, x, y) >= 0 ? 1 : 0);

// The check of the thing the last target_next chose to face.
function target_check() {
  if (target.kind === TARGET_POD) return CHECK_FACE_POD;
  if (target.kind === TARGET_STONE) return CHECK_FACE_STONE;
  if (target.kind === TARGET_MARK) return CHECK_FACE_MARK;
  if (target.kind === TARGET_BEAT) return CHECK_FACE_BEAT;
  return target.kind === TARGET_LEAD ? CHECK_TURN : CHECK_WAY_BACK;
}

// The way the words of the last check name (a WAY_ code), for the two checks that carry one.
export function idle_way(check) {
  return check === CHECK_TURN || check === CHECK_WAY_BACK ? target.way : 0;
}

// Keep still: one wait (rules/wait.mjs).
function idle_still(game, lv, places) {
  game_press_start(game);
  wait_light(game, lv, places);
}

// Turning to face a thing: only his facing changes; no light is spent, and the box is cleared as after any act.
function idle_face(game) {
  game_press_start(game);
  game_set_facing(game, idle_face_of(game.x, game.y, target.x, target.y));
}

// Whether `action` is one that turns him to face a thing.
export function is_face_action(action) {
  return action === CHECK_FACE_POD || action === CHECK_FACE_STONE || action === CHECK_FACE_MARK || action === CHECK_FACE_BEAT ||
    action === CHECK_TURN || action === CHECK_WAY_BACK;
}

// Is the check button empty or idle (nothing, keeping still, or a turn)? Anything else is a real act, and stays.
export function check_is_idle(action) {
  return action === CHECK_NONE || action === CHECK_STILL || is_face_action(action) ? 1 : 0;
}

// The check button pressed with `action` (finds_action's answer): returns 1 when one of these acts was it.
export function idle_confirm(game, lv, action, places = null) {
  if (action === CHECK_STILL) idle_still(game, lv, places);
  else if (is_face_action(action)) idle_face(game);
  else if (action === CHECK_GO_ACROSS) walk_press(game, lv, game.facing);   // the same one step as the arrow
  else if (action === CHECK_DIG_UP || action === CHECK_DIG_DOWN) partner_dig_press(game, lv, places);
  else if (action === CHECK_NEEDS_TULIKO) idle_soft_say(game, lv);
  else if (action === CHECK_PRESS_DIM) idle_press_bump(game);
  else if (action === CHECK_HOLE_TURF || action === CHECK_HOLE_ROCK) game_press_start(game);   // the label's words; nothing is spent
  else return 0;
  return 1;
}

// The dimmed press: the line says what the fruit wants, nothing is spent and the fruit stays in the hand.
function idle_press_bump(game) {
  game_press_start(game);
  game_set_msg(game, MSG_PRESS_BUMP, 0, 0);
}

// The check button on mud or scree says why the step is refused (the reference's softBump); no light is spent.
function idle_soft_say(game, lv) {
  const kind = level_kind(lv, (game.y + DIR_DY[game.facing]) * lv.grid.width + game.x + DIR_DX[game.facing]);
  game_press_start(game);
  game_set_msg(game, kind === T_WADE ? MSG_BLOCK_WADE : MSG_BLOCK_SCREE, 0, 0);
}
