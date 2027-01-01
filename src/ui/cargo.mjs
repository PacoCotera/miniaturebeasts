// The Cargo screen (the Case): the screen's own state (open or shut, which place is chosen), the model of its places, the words on LVGL
// labels, and the picture painted into the view (render/cargo.mjs). It reads the hold and writes nothing in the game, as the reference's
// Case: opening it spends no light and the world does not move. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { HOLD_PODS, MAT_COUNT, SATCHEL, PUT_NONE, PUT_OK, PUT_NO_ROOM, PUT_BESIDE } from '../data/hold.mjs';
import {
  CELL_CRATE, CELL_POD, CELL_SUPPLY, CELL_SAMPLE, CELL_FRUIT, CELL_MAX, BAY, CRATE_X, CRATE_STEP, CRATE_Y, CRATE_W, CRATE_H, CRADLE_X,
  CRADLE_GAP, CRADLE_BASE, CRADLE_R_BIG, CRADLE_R_SMALL,
  SUPPLY_X, SUPPLY_STEP, SUPPLY_Y, SUPPLY_W, SUPPLY_H, SAMPLE_X, SAMPLE_STEP, SAMPLE_Y, SAMPLE_ROW, SAMPLE_W, SAMPLE_H, FRUIT_X, FRUIT_Y,
  FRUIT_PLACE_W, FRUIT_PLACE_H, MOVE_MIN,
} from '../data/cargo.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT } from '../data/codes.mjs';
import {
  WORD_CASE_TITLE, WORD_CASE_SEALED, WORD_CASE_GOES_HOME, WORD_CASE_SUPPLY, WORD_CASE_SUPPLY_LINE, WORD_CASE_FRUIT, WORD_CASE_FRUIT_HELD,
  WORD_CASE_FRUIT_NONE, WORD_CASE_CRATE_FREE,
  WORD_CASE_CRATE_FREE_HOW, WORD_CASE_CRADLE_FREE, WORD_CASE_CRADLE_FREE_HOW, WORD_CASE_PLACE_FREE, WORD_CASE_PLACE_FREE_HOW, WORD_CASE_POD,
  WORD_CASE_POD_HOW, WORD_CASE_POD_AT, WORD_CASE_TOOK,
  WORD_CASE_SLOT, WORD_CASE_CELL, WORD_CASE_STACK, WORD_CASE_BACK, WORD_LAND_OF_GROUND,
  WORD_PUT_DOWN, WORD_PUT_NO_ROOM, WORD_PUT_ASK, WORD_PUT_ASK_PLAIN, WORD_PUT_KEEP, WORD_PUT_KEEP_BACK,
} from '../data/hold-words.mjs';
import { WORD_MENU } from '../data/end-words.mjs';
import { pod_shell } from '../state/pod-shell.mjs';
import { hold_stack_count, hold_stack_item, hold_stack_size } from '../state/hold.mjs';
import { cassette_nth, cassette_carried } from '../state/cassette.mjs';
export function cargo_cassettes(game) { return cassette_carried(game.cassette); }   // the End screen asks the satchel count here too
import { CASSETTE_PIC_W, CASSETTE_PIC_H, CASSETTE_NONE } from '../data/cassette.mjs';
import { cassette_case_name, cassette_case_lines } from './cassette-lines.mjs';
import { cargo_draw } from '../render/cargo.mjs';
import { screen_root, screen_hide_message } from './screen.mjs';
import { bar_make, image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_SOIL, COL_BARK } from './parts.mjs';
import { topbar_make, topbar_put, topbar_case } from './topbar.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_clip, type_w } from './type.mjs';
import { HUD_SUPPLY2, HUD_SUPPLY2_AT, HUD_CASSETTE_CARD, HUD_CASSETTE_CARD_RARE } from '../data/hud.mjs';
import { WORD_PARTS, word_of_land } from '../data/words.mjs';
import { realm_land_kind, realm_open_land } from '../state/realm.mjs';
import { LAND_OPEN } from '../data/turn.mjs';
import { WORD_CASE_PAGES } from '../data/log-words.mjs';
import { tabs_show, tabs_hide, face_day_make, face_day_show, FACE_CASE } from './case-tabs.mjs';

import { PHASE_SEALED } from '../data/end.mjs';
import { end_lines_crate_name, end_lines_crate_when, end_lines_crate_has } from './end-lines.mjs';   // a sealed crate's label
import { loika_name_of } from '../data/loika-names.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { a_kind } from './wait-lines.mjs';
import { WORD_ASLEEP_IN_POD } from '../data/night-words.mjs';

const BIG = 3;   // the headlines and counts are the reference's type at 3x
const CASE_ROOM = 340;   // the width of the words under the brackets, in screen pixels

// The model of the places (plain arrays) and the screen's own state.
const cv = {
  cells: 0, sel: 0, carry: 0, end: 0,
  kind: new Uint8Array(CELL_MAX), idx: new Uint8Array(CELL_MAX), x: new Int16Array(CELL_MAX), y: new Int16Array(CELL_MAX),
  w: new Int16Array(CELL_MAX), h: new Int16Array(CELL_MAX),
  r: new Uint8Array(CELL_MAX), what: new Int8Array(CELL_MAX),
};
// end: the Case opened from End expedition: the tally takes its panel; down: PUT_*; ask: 1 while the put-down ask waits for ✓
const state = { open: 0, end: 0, sel_kind: -1, sel_idx: -1, ask: 0, down: PUT_NONE, from: 0 };
const obj = {
  top: null, tab: 0, sealed: 0, home_a: 0, home_b: 0, name: 0, how: 0, took: 0, line: 0, row: null,
  supply_icon: [0, 0, 0], supply_count: [0, 0, 0], sample_word: [], sample_count: [], sample_icon: [], cassette_dsc: [], fruit_word: 0,
};

function cell_add(kind, idx, box, radius) {
  const cell = cv.cells;
  cv.kind[cell] = kind; cv.idx[cell] = idx; cv.x[cell] = box.x; cv.y[cell] = box.y;
  cv.w[cell] = box.w; cv.h[cell] = box.h; cv.r[cell] = radius; cv.what[cell] = -1;
  cv.cells += 1;
}

// The places, as the reference's caseCells lays them: the crates, the pods' cradles, the supplies, the satchel's eight, the Fruit place (on
// a walk, which is always, until the Station's step).
function cells_fill(game) {
  cv.cells = 0;
  const radius = HOLD_PODS > 2 ? CRADLE_R_SMALL : CRADLE_R_BIG;
  for (let i = 0; i < BAY; i++) {
    cell_add(CELL_CRATE, i, { x: CRATE_X + i * CRATE_STEP, y: CRATE_Y, w: CRATE_W, h: CRATE_H }, 0);
    cv.what[cv.cells - 1] = i < game.bay.count ? 1 : -1;   // a crate sealed for home
  }
  for (let i = 0; i < HOLD_PODS; i++) {
    cell_add(CELL_POD, i, { x: CRADLE_X + i * (2 * radius + CRADLE_GAP), y: CRADLE_BASE - radius, w: 2 * radius, h: 2 * radius }, radius);
    cv.what[cv.cells - 1] = i < game.hold.pod_n ? pod_shell(game.hold.pod_loika[i], game.hold.pod_sp[i], game.hold.pod_ground[i]) : -1;
  }
  for (let i = 0; i < MAT_COUNT; i++) cell_add(CELL_SUPPLY, i, { x: SUPPLY_X + i * SUPPLY_STEP, y: SUPPLY_Y, w: SUPPLY_W, h: SUPPLY_H }, 0);
  for (let i = 0; i < SATCHEL; i++)
    cell_add(CELL_SAMPLE, i, { x: SAMPLE_X + (i & 3) * SAMPLE_STEP, y: SAMPLE_Y + (i >> 2) * SAMPLE_ROW, w: SAMPLE_W, h: SAMPLE_H }, 0);
  // the Fruit place is for a walk; after the end there is none
  if (game.phase !== PHASE_SEALED) cell_add(CELL_FRUIT, 0, { x: FRUIT_X, y: FRUIT_Y, w: FRUIT_PLACE_W, h: FRUIT_PLACE_H }, 0);
  cv.carry = game.carry;
  cv.end = state.end;
}

// The place the brackets are on: the one chosen, else the first sample's, else the first pod's, else
// the first supply (the reference's caseSel).
function sel_find(game) {
  for (let i = 0; i < cv.cells; i++) if (cv.kind[i] === state.sel_kind && cv.idx[i] === state.sel_idx) return i;
  const places = hold_stack_count(game.hold) + cassette_carried(game.cassette);
  const want = places > 0 ? CELL_SAMPLE : game.hold.pod_n > 0 ? CELL_POD : CELL_SUPPLY;
  for (let i = 0; i < cv.cells; i++) if (cv.kind[i] === want && cv.idx[i] === 0) return i;
  return 0;
}

// How far a place at (dx, dy) from the brackets is the way the pad points: the distance along it plus twice the distance across; -1 when
// it does not lie that way.
function move_score(action, dx, dy) {
  const horizontal = action === ACT_LEFT || action === ACT_RIGHT;
  const forward = horizontal ? dx : dy;
  const along = action === ACT_LEFT || action === ACT_UP ? -forward : forward;
  const across = Math.abs(horizontal ? dy : dx);
  return along <= MOVE_MIN ? -1 : along + across * 2;
}

// The nearest place the way the pad points from the brackets, or -1 when no place lies that way. ◀ ▶ stay in the brackets' row (the places
// that share their middle line); ▲ ▼ look at every place.
function sel_target(action) {
  const cx = cv.x[cv.sel] + (cv.w[cv.sel] >> 1);
  const cy = cv.y[cv.sel] + (cv.h[cv.sel] >> 1);
  let best = -1;
  let best_score = 1 << 30;
  for (let i = 0; i < cv.cells; i++) {
    if (i === cv.sel) continue;
    if ((action === ACT_LEFT || action === ACT_RIGHT) && cv.y[i] + (cv.h[i] >> 1) !== cy) continue;
    const score = move_score(action, cv.x[i] + (cv.w[i] >> 1) - cx, cv.y[i] + (cv.h[i] >> 1) - cy);
    if (score >= 0 && score < best_score) { best_score = score; best = i; }
  }
  return best;
}

// Moves the brackets to the nearest place the way the pad points; false when none lies that way (cargo_key turns the page instead).
function sel_move(action) {
  const best = sel_target(action);
  if (best < 0) return 0;
  state.sel_kind = cv.kind[best];
  state.sel_idx = cv.idx[best];
  return 1;
}

// 1 while a screen one of the menu's rows opened is up: ← from it is the menu again, on its row (main-keys.mjs). It is kept here, where
// the Case and the Log (which already read this file) can say "menu" on their way back.
export function menu_from() {
  return state.from;
}

export function menu_from_set(from) {
  state.from = from;
}

// The way back word of a page the menu's rows open (the Riding page): the menu while the menu opened it, else the field.
export function menu_back_word() {
  return state.from === 1 ? WORD_MENU : WORD_CASE_BACK;
}

// The way back: the menu while the Case was opened from it or from End expedition, else the field.
function cargo_back_word() {
  return state.end ? WORD_MENU : menu_back_word();
}

// The words of the Case's bottom line: what ✓ does ('' for nothing), the way back, "field", and the pages either side ("◀ Log, her pages ·
// ▶ Riding", the shorter form when the long one does not fit). "▶ Riding" shows only where ▶ turns the page: the brackets on the last
// place of their row; elsewhere the foot keeps its "◀ Log" part.
export function cargo_line_set(ok, back = cargo_back_word(), pages = 1) {
  const riding = sel_target(ACT_RIGHT) < 0;
  const forms = WORD_CASE_PAGES.map((form) => type_clean(riding ? form : form.split(' · ')[0]));
  line_show(obj.row, { ok: type_clean(ok), back: type_clean(back), forms: pages ? forms : [] });
}

export function cargo_is_open() {
  return state.open;
}

export function cargo_is_end() {
  return state.open && state.end;
}

// The Case opened from End expedition: the tally and what End will do take the panel under the tray.
export function cargo_open_end() {
  cargo_open();
  state.end = 1;
}

export function cargo_open() {
  cargo_return();
  state.end = 0;
  state.sel_kind = -1;
  state.sel_idx = -1;
}

// The Case again from the page beside it (the Log or Riding): the brackets stay where they were left.
// The Case of End expedition keeps its tally (end) across the turn.
export function cargo_return() {
  state.open = 1;
  state.ask = 0;
}

// The Case turned away to the Log or Riding: it is not up, but remembers whether it was End expedition's.
export function cargo_leave() {
  state.open = 0;
  state.ask = 0;
}

export function cargo_close() {
  state.open = 0;
  state.end = 0;
  state.ask = 0;
}

// The place of the pod the brackets are on in the case's list, or -1 (a free cradle, or another kind of place).
export function cargo_pod_sel(game) {
  cells_fill(game);
  const at = sel_find(game);
  return cv.kind[at] === CELL_POD && cv.idx[at] < game.hold.pod_n ? cv.idx[at] : -1;
}

// "Put the pod down here?" waits for the check button (1), or is not asked (0). Moving the brackets or leaving the Case drops it.
export function cargo_asking() {
  return state.ask;
}

// What the check button is on a pod, as the status says (rules/pods.mjs PUT_*): the screen's show reads it.
export function cargo_down_set(down) {
  state.down = down;
}

export function cargo_ask_set(ask) {
  state.ask = ask;
}

// The pad on the Case: it moves the brackets; off the left edge it turns the page back to the Log, off the right edge on to Riding (the
// reference's caseMove). Returns CASE_* . game: the game record (read).
const CASE_STAY = 0;
export const CASE_LOG = 1;
export const CASE_RIDING = 2;
export function cargo_key(game, action) {
  cells_fill(game);
  cv.sel = sel_find(game);
  state.sel_kind = cv.kind[cv.sel];
  state.sel_idx = cv.idx[cv.sel];
  state.ask = 0;
  if (action !== ACT_UP && action !== ACT_DOWN && action !== ACT_LEFT && action !== ACT_RIGHT) return CASE_STAY;
  if (sel_move(action) === 1) return CASE_STAY;
  return action === ACT_LEFT ? CASE_LOG : (action === ACT_RIGHT ? CASE_RIDING : CASE_STAY);
}

// A label in the reference's type, normal (2x) or big (3x).
function label_type(parent, colour, big) {
  return type_label_make(parent, colour, big ? TYPE_BIG : TYPE_NORMAL);
}

// Builds the objects the Case adds to the screen: its own top bar and bottom line over the world's, and the labels. All sit below the
// screen's edge until the Case is opened. hud: the pieces of the top bar ({ dsc, width, height } in the order of data/hud.mjs).
export function cargo_build(hud, day_dscs) {
  const root = screen_root();
  obj.top = topbar_make(root, hud);
  obj.day = face_day_make(obj.top.bar, day_dscs);   // the part of day's small picture in the bar
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.row = line_make(obj.line);
  obj.sealed = label_type(root, COL_BARK, 0);
  obj.home_a = label_type(root, COL_BARK, 0);
  obj.home_b = label_type(root, COL_BARK, 0);
  obj.name = label_type(root, COL_SOIL, 1);
  obj.how = label_type(root, COL_BARK, 0);
  obj.took = label_type(root, COL_BARK, 0);
  for (let i = 0; i < MAT_COUNT; i++) {
    obj.supply_icon[i] = image_make(root, hud[HUD_SUPPLY2[i]].dsc, 0, SCREEN_H);
    obj.supply_count[i] = label_type(root, COL_SOIL, 0);
  }
  obj.cassette_dsc = [hud[HUD_CASSETTE_CARD].dsc, hud[HUD_CASSETTE_CARD_RARE].dsc];   // by the cassette's rare flag
  for (let i = 0; i < SATCHEL; i++) {
    obj.sample_word.push(label_type(root, COL_SOIL, 0)); obj.sample_count.push(label_type(root, COL_SOIL, 0));
    obj.sample_icon.push(image_make(root, hud[HUD_CASSETTE_CARD].dsc, 0, SCREEN_H));   // a cassette's, in the places the samples leave
  }
  obj.fruit_word = label_type(root, COL_SOIL, 0);
  cargo_hide();
}

// A word at (x, y): clean, in the label's setting.
export function put(label, text, x, y) {
  lv.label_set_text(label, type_clean(text));
  lv.obj_set_pos(label, x, y);
}

// A word ending at x in the normal type; put_centre centres it on x, in the type its scale names (3: the big type).
export function put_right(label, text, x, y) {
  const clean = type_clean(text);
  put(label, clean, x - type_w(clean, 0), y);
}

export function put_centre(label, text, x, y, scale) {
  const clean = type_clean(text);
  put(label, clean, x - Math.round(type_w(clean, 0, scale) / 2), y);
}

// Every object of the Case below the screen's edge.
export function cargo_hide() {
  const all = [obj.line, obj.sealed, obj.home_a, obj.home_b, obj.name, obj.how, obj.took, obj.fruit_word];
  for (let i = 0; i < MAT_COUNT; i++) all.push(obj.supply_icon[i], obj.supply_count[i]);
  for (let i = 0; i < SATCHEL; i++) all.push(obj.sample_word[i], obj.sample_count[i], obj.sample_icon[i]);
  for (let i = 0; i < all.length; i++) lv.obj_set_pos(all[i], 0, SCREEN_H);
  tabs_hide();
  topbar_put(obj.top, SCREEN_H);
  lv.obj_set_pos(obj.day.img, 0, SCREEN_H);
}

// What lies under the brackets, in the reference's words: { name, how, took } as three lines (a line may be empty).
const thing = { name: '', how: '', took: '' };
function thing_fill(game) {
  const kind = cv.kind[cv.sel];
  const idx = cv.idx[cv.sel];
  thing.name = ''; thing.how = ''; thing.took = '';
  if (kind === CELL_CRATE) thing_crate(game, idx);
  else if (kind === CELL_POD) thing_pod(game, idx);
  else if (kind === CELL_SUPPLY) { thing.name = WORD_CASE_SUPPLY[idx]; thing.how = game.hold.mat[idx] + WORD_CASE_SUPPLY_LINE; }
  else if (kind === CELL_FRUIT) { thing.name = WORD_CASE_FRUIT; thing.how = game.carry ? WORD_CASE_FRUIT_HELD : WORD_CASE_FRUIT_NONE; }
  else thing_sample(game, idx);
}

// A crate sealed for home: its number, the day, what it holds; else a free place.
function thing_crate(game, idx) {
  if (idx >= game.bay.count) { thing.name = WORD_CASE_CRATE_FREE; thing.how = WORD_CASE_CRATE_FREE_HOW; return; }
  thing.name = end_lines_crate_name(game.bay, idx);
  thing.how = end_lines_crate_when(game.bay, idx);
  thing.took = end_lines_crate_has(game.bay, idx);
}

// The word of a pod's ground: open ground is the heath or the wood when the pod's own land (its atlas slot) is the Hills or Tallwood.
function pod_land_word(game, ground, atlas) {
  if (ground !== 0) return WORD_LAND_OF_GROUND[ground];
  return word_of_land(game.world === null ? LAND_OPEN : realm_open_land(realm_land_kind(game.world.realm, atlas)));
}

// Who the pod at cradle `at` is: the name the pod carries (the land in play's table names only its own mibi), else her kind ("an Azkon").
export function case_pod_who(hold, at) {
  const no = hold.pod_name[at];
  return no > 0 ? loika_name_of(no) : a_kind(WORD_SPECIES[hold.pod_sp[at]]);
}

// A pod in its cradle (a sleeper's pod is hers, by her name), else a free cradle.
function thing_pod(game, idx) {
  const hold = game.hold;
  if (idx >= hold.pod_n) { thing.name = WORD_CASE_CRADLE_FREE; thing.how = WORD_CASE_CRADLE_FREE_HOW; return; }
  const sleeper = hold.pod_loika[idx] >= 0;
  thing.name = sleeper ? case_pod_who(hold, idx) : WORD_CASE_POD;
  thing.how = (sleeper ? WORD_ASLEEP_IN_POD : WORD_CASE_POD_HOW) + WORD_CASE_TOOK[0] +
    pod_land_word(game, hold.pod_ground[idx], hold.pod_atlas[idx]) + WORD_CASE_TOOK[1] + hold.pod_day[idx];
  thing.took = WORD_CASE_POD_AT;
}

// A place of the satchel: its stack, else a free place.
function thing_sample(game, idx) {
  // after the samples' stacks come the cassettes
  const cassettes = cassette_nth(game.cassette, idx - hold_stack_count(game.hold));
  if (idx >= hold_stack_count(game.hold) && cassettes !== CASSETTE_NONE) {
    thing.name = cassette_case_name(game.cassette, cassettes);
    [thing.how, thing.took] = cassette_case_lines(game.cassette, cassettes, CASE_ROOM);
    return;
  }
  if (idx >= hold_stack_count(game.hold)) { thing.name = WORD_CASE_PLACE_FREE; thing.how = WORD_CASE_PLACE_FREE_HOW; return; }
  const item = hold_stack_item(game.hold, idx);
  const size = hold_stack_size(game.hold, item);
  thing.name = size > 1 ? WORD_CASE_STACK[item] + ' · ' + size : WORD_CASE_SLOT[item];
}

// Shows the Case: paints its face into the view picture and puts its words on the labels. view: the view's palette numbers; hart, art: the
// pictures; game: the game record (read). part: the part of day now (data/day.mjs PART_*), the Case's bar names it.
export function cargo_show(view, hart, art, game, part) {
  cells_fill(game);
  cv.sel = sel_find(game);
  cargo_draw(view, hart, art, cv);
  lv.obj_set_pos(obj.fruit_word, 0, SCREEN_H);   // the Fruit place's word is put back below if the place is there
  screen_hide_message();
  topbar_put(obj.top, 0);
  topbar_case(obj.top, WORD_CASE_TITLE, WORD_PARTS[part]);
  face_day_show(obj.day, part, type_clean(WORD_PARTS[part]));
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  tabs_show(view, FACE_CASE);   // the tabs of the Log, the Case and Riding; the Case's raised
  put(obj.sealed, WORD_CASE_SEALED, 36, 90);
  put_right(obj.home_a, WORD_CASE_GOES_HOME[0], 414, 112);
  put_right(obj.home_b, WORD_CASE_GOES_HOME[1], 414, 134);
  for (let i = 0; i < cv.cells; i++) cell_words(game, i);
  thing_fill(game);
  if (state.end) { thing.name = ''; thing.how = ''; thing.took = ''; cargo_line_set(''); }   // the tally's words are ui/end.mjs's
  else put_words(game, state.down);
  put(obj.name, type_clip(type_clean(thing.name), CASE_ROOM, BIG), 66, 422);
  put(obj.how, type_clip(type_clean(thing.how), CASE_ROOM, 2), 66, 452);
  put(obj.took, type_clip(type_clean(thing.took), CASE_ROOM, 2), 66, 474);
}

// On a pod of the case in a field (`down`: rules/pods.mjs PUT_*) the check button puts it down: its word, and the ask once it was pressed;
// with no free ground in front the button is empty and the third line says why. The Case's ✓ word stays empty elsewhere.
function put_words(game, down) {
  const pod = cargo_pod_sel(game);
  const asking = pod >= 0 && (down === PUT_OK || down === PUT_BESIDE) && state.ask === 1;
  if (!asking) state.ask = 0;
  if (pod < 0 || down === PUT_NONE) { cargo_line_set(''); return; }
  if (down === PUT_NO_ROOM) { cargo_line_set(''); [thing.how, thing.took] = WORD_PUT_NO_ROOM; return; }
  if (!asking) { cargo_line_set(WORD_PUT_DOWN); return; }
  thing.how = put_ask(game, pod, down === PUT_BESIDE ? 2 : 1);
  thing.took = WORD_PUT_KEEP;
  cargo_line_set(WORD_PUT_DOWN, WORD_PUT_KEEP_BACK, 0);   // the first ◀ ▶ only drops the ask: no pages in the foot
}

// The ask for the pod at cradle `pod`: `where` 1 is the tile in front ('... down here?'), 2 a tile beside him ('... down beside you?').
function put_ask(game, pod, where) {
  const who = game.hold.pod_loika[pod];
  return who >= 0 ? WORD_PUT_ASK[0] + case_pod_who(game.hold, pod) + WORD_PUT_ASK[where] : WORD_PUT_ASK_PLAIN[where];
}

// The words and picture that sit on place `i`: a supply's icon and count, a sample's word and count, the Fruit place's word.
function cell_words(game, i) {
  const x = cv.x[i];
  const y = cv.y[i];
  const idx = cv.idx[i];
  if (cv.kind[i] === CELL_SUPPLY) {
    lv.obj_set_pos(obj.supply_icon[idx], x + HUD_SUPPLY2_AT[idx][0], y + HUD_SUPPLY2_AT[idx][1]);
    put_centre(obj.supply_count[idx], '' + game.hold.mat[idx], x + 28, y + 40, 2);
  } else if (cv.kind[i] === CELL_SAMPLE) {
    const filled = idx < hold_stack_count(game.hold);
    const cassettes = cassette_nth(game.cassette, idx - hold_stack_count(game.hold));   // a cassette lies in the place after the stacks
    const shown = !filled && cassettes !== CASSETTE_NONE;
    const at = shown ? [x + ((cv.w[i] - CASSETTE_PIC_W) >> 1), y + ((cv.h[i] - CASSETTE_PIC_H) >> 1)] : [0, SCREEN_H];
    lv.obj_set_pos(obj.sample_icon[idx], ...at);
    if (shown) lv.image_set_src(obj.sample_icon[idx], obj.cassette_dsc[game.cassette.rare[cassettes]]);
    const item = filled ? hold_stack_item(game.hold, idx) : 0;
    put_centre(obj.sample_word[idx], filled ? WORD_CASE_CELL[item] : '', x + (cv.w[i] >> 1), y + 8, 2);
    put_right(obj.sample_count[idx], filled ? '' + hold_stack_size(game.hold, item) : '', x + cv.w[i] - 8, y + cv.h[i] - 20);
  } else if (cv.kind[i] === CELL_FRUIT) {
    put(obj.fruit_word, WORD_CASE_FRUIT, x + 10, y + 8);
  }
}
