// The night on a fed day (the reference's closeSleepers, wakeSleepers and the dusk and night lines). A Loika fed from the hand today is, at
// nightfall, a pod where she stands: her token gives way to her pod on that tile, and she is out of the place's creatures. At first light a
// pod of hers on the ground opens: she wakes on that tile and her day goes on; a pod in the case stays asleep to the walk's end. Her pod is
// one row (state/hold.mjs): it lies on the ground, then is taken into the case, and the same fields move. Writes only through state/;
// events and notes out. Her ease (running or a Call in her hearing wakes her) is the record's own (rules/ease.mjs): a Loika with her ease
// up at nightfall is not closed into her pod.
import { HOW_NIGHT, NO_LOIKA } from '../data/night.mjs';
import {
  EV_CLOSED, EV_WOKE, EV_TOOK_HER, CHECK_NONE, CHECK_TAKE_HER, CHECK_ONE_SLEEPER, MSG_DUSK, MSG_NIGHT, MSG_DUSK_FED, MSG_NIGHT_FED,
  MSG_NIGHT_FED_MORE, MSG_WOKE_SET, MSG_TOOK_HER, MSG_ONE_SLEEPER,
} from '../data/codes.mjs';
import { NOTE_PRI_DAY } from '../data/day.mjs';
import { HOLD_PODS, IDK_NIGHT, GS_NONE } from '../data/hold.mjs';
import { SLOT_N } from '../data/creatures.mjs';
import { PLACE_RECS } from '../data/expedition.mjs';
import { game_emit, game_note_add, game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_here } from '../state/game.mjs';
import { podw_put_her, podw_set_id, podw_set_night, podw_remove, podw_at } from '../state/hold.mjs';
import { night_woke_set, night_set_confirm } from '../state/night.mjs';
import { doings_new, haunts_doings, haunts_on } from './haunts.mjs';
import { sites_rim_refuses } from './sites.mjs';
import { stand_on, stand_ground } from './stand.mjs';
import { pods_to_case } from './pods.mjs';
import { game_cr_remove, game_cr_add, game_cr_haunts, creature_spec_new } from '../state/creature.mjs';

const NEXT_DX = [0, 1, -1, 0, 1, -1, 1, -1];   // the reference's freeAround order: south, east, west, north, then the corners
const NEXT_DY = [1, 0, 0, -1, 1, 1, -1, -1];

// Is Loika `id` a pod now: on the ground of any place, or in the case? (Or gone home in a sealed crate: the realm never makes her again.)
export function night_asleep(game, id) {
  if (game.night.home[id]) return 1;
  for (let cell = 0; cell < PLACE_RECS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.n; i++) if (pods.loika[i] === id) return 1;
  }
  for (let i = 0; i < game.hold.pod_n; i++) if (game.hold.pod_loika[i] === id) return 1;
  return 0;
}

// The place in the creature list of Loika `id`, or -1.
export function creature_of(game, id) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) if (pl.cr_id[i] === id) return i;
  return -1;
}

// A free tile beside (x, y) for a second pod (the reference's freeAround): reachable ground that can be stood on, nothing on it, no rim
// line between. Returns y * 64 + x, or -1.
export function free_around(game, lv, x, y) {
  const grid = lv.grid;
  for (let k = 0; k < 8; k++) {
    const nx = x + NEXT_DX[k];
    const ny = y + NEXT_DY[k];
    if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) continue;
    if (!stand_ground(lv, nx, ny) || !grid.reach[ny * grid.w + nx]) continue;
    if (stand_on(game, lv, nx, ny, -1) || sites_rim_refuses(lv, x, y, nx, ny)) continue;
    return ny * 64 + nx;
  }
  return -1;
}

// ---------- taking her up ----------
// The Loika whose pod rides in the case, or NO_LOIKA: the case holds one sleeper.
export function night_case_sleeper(game) {
  for (let i = 0; i < game.hold.pod_n; i++) if (game.hold.pod_loika[i] !== NO_LOIKA) return game.hold.pod_loika[i];
  return NO_LOIKA;
}

// The check button in front of her pod, the pod at place `at` of the ground list: "Take her up", dimmed to "One sleeper only" when another
// rides in the case; no cradle free, nothing.
export function night_her_check(game) {
  if (game.night.confirm < 0 && night_case_sleeper(game) !== NO_LOIKA) return CHECK_ONE_SLEEPER;
  if (game.hold.pod_n >= HOLD_PODS && night_case_sleeper(game) === NO_LOIKA) return CHECK_NONE;
  return CHECK_TAKE_HER;
}

// The check button pressed in front of her pod. The first press opens the confirm and spends nothing; the second takes her up (her
// pod's row moves from the ground to the case) and returns 1: the take spends its light. A second sleeper is refused with a line
// and nothing spent.
export function night_her_confirm(game, at) {
  const pl = game_here(game);
  const check = night_her_check(game);
  if (check === CHECK_ONE_SLEEPER) {
    game_events_clear(game);
    game_msg_clear(game);
    game_count_press(game);
    game_note_add(game, { kind: MSG_ONE_SLEEPER, a: night_case_sleeper(game), b: 0, pri: NOTE_PRI_DAY, age: 0 });
    return 0;
  }
  if (game.night.confirm !== at) {
    night_set_confirm(game.night, at);
    return 0;
  }
  const id = pl.pod.loika[at];
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  pods_to_case(game, at);
  night_set_confirm(game.night, -1);
  game_emit(game, EV_TOOK_HER, id, 0);
  game_set_msg(game, MSG_TOOK_HER, id, 0);
  return 1;
}

// ← while the confirm is open (the Case's key does nothing): she is left asleep, nothing spent.
export function night_her_cancel(game) {
  night_set_confirm(game.night, -1);
}

// Dusk: the message box says so, and on a fed day names her (the first, and how many more).
export function night_dusk(game, until) {
  if (game.night.fed_n === 0) game_note_add(game, { kind: MSG_DUSK, a: until, b: 0, pri: NOTE_PRI_DAY, age: 0 });
  else game_note_add(game, { kind: MSG_DUSK_FED, a: game.night.fed_id[0], b: game.night.fed_n, pri: NOTE_PRI_DAY, age: 0 });
}

// Whether a Loika fed today counts at nightfall: she is not already asleep and has a name (the reference: a fed Loika without a name
// (S.named) is not closed, and not counted).
function fed_counts(game, id) {
  return !night_asleep(game, id) && game.night.name_no[id] !== 0;
}

// Creature `i` (named `id`) becomes her pod where she stands, or on a free tile round her when another pod lies there.
function close_into_pod(game, lv, i, id) {
  const pl = game_here(game);
  let at = pl.cr_y[i] * 64 + pl.cr_x[i];
  if (podw_at(pl.pod, pl.cr_x[i], pl.cr_y[i]) >= 0) {
    const free = free_around(game, lv, pl.cr_x[i], pl.cr_y[i]);
    if (free >= 0) at = free;
  }
  const x = at % 64;
  const y = (at / 64) | 0;
  podw_put_her(pl.pod, x, y, { ground: lv.ground, how: HOW_NIGHT, loika: id, bx: x, by: y });
  podw_set_id(pl.pod, pl.pod.n - 1, { sp: pl.cr_sp[i], idk: IDK_NIGHT, ida: id, idb: 0, name: game.night.name_no[id], gs: GS_NONE });
  podw_set_night(pl.pod, pl.pod.n - 1, game.days);
  game_cr_remove(game, i);
  game_emit(game, EV_CLOSED, id, 0);
}

// Nightfall: every named Loika fed today that stands in this place becomes her pod where she stands. A fed Loika of another place is not
// here to close: her place's level is not in hand (a later step keeps places apart).
export function night_fall(game, lv, until) {
  const pl = game_here(game);
  let fed = 0;
  let closed = 0;
  let first = NO_LOIKA;
  for (let k = 0; k < game.night.fed_n; k++) {
    const id = game.night.fed_id[k];
    if (!fed_counts(game, id)) continue;
    fed += 1;
    const i = creature_of(game, id);
    // only he wakes her (running, a Call in her hearing): one with her ease up is not closed into her pod (closeSleepers' "woken")
    if (i < 0 || pl.cr_ease[i] >= 1) continue;
    close_into_pod(game, lv, i, id);
    if (closed === 0) first = id;
    closed += 1;
  }
  if (fed === 0) game_note_add(game, { kind: MSG_NIGHT, a: until, b: 0, pri: NOTE_PRI_DAY, age: 0 });
  if (closed === 1) game_note_add(game, { kind: MSG_NIGHT_FED, a: first, b: 0, pri: NOTE_PRI_DAY, age: 0 });
  else if (closed > 1) game_note_add(game, { kind: MSG_NIGHT_FED_MORE, a: first, b: closed - 1, pri: NOTE_PRI_DAY, age: 0 });
}

const WAKING = creature_spec_new();   // the one a pod wakes as: its id, kind and tile; wake_here adds her doings

// She wakes on the tile her pod lay on, in this place, as the spec c says (id, kind, tile): her doings and her haunts for the new day as on
// any arrival, her first step with the next action (the turn's own creatures' turn has gone by).
function wake_here(game, lv, creature) {
  const cw = lv.cw;
  if (!cw) return;
  const doings = doings_new();
  haunts_doings(cw.seed, creature.id, doings);
  const hs = new Int16Array(SLOT_N);
  if (!haunts_on(doings, cw.sites, game.trip.turn, hs)) return;
  creature.wary = doings.wary;
  creature.drive = doings.drive;
  creature.late = doings.late;
  const i = game_cr_add(game, creature);
  if (i < 0) return;
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, hs[slot]);
  night_woke_set(game.night, creature.id);
}

// First light, or his coming into a place that lay through a night without him (rules/turn.mjs turn_place): the pods of hers on the ground
// of the place he stands in open and she stands on its tile. `say` adds the message box's line when that is not her bed (said at first
// light, not on the later arrival).
export function night_wake(game, lv, say) {
  const pods = game_here(game).pod;
  for (let i = 0; i < pods.n;) {
    if (pods.loika[i] === NO_LOIKA || pods.night[i] >= game.days) { i += 1; continue; }
    const id = pods.loika[i];
    const x = pods.x[i];
    const y = pods.y[i];
    const moved = x !== pods.bx[i] || y !== pods.by[i];
    const sp = pods.sp[i];
    podw_remove(pods, i);
    game_emit(game, EV_WOKE, id, 0);
    WAKING.id = id;
    WAKING.sp = sp;
    WAKING.x = x;
    WAKING.y = y;
    wake_here(game, lv, WAKING);
    if (moved && say) game_note_add(game, { kind: MSG_WOKE_SET, a: id, b: 0, pri: NOTE_PRI_DAY, age: 0 });
  }
}
