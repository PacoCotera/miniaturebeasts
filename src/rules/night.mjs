// The night on a fed day (the reference's closeSleepers, wakeSleepers and the dusk and night lines). A Loika fed from the hand today is, at nightfall, a pod where she stands: her token gives way to her pod on
// that tile, and she is out of the place's creatures. At first light a pod of hers on the ground opens: she wakes on that tile and her day goes on; a pod in the case stays asleep to the walk's end (step 7).
// Her pod is one row (state/hold.mjs): it lies on the ground, then is taken into the case, and the same fields move. Writes only through state/; events and notes out.
// Not here, later steps': her ease (running or a Call in her hearing wakes her: here she is never woken), and the bedding-down habit before it.
import {
  HOW_NIGHT, NO_LOIKA, EV_CLOSED, EV_WOKE, EV_TOOK_HER, MSG_DUSK_FED, MSG_NIGHT_FED, MSG_NIGHT_FED_MORE, MSG_WOKE_SET, MSG_TOOK_HER, MSG_ONE_SLEEPER, CHECK_TAKE_HER, CHECK_ONE_SLEEPER,
} from '../data/night.mjs';
import { MSG_DUSK, MSG_NIGHT, NOTE_PRI_DAY } from '../data/day.mjs';
import { CHECK_NONE } from '../data/walk.mjs';
import { HOLD_PODS } from '../data/hold.mjs';
import { SLOT_N } from '../data/creatures.mjs';
import { PLACES_MAX } from '../data/expedition.mjs';
import { game_emit, game_note_add, game_cr_remove, game_cr_add, game_cr_haunts, game_events_clear, game_msg_clear, game_count_press, game_set_msg } from '../state/game.mjs';
import { podw_put_her, podw_set_night, podw_remove, podw_at, hold_pod_put_her } from '../state/hold.mjs';
import { night_woke_set, night_set_confirm } from '../state/night.mjs';
import { level_feat_at } from '../store/level.mjs';
import { doings_new, haunts_doings, haunts_on } from './haunts.mjs';
import { sites_no_stand, sites_rim_refuses } from './sites.mjs';
import { slabs_at, slabs_left_at } from './slabs.mjs';

const NEXT_DX = [0, 1, -1, 0, 1, -1, 1, -1];   // the reference's freeAround order: south, east, west, north, then the corners
const NEXT_DY = [1, 0, 0, -1, 1, 1, -1, -1];

// Is Loika `id` a pod now: on the ground of any place, or in the case? (Step 7: or gone home in a sealed crate: the realm never makes her again.)
export function night_asleep(g, id) {
  if (g.night.home[id]) return 1;
  for (let s = 0; s < PLACES_MAX; s++) {
    const p = g.pod_of[s];
    for (let i = 0; i < p.n; i++) if (p.loika[i] === id) return 1;
  }
  for (let i = 0; i < g.hold.pod_n; i++) if (g.hold.pod_loika[i] === id) return 1;
  return 0;
}

// The place in the creature list of Loika `id`, or -1.
function creature_of(g, id) {
  for (let i = 0; i < g.cr_n; i++) if (g.cr_id[i] === id) return i;
  return -1;
}

// What stands on a tile for the reference's occupant(): a bush or slab, a creature, the explorer, any pod, what a slab left.
function tile_taken(g, lv, x, y) {
  if (level_feat_at(lv, x, y) >= 0 || slabs_at(g, lv, x, y) >= 0 || slabs_left_at(g, lv, x, y) >= 0) return 1;
  if (g.x === x && g.y === y) return 1;
  for (let i = 0; i < g.cr_n; i++) if (g.cr_x[i] === x && g.cr_y[i] === y) return 1;
  return podw_at(g.pod, x, y) >= 0 ? 1 : 0;
}

// A free tile beside (x, y) for a second pod (the reference's freeAround): reachable ground that can be stood on, nothing on it, no rim line between. Returns y * 64 + x, or -1.
export function free_around(g, lv, x, y) {
  const grid = lv.grid;
  for (let k = 0; k < 8; k++) {
    const nx = x + NEXT_DX[k];
    const ny = y + NEXT_DY[k];
    if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) continue;
    const t = grid.tiles[ny * grid.w + nx];
    if (lv.blocked[t] || sites_no_stand(t) || !grid.reach[ny * grid.w + nx]) continue;
    if (tile_taken(g, lv, nx, ny) || sites_rim_refuses(lv, x, y, nx, ny)) continue;
    return ny * 64 + nx;
  }
  return -1;
}

// ---------- taking her up ----------
// The Loika whose pod rides in the case, or NO_LOIKA: the case holds one sleeper.
export function night_case_sleeper(g) {
  for (let i = 0; i < g.hold.pod_n; i++) if (g.hold.pod_loika[i] !== NO_LOIKA) return g.hold.pod_loika[i];
  return NO_LOIKA;
}

// The check button in front of her pod, the pod at place `at` of the ground list: "Take her up", dimmed to "One sleeper only" when another rides in the case; no cradle free, nothing.
export function night_her_check(g, at) {
  if (g.night.confirm < 0 && night_case_sleeper(g) !== NO_LOIKA) return CHECK_ONE_SLEEPER;
  if (g.hold.pod_n >= HOLD_PODS && night_case_sleeper(g) === NO_LOIKA) return CHECK_NONE;
  return CHECK_TAKE_HER;
}

// The check button pressed in front of her pod. The first press opens the confirm and spends nothing; the second takes her up (her pod's row moves from the ground to the case) and returns 1: the take spends its light.
// A second sleeper is refused with a line and nothing spent.
export function night_her_confirm(g, at) {
  const check = night_her_check(g, at);
  if (check === CHECK_ONE_SLEEPER) {
    game_events_clear(g);
    game_msg_clear(g);
    game_count_press(g);
    game_note_add(g, MSG_ONE_SLEEPER, night_case_sleeper(g), 0, NOTE_PRI_DAY, 0);
    return 0;
  }
  if (g.night.confirm !== at) {
    night_set_confirm(g.night, at);
    return 0;
  }
  const id = g.pod.loika[at];
  const ground = g.pod.ground[at];
  const bx = g.pod.bx[at];
  const by = g.pod.by[at];
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  podw_remove(g.pod, at);
  hold_pod_put_her(g.hold, g.hold.pod_n, ground, HOW_NIGHT, 1, id, bx, by);
  night_set_confirm(g.night, -1);
  game_emit(g, EV_TOOK_HER, id, 0);
  game_set_msg(g, MSG_TOOK_HER, id, 0);
  return 1;
}

// ← or the Case's key while the confirm is open: she is left asleep, nothing spent.
export function night_her_cancel(g) {
  night_set_confirm(g.night, -1);
}

// Dusk: the message box says so, and on a fed day names her (the first, and how many more).
export function night_dusk(g, until) {
  if (g.night.fed_n === 0) game_note_add(g, MSG_DUSK, until, 0, NOTE_PRI_DAY, 0);
  else game_note_add(g, MSG_DUSK_FED, g.night.fed_id[0], g.night.fed_n, NOTE_PRI_DAY, 0);
}

// Nightfall: every Loika fed today that stands in this place becomes her pod where she stands. A fed Loika of another place is not here to close (she is made when he comes to her place; a later step keeps places apart).
export function night_fall(g, lv, until) {
  let fed = 0;
  let closed = 0;
  let first = NO_LOIKA;
  for (let k = 0; k < g.night.fed_n; k++) {
    const id = g.night.fed_id[k];
    if (night_asleep(g, id)) continue;
    fed += 1;
    const i = creature_of(g, id);
    if (i < 0) continue;
    let at = g.cr_y[i] * 64 + g.cr_x[i];
    if (podw_at(g.pod, g.cr_x[i], g.cr_y[i]) >= 0) {
      const free = free_around(g, lv, g.cr_x[i], g.cr_y[i]);
      if (free >= 0) at = free;
    }
    const x = at % 64;
    const y = (at / 64) | 0;
    podw_put_her(g.pod, x, y, lv.ground, HOW_NIGHT, id, x, y);
    podw_set_night(g.pod, g.pod.n - 1, g.days);
    game_cr_remove(g, i);
    game_emit(g, EV_CLOSED, id, 0);
    if (closed === 0) first = id;
    closed += 1;
  }
  if (fed === 0) game_note_add(g, MSG_NIGHT, until, 0, NOTE_PRI_DAY, 0);
  if (closed === 1) game_note_add(g, MSG_NIGHT_FED, first, 0, NOTE_PRI_DAY, 0);
  else if (closed > 1) game_note_add(g, MSG_NIGHT_FED_MORE, first, closed - 1, NOTE_PRI_DAY, 0);
}

// She wakes on the tile her pod lay on, in this place: her doings and her haunts for the new day as on any arrival, her first step with the next action (the turn's own creatures' turn has gone by).
function wake_here(g, lv, id, x, y) {
  const cw = lv.cw;
  if (!cw) return;
  const d = doings_new();
  haunts_doings(cw.seed, id, d);
  const hs = new Int16Array(SLOT_N);
  if (!haunts_on(cw.seed, id, cw.sites, d, g.days, hs)) return;
  const i = game_cr_add(g, id, x, y, d.wary, d.drive, d.late);
  if (i < 0) return;
  for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, hs[s]);
  night_woke_set(g.night, id);
}

// A pod of hers on this place's ground opens: she stands on its tile; `say` adds the message box's line when that is not her bed.
function wake_pods(g, lv, say) {
  const p = g.pod;
  for (let i = 0; i < p.n;) {
    if (p.loika[i] === NO_LOIKA || p.night[i] >= g.days) { i += 1; continue; }
    const id = p.loika[i];
    const x = p.x[i];
    const y = p.y[i];
    const moved = x !== p.bx[i] || y !== p.by[i];
    podw_remove(p, i);
    game_emit(g, EV_WOKE, id, 0);
    wake_here(g, lv, id, x, y);
    if (moved && say) game_note_add(g, MSG_WOKE_SET, id, 0, NOTE_PRI_DAY, 0);
  }
}

// First light, in the place he stands in: the pods of hers lying here open (the line says so where she woke off her bed). A pod in another place waits: she is made there when he comes to it (night_arrive).
export function night_wake(g, lv) {
  wake_pods(g, lv, 1);
}

// He comes into a place: a pod of hers that lay here through a night he was away opens now, without a line (it was said, or not, at the first light that had gone by).
export function night_arrive(g, lv) {
  wake_pods(g, lv, 0);
}
