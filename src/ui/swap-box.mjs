// The take-her-up question when the Case is full (owner 2027-01-01, issue 259): the question, a row for each pod of the Case (its picture,
// as the Case draws it, and what goes down), and the way out. The marked row stands on a bar as the menu's does. Its parts are children of
// the message box (ui/screen.mjs), parked off the box while any other message stands in it. Pure LVGL calls; the words are night-lines'.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W } from '../data/walk.mjs';
import { POD_MAX } from '../data/hold.mjs';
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

const swap = { pods: null, box: 0, bar: 0, label: [], pic: [], parts: [] };

// The Case pods' pictures by shell, { dsc } each: the rows wear them.
export function swap_box_pods(pods) {
  swap.pods = pods;
}

// Makes the parts as children of the message box `box`, the first time the question is asked (and again for a new screen's box).
function swap_box_build(box, pods) {
  swap.box = box;
  swap.label = [];
  swap.pic = [];
  swap.bar = lv.obj_create(box);
  lv.obj_set_scrollable(swap.bar, 0);
  lv.obj_set_style_bg_color(swap.bar, lv.color_hex(COL_AMBER), 0);
  lv.obj_set_style_bg_opa(swap.bar, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(swap.bar, 0, 0);
  lv.obj_set_style_border_width(swap.bar, 0, 0);
  lv.obj_set_pos(swap.bar, SCREEN_W, 0);
  for (let i = 0; i < LABELS; i++) swap.label.push(type_label_make(box, COL_BONE, TYPE_NORMAL));
  for (let i = 0; i < POD_MAX; i++) swap.pic.push(image_make(box, pods[0].dsc, SCREEN_W, 0));
  swap.parts = [swap.bar, ...swap.label, ...swap.pic];
}

// Any other message stands in the box: the parts wait off its right edge.
export function swap_box_park() {
  for (const part of swap.parts) lv.obj_set_pos(part, SCREEN_W, 0);
}

// Stands the box for the status record `st` (the question `question` over a row for each pod of the Case and the way out). `at`: the
// screen's own pieces: { foot, band, box, message_lines_show, message_box_put }, as screen.mjs has them.
export function swap_box_show(st, question, at) {
  if (swap.box !== at.box) swap_box_build(at.box, swap.pods);
  swap_box_park();
  const top = type_wrap(question, MSG_ROOM, QUESTION_LINES);
  const rows = night_swap_rows(Array.from(st.swap_who.subarray(0, st.swap_n))).map(type_clean);
  let room = 0;
  for (const line of top) room = Math.max(room, type_w(line, 0));
  rows.forEach((row, i) => { room = Math.max(room, type_w(row, 0) + (i < st.swap_n ? PIC_ROOM : 0)); });
  const width = room + 2 * SIDE;
  at.message_lines_show([''], at.foot, at.band);   // the box's own lines and the sign's and the map card's pieces are cleared
  at.message_box_put(width, (top.length + rows.length) * LINE + 12, at.foot, at.band);
  const all = [...top, ...rows];
  for (let i = 0; i < LABELS; i++) lv.label_set_text(swap.label[i], i < all.length ? all[i] : '');
  for (let i = 0; i < all.length; i++) rows_put(i, i - top.length, st, width);
}

// Line `i` of the box: the question's (`row` below 0), a pod's row with its picture, or the way out; the marked row on the bar, in ink.
function rows_put(i, row, st, width) {
  const pod = row >= 0 && row < st.swap_n;
  const marked = row === st.swap_row;
  lv.obj_set_pos(swap.label[i], SIDE - 1 + (pod ? PIC_ROOM : 0), TOP + i * LINE);
  label_colour(swap.label[i], marked ? COL_INK : COL_BONE);
  if (marked) {
    lv.obj_set_size(swap.bar, width - 2, LINE);
    lv.obj_set_pos(swap.bar, 0, TOP - 2 + i * LINE);
  }
  if (pod) {
    lv.image_set_src(swap.pic[row], swap.pods[st.swap_shell[row]].dsc);
    lv.obj_set_pos(swap.pic[row], SIDE - 1, TOP + i * LINE + PIC_UP);
  }
}
