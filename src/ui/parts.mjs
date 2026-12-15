// The small pieces every screen of the Companion is built from, on LVGL's own calls (api.json): the reference's colours, a filled
// rectangle, a bar, and a label set in the reference's type. The type's settings are the reference's: normal (glyphs one glyph pixel apart,
// 2x), tight (one screen pixel apart, the bottom line's) and big (3x, the headlines and the counts).
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_REF, FONT_REF_TIGHT, FONT_REF3 } from '../lvgl/gen/consts.mjs';
import { SCREEN_W, SCREEN_H } from '../data/walk.mjs';

export const COL_INK = 0x1a1725;      // the reference's palette
export const COL_NIGHT = 0x29253a;
export const COL_SLATE = 0x3d3954;
export const COL_STONE = 0x5d5974;
export const COL_MIST = 0x8d8aa6;
export const COL_FOG = 0xc6c4d8;
export const COL_BONE = 0xf1ebdf;
export const COL_ORANGE = 0xf2671b;
export const COL_AMBER = 0xffa83f;
export const COL_CORAL = 0xff5f57;
export const COL_PEACH = 0xffa67c;
export const COL_PAPER = 0xf5e6c4;
export const COL_SAND = 0xe6c98c;
export const COL_CLAY = 0xbf9157;
export const COL_TEAL = 0x1f9d8f;
export const COL_BARK = 0x7d5435;
export const COL_SOIL = 0x4b3023;
export const COL_RUST = 0xa6420c;
export const COL_DATA = 0x5abaf7;      // the Data blue: a square filled by sharpening with Data, not by watching

export const TYPE_NORMAL = 0;
export const TYPE_TIGHT = 1;
export const TYPE_BIG = 3;

export function bar_make(parent, y, height) {
  const bar = lv.obj_create(parent);
  lv.obj_set_scrollable(bar, 0);
  lv.obj_set_pos(bar, 0, y);
  lv.obj_set_size(bar, SCREEN_W, height);
  lv.obj_set_style_bg_color(bar, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(bar, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(bar, 0, 0);
  lv.obj_set_style_border_width(bar, 0, 0);
  return bar;
}

// A plain filled rectangle: a line, a divider.
export function rect_make(parent, box, colour) {
  const rect = lv.obj_create(parent);
  lv.obj_set_scrollable(rect, 0);
  lv.obj_set_pos(rect, box.x, box.y);
  lv.obj_set_size(rect, box.w, box.h);
  lv.obj_set_style_bg_color(rect, lv.color_hex(colour), 0);
  lv.obj_set_style_bg_opa(rect, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(rect, 0, 0);
  lv.obj_set_style_border_width(rect, 0, 0);
  return rect;
}

export function image_make(parent, dsc, x, y) {
  const img = lv.image_create(parent);
  lv.image_set_src(img, dsc);
  lv.obj_set_pos(img, x, y);
  return img;
}

// A label in the reference's type; mode: TYPE_NORMAL, TYPE_TIGHT or TYPE_BIG.
export function type_label_make(parent, colour, mode) {
  const label = lv.label_create(parent);
  const font = mode === TYPE_TIGHT ? FONT_REF_TIGHT : (mode === TYPE_BIG ? FONT_REF3 : FONT_REF);
  lv.obj_set_style_text_font(label, font_get(font), 0);
  lv.obj_set_style_text_color(label, lv.color_hex(colour), 0);
  lv.label_set_text(label, '');
  return label;
}

export function label_colour(label, colour) {
  lv.obj_set_style_text_color(label, lv.color_hex(colour), 0);
}

const BRACKET = 8;   // the brackets' arm (the reference's brackets()); they are 2 px thick

// Four corner marks round a box: eight small rectangles.
export function brackets_make(parent, colour) {
  const out = [];
  for (let i = 0; i < 8; i++) out.push(rect_make(parent, { x: 0, y: SCREEN_H, w: 2, h: 2 }, colour));
  return out;
}

export function mark_put(obj, x, y, width, height) {
  lv.obj_set_pos(obj, x, y);
  lv.obj_set_size(obj, width, height);
}

export function brackets_put(brackets, x, y, width, height) {
  const arm = Math.min(BRACKET, Math.floor(width / 3));
  mark_put(brackets[0], x, y, arm, 2); mark_put(brackets[1], x, y, 2, arm); mark_put(brackets[2], x + width - arm, y, arm, 2);
  mark_put(brackets[3], x + width - 2, y, 2, arm);
  mark_put(brackets[4], x, y + height - 2, arm, 2);
  mark_put(brackets[5], x, y + height - arm, 2, arm);
  mark_put(brackets[6], x + width - arm, y + height - 2, arm, 2);
  mark_put(brackets[7], x + width - 2, y + height - arm, 2, arm);
}
