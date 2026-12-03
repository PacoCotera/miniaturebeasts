// The check button when nothing stands in front (the reference's idleAct and nextThing, index.html f901589): "Keep still" spends one wait;
// "Face the pod", "Turn <way>" and "Way back: <way>" turn him toward a thing and spend nothing. The word names what the press does: facing
// nothing it never just says "Wait". What he turns toward, in the reference's order: the nearest pod in view while the Case holds none, the
// Call's lead (rules/idle-lead.mjs), the way back to the start when he is away from it. A turn toward what he already faces changes
// nothing, so the check button keeps still instead. Writes only through state/. "Face the stone", "Face the strike mark" and "Face the
// beat" are here (target_stone_mark, rules/idle-beat.mjs). Not here: "Keep still" when a creature near has noticed him. The rewrite's
// Loikas never notice (no ease or hearing), so a Loika in sight does not change the word, as it does not in the reference until she has.
import {
  CHECK_NONE, CHECK_STILL, CHECK_FACE_POD, CHECK_FACE_STONE, CHECK_FACE_MARK, CHECK_FACE_BEAT, CHECK_TURN, CHECK_WAY_BACK,
  CHECK_NEEDS_RAMBLER, CHECK_NEEDS_DIGGER, CHECK_PUT_DOWN, CHECK_PRESS_DIM, MSG_PRESS_BUMP, MSG_NOTHING_MOVING, MSG_WAIT_WORDS,
  MSG_BLOCK_WADE, MSG_BLOCK_SCREE, MSG_BLOCK_BANK,
} from '../data/codes.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { FRUIT_PLACE_MAX } from '../data/hold.mjs';
import { COST_WAIT, NOTE_PRI_QUIET } from '../data/day.mjs';
import { DIR_DX, DIR_DY, T_DEEP, T_WADE, T_SCREE, T_BANK, T_TRUNK } from '../data/walk.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_facing, game_note_add, game_here, game_set_msg,
} from '../state/game.mjs';
import { level_kind, level_walks, level_piece_at } from '../state/level.mjs';
import { day_spend } from './day.mjs';
import { seen_is_seen, seen_next_door } from './seen.mjs';
import { wait_words_before, wait_words_diff, wait_words_pack } from './wait-words.mjs';
import { idle_lead } from './idle-lead.mjs';
import { beat_here, beat_way } from './idle-beat.mjs';
import { first_walk } from './first-walk.mjs';
import { stones_near, stones_press_check } from './stones.mjs';
import { marks_near } from './marks.mjs';
import { idle_way_of, idle_way_vx, idle_way_vy, idle_face_of } from './idle-way.mjs';

const TARGET_NONE = 0;
const TARGET_POD = 1;
const TARGET_LEAD = 2;
const TARGET_FLAG = 3;
const TARGET_STONE = 4;
const TARGET_MARK = 5;
const TARGET_BEAT = 6;

// What the last check made of the tile in front, as the press that follows reads it: what he would turn toward (a tile, and the way
// for the words).
const target = { kind: TARGET_NONE, x: 0, y: 0, way: 0 };

// The nearest pod in view (Manhattan distance; the first of the nearest in the place's list wins a tie).
function target_pod(g, lv) {
  const pl = game_here(g);
  let best = -1;
  let best_d = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] !== 0 || !seen_is_seen(g, lv, pl.pod.x[i], pl.pod.y[i])) continue;
    const d = Math.abs(pl.pod.x[i] - g.x) + Math.abs(pl.pod.y[i] - g.y);
    if (best < 0 || d < best_d) { best = i; best_d = d; }
  }
  if (best < 0) return 0;
  target.kind = TARGET_POD;
  target.x = pl.pod.x[best];
  target.y = pl.pod.y[best];
  return 1;
}

const beat_tile = { x: 0, y: 0 };

// With no pod in view and none carried: on the first walk the way toward the nearest hidden pod ("Turn <way>", a way and no tile), after it
// the nearest hidden pod of this place when the place's sign is the beat ("Face the beat"): rules/idle-beat.mjs.
function target_beat(g, w) {
  if (first_walk(g) === 1) {
    const way = beat_way(g, w);
    if (way === 0) return 0;
    target.kind = TARGET_LEAD;
    target.way = way;
    target.x = g.x + 60 * idle_way_vx(way);
    target.y = g.y + 60 * idle_way_vy(way);
    return 1;
  }
  if (!beat_here(g, beat_tile)) return 0;
  target.kind = TARGET_BEAT;
  target.x = beat_tile.x;
  target.y = beat_tile.y;
  return 1;
}

const near_stone = { x: 0, y: 0, d: 0 };
const near_mark = { x: 0, y: 0, d: 0 };

// The nearest strike mark or stone to face (the reference's nextThing: a mark nearer than the stone, or as near, wins): the modules answer
// where they are (rules/marks.mjs, rules/stones.mjs).
function target_stone_mark(g, lv) {
  const mark = marks_near(g, lv, near_mark);
  const stone = stones_near(g, lv, near_stone);
  if (mark === 0 && stone === 0) return 0;
  const is_mark = mark !== 0 && (stone === 0 || near_mark.d <= near_stone.d);
  target.kind = is_mark ? TARGET_MARK : TARGET_STONE;
  target.x = is_mark ? near_mark.x : near_stone.x;
  target.y = is_mark ? near_mark.y : near_stone.y;
  return 1;
}

// The next thing to face, in the reference's order of nextThing: a pod in view while the Case holds none, then a strike mark or a stone,
// then the lead, then the start.
function target_next(g, w, lv) {
  target.kind = TARGET_NONE;
  target.way = 0;
  if (g.hold.pod_n === 0 && (target_pod(g, lv) || target_beat(g, w))) return;
  if (target_stone_mark(g, lv)) return;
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

// Whether the tile in front has nothing of its own to say: no stone, cup or cave piece on it (each has its own words), and not ground with
// a word of its own. A strike mark does not count: its words (rules/marks.mjs) are asked first, and a faded or read one is plain. Past the
// place's edge there is no tile: where the place next door has that tile lifted the word is the idle one (the reference's occupant says
// "out"); under the veil it is the reference's "Veiled · Call to see", or nothing where the step crosses, which is the bottom line's to say
// (not built here: the check button says nothing there, as before).
function front_plain(g, lv, x, y) {
  const grid = lv.grid;
  if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) return seen_next_door(g, lv, x, y);
  if (level_piece_at(lv, x, y, 0) >= 0) return 0;   // a stone, a cup or the cave's piece (marks: 0 leaves a strike mark out, see above)
  const t = grid.tiles[y * grid.w + x];
  return t === T_DEEP || t === T_WADE || t === T_SCREE || t === T_BANK ? 0 : 1;
}

// The reference's occupant 'tile' for ground that needs a partner: mud and scree a rambler, an earth bank a digger. No partner walks along
// in the rewrite (left out, docs/differences.md), so each says what it lacks.
function soft_check(lv, fx, fy) {
  const grid = lv.grid;
  if (fx < 0 || fy < 0 || fx >= grid.w || fy >= grid.h) return CHECK_NONE;
  const t = level_kind(lv, fy * grid.w + fx);
  if (t === T_WADE || t === T_SCREE) return CHECK_NEEDS_RAMBLER;
  return t === T_BANK ? CHECK_NEEDS_DIGGER : CHECK_NONE;
}

// Fruit in the hand and nothing of its own in front (the reference's patchAction, last block): open ground is "Put down the fruit";
// something that blocks and is no stone, tree or set piece the rewrite does not hold is the dimmed "Press on a stone or tree". A stone or a
// tree trunk (the reference's "Press fruit on the stone / tree") and deep water stay CHECK_NONE: those words are other steps'.
function fruit_check(g, lv, fx, fy) {
  const grid = lv.grid;
  if (fx < 0 || fy < 0 || fx >= grid.w || fy >= grid.h) return CHECK_NONE;
  const i = fy * grid.w + fx;
  // fruit on a stone or a tree: the stones' words (rules/stones.mjs), nothing until they are filled
  const press = stones_press_check(lv, fx, fy);
  if (press !== CHECK_NONE) return press;
  if (!level_walks(lv, i)) return fruit_blocked(lv, i);
  // a place holds so many fruit on its ground (data/hold.mjs)
  if (front_plain(g, lv, fx, fy)) return game_here(g).fruit.n < FRUIT_PLACE_MAX ? CHECK_PUT_DOWN : CHECK_NONE;
  return CHECK_NONE;
}

// The word for a tile that holds the fruit back: dim where it is no stone or tree, nothing where the word is another step's.
function fruit_blocked(lv, i) {
  if (level_piece_at(lv, i % lv.grid.w, (i / lv.grid.w) | 0, 0) >= 0) return CHECK_NONE;
  const kind = level_kind(lv, i);
  if (kind === T_DEEP || kind === T_TRUNK || lv.grid.press[i] !== 0) return CHECK_NONE;
  return CHECK_PRESS_DIM;
}

// A bush with no fruit in front, fruit in the hand: it is no tree (the press mask says a tree), so the press is dimmed; a tree is the
// reference's "Press fruit on the tree" (not built).
export function idle_bare_check(lv, fx, fy) {
  const i = fy * lv.grid.w + fx;
  return lv.grid.press[i] === 0 && level_kind(lv, i) !== T_TRUNK ? CHECK_PRESS_DIM : CHECK_NONE;
}

// What the check button is on the tile (fx, fy) in front when nothing stands there to act on (or a bush with no fruit, or a blocked tile
// with no words of its own): a CHECK_ code, CHECK_NONE where the reference's word is another step's. With fruit in the hand it is the
// fruit's ("Put down the fruit"), which is not built.
export function idle_check(g, w, lv, fx, fy) {
  const soft = soft_check(lv, fx, fy);
  if (soft !== CHECK_NONE) return soft;   // mud, scree and a bank say what they need whatever is in the hand
  if (g.carry) return fruit_check(g, lv, fx, fy);
  if (!front_plain(g, lv, fx, fy)) return CHECK_NONE;
  target_next(g, w, lv);
  if (target.kind !== TARGET_NONE && idle_face_of(g.x, g.y, target.x, target.y) !== g.facing) {
    return target_check();
  }
  return CHECK_STILL;
}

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

// Keep still: one wait. The clock moves one and the world turns as it does on any action; when nothing the press made, the day said or an
// earlier press left waiting is to be said, it says nothing is moving.
function idle_still(g, lv) {
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  wait_words_before(g);
  day_spend(g, lv, COST_WAIT);
  // what changed is said whatever else waits
  if (wait_words_diff(g) > 0) game_note_add(g, MSG_WAIT_WORDS, wait_words_pack(0), wait_words_pack(1), NOTE_PRI_QUIET, 0);
  // notes that waited from the press before count: they are said first
  else if (g.note_n === 0) game_note_add(g, MSG_NOTHING_MOVING, 0, 0, NOTE_PRI_QUIET, 0);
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
  else if (
    action === CHECK_FACE_POD || action === CHECK_FACE_STONE || action === CHECK_FACE_MARK || action === CHECK_FACE_BEAT ||
      action === CHECK_TURN || action === CHECK_WAY_BACK
  )
    idle_face(g);
  else if (action === CHECK_NEEDS_RAMBLER || action === CHECK_NEEDS_DIGGER) idle_soft_say(g, lv);
  else if (action === CHECK_PRESS_DIM) idle_press_bump(g);
  else return 0;
  return 1;
}

// The dimmed press: the line says what the fruit wants, nothing is spent and the fruit stays in the hand.
function idle_press_bump(g) {
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_msg(g, MSG_PRESS_BUMP, 0, 0);
}

// The check button on mud, scree or a bank says why the step is refused (the reference's softBump); no light is spent.
function idle_soft_say(g, lv) {
  const t = level_kind(lv, (g.y + DIR_DY[g.facing]) * lv.grid.w + g.x + DIR_DX[g.facing]);
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_msg(g, t === T_WADE ? MSG_BLOCK_WADE : t === T_SCREE ? MSG_BLOCK_SCREE : MSG_BLOCK_BANK, 0, 0);
}
