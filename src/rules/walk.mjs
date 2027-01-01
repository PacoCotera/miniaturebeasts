// The walking rule: one press of a direction. The state and the level in; the pawn moved or the refusal named, through state/, and events
// out. The order of the checks is the reference's patchStepRun: the place's edge (a rim line there first), a range line, a rim line, then
// what is on the tile (its kind, then a bush). What it reads is the baked grid: the tile kind of each tile (grid.tiles), the kinds that
// block (the reference's T_BLOCK) and the rim steps (grid.rim, one bit a direction), and the bushes of the level. A step that lands
// lifts the veil round the explorer; a refusal says why in the message box.
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_DX, DIR_DY, DIR_COUNT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED,
  T_WATER, T_ROCK, T_TRUNK, T_DEEP, T_WADE, T_SCREE, PRESS_STONE, PRESS_TREE,
} from '../data/walk.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, EV_MOVED, EV_REFUSED, MSG_BLOCK_WATER, MSG_BLOCK_TREE, MSG_BLOCK_STONE, MSG_BLOCK_ROCK,
  MSG_BLOCK_THING, MSG_BLOCK_VEILED, MSG_BLOCK_LOIKA, MSG_BLOCK_CREATURE, MSG_BLOCK_SLAB, MSG_BLOCK_POD, MSG_BLOCK_WADE,
  MSG_BLOCK_SCREE,
  MSG_POD_SHUT, MSG_CASE_FULL, CHECK_NONE, CHECK_TAKE_CHARGE,
} from '../data/codes.mjs';
import {
  game_step_to, game_trod_put, game_set_facing, game_set_why, game_emit, game_set_msg, game_msg_clear, game_here, game_press_start,
} from '../state/game.mjs';
import { COST_STEP, PART_MORNING, PART_NIGHT } from '../data/day.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { day_part } from '../state/night.mjs';
import { level_kind } from '../state/level.mjs';
import { walk_check } from '../state/edge.mjs';
import { soft_ask } from '../state/soft.mjs';
import { day_spend } from './day.mjs';
import { hold_pods_full, podw_who } from '../state/hold.mjs';
import { teach_stone_line } from './teach.mjs';
import { stand_loika_out, stand_out_kind } from './stand.mjs';
import { SP_LOIKA } from '../data/species.mjs';
import { diet_code } from './diet.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { seen_walk_lift, seen_check_walked, seen_is_seen } from './seen.mjs';
import { front_new, front_at, front_stops, FRONT_SLAB, FRONT_POD, FRONT_FRUIT, FRONT_STONE } from './front.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { partner_follow } from './partner.mjs';
import { partner_dig_back, partner_dig_check } from './partner-dig.mjs';
import { partner_nose_step } from './partner-nose.mjs';
import { moment_nap_wake_at } from './moment.mjs';
import { stones_check } from './stones.mjs';

const front = front_new();

// The words for a tile that blocks by its kind alone (water, a wade, scree), or -1 for a kind that says more.
function kind_block_message(kind) {
  if (kind === T_WATER || kind === T_DEEP) return MSG_BLOCK_WATER;
  if (kind === T_WADE) return MSG_BLOCK_WADE;
  if (kind === T_SCREE) return MSG_BLOCK_SCREE;
  return -1;
}

// The words for the ground itself: its kind, then a tree, a pressed stone, else rock.
function ground_message(lv, tile) {
  const kind = level_kind(lv, tile);
  const by_kind = kind_block_message(kind);
  if (by_kind >= 0) return by_kind;
  if (kind === T_TRUNK || lv.grid.press[tile] === PRESS_TREE) return MSG_BLOCK_TREE;
  return kind === T_ROCK && lv.grid.press[tile] === PRESS_STONE && !lv.grid.steep[tile] ? MSG_BLOCK_STONE : MSG_BLOCK_ROCK;
}

// The Loika asleep in the pod in `front`, while her pod stays shut (the night and the dawn after it, till the start of morning:
// rules/night.mjs night_wake); else NO_LOIKA.
function pod_shut_id(game) {
  const part = day_part(game.spent);
  return part === PART_NIGHT || part < PART_MORNING ? game_here(game).pod.loika[front.slot] : NO_LOIKA;
}

// The words for a step into a pod: the case is full (a pod no cradle can take, hers or a plain one), her pod stays shut, or a pod is there.
function pod_block_message(game) {
  if (hold_pods_full(game.hold) === 1) return MSG_CASE_FULL;
  return pod_shut_id(game) === NO_LOIKA ? MSG_BLOCK_POD : MSG_POD_SHUT;
}

// The words for a refused step onto (tx, ty), the reference's patchStepRun and blockWords: a thing under the veil is not named; a bush is
// "In the way"; a tile by its kind.
function block_message(game, lv, tx, ty) {
  const kind = stand_out_kind(game, tx, ty);   // a wild creature there, seen or not
  if (kind >= 0) return kind === SP_LOIKA ? MSG_BLOCK_LOIKA : MSG_BLOCK_CREATURE;
  front_at(game, lv, tx, ty, front);
  const seen = seen_is_seen(game, lv, tx, ty);
  if (front_stops(front.kind)) {
    if (!seen) return MSG_BLOCK_VEILED;
    if (front.kind === FRONT_SLAB) return MSG_BLOCK_SLAB;
    return front.kind === FRONT_POD ? pod_block_message(game) : MSG_BLOCK_THING;
  }
  if (front.kind === FRONT_STONE) return seen ? MSG_BLOCK_STONE : MSG_BLOCK_VEILED;   // the reference's blockWords for a stone feat
  return ground_message(lv, ty * lv.grid.width + tx);
}

// The explorer arrives in the place, or has taken a step in it: the tile he stands on is trodden and the veil lifts round him.
export function walk_arrive(game, lv) {
  game_trod_put(game, game.slot, game.x, game.y);
  seen_walk_lift(game, lv, game.x, game.y);
  seen_check_walked(game, lv);
}

// The direction a press of an arrow action walks, or -1 for any other action.
export function walk_dir_of(action) {
  if (action === ACT_UP) return DIR_UP;
  if (action === ACT_DOWN) return DIR_DOWN;
  if (action === ACT_LEFT) return DIR_LEFT;
  if (action === ACT_RIGHT) return DIR_RIGHT;
  return -1;
}

// What stands on the tile ahead and is not baked in the level (a wild Loika, a pushed slab, a pod, what a slab left): whether
// it stops the step. A stone stops it, charged or not (the reference steps over cups and marks only); a fruit is stepped
// over, except in a cave (stepsOver).
function thing_stops(game, lv, tx, ty) {
  if (stand_loika_out(game, tx, ty)) return 1;
  front_at(game, lv, tx, ty, front);
  if (front.kind === FRONT_STONE) return 1;
  return front_stops(front.kind) && !(front.kind === FRONT_FRUIT && lv.ground !== GROUND_CAVE) ? 1 : 0;
}

// What the refusal's words name: her id in a shut pod, the kind of a creature in the way (its diet words ride in b once the kind is known).
function msg_names(game, msg, tx, ty) {
  if (msg === MSG_POD_SHUT) return pod_shut_id(game);
  if (msg === MSG_CASE_FULL) return game_here(game).pod.loika[front.slot];
  return msg === MSG_BLOCK_CREATURE || msg === MSG_BLOCK_LOIKA ? stand_out_kind(game, tx, ty) : 0;
}

// The refusal's words with what they name; a creature's kind (a Loika's too) carries its diet code in b (none while the kind is not known),
// a pod no cradle can take carries who she is (podw_who).
function refused_say(game, msg, named) {
  const creature = msg === MSG_BLOCK_CREATURE || msg === MSG_BLOCK_LOIKA;
  const full = msg === MSG_CASE_FULL ? podw_who(game_here(game).pod, front.slot) : 0;
  game_set_msg(game, msg, named, creature ? diet_code(dock_known_has(game.dock, named), named, 0) : full);
}

// A step that is refused: the event, and the words for what stopped it (a rim line says rock).
function walk_refused(game, lv, why, dir) {
  game_emit(game, EV_REFUSED, why, dir);
  if (why === WHY_BLOCKED) {
    // a press into the tile of a napping creature wakes her: her wake line, not the block's
    if (moment_nap_wake_at(game, game.x + DIR_DX[dir], game.y + DIR_DY[dir]) === 1) return;
    const msg = block_message(game, lv, game.x + DIR_DX[dir], game.y + DIR_DY[dir]);
    // an earth bank his Rupar can dig is not "steep rock · no way over": the check button's words say what can be done
    if (msg === MSG_BLOCK_ROCK && partner_dig_check(game, lv) !== CHECK_NONE) { game_msg_clear(game); return; }
    // a stone that gives Energy now (warm or charged: the foot's own test) is not "in the way": the box says what it says facing it
    const gives = msg === MSG_BLOCK_STONE && front.kind === FRONT_STONE && stones_check(game, lv, front.slot) === CHECK_TAKE_CHARGE;
    if (gives) { game_set_msg(game, teach_stone_line(game, lv), 0, 0); return; }
    refused_say(game, msg, msg_names(game, msg, game.x + DIR_DX[dir], game.y + DIR_DY[dir]));
  } else if (why === WHY_RIM) {
    if (partner_dig_check(game, lv) !== CHECK_NONE) { game_msg_clear(game); return; }
    game_set_msg(game, MSG_BLOCK_ROCK, 0, 0);
  }
}

// Why the step from (x, y) toward `dir` does not go (the level's walk_check, then what stands on the tile ahead), WHY_OPEN when it goes.
function walk_why(game, lv, x, y, dir) {
  const why = walk_check(lv, x, y, dir, soft_ask(game, game.slot));
  return why === WHY_OPEN && thing_stops(game, lv, x + DIR_DX[dir], y + DIR_DY[dir]) === 1 ? WHY_BLOCKED : why;
}

// Does the step from (x, y) toward `dir` go: 1 when the level and what stands on the tile ahead let him through. The press asks it for
// his own tile; the Watching step asks it for each tile of the way (rules/watch.mjs).
export function walk_goes(game, lv, x, y, dir) {
  return walk_why(game, lv, x, y, dir) === WHY_OPEN ? 1 : 0;
}

// One press. The pawn turns to the direction either way.
export function walk_press(game, lv, dir) {
  if (dir < 0 || dir >= DIR_COUNT) return;
  game_press_start(game);
  game_set_facing(game, dir);
  const why = walk_why(game, lv, game.x, game.y, dir);
  game_set_why(game, why);
  if (why !== WHY_OPEN) {
    walk_refused(game, lv, why, dir);
    return;
  }
  partner_dig_back(game);   // the Rupar who dug a way is at his heel again
  partner_follow(game, game.x, game.y);   // her partner at his heel steps into the tile he leaves
  game_step_to(game, game.x + DIR_DX[dir], game.y + DIR_DY[dir]);
  walk_arrive(game, lv);
  game_emit(game, EV_MOVED, game.x, game.y);
  day_spend(game, lv, COST_STEP);
  partner_nose_step(game, lv);   // the Untuva at his heel smells a buried pod; one gone to a pod walks on
}
