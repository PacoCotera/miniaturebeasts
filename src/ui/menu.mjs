// The field menu (the reference's menu over a place or the reach view): a box on the side away from the explorer, End expedition on top where it works and dimmed where it does not, then the Case. Its other rows
// (Wait, Probe, Riding, the Log, Leave this place) belong to later steps. The screen's own state (open, which row), the box painted into the view (render/end.mjs) and the words on LVGL labels, set in the
// reference's type; the box is as wide as its widest row (the reference's menuFieldW), and the bottom line names what ✓ does on the chosen row. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import { ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_MAX } from '../data/end.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { WORD_MAP_ROW } from '../data/map-words.mjs';
import { WORD_LOG_TITLE } from '../data/log-words.mjs';
import { WORD_END, WORD_OPEN, WORD_CLOSE } from '../data/end-words.mjs';
import { WORD_CASE_TITLE } from '../data/hold-words.mjs';
import { WORD_PROBE } from '../data/probe-words.mjs';
import { WORD_HER_ROW, WORD_HER_OPEN } from '../data/her-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { end_can_send } from '../state/read-end.mjs';
import { menu_draw, MENU_ROW_H } from '../render/end.mjs';
import { screen_root, screen_line_set } from './screen.mjs';
import { type_label_make, label_colour, TYPE_NORMAL, COL_INK, COL_MIST } from './parts.mjs';
import { type_w, type_wrap, type_clean } from './type.mjs';
import { put } from './cargo.mjs';

const MENU_Y = BAR_H + 8;     // the view's top, 8 px on (the reference's VIEW_Y + 8)
const MENU_X_GAP = 8;
const TEXT_X = 64;            // the icon's column comes first (the reference's 64 px)
const TEXT_PAD = 14;
const MENU_W_MAX = 250;
const LINES_MAX = 3;          // a long row (a long name) wraps inside the box as the reference's wrapText does, three lines at most
const LINE_STEP = 16;

const st = { open: 0, n: 0, sel: 0, her: -1, her_no: 0, row: new Uint8Array(ROW_MAX), far: new Uint8Array(ROW_MAX) };
const label = [];             // LINES_MAX labels for each row

export function menu_build() {
  const root = screen_root();
  for (let i = 0; i < ROW_MAX * LINES_MAX; i++) label.push(type_label_make(root, COL_INK, TYPE_NORMAL));
  menu_hide();
}

export function menu_is_open() {
  return st.open;
}

// Opens the menu: in the field her page first when a Loika met is in sight (her id, else -1), then the Map (in a place: the reach view and the start map are maps already), End expedition (dimmed away from the
// start), the Probe and the Case; after the end the Probe and the Case.
export function menu_open(g, sealed, her) {
  st.open = 1;
  st.sel = 0;
  st.n = 0;
  st.her = her;
  st.her_no = her >= 0 ? g.night.name_no[her] : 0;
  if (her >= 0 && !sealed) row_add(ROW_HER, 0);
  if (!sealed && g.phase === PHASE_PLACE) row_add(ROW_MAP, 0);
  if (!sealed) row_add(ROW_END, end_can_send(g) ? 0 : 1);
  row_add(ROW_PROBE, 0);
  row_add(ROW_CASE, 0);
  row_add(ROW_LOG, 0);
}

function row_add(row, far) {
  st.row[st.n] = row;
  st.far[st.n] = far;
  st.n += 1;
}

// The menu is up again as it was left (the Probe was opened from it and closed): the same rows, the same one chosen.
export function menu_back() {
  st.open = 1;
}

// The Loika whose page the first row opens.
export function menu_her() {
  return st.her;
}

export function menu_close() {
  st.open = 0;
}

// The pad on the menu: up and down move the chosen row round. Returns the row's code when the check button is on it (ROW_*), else -1.
export function menu_key(action, confirm) {
  if (confirm) return st.row[st.sel];
  if (action === ACT_UP) st.sel = (st.sel + st.n - 1) % st.n;
  else if (action === ACT_DOWN) st.sel = (st.sel + 1) % st.n;
  return -1;
}

export function menu_far(row) {
  for (let i = 0; i < st.n; i++) if (st.row[i] === row) return st.far[i];
  return 0;
}

export function menu_hide() {
  for (let i = 0; i < label.length; i++) lv.obj_set_pos(label[i], 0, SCREEN_H);
}

function row_words(row) {
  if (row === ROW_END) return WORD_END;
  if (row === ROW_MAP) return WORD_MAP_ROW;
  if (row === ROW_HER) return loika_name_of(st.her_no) + WORD_HER_ROW;
  if (row === ROW_LOG) return WORD_LOG_TITLE;
  return row === ROW_PROBE ? WORD_PROBE : WORD_CASE_TITLE;
}

// The Map row has no icon yet: its slot stays empty until the art desk paints one (null: nothing is drawn in the icon's column).
function row_icon(hart, row) {
  if (row === ROW_MAP) return null;
  if (row === ROW_END) return hart.icon_send;
  if (row === ROW_HER) return hart.icon_her;
  if (row === ROW_LOG) return hart.icon_log;
  return row === ROW_PROBE ? hart.icon_probe : hart.icon_cargo;
}

// What the check button says on the chosen row.
function row_ok(row) {
  if (row === ROW_END) return WORD_END;
  return row === ROW_HER ? WORD_HER_OPEN : WORD_OPEN + row_words(row);
}

// Row i's words from x, wrapped to the room: one line on the row's middle, more centred on it 16 px apart (as the reference does).
function row_put(i, x, room) {
  const lines = type_wrap(type_clean(row_words(st.row[i])), room, LINES_MAX);
  const top = MENU_Y + 10 + i * MENU_ROW_H + (MENU_ROW_H >> 1) - 8 - (lines.length > 1 ? 8 : 0);
  for (let k = 0; k < lines.length; k++) {
    const obj = label[i * LINES_MAX + k];
    put(obj, lines[k], x, top + k * LINE_STEP);
    label_colour(obj, st.far[i] ? COL_MIST : COL_INK);
  }
}

// Paints the box into the view and puts the rows' words on it. left: the box stands on the left (the explorer is on the right half); hart: the pictures (store/holdart.mjs).
export function menu_show(view, left, hart) {
  let widest = 0;
  for (let i = 0; i < st.n; i++) widest = Math.max(widest, type_w(row_words(st.row[i]), 0));
  const w = Math.min(MENU_W_MAX, TEXT_X + TEXT_PAD + widest);
  const x = left ? MENU_X_GAP : SCREEN_W - w - MENU_X_GAP;
  const icons = [];
  for (let i = 0; i < st.n; i++) icons.push(row_icon(hart, st.row[i]));
  menu_draw(view, st.n, st.sel, x, MENU_Y, w, icons);
  menu_hide();
  for (let i = 0; i < st.n; i++) row_put(i, x + TEXT_X, w - TEXT_X - TEXT_PAD);
  const on = st.row[st.sel];
  screen_line_set(row_ok(on), WORD_CLOSE, st.far[st.sel] === 1, []);
}
