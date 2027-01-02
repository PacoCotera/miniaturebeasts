// Her page (the reference's openHer, herKey, drawHer, herState and screenLoika), as rules: writing when and where a Loika was met, which
// Loika the screen names, and the facts her page says, as plain numbers. Writes only through state/ (her_met_put) and the caller's own
// record (her_new, filled again each time); the ui reads the record and never calls a rule.
import { MAP_CELLS, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import {
  HER_STATE_NONE, HER_STATE_FED, HER_STATE_ASLEEP,
  HER_STATE_CASE, HER_STATE_HOME, HER_PLACES_OF_KIND, HER_POD_NONE, HER_POD_BED, HER_POD_CASE, HER_POD_HOME, HER_HABIT_HELD,
} from '../data/her.mjs';
import { HAB_NONE, HAB_N, habit_sample, REC_NOTED, REC_KEPT } from '../data/habit.mjs';
import { DAY_PART_N } from '../data/day.mjs';
import { MAT_D } from '../data/hold.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { realm_land_written } from '../state/realm.mjs';
import { her_met_put } from '../state/her.mjs';
import { young_fill } from './young.mjs';
import { sharpen_left } from './sharpen.mjs';
import { book_from } from '../state/book.mjs';
import { day_part, night_rec, night_is_routine } from '../state/night.mjs';
import { her_pages, her_pages_new } from '../state/her-list.mjs';

// A Loika is met and named, here, now: her page keeps the four facts of it and the turn (realm: the realm's lands,
// for the word of the place).
export function her_met(game, realm, id) {
  const from = book_from(game.start_cell, game.cell);
  const land = realm_land_written(game.world, realm.land[game.cell]);
  her_met_put(game.her, id, { day: game.exp_n, turn: game.days + 1, part: day_part(game.spent), land, from });
}

const PAGES = her_pages_new();

export function her_record_new() {
  return {
    id: -1, name_no: 0, met_count: 0, at: 0, pages: 0,
    // a kind's page (her_kind_fill): 1, the kind's number, how many of it are counted, the land most were met in, its place among the kinds
    is_kind: 0, kind_sp: 0, kind_n: 0, kind_land: 0, kind_at: 0, kind_of: 0,
    met: 0, day: 0, turn: 0, part: 0, land: 0, from: 0,
    seen: 0, seen_today: 0, seen_turn: 0, seen_land: 0, find: 0,
    state: HER_STATE_NONE, home_day: 0, pod: HER_POD_NONE,
    // where she keeps: a row a haunt, its parts as bits
    keep_n: 0, keep_haunt: new Uint8Array(DAY_PART_N), keep_parts: new Uint8Array(DAY_PART_N),
    // her kind when the Station knows it (the line under where she keeps says how her kind comes), else -1
    how: -1,
    // what he has been shown of her habits, by habit code: her record of it (REC_NOTED, REC_KEPT, the GOT_* bits) and HER_HABIT_HELD when
    // her keepsake of it is still in the Case; 0 when no range of it was noted
    habit: new Uint8Array(HAB_N),
    // the block "Her young may land" (rules/young.mjs): 1 when the baked table has her, then each bar's part as its first step and width
    young: 0, tint_lo: 0, tint_n: 0, eyes_lo: 0, eyes_n: 0,
    // the notes he can still sharpen with Data today (rules/sharpen.mjs)
    sharp_left: 0,
    // the Data she carries: a refused sharpening says it beside the price
    sharp_data: 0,
  };
}

// Is the keepsake `item` that Loika `id` left still in the satchel.
function sample_held(game, id, item) {
  for (let i = 0; i < game.hold.sample_n; i++) if (game.hold.sample_from[i] === id && game.hold.sample_item[i] === item) return 1;
  return 0;
}

// What he has been shown of her habits (the reference's drawHer: one block for each habit with a range noted): her record of each, and
// whether the keepsake she gave of it is still in the Case.
function habits_fill(out, game, id) {
  for (let hab = HAB_NONE + 1; hab < HAB_N; hab++) {
    const bits = night_rec(game.night, id, hab);
    const noted = (bits & REC_NOTED) !== 0;
    const held = noted && (bits & REC_KEPT) !== 0 && sample_held(game, id, habit_sample(game.night.name_no[id] >> 8, hab)) === 1;
    out.habit[hab] = noted ? bits | (held ? HER_HABIT_HELD : 0) : 0;
  }
}

// Where her own pod is: in the Case, lying in a place (at her bed), or gone home in a crate; none when she has made none (or
// it has not been seen again).
function pod_of(game, id) {
  for (let i = 0; i < game.hold.pod_n; i++) if (game.hold.pod_loika[i] === id) return HER_POD_CASE;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.count; i++) if (pods.loika[i] === id) return HER_POD_BED;
  }
  return game.night.home[id] !== 0 ? HER_POD_HOME : HER_POD_NONE;
}

// Her state line (the reference's herState :1819): gone home first, which says the expedition it went home in; then her pod in the Case,
// asleep in her pod in a place, fed today.
function state_of(game, id, pod) {
  if (game.night.home[id] !== 0) return HER_STATE_HOME;
  if (pod === HER_POD_CASE) return HER_STATE_CASE;
  if (pod === HER_POD_BED) return HER_STATE_ASLEEP;
  return night_is_routine(game.night, id) === 1 && game.night.fed[id] !== 0 ? HER_STATE_FED : HER_STATE_NONE;
}

// The row of haunt `kind` in her keeps, started at the end when it has none.
function keep_row(out, kind) {
  let row = 0;
  while (row < out.keep_n && out.keep_haunt[row] !== kind) row++;
  if (row === out.keep_n) {
    out.keep_haunt[row] = kind;
    out.keep_parts[row] = 0;
    out.keep_n++;
  }
  return row;
}

// Where she keeps (the reference's herKeeps): one row for each haunt kind in the order of the day's parts, with the parts she was noted
// there as bits; a part with no kind has no row. Her bed seen (bed_seen) is a row of its own after them when no part is her bed.
function keeps_fill(out, game, id) {
  out.keep_n = 0;
  const own = HER_PLACES_OF_KIND.get(out.name_no >> 8) ?? null;   // a kind with places of its own says them, by its table
  for (let part = 0; part < DAY_PART_N; part++) {
    const kind = own !== null ? own[part] : game.her.keep_k[id * DAY_PART_N + part];
    if (kind !== 0) out.keep_parts[keep_row(out, kind)] |= 1 << part;
  }
  if (game.her.bed_seen[id] !== 0) keep_row(out, HINT_BED);
}

// Fills the record for the page of the kind `sp`, which counts the named ones of it that are not listed: the page of a kind holds
// no Loika's facts, so every one of them is blank. A kind that has no such ones (none in the list) is page 1 of 1 with none.
export function her_kind_fill(out, game, sp) {
  her_pages(game, PAGES);
  const row = PAGES.kinds.findIndex((kind) => kind.sp === sp);
  Object.assign(out, her_record_new());
  out.is_kind = 1;
  out.kind_sp = sp;
  out.name_no = sp << 8;
  out.met_count = PAGES.ids.length;
  out.pages = PAGES.ids.length + PAGES.kinds.length;
  out.kind_n = row < 0 ? 0 : PAGES.kinds[row].count;
  out.kind_land = row < 0 ? 0 : PAGES.kinds[row].land;
  out.kind_at = row + 1;
  out.kind_of = PAGES.kinds.length;
}

// Can her page open the map on her ("Find her")? She has been seen, and he is on an expedition, where the map is.
export function her_can_find(game, id) {
  return game.her.seen_cell[id] >= 0 && (game.phase === PHASE_PLACE || game.phase === PHASE_MAP) ? 1 : 0;
}

// Where and when she was last seen.
function seen_fill(out, game, realm, id) {
  out.seen = game.her.seen_cell[id] >= 0 ? 1 : 0;
  out.seen_today = game.her.seen_turn[id] === game.days ? 1 : 0;
  out.seen_turn = game.her.seen_turn[id] + 1;   // the T the page says: the turns are counted from T1
  out.seen_land = out.seen === 1 ? realm_land_written(game.world, realm.land[game.her.seen_cell[id]]) : 0;
}

// Fills the record for the page of Loika `id`: her place in the order met, the facts of her meeting, where and when she was last seen
// (realm: the realm's lands), her state and her pod.
export function her_fill(out, game, realm, id) {
  out.is_kind = 0;
  out.id = id;
  out.name_no = game.night.name_no[id];
  her_pages(game, PAGES);
  out.met_count = PAGES.ids.length;   // "n of m" runs over the listed ones only
  out.at = PAGES.ids.indexOf(id) + 1;   // 0 for a page opened on one who is not listed
  out.pages = PAGES.ids.length + PAGES.kinds.length;
  out.met = game.her.day[id] > 0 ? 1 : 0;
  out.day = game.her.day[id];
  out.turn = game.her.turn[id];
  out.part = game.her.part[id];
  out.land = game.her.land[id];
  seen_fill(out, game, realm, id);
  out.find = her_can_find(game, id);
  out.from = game.her.from[id];
  out.pod = pod_of(game, id);
  out.state = state_of(game, id, out.pod);
  out.home_day = game.night.home[id];
  habits_fill(out, game, id);
  // her young are the Loika's: an Untuva's page has no such block
  if (night_is_routine(game.night, id) === 1) young_fill(out, realm.seed, id);
  else out.young = 0;
  out.sharp_left = sharpen_left(game);
  out.sharp_data = game.hold.mat[MAT_D];
  keeps_fill(out, game, id);
  out.how = out.name_no >> 8;   // how her kind comes home: said from the first meeting, before the Station knows the kind
}

