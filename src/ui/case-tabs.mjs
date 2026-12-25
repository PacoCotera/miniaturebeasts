// What the Companion's faces share (the reference's faceFrame): the tabs of the Log, the Case and Riding over the paper page, the
// open one raised on the paper, and in the top bar the part of day in mist with its small picture. The tabs are painted into the
// view's picture (the page's panels, the paper page itself is the face's); their words are LVGL labels in the reference's type.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H } from '../data/walk.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { day_part } from '../state/night.mjs';
import { WORD_LOG_TITLE, WORD_RIDING_TITLE } from '../data/log-words.mjs';
import { WORD_CASE_TITLE } from '../data/hold-words.mjs';
import { fill, panel } from '../render/cargo.mjs';
import { rect } from '../render/blit.mjs';
import { screen_root } from './screen.mjs';
import { image_make, label_colour, type_label_make, TYPE_NORMAL, COL_SOIL, COL_MIST, COL_STONE } from './parts.mjs';
import { type_w } from './type.mjs';

export const FACE_LOG = 0;
export const FACE_CASE = 1;
export const FACE_RIDING = 2;
export const FACE_N = 3;
const FACE_WORDS = [WORD_LOG_TITLE, WORD_CASE_TITLE, WORD_RIDING_TITLE];
const INK = 1;
const NIGHT = 2;
const PAPER = 9;
const TAB_X = 12;
const TAB_GAP = 6;
const TAB_PAD = 26;
const TAB_TOP = 36;   // the raised tab's top; the others stand lower inside its height
const TAB_H = 30;
const PART_RIGHT = 404;

const label = [0, 0, 0];

// Whether the Riding page cannot be opened: only the page of no mibi is built, so it is shut while the Station holds one.
export function riding_shut(game) {
  return game.dock.mibi_n !== 0;
}

// The tabs' labels, on the screen; below its edge until a face shows them.
export function tabs_build() {
  for (let i = 0; i < FACE_N; i++) label[i] = type_label_make(screen_root(), COL_MIST, TYPE_NORMAL);
  tabs_hide();
}

export function tabs_hide() {
  for (let i = 0; i < FACE_N; i++) lv.obj_set_pos(label[i], 0, SCREEN_H);
}

// Paints the tabs into the view (the space the page's panel leaves free above the paper page is the ink)
// and sets their words. active: FACE_*. shut: the Riding page cannot be opened, its tab is drawn dim.
export function tabs_show(view, active, shut = false) {
  fill(view, rect(0, BAR_H, 450, 30), INK);
  for (let i = 0; i < FACE_N; i++) {
    tab_box(i, active, BOX);
    panel(view, rect(BOX.x, BOX.y, BOX.w, BOX.h), i === active ? PAPER : NIGHT, -1);
    lv.label_set_text(label[i], FACE_WORDS[i]);
    label_colour(label[i], i === active ? COL_SOIL : (shut && i === FACE_RIDING ? COL_STONE : COL_MIST));
    lv.obj_set_pos(label[i], BOX.text_x, BOX.text_y);
  }
}

function tab_w(face) {
  return type_w(FACE_WORDS[face], 0) + TAB_PAD;
}

const BOX = { x: 0, y: 0, w: 0, h: 0, text_x: 0, text_y: 0 };

// Where the tab of `face` stands while `active` is the open face: the panel's box and where its word starts (half the padding in from
// the left). The open tab is raised on the paper, the others sunk. One place for the Log's tabs (painted into
// the view) and her page's (objects of its own).
export function tab_box(face, active, out) {
  let x = TAB_X;
  for (let i = 0; i < face; i++) x += tab_w(i) + TAB_GAP;
  const raised = face === active;
  out.x = x;
  out.y = raised ? TAB_TOP : 40;
  out.w = tab_w(face);
  out.h = raised ? TAB_H : 22;
  out.text_x = x + TAB_PAD / 2;
  out.text_y = raised ? 43 : 44;
}

// The words of the tabs, by face.
export function tab_word(face) {
  return FACE_WORDS[face];
}

// The face whose tab holds the screen point (x, y), or -1 when none does.
export function tab_at(x, y) {
  if (y < TAB_TOP || y >= TAB_TOP + TAB_H) return -1;
  let left = TAB_X;
  for (let face = 0; face < FACE_N; face++) {
    if (x >= left && x < left + tab_w(face)) return face;
    left += tab_w(face) + TAB_GAP;
  }
  return -1;
}

// The part of day a face's top bar names: the clock while a walk runs, else the last entry of the Log's; -1 when there is none.
export function face_part(game) {
  if (game.phase === PHASE_PLACE || game.phase === PHASE_MAP) return day_part(game.spent);
  return game.book.count > 0 ? game.book.part[game.book.count - 1] : -1;
}

// The part of day's small picture in a top bar: one image object on the bar, its picture changed to the part's. dscs: the six pictures'
// descriptor handles, in the order of data/day.mjs.
export function face_day_make(bar, dscs) {
  return { img: image_make(bar, dscs[0], 0, BAR_H), dscs };
}

// Sets it 20 px left of the part's word, which ends at x 404. words: the word in the type (clean).
export function face_day_show(rec, part, words) {
  lv.image_set_src(rec.img, rec.dscs[part]);
  lv.obj_set_pos(rec.img, PART_RIGHT - type_w(words, 0) - 20, 9);
}

export function face_day_hide(rec) {
  lv.obj_set_pos(rec.img, 0, BAR_H);
}
