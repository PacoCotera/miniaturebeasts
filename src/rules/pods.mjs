// Pods lying in a place: one coming to light under a slab, taking one into the case, and marking the ones a Call has shown. As
// the reference's takePod (a free cradle only: no swap with a full case) and callPlace's `out`. A pod has an id made of a kind
// and two numbers (data/pod-id.mjs), and a genome seed fixed at the take: the reference's hash(seed, 'gs', its id, its species,
// the world turn; for a Loika's pod no turn: a wild Loika's young is settled from the start of the world). Writes only through state/.
import { EV_TOOK_POD, MSG_TOOK_POD, MSG_CASE_FULL, MSG_PUT_DOWN } from '../data/codes.mjs';
import {
  HOW_SLAB, HOW_GROUND, IDK_SLAB, GS_NONE, POD_ID_MAX, POD_MAX, SAMPLE_MAX, LAND_MEADOWS, WORLD_POD_MAX,
  PUT_NONE, PUT_OK, PUT_NO_ROOM, PUT_BESIDE,
} from '../data/hold.mjs';
import { HILLS_POD_TENTHS, HILLS_POD_ID } from '../data/hills-pods.mjs';
import { pod_id_spell, pod_id_digits } from '../data/pod-id.mjs';
import { HOME_KINDS } from '../data/home-kinds.mjs';
import { NO_LOIKA, EARNED_FOLLOWED } from '../data/night.mjs';
import { MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_emit, game_set_msg, game_here, game_press_start } from '../state/game.mjs';
import {
  podw_shown_at, podw_put, podw_put_her, podw_set_id, podw_set_name, podw_remove, podw_set_out,
  hold_pod_put_her, hold_pod_set_id, hold_pod_set_gs,
  hold_pod_set_got, hold_pod_set_atlas, hold_pod_set_name, hold_pod_set_bur, hold_pod_take, podw_set_buried, podw_set_night, podw_who, pod_who_code,
  podw_set_ground,
  hold_sample_set_id, hold_sample_set_whose, podw_show
} from '../state/hold.mjs';
import { bay_pod_set_gs, bay_pod_set_name, bay_sample_set_id, bay_sample_set_whose } from '../state/bay.mjs';
import { roster_sp } from '../state/roster.mjs';
import { dice_start, dice_int, dice_str, dice_bytes, dice_end } from './dice.mjs';
import { hold_pod_room, hold_sample_id } from './hold.mjs';
import { stand_pod_free } from './stand.mjs';
import { tile_free } from './dock-return.mjs';
import { seen_is_seen } from './seen.mjs';
import { day_part, night_earned_add } from '../state/night.mjs';

const id_text = new Uint8Array(POD_ID_MAX);

// A pod by what its genome seed is made of: its species and the three numbers of its id. Filled by pod_named, one at a time.
const POD = { sp: 0, idk: 0, ida: 0, idb: 0 };

function pod_named(sp, idk, ida, idb) {
  POD.sp = sp;
  POD.idk = idk;
  POD.ida = ida;
  POD.idb = idb;
  return POD;
}

// The genome seed of a pod (`pod`: sp, idk, ida, idb): hash(seed, 'gs', its id, its species, the world turn), the reference's takePod; a
// Loika's pod (`loika` not NO_LOIKA) leaves the turn out: hash(seed, 'gs', its id, its species), so her young is the same on every day and
// data/young.mjs can hold it (tools/bake-young.mjs). A pod that has one keeps it.
export function pods_gs(seed, turn, pod, loika, atlas = LAND_MEADOWS) {
  const spelled = pod_id_spell(pod.idk, pod.ida, pod.idb, id_text, atlas);
  let hash = dice_int(dice_start(), seed);
  hash = dice_str(hash, 'gs');
  hash = dice_bytes(hash, id_text, spelled);
  hash = dice_int(hash, pod.sp);
  if (loika === NO_LOIKA) hash = dice_int(hash, turn);
  return dice_end(hash);
}

// Her pod carries her name's number: a pod that carries none (an old record kept none) gets the one the game's names give her now, for
// every pod in the case, the crates and the places that is a Loika's. A name the pod carries stays: her id is the id of her own land,
// and the tables are those of the land in play. A sample of another land keeps the number it has.
function names_hold(game) {
  const hold = game.hold;
  for (let i = 0; i < hold.pod_n; i++) {
    if (hold.pod_loika[i] === NO_LOIKA || hold.pod_name[i] !== 0 || hold.pod_atlas[i] !== game.trip.atlas) continue;
    hold_pod_set_name(hold, i, game.night.name_no[hold.pod_loika[i]]);
  }
  for (let i = 0; i < hold.sample_n; i++) {
    if (hold.sample_atlas[i] !== game.trip.atlas) continue;
    hold_sample_set_whose(hold, i, game.night.name_no[hold.sample_from[i]], roster_sp(game.roster, hold.sample_from[i]));
  }
}

function names_crate(game, crate) {
  const bay = game.bay;
  for (let i = 0; i < bay.pod_n[crate]; i++) {
    const at = crate * POD_MAX + i;
    if (bay.pod_loika[at] === NO_LOIKA || bay.pod_name[at] !== 0 || bay.pod_atlas[at] !== game.trip.atlas) continue;
    bay_pod_set_name(bay, at, game.night.name_no[bay.pod_loika[at]]);
  }
  for (let i = 0; i < bay.sample_n[crate]; i++) {
    const at = crate * SAMPLE_MAX + i;
    if (bay.sample_atlas[at] !== game.trip.atlas) continue;
    bay_sample_set_whose(bay, at, game.night.name_no[bay.sample_from[at]], roster_sp(game.roster, bay.sample_from[at]));
  }
}

function pods_settle_names(game) {
  names_hold(game);
  for (let crate = 0; crate < game.bay.count; crate++) names_crate(game, crate);
  const no = game.night.name_no;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.count; i++) if (pods.loika[i] !== NO_LOIKA && pods.name[i] === 0) podw_set_name(pods, i, no[pods.loika[i]]);
  }
}

// The case's pods without a genome seed and samples without an id get theirs.
function settle_hold(game, seed) {
  const hold = game.hold;
  for (let i = 0; i < hold.pod_n; i++) {
    if (hold.pod_gs[i] !== GS_NONE) continue;
    const pod = pod_named(hold.pod_sp[i], hold.pod_idk[i], hold.pod_ida[i], hold.pod_idb[i]);
    hold_pod_set_gs(hold, i, pods_gs(seed, game.trip.turn, pod, hold.pod_loika[i], hold.pod_atlas[i]));
  }
  for (let i = 0; i < hold.sample_n; i++) {
    if (hold.sample_id[i] !== 0) continue;
    hold_sample_set_id(hold, i, hold_sample_id(seed, hold.sample_from[i], hold.sample_item[i], hold.sample_atlas[i]));
  }
}

// The same for one crate of the bay, its pods by the world turn the crate was sealed at.
function settle_crate(bay, crate, seed) {
  for (let i = 0; i < bay.pod_n[crate]; i++) {
    const at = crate * POD_MAX + i;
    if (bay.pod_gs[at] !== GS_NONE) continue;
    const pod = pod_named(bay.pod_sp[at], bay.pod_idk[at], bay.pod_ida[at], bay.pod_idb[at]);
    bay_pod_set_gs(bay, at, pods_gs(seed, bay.turn[crate], pod, bay.pod_loika[at], bay.pod_atlas[at]));
  }
  for (let i = 0; i < bay.sample_n[crate]; i++) {
    const at = crate * SAMPLE_MAX + i;
    if (bay.sample_id[at] !== 0) continue;
    bay_sample_set_id(bay, at, hold_sample_id(seed, bay.sample_from[at], bay.sample_item[at], bay.sample_atlas[at]));
  }
}

// A record taken up may hold pods without a genome seed and samples without an id (a format 2 save's: store/save/migrate.mjs): each in the
// case and the crates gets the one the reference gives a crate sealed without one, from the world turn now. A pod or sample that has its
// own is left as it is.
export function pods_settle(game) {
  pods_settle_names(game);
  settle_hold(game, game.trip.seed);
  for (let crate = 0; crate < game.bay.count; crate++) settle_crate(game.bay, crate, game.trip.seed);
}

// He comes into the Hills' place `game.cell` for the first time: HILLS_POD_TENTHS times in 10 a pod is buried on one of its free pod slots,
// hidden as a returned one is (rules/dock-return.mjs), of the kind a slab's pod would be. The seed, the land and the place draw it, so the
// same place gives the same answer; a dug pod leaves the list, so nothing is dug twice. Returns 1 when one was laid, else 0.
export function pods_hills_place(game, lv) {
  const seed = game.trip.seed;
  const draw = dice_int(dice_int(dice_str(dice_int(dice_start(), seed), 'hillpod'), game.trip.atlas), game.cell);
  const pods = game_here(game).pod;
  if (dice_end(draw) % 10 >= HILLS_POD_TENTHS || pods.count >= WORLD_POD_MAX) return 0;
  let free = 0;
  for (let i = 0; i < lv.pod_n; i++) free += tile_free(game, lv, lv.pod_x[i], lv.pod_y[i]);
  if (free === 0) return 0;
  const slot = dice_int(dice_int(dice_str(dice_int(dice_start(), seed), 'hillslot'), game.trip.atlas), game.cell);
  let pick = dice_end(slot) % free;
  let at = 0;
  for (let i = 0; i < lv.pod_n; i++) {
    if (tile_free(game, lv, lv.pod_x[i], lv.pod_y[i]) === 1 && pick-- === 0) at = lv.pod_y[i] * 256 + lv.pod_x[i];
  }
  podw_put(pods, at & 255, at >> 8, lv.ground, HOW_GROUND);
  podw_set_ground(pods, pods.count - 1, pods_slab_kind(game.roster, seed, game.cell, 0), HILLS_POD_ID + game.cell);
  podw_set_buried(pods, pods.count - 1, 1, 1);
  return 1;
}

// The pod in sight on tile (x, y) as its place in the list, or -1 (a hidden pod is nothing to act on).
export function pods_at(game, x, y) {
  return podw_shown_at(game_here(game).pod, x, y);
}

const LETTER_S = 0x73;
const slab_text = new Uint8Array(POD_ID_MAX);

// hash(seed, 'slab', key) with the feature's id after the key when `feat` is not -1, as the reference's pushSlab writes it: the key is the
// place's cell as text and the feature's id the text s<n>, both text there, so a number would hash to another value.
function slab_hash(seed, cell, feat) {
  let hash = dice_str(dice_int(dice_start(), seed), 'slab');
  hash = dice_bytes(hash, slab_text, pod_id_digits(slab_text, 0, cell));
  if (feat >= 0) {
    slab_text[0] = LETTER_S;
    hash = dice_bytes(hash, slab_text, pod_id_digits(slab_text, 1, feat));
  }
  return dice_end(hash);
}

// Among the home kinds the roster holds (in the home list's order), the one at hash modulo their count: a save made before a home kind
// entered never finds a pod of it. A roster holding none of them (no game has one) answers the first.
function home_kind_held(roster, hash) {
  const held = [];
  for (let k = 0; k < HOME_KINDS.length; k++) {
    for (let i = 0; i < roster.count; i++) {
      if (roster.sp[i] === HOME_KINDS[k]) { held.push(HOME_KINDS[k]); break; }
    }
  }
  return held.length === 0 ? HOME_KINDS[0] : held[hash % held.length];
}

// The kind of the pod found under slab `feat` of the place `cell` (the reference's pushSlab): among the creatures the realm lists in the
// cell (the list's order; the rewrite's places have no cave), the one at hash(seed, 'slab', key, feature)
// modulo their count; with none there, among the home kinds the roster holds, the one at hash(seed, 'slab', key) modulo their count.
export function pods_slab_kind(roster, seed, cell, feat) {
  let here = 0;
  for (let i = 0; i < roster.count; i++) if (roster.cell[i] === cell && roster.cv[i] === 0) here += 1;
  if (here === 0) return home_kind_held(roster, slab_hash(seed, cell, -1));
  let pick = slab_hash(seed, cell, feat) % here;
  for (let i = 0; ; i++) {
    if (roster.cell[i] !== cell || roster.cv[i] !== 0) continue;
    if (pick === 0) return roster.sp[i];
    pick -= 1;
  }
}

// A slab pushed for the first time shows its pod on the slab's old tile: the pod of that cell and feature (the reference's
// `s:<cell>:<feature>`), of the kind pods_slab_kind picks.
export function pods_put_slab(game, lv, slot) {
  const pods = game_here(game).pod;
  podw_put(pods, lv.feat_x[slot], lv.feat_y[slot], lv.ground, HOW_SLAB);
  const slab_kind = pods_slab_kind(game.roster, game.trip.seed, game.cell, lv.feat_id[slot]);
  podw_set_id(pods, pods.count - 1, { sp: slab_kind, idk: IDK_SLAB, ida: game.cell, idb: lv.feat_id[slot], name: 0, gs: GS_NONE });
}

// The pod at place `at` of the ground list goes into the case after the others, taken in this expedition and in this place; its genome seed
// is fixed now unless it already has one.
export function pods_to_case(game, at) {
  const pods = game_here(game).pod;
  const to = game.hold.pod_n;
  hold_pod_put_her(game.hold, to, {
    ground: pods.ground[at], how: pods.how[at], day: game.exp_n, loika: pods.loika[at], bx: pods.bx[at], by: pods.by[at],
  });
  const gs = pods.gs[at] !== GS_NONE
    ? pods.gs[at]
    : pods_gs(game.trip.seed, game.trip.turn, pod_named(pods.sp[at], pods.idk[at], pods.ida[at], pods.idb[at]), pods.loika[at],
      game.trip.atlas);
  hold_pod_set_id(game.hold, to, {
    sp: pods.sp[at], idk: pods.idk[at], ida: pods.ida[at], idb: pods.idb[at], cell: game.cell, name: pods.name[at], gs,
  });
  // the reference's gotNow(): the part of day now and the place's ground word
  hold_pod_set_got(game.hold, to, day_part(game.spent), pods.ground[at]);
  hold_pod_set_atlas(game.hold, to, game.trip.atlas);
  hold_pod_set_bur(game.hold, to, pods.bur[at]);   // a dug pod keeps it: "from a hole"
  night_earned_add(game.night, pods.loika[at], EARNED_FOLLOWED);   // he followed her to her pod and took it up
  podw_remove(pods, at);
}

// The check button on a pod: it goes into the case. Returns 1 when taken.
export function pods_take(game, at) {
  const pl = game_here(game);
  if (hold_pod_room(game) === 0) return 0;
  game_press_start(game);
  const ground = pl.pod.ground[at];
  const how = pl.pod.how[at];
  pods_to_case(game, at);
  game_emit(game, EV_TOOK_POD, ground, how);
  game_set_msg(game, MSG_TOOK_POD, 0, 0);
  return 1;
}

// The check button on a pod with no free cradle: nothing is taken or spent, the line says why (hers by her name, a plain one as it is).
export function pods_case_full(game, at) {
  game_press_start(game);
  const pods = game_here(game).pod;
  game_set_msg(game, MSG_CASE_FULL, pods.loika[at], podw_who(pods, at));
}

// The pod of the case at place `k` lies on tile (x, y) of the place he is in, as it was (the reverse of pods_to_case: kind, ids, name, how,
// the sleeper and her bed, a dug pod's burial 0): in sight and outlined; a sleeper's pod closes in this night, so she wakes at the next
// first light. The case's row stays where it is: the caller removes it.
export function pods_to_ground(game, k, x, y) {
  const hold = game.hold;
  const pods = game_here(game).pod;
  podw_put_her(pods, x, y, {
    ground: hold.pod_ground[k], how: hold.pod_how[k], loika: hold.pod_loika[k], bx: hold.pod_bx[k], by: hold.pod_by[k],
  });
  podw_set_id(pods, pods.count - 1, {
    sp: hold.pod_sp[k], idk: hold.pod_idk[k], ida: hold.pod_ida[k], idb: hold.pod_idb[k], name: hold.pod_name[k], gs: hold.pod_gs[k],
  });
  podw_set_buried(pods, pods.count - 1, 0, hold.pod_bur[k]);
  podw_set_out(pods, pods.count - 1);
  if (hold.pod_loika[k] !== NO_LOIKA) podw_set_night(pods, pods.count - 1, game.days);
}

// The tiles around him, nearest first: the 8 around, then the ring of 16; in each ring the nearer (squared distance) first, ties in the
// scan order top row to bottom, left to right. A fixed order, so the same spot always puts a pod on the same tile.
const AROUND = [];
for (let ring = 1; ring <= 2; ring++) {
  const ring_tiles = [];
  for (let dy = -ring; dy <= ring; dy++) {
    for (let dx = -ring; dx <= ring; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === ring) ring_tiles.push([dx, dy]);
  }
  const away = (tile) => tile[0] * tile[0] + tile[1] * tile[1];
  ring_tiles.sort((near, far) => away(near) - away(far));   // a stable sort keeps the scan order for ties
  AROUND.push(...ring_tiles);
}

// Where the pod of the Case goes in a place, or -1 when he is not in a field of one (the Station, the map), when the place holds no more
// pods, or when no tile takes one: the tile in front if a pod may lie there (stand_pod_free), else the nearest tile around him that takes
// one. Else its y * 64 + x.
function put_tile(game, lv) {
  if (game.phase !== PHASE_PLACE || game.dock.seated !== 0 || game_here(game).pod.count >= WORLD_POD_MAX) return -1;
  const at = game.y * 64 + game.x;
  const front = [DIR_DX[game.facing], DIR_DY[game.facing]];
  const found = [front, ...AROUND].find((off) => stand_pod_free(game, lv, at, game.x + off[0], game.y + off[1]));
  return found ? (game.y + found[1]) * 64 + game.x + found[0] : -1;
}

// What the Case's check button is on a cradle holding a pod: PUT_OK when it can be put down in front, PUT_BESIDE when it goes to another
// tile near him, PUT_NO_ROOM when he is in a field and no tile takes one, PUT_NONE where there is no field (the Station, the map).
export function pods_put_check(game, lv) {
  if (game.phase !== PHASE_PLACE || game.dock.seated !== 0) return PUT_NONE;
  const tile = put_tile(game, lv);
  if (tile < 0) return PUT_NO_ROOM;
  return tile === (game.y + DIR_DY[game.facing]) * 64 + game.x + DIR_DX[game.facing] ? PUT_OK : PUT_BESIDE;
}

// The pod of the case at place `k` is put down on the tile put_tile names (the ask has been answered yes): its row leaves the case for the
// place's ground list. Spends what taking one up spends (the caller pays COST_TAKE). Returns 1 when put down.
export function pods_put_down(game, lv, k) {
  const tile = put_tile(game, lv);
  if (tile < 0 || k >= game.hold.pod_n) return 0;
  game_press_start(game);
  const id = game.hold.pod_loika[k];
  const who = pod_who_code(game.hold.pod_name[k], game.hold.pod_sp[k]);
  pods_to_ground(game, k, tile & 63, tile >> 6);
  hold_pod_take(game.hold, k);
  game_set_msg(game, MSG_PUT_DOWN, id, who);
  return 1;
}

// A Call that shows a pod outlines it until it is taken: every pod in sight on a lifted tile (a hidden one is not in sight).
export function pods_call_mark(game, lv) {
  const pl = game_here(game);
  for (let i = 0; i < pl.pod.count; i++) {
    if (pl.pod.hid[i] === 0 && seen_is_seen(game, lv, pl.pod.x[i], pl.pod.y[i])) podw_set_out(pl.pod, i);
  }
}

// Does a tile (dx, dy) from the centre (cx, cy) lie within a Call's round of `radius` (the reference's inCall: the squared distance at most
// r * r + r)? The Call and the Untuva's nose both ask it.
function in_call_round(dx, dy, radius) {
  return dx * dx + dy * dy <= radius * radius + radius ? 1 : 0;
}

// A Call finds the hidden pods of the place `pl` that lie within its round (the reference's inCall: the squared distance from (cx, cy), the
// place's own tile coordinates, at most r * r + r): they show and stay outlined. Returns how many were found; reads no veil, a pod on a
// tile not yet lifted is found as well.
export function pods_call_find(pl, cx, cy, radius) {
  let found = 0;
  for (let i = 0; i < pl.pod.count; i++) {
    if (pl.pod.hid[i] === 0 || in_call_round(pl.pod.x[i] - cx, pl.pod.y[i] - cy, radius) === 0) continue;
    podw_show(pl.pod, i);
    found += 1;
  }
  return found;
}

// The nearest hidden buried pod of the place `pl` within the Call's round of `radius` about (cx, cy), the first of equals: its place in the
// list, or -1. The Untuva at his heel smells it (rules/partner-nose.mjs); nothing is shown here.
export function pods_nose_find(pl, cx, cy, radius) {
  let best = -1;
  let best_sq = 0;
  for (let i = 0; i < pl.pod.count; i++) {
    if (pl.pod.hid[i] === 0 || pl.pod.bur[i] === 0) continue;
    const dx = pl.pod.x[i] - cx;
    const dy = pl.pod.y[i] - cy;
    const sq = dx * dx + dy * dy;
    if (in_call_round(dx, dy, radius) === 1 && (best < 0 || sq < best_sq)) { best = i; best_sq = sq; }
  }
  return best;
}

// The nearest buried pod that shows (a Call or her nose showed it) and is not dug up yet, by the tiles between it and (cx, cy), or -1.
export function pods_shown_buried_near(pl, cx, cy) {
  let best = -1;
  let best_far = 0;
  for (let i = 0; i < pl.pod.count; i++) {
    if (pl.pod.hid[i] === 1 || pl.pod.bur[i] === 0) continue;
    const far = Math.abs(pl.pod.x[i] - cx) + Math.abs(pl.pod.y[i] - cy);
    if (best < 0 || far < best_far) { best = i; best_far = far; }
  }
  return best;
}
