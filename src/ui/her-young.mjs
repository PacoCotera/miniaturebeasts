// The block "Her young may land" on her page: a heading and two bars of seven steps (tint, eyes), the part where her pod can fall in teal
// (rules/young.mjs fills it into her record). Only LVGL's own calls, from api.json; reads the record and writes nothing in the game.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import {
  YOUNG_STEPS, YOUNG_X, YOUNG_BAR_X, YOUNG_CELL, YOUNG_CELL_GAP, YOUNG_BAR_H, YOUNG_BAR_RIGHT, YOUNG_BAR_Y, YOUNG_BAR_STEP,
  YOUNG_WORD_DY, YOUNG_NAME_DY,
} from '../data/her.mjs';
import { WORD_YOUNG_HEAD, WORD_YOUNG_BARS, WORD_YOUNG_ENDS } from '../data/young-words.mjs';
import { rect_make, type_label_make, TYPE_NORMAL, COL_PAPER, COL_CLAY, COL_BARK, COL_SOIL, COL_TEAL } from './parts.mjs';
import { put, put_right } from './cargo.mjs';

const RING = 2;   // the frame's width round the cells
const BARS = 2;
const FRAME_W = YOUNG_BAR_RIGHT - YOUNG_BAR_X;

const head = [];   // the heading's label
const bars = [];   // for each bar: { name, frame, cell: [], low, high }

export function her_young_build(root) {
  head.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  for (let bar = 0; bar < BARS; bar++) {
    const one = {
      name: type_label_make(root, COL_SOIL, TYPE_NORMAL),
      frame: rect_make(root, { x: YOUNG_BAR_X, y: SCREEN_H, w: FRAME_W, h: YOUNG_BAR_H }, COL_CLAY),
      cell: [], low: type_label_make(root, COL_CLAY, TYPE_NORMAL), high: type_label_make(root, COL_CLAY, TYPE_NORMAL),
    };
    for (let step = 0; step < YOUNG_STEPS; step++) {
      one.cell.push(rect_make(root, { x: YOUNG_BAR_X, y: SCREEN_H, w: YOUNG_CELL, h: YOUNG_BAR_H - 2 * RING }, COL_PAPER));
    }
    bars.push(one);
  }
}

// One bar at y: its part is `width` steps from step `lo`.
function bar_show(bar, y, lo, width) {
  const one = bars[bar];
  put(one.name, WORD_YOUNG_BARS[bar], YOUNG_X, y + YOUNG_NAME_DY);
  lv.obj_set_pos(one.frame, YOUNG_BAR_X, y);
  for (let step = 0; step < YOUNG_STEPS; step++) {
    const inside = step >= lo && step < lo + width;
    lv.obj_set_style_bg_color(one.cell[step], lv.color_hex(inside ? COL_TEAL : COL_PAPER), 0);
    lv.obj_set_pos(one.cell[step], YOUNG_BAR_X + RING + step * (YOUNG_CELL + YOUNG_CELL_GAP), y + RING);
  }
  put(one.low, WORD_YOUNG_ENDS[bar * 2], YOUNG_BAR_X, y + YOUNG_WORD_DY);
  put_right(one.high, WORD_YOUNG_ENDS[bar * 2 + 1], YOUNG_BAR_RIGHT, y + YOUNG_WORD_DY);
}

function bar_hide(bar) {
  const one = bars[bar];
  put(one.name, '', 0, SCREEN_H);
  lv.obj_set_pos(one.frame, YOUNG_BAR_X, SCREEN_H);
  for (let step = 0; step < YOUNG_STEPS; step++) lv.obj_set_pos(one.cell[step], 0, SCREEN_H);
  put(one.low, '', 0, SCREEN_H);
  put(one.high, '', 0, SCREEN_H);
}

// The block at y, or put away (`on` 0) when her record has no young (rec.young) or it does not fit above the foot (see herpage.mjs).
export function her_young_show(rec, on, y) {
  put(head[0], on === 1 ? WORD_YOUNG_HEAD : '', YOUNG_X, on === 1 ? y : SCREEN_H);
  if (on === 0) {
    for (let bar = 0; bar < BARS; bar++) bar_hide(bar);
    return;
  }
  bar_show(0, y + YOUNG_BAR_Y, rec.tint_lo, rec.tint_n);
  bar_show(1, y + YOUNG_BAR_Y + YOUNG_BAR_STEP, rec.eyes_lo, rec.eyes_n);
}
