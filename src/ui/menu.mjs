// The field menu (the reference's menu over a place or the reach view): a box on the side away from the explorer, End expedition on top where it works and dimmed where it does not, then the Case. Its other rows
// (Wait, Probe, Riding, the Log, Leave this place) belong to later steps. The screen's own state (open, which row), the box painted into the view (render/end.mjs) and the words on LVGL labels.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import { ROW_END, ROW_CASE, ROW_MAX } from '../data/end.mjs';
import { WORD_END } from '../data/end-words.mjs';
import { WORD_CASE_TITLE } from '../data/hold-words.mjs';
import { end_can_send } from '../rules/end.mjs';
import { menu_draw, MENU_ROW_H } from '../render/end.mjs';
import { label_make, screen_root } from './screen.mjs';
import { put } from './cargo.mjs';

const COL_INK = 0x1a1725;
const COL_MIST = 0x8d8aa6;
const LETTER_W = 8;
const MENU_Y = BAR_H + 8;     // the view's top, 8 px on (the reference's VIEW_Y + 8)
const MENU_X_GAP = 8;
const TEXT_X = 64;       // the icon's column comes first (the reference's 64 px)
const TEXT_PAD = 14;

const st = { open: 0, n: 0, sel: 0, row: new Uint8Array(ROW_MAX), far: new Uint8Array(ROW_MAX) };
const label = [0, 0];

export function menu_build() {
  const root = screen_root();
  for (let i = 0; i < ROW_MAX; i++) label[i] = label_make(root, COL_INK);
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

// Paints the box into the view and puts the rows' words on it. left: the box stands on the left (the explorer is on the right half); hart: the pictures (store/holdart.mjs).
export function menu_show(view, left, hart) {
  let widest = WORD_CASE_TITLE.length;
  if (st.n > 1 && WORD_END.length > widest) widest = WORD_END.length;
  const w = TEXT_X + widest * LETTER_W + TEXT_PAD;
  const x = left ? MENU_X_GAP : SCREEN_W - w - MENU_X_GAP;
  const icons = [];
  for (let i = 0; i < st.n; i++) icons.push(st.row[i] === ROW_END ? hart.icon_send : hart.icon_cargo);
  menu_draw(view, st.n, st.sel, x, MENU_Y, w, icons);
  for (let i = 0; i < ROW_MAX; i++) {
    if (i >= st.n) { lv.obj_set_pos(label[i], 0, SCREEN_H); continue; }
    put(label[i], st.row[i] === ROW_END ? WORD_END : WORD_CASE_TITLE, x + TEXT_X, MENU_Y + 10 + i * MENU_ROW_H + ((MENU_ROW_H - 8) >> 1));
    lv.obj_set_style_text_color(label[i], lv.color_hex(st.far[i] ? COL_MIST : COL_INK), 0);
  }
}
