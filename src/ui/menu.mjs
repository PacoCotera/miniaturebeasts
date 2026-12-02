// The field menu (the reference's menu over a place or the reach view): a box on the side away from the explorer, End expedition on top where it works and dimmed where it does not, then the Case. Its other rows
// (Wait, Probe, Riding, the Log, Leave this place) belong to later steps. The screen's own state (open, which row), the box painted into the view (render/end.mjs) and the words on LVGL labels, set in the
// reference's type; the box is as wide as its widest row (the reference's menuFieldW), and the bottom line names what ✓ does on the chosen row. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import { ROW_END, ROW_CASE, ROW_LOG, ROW_MAX } from '../data/end.mjs';
import { WORD_LOG_TITLE } from '../data/log-words.mjs';
import { WORD_END, WORD_OPEN, WORD_CLOSE } from '../data/end-words.mjs';
import { WORD_CASE_TITLE } from '../data/hold-words.mjs';
import { end_can_send } from '../rules/end.mjs';
import { menu_draw, MENU_ROW_H } from '../render/end.mjs';
import { screen_root, screen_line_set } from './screen.mjs';
import { type_label_make, label_colour, TYPE_NORMAL, COL_INK, COL_MIST } from './parts.mjs';
import { type_w } from './type.mjs';
import { put } from './cargo.mjs';

const MENU_Y = BAR_H + 8;     // the view's top, 8 px on (the reference's VIEW_Y + 8)
const MENU_X_GAP = 8;
const TEXT_X = 64;            // the icon's column comes first (the reference's 64 px)
const TEXT_PAD = 14;
const MENU_W_MAX = 250;

const st = { open: 0, n: 0, sel: 0, row: new Uint8Array(ROW_MAX), far: new Uint8Array(ROW_MAX) };
const label = [0, 0, 0];

export function menu_build() {
  const root = screen_root();
  for (let i = 0; i < ROW_MAX; i++) label[i] = type_label_make(root, COL_INK, TYPE_NORMAL);
  menu_hide();
}

export function menu_is_open() {
  return st.open;
}

// Opens the menu: in the field End expedition first (dimmed away from the start), after the end the Case alone.
export function menu_open(g, sealed) {
  st.open = 1;
  st.sel = 0;
  st.n = 0;
  if (!sealed) {
    st.row[st.n] = ROW_END;
    st.far[st.n] = end_can_send(g) ? 0 : 1;
    st.n += 1;
  }
  st.row[st.n] = ROW_CASE;
  st.far[st.n] = 0;
  st.n += 1;
  st.row[st.n] = ROW_LOG;
  st.far[st.n] = 0;
  st.n += 1;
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
  for (let i = 0; i < ROW_MAX; i++) lv.obj_set_pos(label[i], 0, SCREEN_H);
}

function row_words(row) {
  if (row === ROW_END) return WORD_END;
  return row === ROW_LOG ? WORD_LOG_TITLE : WORD_CASE_TITLE;
}

function row_icon(hart, row) {
  if (row === ROW_END) return hart.icon_send;
  return row === ROW_LOG ? hart.icon_log : hart.icon_cargo;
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
  for (let i = 0; i < ROW_MAX; i++) {
    if (i >= st.n) { lv.obj_set_pos(label[i], 0, SCREEN_H); continue; }
    put(label[i], row_words(st.row[i]), x + TEXT_X, MENU_Y + 10 + i * MENU_ROW_H + (MENU_ROW_H >> 1) - 8);
    label_colour(label[i], st.far[i] ? COL_MIST : COL_INK);
  }
  const on = st.row[st.sel];
  screen_line_set(on === ROW_END ? WORD_END : WORD_OPEN + row_words(on), WORD_CLOSE, st.far[st.sel] === 1, []);
}
