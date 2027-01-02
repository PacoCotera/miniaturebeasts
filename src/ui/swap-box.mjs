// The take-her-up question when the Case is full (owner 2027-01-01, issue 259): the question, a row for each pod of the Case (its picture,
// as the Case draws it, and what goes down), and the way out. The marked row stands on a bar as the menu's does. Its parts are children of
// the message box (ui/screen.mjs), made the first time the question is asked and kept in the screen's record (`ui.swap`); parked off
// the box while any other message stands in it. Pure LVGL calls; the words are night-lines'.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W } from '../data/walk.mjs';
import { POD_MAX, POD_ICON } from '../data/hold.mjs';
import { image_make, type_label_make, label_colour, TYPE_NORMAL, COL_BONE, COL_INK, COL_AMBER } from './parts.mjs';
import { type_w, type_wrap, type_clean, MSG_ROOM } from './type.mjs';
import { night_swap_rows } from './night-lines.mjs';

const LINE = 20;            // one line of the box, as the message box's
const TOP = 6;              // the first line's place inside the box
const PIC_ROOM = 20;        // a row's picture (12 wide) and what stands between it and its words
const PIC_UP = 3;           // a 14 high picture in a 20 high line
const SIDE = 13;            // the box is 26 wider than its longest line
const LABELS = POD_MAX + 3; // the question (up to two lines), a row for each pod, the way out
const QUESTION_LINES = 2;

// The parts, as children of the message box `box`: { box, bar, labels, pics, parts }. art: the screen's card pieces.
function swap_box_build(box, art) {
  const bar = lv.obj_create(box);
  lv.obj_set_scrollable(bar, 0);
  lv.obj_set_style_bg_color(bar, lv.color_hex(COL_AMBER), 0);
  lv.obj_set_style_bg_opa(bar, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(bar, 0, 0);
  lv.obj_set_style_border_width(bar, 0, 0);
  const labels = Array.from({ length: LABELS }, () => type_label_make(box, COL_BONE, TYPE_NORMAL));
  const pics = Array.from({ length: POD_MAX }, () => image_make(box, art[POD_ICON], SCREEN_W, 0));
  return { box, bar, labels, pics, parts: [bar, ...labels, ...pics] };
}

// Any other message stands in the box: the parts wait off its right edge.
export function swap_box_park(ui) {
  if (ui.swap !== null) for (const part of ui.swap.parts) lv.obj_set_pos(part, SCREEN_W, 0);
}

// Stands the box for the status record `st` (the question `question` over a row for each pod and the way out). `ui`: the screen's
// record; `at`: { foot, band, message_lines_show, message_box_put }, the screen's own ways to clear the box and to stand it.
export function swap_box_show(ui, st, question, at) {
  if (ui.swap === null || ui.swap.box !== ui.msg_box) ui.swap = swap_box_build(ui.msg_box, ui.msg_art);
  swap_box_park(ui);
  const words = type_wrap(question, MSG_ROOM, QUESTION_LINES);
  const top = words.length;
  const codes = [st.swap_a, st.swap_b].slice(0, st.swap_n);
  const all = [...words, ...night_swap_rows(codes).map(type_clean)];
  const lead = all.map((line, i) => (i >= top && i < top + st.swap_n ? PIC_ROOM : 0));   // a pod's row has its picture before the words
  const width = Math.max(...all.map((line, i) => type_w(line, 0) + lead[i])) + 2 * SIDE;
  at.message_lines_show([''], at.foot, at.band);   // the box's own lines and the sign's and the map card's pieces are cleared
  at.message_box_put(width, all.length * LINE + 12, at.foot, at.band);
  const { labels, pics, bar } = ui.swap;
  for (let i = 0; i < LABELS; i++) lv.label_set_text(labels[i], all[i] ?? '');
  for (let i = 0; i < all.length; i++) {
    lv.obj_set_pos(labels[i], SIDE - 1 + lead[i], TOP + i * LINE);
    label_colour(labels[i], i - top === st.swap_row ? COL_INK : COL_BONE);
  }
  lv.obj_set_size(bar, width - 2, LINE);
  lv.obj_set_pos(bar, 0, TOP - 2 + (top + st.swap_row) * LINE);   // the marked row's bar
  for (let row = 0; row < st.swap_n; row++) {
    lv.image_set_src(pics[row], ui.msg_art[POD_ICON + (codes[row] >> 25)]);
    lv.obj_set_pos(pics[row], SIDE - 1, TOP + (top + row) * LINE + PIC_UP);
  }
}
