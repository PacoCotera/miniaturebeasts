// The Cargo screen (the Case): the screen's own state (open or shut, which place is chosen), the model of its places, the words on LVGL labels, and the picture painted into the view (render/cargo.mjs).
// It reads the hold and writes nothing in the game, as the reference's Case: opening it spends no light and the world does not move. Only LVGL's own calls, from api.json.
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_PIXEL } from '../lvgl/gen/consts.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { HOLD_PODS, MAT_COUNT, SATCHEL } from '../data/hold.mjs';
import {
  CELL_CRATE, CELL_POD, CELL_SUPPLY, CELL_SAMPLE, CELL_FRUIT, CELL_MAX, BAY, CRATE_X, CRATE_STEP, CRATE_Y, CRATE_W, CRATE_H, CRADLE_X, CRADLE_GAP, CRADLE_BASE, CRADLE_R_BIG, CRADLE_R_SMALL,
  SUPPLY_X, SUPPLY_STEP, SUPPLY_Y, SUPPLY_W, SUPPLY_H, SAMPLE_X, SAMPLE_STEP, SAMPLE_Y, SAMPLE_ROW, SAMPLE_W, SAMPLE_H, FRUIT_X, FRUIT_Y, FRUIT_PLACE_W, FRUIT_PLACE_H, MOVE_MIN,
} from '../data/cargo.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT } from '../data/walk.mjs';
import {
  WORD_CASE_TITLE, WORD_CASE_SEALED, WORD_CASE_GOES_HOME, WORD_CASE_SUPPLY, WORD_CASE_SUPPLY_LINE, WORD_CASE_FRUIT, WORD_CASE_FRUIT_HELD, WORD_CASE_FRUIT_NONE, WORD_CASE_CRATE_FREE,
  WORD_CASE_CRATE_FREE_HOW, WORD_CASE_CRADLE_FREE, WORD_CASE_CRADLE_FREE_HOW, WORD_CASE_PLACE_FREE, WORD_CASE_PLACE_FREE_HOW, WORD_CASE_POD, WORD_CASE_POD_HOW, WORD_CASE_POD_AT, WORD_CASE_TOOK,
  WORD_CASE_SLOT, WORD_CASE_STACK, WORD_CASE_BACK, WORD_LAND_OF_GROUND,
} from '../data/hold-words.mjs';
import { hold_stack_count, hold_stack_item, hold_stack_size } from '../state/hold.mjs';
import { cargo_draw } from '../render/cargo.mjs';
import { bar_make, label_make, screen_root, screen_hide_message } from './screen.mjs';
import { lines_ascii } from './lines.mjs';
import { PHASE_SEALED } from '../data/end.mjs';
import { end_lines_crate_name, end_lines_crate_when, end_lines_crate_has } from './end-lines.mjs';   // step 7: a sealed crate's label
import { loika_name } from '../data/loika-names.mjs';
import { WORD_ASLEEP_IN_POD } from '../data/night-words.mjs';

const COL_BACK = 0x1a1725;
const COL_TEXT = 0xf4f0ea;
const COL_DIM = 0xa09cb8;
const COL_SOIL = 0x4b3023;
const COL_BARK = 0x7d5435;
const PAD = 8;
const LETTER_W = 8;
const PIXEL_W = 16;   // the 16 px pixel font's advance

// The model of the places (plain arrays) and the screen's own state.
const cv = {
  n: 0, sel: 0, carry: 0, end: 0,
  kind: new Uint8Array(CELL_MAX), idx: new Uint8Array(CELL_MAX), x: new Int16Array(CELL_MAX), y: new Int16Array(CELL_MAX), w: new Int16Array(CELL_MAX), h: new Int16Array(CELL_MAX),
  r: new Uint8Array(CELL_MAX), what: new Int8Array(CELL_MAX),
};
const state = { open: 0, end: 0, sel_kind: -1, sel_idx: -1 };   // end: the Case opened from End expedition (step 7): the tally takes its panel
const obj = {
  top: 0, top_title: 0, tab: 0, sealed: 0, home_a: 0, home_b: 0, name: 0, how: 0, took: 0, line: 0, line_back: 0,
  supply_name: [0, 0, 0], supply_count: [0, 0, 0], sample_word: [], sample_count: [], fruit_word: 0,
};

function cell_add(kind, idx, x, y, w, h, r) {
  const n = cv.n;
  cv.kind[n] = kind; cv.idx[n] = idx; cv.x[n] = x; cv.y[n] = y; cv.w[n] = w; cv.h[n] = h; cv.r[n] = r; cv.what[n] = -1;
  cv.n += 1;
}

// The places, as the reference's caseCells lays them: the crates, the pods' cradles, the supplies, the satchel's eight, the Fruit place (on a walk, which is always, until the Station's step).
function cells_fill(g) {
  cv.n = 0;
  const radius = HOLD_PODS > 2 ? CRADLE_R_SMALL : CRADLE_R_BIG;
  for (let i = 0; i < BAY; i++) {
    cell_add(CELL_CRATE, i, CRATE_X + i * CRATE_STEP, CRATE_Y, CRATE_W, CRATE_H, 0);
    cv.what[cv.n - 1] = i < g.bay.n ? 1 : -1;   // step 7: a crate sealed for home
  }
  for (let i = 0; i < HOLD_PODS; i++) {
    cell_add(CELL_POD, i, CRADLE_X + i * (2 * radius + CRADLE_GAP), CRADLE_BASE - radius, 2 * radius, 2 * radius, radius);
    cv.what[cv.n - 1] = i < g.hold.pod_n ? g.hold.pod_ground[i] : -1;
  }
  for (let i = 0; i < MAT_COUNT; i++) cell_add(CELL_SUPPLY, i, SUPPLY_X + i * SUPPLY_STEP, SUPPLY_Y, SUPPLY_W, SUPPLY_H, 0);
  for (let i = 0; i < SATCHEL; i++) cell_add(CELL_SAMPLE, i, SAMPLE_X + (i & 3) * SAMPLE_STEP, SAMPLE_Y + (i >> 2) * SAMPLE_ROW, SAMPLE_W, SAMPLE_H, 0);
  if (g.phase !== PHASE_SEALED) cell_add(CELL_FRUIT, 0, FRUIT_X, FRUIT_Y, FRUIT_PLACE_W, FRUIT_PLACE_H, 0);   // step 7: the Fruit place is for a walk; after the end there is none
  cv.carry = g.carry;
  cv.end = state.end;
}

// The place the brackets are on: the one chosen, else the first sample's, else the first pod's, else the first supply (the reference's caseSel).
function sel_find(g) {
  for (let i = 0; i < cv.n; i++) if (cv.kind[i] === state.sel_kind && cv.idx[i] === state.sel_idx) return i;
  const want = hold_stack_count(g.hold) > 0 ? CELL_SAMPLE : g.hold.pod_n > 0 ? CELL_POD : CELL_SUPPLY;
  for (let i = 0; i < cv.n; i++) if (cv.kind[i] === want && cv.idx[i] === 0) return i;
  return 0;
}

// Moves the brackets to the nearest place the way the pad points; false when no place lies that way (the reference then turns to its Log or Riding, which are later steps').
function sel_move(action) {
  const cx = cv.x[cv.sel] + (cv.w[cv.sel] >> 1);
  const cy = cv.y[cv.sel] + (cv.h[cv.sel] >> 1);
  let best = -1;
  let best_score = 1 << 30;
  for (let i = 0; i < cv.n; i++) {
    if (i === cv.sel) continue;
    const dx = cv.x[i] + (cv.w[i] >> 1) - cx;
    const dy = cv.y[i] + (cv.h[i] >> 1) - cy;
    const along = action === ACT_LEFT ? -dx : action === ACT_RIGHT ? dx : action === ACT_UP ? -dy : dy;
    const across = action === ACT_LEFT || action === ACT_RIGHT ? (dy < 0 ? -dy : dy) : (dx < 0 ? -dx : dx);
    if (along <= MOVE_MIN) continue;
    const score = along + across * 2;
    if (score < best_score) { best_score = score; best = i; }
  }
  if (best < 0) return 0;
  state.sel_kind = cv.kind[best];
  state.sel_idx = cv.idx[best];
  return 1;
}

// The Case's own bottom line, for the words of the faces that open from it (step 7).
export function cargo_line() {
  return obj.line;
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
  state.open = 1;
  state.end = 0;
  state.sel_kind = -1;
  state.sel_idx = -1;
}

export function cargo_close() {
  state.open = 0;
  state.end = 0;
}

// The pad on the Case: it moves the brackets. g: the game record (read).
export function cargo_key(g, action) {
  cells_fill(g);
  cv.sel = sel_find(g);
  state.sel_kind = cv.kind[cv.sel];
  state.sel_idx = cv.idx[cv.sel];
  if (action === ACT_UP || action === ACT_DOWN || action === ACT_LEFT || action === ACT_RIGHT) sel_move(action);
}

export function label_pixel(parent, colour) {
  const label = label_make(parent, colour);
  lv.obj_set_style_text_font(label, font_get(FONT_PIXEL), 0);
  return label;
}

// Builds the objects the Case adds to the screen: its own top bar and bottom line over the world's, and the labels. All sit below the screen's edge until the Case is opened.
export function cargo_build() {
  const root = screen_root();
  obj.top = bar_make(root, SCREEN_H, BAR_H);
  obj.top_title = label_pixel(obj.top, COL_TEXT);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.line_back = label_make(obj.line, COL_DIM);
  obj.tab = label_pixel(root, COL_SOIL);
  obj.sealed = label_make(root, COL_BARK);
  obj.home_a = label_make(root, COL_BARK);
  obj.home_b = label_make(root, COL_BARK);
  obj.name = label_pixel(root, COL_SOIL);
  obj.how = label_make(root, COL_BARK);
  obj.took = label_make(root, COL_BARK);
  for (let i = 0; i < MAT_COUNT; i++) { obj.supply_name[i] = label_make(root, COL_BARK); obj.supply_count[i] = label_pixel(root, COL_SOIL); }
  for (let i = 0; i < SATCHEL; i++) { obj.sample_word.push(label_make(root, COL_SOIL)); obj.sample_count.push(label_pixel(root, COL_SOIL)); }
  obj.fruit_word = label_pixel(root, COL_SOIL);
  cargo_hide();
}

export function put(label, text, x, y) {
  lv.label_set_text(label, lines_ascii(text));
  lv.obj_set_pos(label, x, y);
}

// A label right-aligned or centred on x: a letter is LETTER_W wide.
export function put_right(label, text, x, y, lw) {
  const s = lines_ascii(text);
  put(label, s, x - s.length * lw, y);
}

export function put_centre(label, text, x, y, lw) {
  const s = lines_ascii(text);
  put(label, s, x - ((s.length * lw) >> 1), y);
}

// Every object of the Case below the screen's edge.
export function cargo_hide() {
  const all = [obj.top, obj.line, obj.tab, obj.sealed, obj.home_a, obj.home_b, obj.name, obj.how, obj.took, obj.fruit_word];
  for (let i = 0; i < MAT_COUNT; i++) all.push(obj.supply_name[i], obj.supply_count[i]);
  for (let i = 0; i < SATCHEL; i++) all.push(obj.sample_word[i], obj.sample_count[i]);
  for (let i = 0; i < all.length; i++) lv.obj_set_pos(all[i], 0, SCREEN_H);
}

// What lies under the brackets, in the reference's words: { name, how, took } as three lines (a line may be empty).
const thing = { name: '', how: '', took: '' };
function thing_fill(g) {
  const kind = cv.kind[cv.sel];
  const idx = cv.idx[cv.sel];
  thing.name = ''; thing.how = ''; thing.took = '';
  if (kind === CELL_CRATE) {
    if (idx < g.bay.n) {   // step 7: a crate sealed for home: its number, the day, what it holds
      thing.name = end_lines_crate_name(g.bay, idx);
      thing.how = end_lines_crate_when(g.bay, idx);
      thing.took = end_lines_crate_has(g.bay, idx);
      return;
    }
    thing.name = WORD_CASE_CRATE_FREE; thing.how = WORD_CASE_CRATE_FREE_HOW;
    return;
  }
  if (kind === CELL_POD) {
    if (idx >= g.hold.pod_n) { thing.name = WORD_CASE_CRADLE_FREE; thing.how = WORD_CASE_CRADLE_FREE_HOW; return; }
    thing.name = g.hold.pod_loika[idx] >= 0 ? loika_name(g.hold.pod_loika[idx]) : WORD_CASE_POD;   // step 6: a sleeper's pod is hers, by her name
    thing.how = (g.hold.pod_loika[idx] >= 0 ? WORD_ASLEEP_IN_POD : WORD_CASE_POD_HOW) + WORD_CASE_TOOK[0] + WORD_LAND_OF_GROUND[g.hold.pod_ground[idx]] + WORD_CASE_TOOK[1] + g.hold.pod_day[idx];
    thing.took = WORD_CASE_POD_AT;
    return;
  }
  if (kind === CELL_SUPPLY) { thing.name = WORD_CASE_SUPPLY[idx]; thing.how = g.hold.mat[idx] + WORD_CASE_SUPPLY_LINE; return; }
  if (kind === CELL_FRUIT) { thing.name = WORD_CASE_FRUIT; thing.how = g.carry ? WORD_CASE_FRUIT_HELD : WORD_CASE_FRUIT_NONE; return; }
  if (idx >= hold_stack_count(g.hold)) { thing.name = WORD_CASE_PLACE_FREE; thing.how = WORD_CASE_PLACE_FREE_HOW; return; }
  const item = hold_stack_item(g.hold, idx);
  const size = hold_stack_size(g.hold, item);
  thing.name = size > 1 ? WORD_CASE_STACK[item] + ' · ' + size : WORD_CASE_SLOT[item];
}

// Shows the Case: paints its face into the view picture and puts its words on the labels. view: the view's palette numbers; hart, art: the pictures; g: the game record (read).
export function cargo_show(view, hart, art, g) {
  cells_fill(g);
  cv.sel = sel_find(g);
  cargo_draw(view, hart, art, cv);
  lv.obj_set_pos(obj.fruit_word, 0, SCREEN_H);   // the Fruit place's word is put back below if the place is there
  screen_hide_message();
  lv.obj_set_pos(obj.top, 0, 0);
  put(obj.top_title, WORD_CASE_TITLE, PAD, (BAR_H - 16) >> 1);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  put(obj.line_back, '<- ' + WORD_CASE_BACK, SCREEN_W - PAD - (3 + WORD_CASE_BACK.length) * LETTER_W, (LINE_H - 8) >> 1);
  put(obj.tab, WORD_CASE_TITLE, 25, 43);
  put(obj.sealed, WORD_CASE_SEALED, 36, 90);
  put_right(obj.home_a, WORD_CASE_GOES_HOME[0], 414, 116, LETTER_W);
  put_right(obj.home_b, WORD_CASE_GOES_HOME[1], 414, 138, LETTER_W);
  for (let i = 0; i < cv.n; i++) {
    const x = cv.x[i];
    const y = cv.y[i];
    if (cv.kind[i] === CELL_SUPPLY) {
      put(obj.supply_name[cv.idx[i]], WORD_CASE_SUPPLY[cv.idx[i]], x + 4, y + 6);
      put_centre(obj.supply_count[cv.idx[i]], '' + g.hold.mat[cv.idx[i]], x + 28, y + 40, PIXEL_W);
    } else if (cv.kind[i] === CELL_SAMPLE) {
      const idx = cv.idx[i];
      const filled = idx < hold_stack_count(g.hold);
      const item = filled ? hold_stack_item(g.hold, idx) : 0;
      put_centre(obj.sample_word[idx], filled ? WORD_CASE_SLOT[item] : '', x + (cv.w[i] >> 1), y + 8, LETTER_W);
      put_right(obj.sample_count[idx], filled ? '' + hold_stack_size(g.hold, item) : '', x + cv.w[i] - 8, y + cv.h[i] - 20, PIXEL_W);
    } else if (cv.kind[i] === CELL_FRUIT) {
      put(obj.fruit_word, WORD_CASE_FRUIT, x + 10, y + 8);
    }
  }
  thing_fill(g);
  if (state.end) { thing.name = ''; thing.how = ''; thing.took = ''; }   // the tally's words are ui/end.mjs's
  put(obj.name, thing.name, 66, 422);
  put(obj.how, thing.how, 66, 456);
  put(obj.took, thing.took, 66, 478);
}
