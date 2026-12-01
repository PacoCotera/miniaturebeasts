// The day strip of the top bar, as the reference's drawDayBar lays it: a frame of 66 x 21 with the marker's notches, a glass of 64 x 15 showing a window on the looping strip of the six part pictures, one pixel
// for each three light, the current part's plate and picture lit, the fading ends and the centre tick over it, and the world turn's number beside it. Only LVGL's own calls, from api.json.
// The pictures are baked (store/daystrip.mjs); one strip a part of day, so a change of part is a change of picture and a press is a move of the strip. The strip does not glide: it is at rest after each press
// (the reference's reduced motion).
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_SMALL } from '../lvgl/gen/consts.mjs';
import { BAR_H } from '../data/walk.mjs';
import {
  STRIP_GLASS_W, STRIP_GLASS_H, STRIP_LOOP_PX, STRIP_FRAME_X, STRIP_FRAME_Y, STRIP_GLASS_X, STRIP_GLASS_Y, STRIP_TURN_X, DAY_LIGHT,
} from '../data/day.mjs';

const COL_FOG = 0xa09cb8;   // the turn's number, the reference's fog grey
const LETTER_H = 8;

const strip = { img: 0, label: 0, dsc: [], shown_part: -1, shown_days: -1, shown_x: 1 << 30 };

// parent: the top bar. images: { frame, overlay, strips: [dsc, ...] } image descriptor handles for the pictures of store/daystrip.mjs.
export function daystrip_build(parent, images) {
  const frame = lv.image_create(parent);
  lv.image_set_src(frame, images.frame);
  lv.obj_set_pos(frame, STRIP_FRAME_X, STRIP_FRAME_Y);
  const glass = lv.obj_create(parent);   // the window: what lies outside it is not drawn
  lv.obj_set_scrollable(glass, 0);
  lv.obj_set_pos(glass, STRIP_GLASS_X, STRIP_GLASS_Y);
  lv.obj_set_size(glass, STRIP_GLASS_W, STRIP_GLASS_H);
  lv.obj_set_style_bg_opa(glass, 0, 0);
  lv.obj_set_style_radius(glass, 0, 0);
  lv.obj_set_style_border_width(glass, 0, 0);
  strip.img = lv.image_create(glass);
  strip.dsc = images.strips;
  lv.image_set_src(strip.img, images.strips[0]);
  const overlay = lv.image_create(parent);
  lv.image_set_src(overlay, images.overlay);
  lv.obj_set_pos(overlay, STRIP_FRAME_X, STRIP_FRAME_Y);
  strip.label = lv.label_create(parent);
  lv.obj_set_style_text_font(strip.label, font_get(FONT_SMALL), 0);
  lv.obj_set_style_text_color(strip.label, lv.color_hex(COL_FOG), 0);
  lv.obj_set_pos(strip.label, STRIP_TURN_X, (BAR_H - LETTER_H) >> 1);
  lv.label_set_text(strip.label, 'T1');
}

// Where the strip lies in its glass for `spent` light: the glass shows the light spent at its centre, in the strip's middle loop (the loop is DAY_LIGHT light, STRIP_LOOP_PX px).
function strip_x(spent) {
  const centre = STRIP_LOOP_PX + Math.floor((spent * STRIP_LOOP_PX + (DAY_LIGHT >> 1)) / DAY_LIGHT);
  return STRIP_GLASS_W / 2 - centre;
}

// st: the status record (rules/status.mjs): the light spent, the part of day and the days passed.
export function daystrip_show(st) {
  if (st.part !== strip.shown_part) {
    lv.image_set_src(strip.img, strip.dsc[st.part]);
    strip.shown_part = st.part;
  }
  const x = strip_x(st.spent);
  if (x !== strip.shown_x) {
    lv.obj_set_pos(strip.img, x, 0);
    strip.shown_x = x;
  }
  if (st.days !== strip.shown_days) {
    lv.label_set_text(strip.label, 'T' + (st.days + 1));
    strip.shown_days = st.days;
  }
}
