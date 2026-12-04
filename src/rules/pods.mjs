// Pods lying in a place: one coming to light under a slab, taking one into the case, and marking the ones a Call has shown. As the
// reference's takePod (a free cradle only: the full case's swap is a later step) and callPlace's `out`. A pod has an id made of a kind and
// two numbers (data/pod-id.mjs), and a genome seed fixed at the take: the reference's hash(seed, 'gs', its id, its species, the world
// turn). Writes only through state/.
import { EV_TOOK_POD, MSG_TOOK_POD } from '../data/codes.mjs';
import { HOW_SLAB, IDK_SLAB, GS_NONE, POD_ID_MAX, POD_MAX, SAMPLE_MAX } from '../data/hold.mjs';
import { pod_id_spell, pod_id_digits } from '../data/pod-id.mjs';
import { REGION_KINDS_HOME, REGION_KINDS_HOME_N } from '../data/species.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_emit, game_set_msg, game_here } from '../state/game.mjs';
import {
  podw_shown_at, podw_put, podw_set_id, podw_set_name, podw_remove, podw_set_out, hold_pod_put_her, hold_pod_set_id, hold_pod_set_gs,
  hold_pod_set_got, hold_pod_set_name, hold_pod_set_bur, hold_sample_set_id, podw_show
} from '../state/hold.mjs';
import { bay_pod_set_gs, bay_pod_set_name, bay_sample_set_id } from '../state/bay.mjs';
import { dice_start, dice_int, dice_str, dice_bytes, dice_end } from './dice.mjs';
import { hold_pod_room, hold_sample_id } from './hold.mjs';
import { seen_is_seen } from './seen.mjs';
import { day_part } from '../state/night.mjs';

const id_text = new Uint8Array(POD_ID_MAX);

// The genome seed of a pod: hash(seed, 'gs', its id, its species, the world turn), the reference's takePod. A pod that has one keeps it.
export function pods_gs(seed, turn, sp, idk, ida, idb) {
  const n = pod_id_spell(idk, ida, idb, id_text);
  let h = dice_int(dice_start(), seed);
  h = dice_str(h, 'gs');
  h = dice_bytes(h, id_text, n);
  h = dice_int(h, sp);
  h = dice_int(h, turn);
  return dice_end(h);
}

// Her pod carries her name's number: the one the game's names give her now (an old record kept none, or the table of the first seed alone),
// for every pod in the case, the crates and the places that is a Loika's.
function pods_settle_names(game) {
  const h = game.hold;
  const b = game.bay;
  const no = game.night.name_no;
  for (let i = 0; i < h.pod_n; i++) if (h.pod_loika[i] !== NO_LOIKA) hold_pod_set_name(h, i, no[h.pod_loika[i]]);
  for (let c = 0; c < b.n; c++) {
    for (let i = 0; i < b.pod_n[c]; i++) {
      const at = c * POD_MAX + i;
      if (b.pod_loika[at] !== NO_LOIKA) bay_pod_set_name(b, at, no[b.pod_loika[at]]);
    }
  }
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const p = game.place[cell].pod;
    for (let i = 0; i < p.n; i++) if (p.loika[i] !== NO_LOIKA) podw_set_name(p, i, no[p.loika[i]]);
  }
}

// A record taken up may hold pods without a genome seed and samples without an id (a format 2 save's: store/save/migrate.mjs): each in the
// case and the crates gets the one the reference gives a crate sealed without one, from the world turn now. A pod or sample that has its
// own is left as it is.
export function pods_settle(game) {
  const h = game.hold;
  const b = game.bay;
  const seed = game.trip.seed;
  pods_settle_names(game);
  for (let i = 0; i < h.pod_n; i++) {
    if (h.pod_gs[i] === GS_NONE) hold_pod_set_gs(h, i, pods_gs(seed, game.trip.turn, h.pod_sp[i], h.pod_idk[i], h.pod_ida[i], h.pod_idb[i]));
  }
  for (let i = 0; i < h.sample_n; i++) {
    if (h.sample_id[i] === 0) hold_sample_set_id(h, i, hold_sample_id(seed, h.sample_from[i], h.sample_item[i]));
  }
  for (let c = 0; c < b.n; c++) {
    for (let i = 0; i < b.pod_n[c]; i++) {
      const at = c * POD_MAX + i;
      if (b.pod_gs[at] === GS_NONE)
        bay_pod_set_gs(b, at, pods_gs(seed, b.turn[c], b.pod_sp[at], b.pod_idk[at], b.pod_ida[at], b.pod_idb[at]));
    }
    for (let i = 0; i < b.sample_n[c]; i++) {
      const at = c * SAMPLE_MAX + i;
      if (b.sample_id[at] === 0) bay_sample_set_id(b, at, hold_sample_id(seed, b.sample_from[at], b.sample_item[at]));
    }
  }
}

// The pod in sight on tile (x, y) as its place in the list, or -1 (a hidden pod is nothing to act on).
export function pods_at(game, x, y) {
  return podw_shown_at(game_here(game).pod, x, y);
}

const LETTER_S = 0x73;
const slab_text = new Uint8Array(POD_ID_MAX);

// hash(seed, 'slab', key) with the feature's id after the key when `feat` is not -1, as the reference's pushSlab writes it: the key is the
// place's cell as text and the feature's id the text s<n>, both text there, so a number
// would hash to another value.
function slab_hash(seed, cell, feat) {
  let h = dice_str(dice_int(dice_start(), seed), 'slab');
  h = dice_bytes(h, slab_text, pod_id_digits(slab_text, 0, cell));
  if (feat >= 0) {
    slab_text[0] = LETTER_S;
    h = dice_bytes(h, slab_text, pod_id_digits(slab_text, 1, feat));
  }
  return dice_end(h);
}

// The kind of the pod found under slab `feat` of the place `cell` (the reference's pushSlab): among the creatures the realm lists in the
// cell (the list's order; the rewrite's places have no cave), the one at hash(seed, 'slab', key, feature)
// modulo their count; with none there, among the region's kinds, the one at hash(seed, 'slab', key) modulo their count.
export function pods_slab_kind(roster, seed, cell, feat) {
  let here = 0;
  for (let i = 0; i < roster.n; i++) if (roster.cell[i] === cell && roster.cv[i] === 0) here += 1;
  if (here === 0) return REGION_KINDS_HOME[slab_hash(seed, cell, -1) % REGION_KINDS_HOME_N];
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
  const p = game_here(game).pod;
  podw_put(p, lv.feat_x[slot], lv.feat_y[slot], lv.ground, HOW_SLAB);
  podw_set_id(p, p.n - 1, pods_slab_kind(game.roster, game.trip.seed, game.cell, lv.feat_id[slot]), IDK_SLAB, game.cell, lv.feat_id[slot], 0, GS_NONE);
}

// The pod at place `at` of the ground list goes into the case after the others, taken in this expedition and in this place; its genome seed
// is fixed now unless it already has one.
export function pods_to_case(game, at) {
  const p = game_here(game).pod;
  const to = game.hold.pod_n;
  hold_pod_put_her(game.hold, to, p.ground[at], p.how[at], game.exp_n, p.loika[at], p.bx[at], p.by[at]);
  const gs = p.gs[at] !== GS_NONE ? p.gs[at] : pods_gs(game.trip.seed, game.trip.turn, p.sp[at], p.idk[at], p.ida[at], p.idb[at]);
  hold_pod_set_id(game.hold, to, p.sp[at], p.idk[at], p.ida[at], p.idb[at], game.cell, p.name[at], gs);
  // the reference's gotNow(): the part of day now and the place's ground word
  hold_pod_set_got(game.hold, to, day_part(game.spent), p.ground[at]);
  hold_pod_set_bur(game.hold, to, p.bur[at]);   // a dug pod keeps it: "from a hole"
  podw_remove(p, at);
}

// The check button on a pod: it goes into the case. Returns 1 when taken.
export function pods_take(game, at) {
  const pl = game_here(game);
  if (hold_pod_room(game) === 0) return 0;
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  const ground = pl.pod.ground[at];
  const how = pl.pod.how[at];
  pods_to_case(game, at);
  game_emit(game, EV_TOOK_POD, ground, how);
  game_set_msg(game, MSG_TOOK_POD, 0, 0);
  return 1;
}

// A Call that shows a pod outlines it until it is taken: every pod in sight on a lifted tile (a hidden one is not in sight).
export function pods_call_mark(game, lv) {
  const pl = game_here(game);
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] === 0 && seen_is_seen(game, lv, pl.pod.x[i], pl.pod.y[i])) podw_set_out(pl.pod, i);
  }
}

// A Call finds the hidden pods of the place `pl` that lie within its round (the reference's inCall: the squared distance from (cx, cy), the
// place's own tile coordinates, at most r * r + r): they show and stay outlined. Returns how many were found; reads no veil, a pod on a
// tile not yet lifted is found as well.
export function pods_call_find(pl, cx, cy, r) {
  const limit = r * r + r;
  let n = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] === 0) continue;
    const dx = pl.pod.x[i] - cx;
    const dy = pl.pod.y[i] - cy;
    if (dx * dx + dy * dy > limit) continue;
    podw_show(pl.pod, i);
    n += 1;
  }
  return n;
}
