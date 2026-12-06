// The Probe goes dark (weather, docs/weather.md): the last plate is gone, so where he stands the pods in the case fall, the
// supplies and the fruit in the hand are lost, the place gets its skull, and from then on
// what needs the Probe is refused until he is back at the flag (End is then the break's card) or the cradle mends it. The
// reference's goDark, dropPods, darkRefuse and clearSkull (index.html f901589
// :3854-3879, :2454, :1336, :8194). Writes only through state/; events out: EV_DARK, EV_DARK_REFUSED; its notes join the press's.
// dark_check    the last check of an action, after the stray's roll (rules/map.mjs, rules/press.mjs, a crossing in
// rules/expedition.mjs): no plates left and still lit goes dark.
//   dark_open     a save that opens on an expedition with no plates goes dark as it opens (rules/resume.mjs).
// dark_refused  where a press is handed to its rule (rules/press.mjs, rules/expedition.mjs): the one table (data/dark.mjs) says
// whether a dark Probe refuses it; the answer says so and spends nothing.
//   dark_arrive   a place he comes down into that holds the skull clears it.
//   dark_relight  the cradle mended the plates: a dark Probe lights again; its pods stay fallen.
import { PHASE_MAP, PHASE_PLACE, MAP_CELLS } from '../data/expedition.mjs';
import { WORLD_POD_MAX, FEAT_SLAB } from '../data/hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { NOTE_PRI_DAY, NOTE_PRI_NEW_DAY } from '../data/day.mjs';
import { DARK_REFUSES_ACT, DARK_REFUSES_CHECK } from '../data/dark.mjs';
import { EV_DARK, EV_DARK_REFUSED, MSG_NONE, MSG_DARK_GOES, MSG_DARK_REFUSE, MSG_SKULL_LIES } from '../data/codes.mjs';
import {
  game_emit, game_note_add, game_here, game_set_carry, game_set_msg, game_events_clear, game_msg_clear, game_count_press,
} from '../state/game.mjs';
import {
  hold_lose, podw_put_her, podw_set_id, podw_set_buried, podw_set_night, podw_set_out, slab_x_now, slab_y_now,
} from '../state/hold.mjs';
import { strike_dark_set, strike_cost_set, strike_skull_set, strike_skull_clear, strike_skull_at } from '../state/strike.mjs';
import { dice_draw_isii, dice_stream_new, dice_stream_below } from './dice.mjs';

// Does anything hold tile (x, y) (dropPods' `taken`): a pod lying in the place (a hidden one too, and so each pod that has fallen
// already), a set piece where it lies now (a pushed slab where it was pushed), a Loika of the place, and, in a place, himself.
function tile_taken(game, lv, x, y, on_map) {
  const pl = game_here(game);
  if (on_map === 0 && game.x === x && game.y === y) return 1;
  if (pod_or_loika_at(pl, x, y) !== 0) return 1;
  for (let feature = 0; feature < lv.feat_n; feature++) if (piece_holds(lv, pl, feature, x, y) !== 0) return 1;
  return 0;
}

function pod_or_loika_at(pl, x, y) {
  for (let i = 0; i < pl.pod.count; i++) if (pl.pod.x[i] === x && pl.pod.y[i] === y) return 1;
  for (let i = 0; i < pl.cr_n; i++) if (pl.cr_x[i] === x && pl.cr_y[i] === y) return 1;
  return 0;
}

// Does the set piece `feature` of the level's list (one held out under a line too) lie on tile (x, y)? A slab lies where it was pushed to.
function piece_holds(lv, pl, feature, x, y) {
  if (lv.feat_kind[feature] === 0 && lv.feat_held[feature] === 0) return 0;
  const slab = lv.feat_kind[feature] === FEAT_SLAB;
  const px = slab ? slab_x_now(pl.slab, feature, lv.feat_x[feature]) : lv.feat_x[feature];
  const py = slab ? slab_y_now(pl.slab, feature, lv.feat_y[feature]) : lv.feat_y[feature];
  return px === x && py === y ? 1 : 0;
}

// The free tiles: reached ground that nothing holds. With `pick` below 0 how many there are; else the pick-th in reading order, the one the
// reference splices out of its list when it is drawn.
function free_tiles(game, lv, on_map, pick) {
  const width = lv.grid.width;
  let free_count = 0;
  for (let i = 0; i < width * lv.grid.height; i++) {
    if (lv.grid.reach[i] === 0 || tile_taken(game, lv, i % width, (i / width) | 0, on_map) !== 0) continue;
    if (free_count === pick) return i;
    free_count += 1;
  }
  return pick < 0 ? free_count : -1;
}

// Each pod of the case falls on a free tile drawn from the stream of hash(seed, 'drop', expedition, actions), the drawn tile
// leaving the free ones; with none free it lies on the way-in tile. It keeps what it was, lies in sight and outlined. A place holds
// WORLD_POD_MAX pods: one that would be the next is lost with the rest of the hold. Returns how many fell.
function pods_fall(game, lv, on_map) {
  const hold = game.hold;
  const pods = game_here(game).pod;
  const width = lv.grid.width;
  const st = dice_stream_new(dice_draw_isii(game.trip.seed, 'drop', game.exp_n, game.acts));
  let fell = 0;
  for (let k = 0; k < hold.pod_n && pods.count < WORLD_POD_MAX; k++) {
    // the pods that fell already hold their tiles, so this is the list with theirs spliced out
    const free_count = free_tiles(game, lv, on_map, -1);
    const at = free_count > 0 ? free_tiles(game, lv, on_map, dice_stream_below(st, free_count)) : lv.grid.spawn_y * width + lv.grid.spawn_x;
    podw_put_her(pods, at % width, (at / width) | 0, {
      ground: hold.pod_ground[k], how: hold.pod_how[k], loika: hold.pod_loika[k], bx: hold.pod_bx[k], by: hold.pod_by[k],
    });
    podw_set_id(pods, pods.count - 1, {
      sp: hold.pod_sp[k], idk: hold.pod_idk[k], ida: hold.pod_ida[k], idb: hold.pod_idb[k], name: hold.pod_name[k], gs: hold.pod_gs[k],
    });
    podw_set_buried(pods, pods.count - 1, 0, hold.pod_bur[k]);
    podw_set_out(pods, pods.count - 1);
    if (hold.pod_loika[k] !== NO_LOIKA) podw_set_night(pods, pods.count - 1, game.days);
    fell += 1;
  }
  return fell;
}

// The last plate is gone: the pods fall where he is (the place of his cell: the one he is in, or the one the reach view stands
// on; `on_map` 1 there, where he himself takes no tile), the supplies and the fruit in his
// hand are lost, what that cost is kept for the break's card, a skull marks the place when any pod fell, and the Probe says so.
function dark_go(game, lv, on_map, plain) {
  const hold = game.hold;
  const kinds = (hold.mat[0] > 0 ? 1 : 0) + (hold.mat[1] > 0 ? 1 : 0) + (hold.mat[2] > 0 ? 1 : 0);
  const fell = pods_fall(game, lv, on_map);
  strike_cost_set(game.strike, fell, hold.mat[0], hold.mat[1], hold.mat[2]);
  if (fell > 0) strike_skull_set(game.strike, game.cell);
  hold_lose(hold);
  game_set_carry(game, 0);
  strike_dark_set(game.strike, 1);
  game_emit(game, EV_DARK, fell, kinds);
  say(game, MSG_DARK_GOES, NOTE_PRI_NEW_DAY, plain);
}

// A line of the box: a press in a place makes a note (rules/notes.mjs chooses the loudest at the end of the press); the reach
// view and a save's opening, which have no notes, set the line itself.
function say(game, kind, pri, plain) {
  if (plain !== 0) { game_set_msg(game, kind, 0, 0); return; }
  game_note_add(game, { kind, first: 0, second: 0, pri, age: 0 });
}

// No plates left: an expedition's Shield (the tier's most, set at the set-out) that is empty. A game never set out has no Shield
// (exp_smax 0) and so cannot lose it.
function plates_gone(game) {
  return game.dock.exp_smax > 0 && game.dock.exp_shield <= 0 ? 1 : 0;
}

// The end of an action (the reference's advance, :1781): no plates left and not dark yet goes dark. `lv` is the place of his cell.
export function dark_check(game, lv, on_map) {
  if (plates_gone(game) !== 0 && game.strike.dark === 0) dark_go(game, lv, on_map, on_map);
}

// A save opened on an expedition with no plates and not dark: dark as it opens, in the realm or the place it stands in (:8194).
export function dark_open(game, world) {
  if (game.phase !== PHASE_MAP && game.phase !== PHASE_PLACE) return;
  if (game.slot < 0 || world.lv[game.slot] === null) return;
  if (plates_gone(game) !== 0 && game.strike.dark === 0) dark_go(game, world.lv[game.slot], game.phase === PHASE_MAP ? 1 : 0, 1);
}

// Does a dark Probe refuse this press? `action` the key, `check` what the check button says now (read only for the check key). 1 refuses.
export function dark_refuses(game, action, check) {
  if (game.strike.dark === 0) return 0;
  if (DARK_REFUSES_ACT[action] !== 0) return 1;
  return check >= 0 && DARK_REFUSES_CHECK[check] !== 0 ? 1 : 0;
}

// The refusal (darkRefuse): the pawn bumps, the box says the Probe is dark, nothing is spent. The press counts,
// as any press that says something.
export function dark_refuse(game, on_map) {
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  game_emit(game, EV_DARK_REFUSED, 0, 0);
  say(game, MSG_DARK_REFUSE, NOTE_PRI_DAY, on_map);
}

// He came down into the place of game.cell: if it holds the skull, the skull is cleared and the box says
// the pods lie here (clearSkull :2454).
export function dark_arrive(game) {
  if (game.cell < 0 || game.cell >= MAP_CELLS || strike_skull_at(game.strike, game.cell) === 0) return;
  strike_skull_clear(game.strike, game.cell);
  // arrival is made on the reach view's and a crossing's press, which have no notes; a louder line already in the box stays
  if (game.msg_kind === MSG_NONE) game_set_msg(game, MSG_SKULL_LIES, 0, 0);
}

// The cradle mended the plates mid-expedition: a dark Probe lights again (:1336); the pods stay fallen and the cost stays for the card.
export function dark_relight(game) {
  if (game.strike.dark !== 0 && game.dock.exp_shield > 0) strike_dark_set(game.strike, 0);
}
