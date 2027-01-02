// The night on a fed day (the reference's closeSleepers, wakeSleepers and the dusk and night lines, changed by the owner's ruling on issue
// 202, docs/differences.md). A Loika fed from the hand today is, at nightfall, a pod at her bed, in her place wherever he is: her token
// gives way to her pod on that tile, and she is out of the place's creatures. At the start of morning a pod of hers on the ground opens:
// she wakes on that tile and her day goes on; a pod in the case stays asleep to the walk's end. Her pod is
// one row (state/hold.mjs): it lies on the ground, then is taken into the case, and the same fields move. Writes only through state/;
// events and notes out. Her ease (running or a Call in her hearing wakes her) is the record's own (rules/ease.mjs): a Loika with her ease
// up at nightfall is not closed into her pod.
import { HOW_NIGHT, NO_LOIKA } from '../data/night.mjs';
import { CASSETTE_CARRIED } from '../data/cassette.mjs';
import {
  EV_CLOSED, EV_WOKE, EV_TOOK_HER, CHECK_CASE_FULL, CHECK_TAKE_HER, CHECK_SWAP, MSG_SWAPPED, MSG_SWAP_ASK, MSG_DUSK, MSG_NIGHT,
  MSG_DUSK_FED, MSG_NIGHT_FED,
  MSG_NIGHT_FED_MORE, MSG_DUSK_KINDS, MSG_NIGHT_KINDS, MSG_WOKE_SET, MSG_POD_OPENED, MSG_TOOK_HER, MSG_NIGHT_CASSETTE, MSG_BLOCK_LOIKA,
  MSG_POD_SHUT, MSG_NONE, ACT_UP, ACT_DOWN,
} from '../data/codes.mjs';
import {
  NOTE_PRI_DAY, PART_NIGHT, PART_MORNING, DAY_LIGHT, BED_LIGHT, PART_LEN, PART_DAWN, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, DAY_PART_N,
} from '../data/day.mjs';
import { IDK_NIGHT, GS_NONE, PUT_OK, PUT_BESIDE, SWAP_PLAIN } from '../data/hold.mjs';
import { SLOT_N, TILE_KEY, RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_DUSK2, RT_NIGHT } from '../data/creatures.mjs';
import { PLACE_RECS, MAP_W } from '../data/expedition.mjs';
import { game_emit, game_note_add, game_set_msg, game_here, game_place, game_press_start } from '../state/game.mjs';
import { game_note_drop, game_note_top, game_notes_quiet } from '../state/note-say.mjs';
import { podw_put_her, podw_set_id, podw_set_night, podw_remove, podw_at, podw_who, pod_who_code } from '../state/hold.mjs';
import {
  night_woke_set, night_set_confirm, night_swap_move, night_kind_settles, night_kind_airs, day_part, night_has_page, night_sleep_of,
  night_sleep_set,
  night_fed_add,
} from '../state/night.mjs';
import { weather_rain } from '../state/weather.mjs';
import { habit_row, ROW_GAZE, HAB_GAZE, GAZE_DAY_BIT } from '../data/habit.mjs';
import { ease_in_fog } from './ease.mjs';
import { doings_new, haunts_doings, haunts_on } from './haunts.mjs';
import { pod_shell } from '../state/pod-shell.mjs';
import { pods_to_case, pods_put_check, pods_put_down } from './pods.mjs';
import { hold_pod_room } from './hold.mjs';
import { bed_kept } from './bed.mjs';
import { target_at_dusk } from './target.mjs';
import { roster_bold } from '../state/roster.mjs';
import { game_cr_remove_at, game_cr_add, game_cr_haunts, creature_spec_new } from '../state/creature.mjs';


// One of the day's notes, at the day's priority: the dusk, night and morning lines and the cassette's.
function night_note(game, kind, first, second) {
  game_note_add(game, { kind, first, second, pri: NOTE_PRI_DAY, age: 0 });
}

// Is Loika `id` a pod now: on the ground of any place, or in the case? (Or gone home in a sealed crate: the realm never makes her again.)
export function night_asleep(game, id) {
  if (game.night.home[id]) return 1;
  for (let cell = 0; cell < PLACE_RECS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.count; i++) if (pods.loika[i] === id) return 1;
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

// ---------- taking her up ----------
// The check button in front of her pod, the pod at place `at`: "Take her up" while a cradle is free (her pod takes a cradle like any pod,
// owner 2026-12-04: the case may hold several sleepers); no cradle free, "Swap" when a pod of the Case can be put down (owner 2027-01-01,
// issue 259), else "Case full" (pods_case_full says why). While the question of the swap waits, ✓ answers it and says what the take's does.
export function night_her_check(game, lv, at) {
  if (hold_pod_room(game) || game.night.confirm === at) return CHECK_TAKE_HER;
  const put = pods_put_check(game, lv);
  return put === PUT_OK || put === PUT_BESIDE ? CHECK_SWAP : CHECK_CASE_FULL;
}

// The check button pressed in front of her pod. The first press opens the confirm and spends nothing; the second takes her up (her
// pod's row moves from the ground to the case) and returns 1: the take spends its light. With no cradle free the confirm is the swap's:
// its second press is night_her_swap's.
export function night_her_confirm(game, at) {
  if (game.night.confirm !== at) {
    night_set_confirm(game.night, at);
    return 0;
  }
  if (hold_pod_room(game) === 0) return 0;
  const who = podw_who(game_here(game).pod, at);
  game_press_start(game);
  const id = night_her_take(game, at);
  game_set_msg(game, MSG_TOOK_HER, id, who);
  return 1;
}

// Her pod at `at` goes into the case (the press has started): the step before's bump lines give way, the take says its own. Returns her id.
function night_her_take(game, at) {
  const id = game_here(game).pod.loika[at];
  game_note_drop(game, MSG_BLOCK_LOIKA);
  game_note_drop(game, MSG_POD_SHUT);
  game_notes_quiet(game);   // any other line still waiting (the night's, a found line) follows the take's
  pods_to_case(game, at);
  night_set_confirm(game.night, -1);
  game_emit(game, EV_TOOK_HER, id, 0);
  return id;
}

// The swap question is open and the Case is full: the marked row chosen (the Case's pod `game.night.swap`, or the way out after them).
// A pod goes down as the Case's own Put down does it, then she is taken up as the Take up does it, in one press. Returns 1 when the
// pod was put down and she was taken (the caller pays both takes' light); the way out leaves her asleep.
export function night_her_swap(game, lv, at) {
  const row = game.night.swap;
  if (row >= game.hold.pod_n) {
    night_her_cancel(game);
    return 0;
  }
  const her = podw_who(game_here(game).pod, at);
  const down = game.hold.pod_loika[row] === NO_LOIKA ? SWAP_PLAIN : pod_who_code(game.hold.pod_name[row], game.hold.pod_sp[row]);
  if (pods_put_down(game, lv, row) === 0) return 0;
  night_her_take(game, at);
  game_set_msg(game, MSG_SWAPPED, her, down);
  return 1;
}

// The status record's rows of the swap question: while the confirm waits with no cradle free its kind is the swap's, and each pod of
// the Case says who it is (NO_LOIKA for a plain one) and the picture it wears.
export function night_swap_fill(out, game) {
  const hold = game.hold;
  const on = game.night.confirm >= 0 && hold_pod_room(game) === 0;
  if (on) out.msg_kind = MSG_SWAP_ASK;
  out.swap_n = on ? hold.pod_n : 0;
  out.swap_row = game.night.swap;
  for (let i = 0; i < out.swap_n; i++) {
    out.swap_who[i] = hold.pod_loika[i] === NO_LOIKA ? NO_LOIKA : pod_who_code(hold.pod_name[i], hold.pod_sp[i]);
    out.swap_shell[i] = pod_shell(hold.pod_loika[i], hold.pod_sp[i], hold.pod_ground[i]);
  }
}

// Up or down while the swap question is open (no cradle free): the marked row moves, round the Case's pods and the way out.
export function night_her_swap_move(game, action) {
  if (hold_pod_room(game) === 1 || (action !== ACT_UP && action !== ACT_DOWN)) return;
  night_swap_move(game.night, action === ACT_UP ? -1 : 1, game.hold.pod_n + 1);
}

// Who the pod is that the take-her-up confirm asks about (her name, for the line).
export function night_confirm_who(game) {
  return podw_who(game_here(game).pod, game.night.confirm);
}

// ← while the confirm is open (the Case's key does nothing): she is left asleep, nothing spent.
export function night_her_cancel(game) {
  night_set_confirm(game.night, -1);
}

// Dusk: the message box says so, and on a fed day names her (the first, and how many more). With no target set, the first of them
// becomes the target, so the map's band points him to her (her pod, when night has fallen).
export function night_dusk(game, until) {
  if (game.night.fed_n === 0) {
    night_note(game, MSG_DUSK, until, 0);
    return;
  }
  // bonded ones not all of the Loika's kind, or one that airs her scales (she ate nothing from his hand): no "Loika" in the line
  const kinds = (game.night.fed_n > 1 && kinds_say(game, game.night.fed_id, game.night.fed_n, 2))
    || night_kind_airs(game.night.name_no[game.night.fed_id[0]] >> 8) === 1;
  night_note(game, kinds ? MSG_DUSK_KINDS : MSG_DUSK_FED, game.night.fed_id[0], dusk_count(game, kinds));
  target_at_dusk(game, game.night.fed_id[0]);
}

// The count the dusk line carries: how many were fed; 0 for a kind that settles (the Tuikis), whose line says she settled for him.
function dusk_count(game, kinds) {
  const settled = night_kind_settles(game.night.name_no[game.night.fed_id[0]] >> 8) === 1;
  return settled && !kinds ? 0 : game.night.fed_n;
}

// Whether the line of these `count` bonded ones (ids `ids`) cannot say "Loika": they are of more than one kind, or all of one kind from
// `from` up (a kind code: the name number's high byte; the Loika 0, the Tuikis 1) whose own line, if it has one, is kept.
function kinds_say(game, ids, count, from) {
  const first = game.night.name_no[ids[0]] >> 8;
  for (let k = 1; k < count; k++) if (game.night.name_no[ids[k]] >> 8 !== first) return true;
  return first >= from;
}

// Whether a Loika fed today counts at nightfall: she is not already asleep and has a name (the reference: a fed Loika without a name
// (S.named) is not closed, and not counted).
function fed_counts(game, id) {
  return !night_asleep(game, id) && game.night.name_no[id] !== 0;
}

// Creature `i` (named `id`) of the place at `cell` (of ground `ground`) becomes her pod at her bed, wherever he is: her page holds the
// bed (rules/bed.mjs, told when she took the fruit). Where her page holds none (a fed day kept in an older save) or another pod lies on
// her bed, she lies down where she stands.
function close_into_pod(game, cell, ground, i, id) {
  const pl = game_place(game, cell);
  const bed = bed_kept(game, id);
  const free = bed >= 0 && podw_at(pl.pod, bed & 255, bed >> 8) < 0;
  pod_made(game, cell, ground, i, free ? (bed >> 8) * TILE_KEY + (bed & 255) : pl.cr_y[i] * TILE_KEY + pl.cr_x[i]);
}

// Creature `i` of the place at `cell` is her pod on `tile` (y * TILE_KEY + x), closed this night: her name's plate goes with it, and she
// is out of the place's list of creatures.
export function pod_made(game, cell, ground, i, tile) {
  const pl = game_place(game, cell);
  const id = pl.cr_id[i];
  const x = tile % TILE_KEY;
  const y = (tile / TILE_KEY) | 0;
  podw_put_her(pl.pod, x, y, { ground, how: HOW_NIGHT, loika: id, bx: x, by: y });
  podw_set_id(pl.pod, pl.pod.count - 1, { sp: pl.cr_sp[i], idk: IDK_NIGHT, ida: id, idb: 0, name: game.night.name_no[id], gs: GS_NONE });
  podw_set_night(pl.pod, pl.pod.count - 1, game.days);
  game_cr_remove_at(game, cell, i);
  game_emit(game, EV_CLOSED, id, 0);
}

// Nightfall: every named Loika fed today that stands in this place becomes her pod at her bed. A fed Loika of another place is closed by
// night_fall_elsewhere, which needs the places' levels.
export function night_fall(game, lv, until) {
  const pl = game_here(game);
  let fed = 0;
  let closed = 0;
  let first = NO_LOIKA;
  let kinds = false;   // the ones closed are not all Loika, or of more than one kind: the line says no "Loika"
  for (let k = 0; k < game.night.fed_n; k++) {
    const id = game.night.fed_id[k];
    if (!fed_counts(game, id)) continue;
    fed += 1;
    const i = creature_of(game, id);
    // only he wakes her (running, a Call in her hearing): one with her ease up is not closed into her pod (closeSleepers' "woken")
    if (i < 0 || pl.cr_ease[i] >= 1) continue;
    close_into_pod(game, game.slot, lv.ground, i, id);
    if (closed === 0) first = id;
    else if (game.night.name_no[id] >> 8 !== game.night.name_no[first] >> 8) kinds = true;
    closed += 1;
  }
  if (closed > 1 && game.night.name_no[first] >> 8 !== 0) kinds = true;
  night_say_cassettes(game);   // first: of equal priority the first made stands on the night card, the rest wait for the next press
  if (fed === 0) night_note(game, MSG_NIGHT, until, 0);
  night_say_closed(game, first, closed, kinds);
}

// One line for each cassette in the satchel: it rides home with him.
function night_say_cassettes(game) {
  const cassettes = game.cassette;
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] === CASSETTE_CARRIED) night_note(game, MSG_NIGHT_CASSETTE, k, 0);
  }
}

// The press that crossed into night, for the places he is not in: a named Loika fed today and still wild in another place (the one she
// was last seen in, where he fed her) becomes her pod at her bed there, with no line (the message box tells of the place he stands in).
// `world`: the levels of the places the game holds, for the shell of a pod (the ground).
export function night_fall_elsewhere(game, world) {
  for (let k = 0; k < game.night.fed_n; k++) {
    const id = game.night.fed_id[k];
    const cell = game.her.seen_cell[id];
    if (cell < 0 || cell === game.slot || world.lv[cell] === null || !fed_counts(game, id)) continue;
    const pl = game_place(game, cell);
    let i = 0;
    while (i < pl.cr_n && pl.cr_id[i] !== id) i++;
    if (i < pl.cr_n && pl.cr_ease[i] === 0) close_into_pod(game, cell, world.lv[cell].ground, i, id);
  }
}

// The line of the pods closed: the first one's name, and how many more.
function night_say_closed(game, first, closed, kinds) {
  if (closed === 1) night_note(game, MSG_NIGHT_FED, first, 0);
  else if (closed > 1) night_note(game, kinds ? MSG_NIGHT_KINDS : MSG_NIGHT_FED_MORE, first, closed - 1);
}

// A Loika fed from the hand in the night itself lies down in her pod at her bed: the fall of night that closes the day's fed ones
// has gone by, and nothing else would close her (internal issue 211). Before night this does nothing: her fruit is then the day's.
// `i`: her place in the creatures of this place.
export function night_close_fed_now(game, lv, i) {
  const id = game_here(game).cr_id[i];
  if (day_part(game.spent) !== PART_NIGHT || !fed_counts(game, id)) return;
  close_into_pod(game, game.slot, lv.ground, i, id);
  night_say_closed(game, id, 1, false);
}

// A named Tuikis that settled for him in the night itself lies down in her pod where she stands, as a Loika fed in the night does: the
// fall of night that closes the day's bonded ones has gone by. Called after the creatures' turn.
export function night_close_settled_now(game, lv) {
  if (day_part(game.spent) !== PART_NIGHT) return;
  const pl = game_here(game);
  for (let k = 0; k < game.night.fed_n; k++) {
    const id = game.night.fed_id[k];
    if (game.night.name_no[id] < 256 || !fed_counts(game, id)) continue;
    const i = creature_of(game, id);
    if (i < 0 || pl.cr_ease[i] >= 1) continue;
    close_into_pod(game, game.slot, lv.ground, i, id);
    night_say_closed(game, id, 1, false);
  }
}

const WAKING = creature_spec_new();   // the one a pod wakes as: its id, kind and tile; wake_here adds her doings

// She wakes on the tile her pod lay on, in this place, as the spec c says (id, kind, tile): her doings and her haunts for the new day as on
// any arrival, her first step with the next action (the turn's own creatures' turn has gone by).
function wake_here(game, lv, creature, always) {
  const cw = lv.cw;
  if (!cw) return;
  const doings = doings_new();
  haunts_doings(cw.seed, creature.id, doings);
  const hs = new Int16Array(SLOT_N);
  if (!haunts_on(doings, cw.sites, game.trip.turn, hs) && always !== 1) return;
  creature.wary = doings.wary;
  creature.drive = doings.drive;
  creature.late = doings.late;
  const i = game_cr_add(game, creature);
  if (i < 0) return;
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, hs[slot]);
  night_woke_set(game.night, creature.id);
}

// Creature `i` of the place at `cell` is gone from its creatures: her pod is her (a record that kept both: rules/nap.mjs).
export function creature_gone(game, cell, i) {
  game_cr_remove_at(game, cell, i);
}

// The pod at `i` of the place he stands in opens: she stands on its tile (`always`: she stands even where her haunts find no place).
export function pod_opens(game, lv, i, always) {
  const pods = game_here(game).pod;
  WAKING.id = pods.loika[i];
  WAKING.sp = pods.sp[i];
  WAKING.x = pods.x[i];
  WAKING.y = pods.y[i];
  // She wakes as herself: her bold is the realm list's (the blank spec holds 0); one the list does not hold wakes with bold 0. The list
  // holds no other field of the creature (shed_exp is read from the list itself; her doings and haunts are drawn in wake_here).
  WAKING.bold = roster_bold(game.roster, WAKING.id);
  podw_remove(pods, i);
  game_emit(game, EV_WOKE, WAKING.id, 0);
  wake_here(game, lv, WAKING, always);
}

// Is the pod at `at` one of hers that opens now, on her own bed (the one that lies off it has its own line)?
function opens_on_bed(game, pods, at) {
  if (pods.loika[at] === NO_LOIKA || pods.night[at] >= game.days) return 0;
  return pods.x[at] === pods.bx[at] && pods.y[at] === pods.by[at] ? 1 : 0;
}

// Her pod is open: no line that says she sleeps in it is said, whether it waits or stands in the box's fields (the next slice of a rest
// would put the box's line back as a new one, so it would come up again in the morning).
function opened_drop(game) {
  game_note_drop(game, MSG_NIGHT_FED);
  game_note_drop(game, MSG_NIGHT_FED_MORE);
  game_note_drop(game, MSG_NIGHT_KINDS);
  const kind = game.msg_kind;
  if (kind === MSG_NIGHT_FED || kind === MSG_NIGHT_FED_MORE || kind === MSG_NIGHT_KINDS) game_set_msg(game, MSG_NONE, 0, 0);
}

// The one line for the pods that open on their beds now: the first's name and how many others. It stands over the turn's news, so the news
// that still waits shows on the press after it. Said before they open (their rows go).
function opened_say(game, pods) {
  let first = NO_LOIKA;
  let others = 0;
  for (let at = 0; at < pods.count; at++) {
    if (opens_on_bed(game, pods, at) === 0) continue;
    if (first === NO_LOIKA) first = pods.loika[at];
    else others += 1;
  }
  if (first === NO_LOIKA) return;
  opened_drop(game);
  night_note(game, MSG_POD_OPENED, first, others);
  game_note_top(game, MSG_POD_OPENED);
}

// The start of morning, or his coming into a place after it (rules/turn.mjs): the pods of hers on the ground of the place he stands in
// open and she stands on its tile. Before morning they stay shut: her pod holds through the night and the dawn (issue 202). `say` adds the
// message box's line (said at the morning, not on the later arrival): where her pod was not her bed, that she woke where it lay; the pods
// that opened on their beds, once for all of them (the first's name and how many others), over the turn's news.
export function night_wake(game, lv, say) {
  if (day_part(game.spent) < PART_MORNING) return;
  const pods = game_here(game).pod;
  if (say) opened_say(game, pods);
  for (let i = 0; i < pods.count;) {
    if (pods.loika[i] === NO_LOIKA || pods.night[i] >= game.days) { i += 1; continue; }
    const id = pods.loika[i];
    const moved = pods.x[i] !== pods.bx[i] || pods.y[i] !== pods.by[i];
    pod_opens(game, lv, i, 0);
    if (moved && say) night_note(game, MSG_WOKE_SET, id, 0);
  }
}

// Is it the midday part of the day: 1 or 0.
export function creatures_midday(spent) {
  return day_part(spent) === PART_MIDDAY ? 1 : 0;
}

// The routine part of day for the clock's part: the dusk's last BED_LIGHT light is a part of its own when `late_dusk` is asked for (the
// reference's routinePart; its placement at arrival reads the clock's part).
export function creatures_rt_part(spent, late_dusk) {
  const part = day_part(spent);
  if (part === PART_DAWN) return RT_DAWN;
  if (part === PART_MORNING) return RT_MORNING;
  if (part === PART_MIDDAY) return RT_MIDDAY;
  if (part === PART_AFTERNOON) return RT_AFTERNOON;
  if (part === PART_DUSK) return late_dusk && spent >= DAY_LIGHT - PART_LEN[DAY_PART_N - 1] - BED_LIGHT ? RT_DUSK2 : RT_DUSK;
  return RT_NIGHT;
}

// Is her gaze still to come today (a Wickle's, data/habit.mjs HAB_GAZE): it is the dusk it may begin in (creatures_tick's rt, not the
// last BED_LIGHT of it), she is named, her gaze not begun today, no rain, no fog, she not hiding and not stirred. Then she does not
// settle: the count is not kept and does not hold her, so she goes to her edge and looks up (rules/habit.mjs gaze_due asks this too, so
// the two cannot differ). Once it has ended or been lost, or the air or the hour forbids it, she settles as any other.
export function gaze_to_come(game, i) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (habit_row(place.cr_sp[i], HAB_GAZE) !== ROW_GAZE || creatures_rt_part(game.spent, 1) !== RT_DUSK) return 0;
  if (night_has_page(game.night, id) === 0 || (night_sleep_of(game.night, id) & GAZE_DAY_BIT) !== 0) return 0;
  if (weather_rain(game.weather, game.cell % MAP_W) || ease_in_fog() !== 0) return 0;
  return place.cr_hide[i] === 0 && place.cr_ease[i] === 0 ? 1 : 0;
}

// ---------- a bond kept by a scene that plays on the spot (a Tuliko's airing, rules/air.mjs) ----------
// Is she named, one of the kinds that has a page?
export function night_scene_named(game, id) {
  return night_has_page(game.night, id);
}

// Is the bit `bit` of her day's record (night.sleep) set.
export function night_scene_marked(game, id, bit) {
  return (night_sleep_of(game.night, id) & bit) !== 0 ? 1 : 0;
}

// A bit of her day's record (night.sleep): set when `on` is 1, else cleared.
export function night_scene_mark(game, id, bit, on) {
  const record = night_sleep_of(game.night, id);
  night_sleep_set(game.night, id, on === 1 ? record | bit : record & ~bit);
}

// She is one of the day's bonded, unless the bit `bit` of her day's record says the watch was broken.
export function night_scene_bond(game, id, bit) {
  if ((night_sleep_of(game.night, id) & bit) === 0) night_fed_add(game.night, id);
}
