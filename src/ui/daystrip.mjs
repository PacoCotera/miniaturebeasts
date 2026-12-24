// The day strip of the top bar, as the reference's drawDayBar lays it: a frame of 66 x 21 with the marker's notches, a glass of 64 x 15
// showing a window on the looping strip of the six part pictures, one pixel for each three light, the current part's plate and picture lit,
// the fading ends and the centre tick over it, and the world turn's number beside it. Only LVGL's own calls, from api.json. The pictures
// are baked (store/daystrip.mjs); one strip for each part of day and each light of a pixel, so a change of part is a change of picture and
// a press is a move of the strip. The strip does not glide: it is at rest after each press (the reference's reduced motion).
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_REF } from '../lvgl/gen/consts.mjs';
import {
  STRIP_GLASS_W, STRIP_GLASS_H, STRIP_LOOP_PX, STRIP_LIGHT_PER_PX, STRIP_VARIANTS, STRIP_LIGHT_PER_VARIANT, STRIP_FRAME_X, STRIP_FRAME_Y,
  STRIP_GLASS_X, STRIP_GLASS_Y, STRIP_TURN_X, STRIP_TURN_COLOUR,
} from '../data/day.mjs';
import { type_w } from './type.mjs';

const TURN_RIGHT = STRIP_TURN_X + 18;   // the right edge of "T1", where the reference's number ends (its width grows to the left)
const TURN_Y = 9;

const strip = { img: 0, label: 0, dsc: [], shown_picture: -1, shown_days: -1, shown_x: 1 << 30 };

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
  lv.obj_set_style_text_font(strip.label, font_get(FONT_REF), 0);
  lv.obj_set_style_text_color(strip.label, lv.color_hex(STRIP_TURN_COLOUR), 0);
  turn_set(1);
}

// The world turn's number ("T7"), set in the reference's type with its right edge where the reference's is (drawClock: x =
// right - width, 9 px down).
function turn_set(turn) {
  const text = 'T' + turn;
  lv.label_set_text(strip.label, text);
  lv.obj_set_pos(strip.label, TURN_RIGHT - type_w(text, 0), TURN_Y);
}

// Where the strip lies in its glass for `spent` light: the glass shows the light spent at its centre, in the strip's middle loop (the loop
// is DAY_LIGHT light, STRIP_LOOP_PX px). The whole pixels move the
// strip; the light left over (in thirds of a pixel) picks the strip baked for it, where the part edges are rounded as the reference rounds them.
function strip_x(spent) {
  return STRIP_GLASS_W / 2 - (STRIP_LOOP_PX + Math.floor(spent / STRIP_LIGHT_PER_PX));
}

// st: the status record (rules/status.mjs): the light spent, the part of day and the days passed.
export function daystrip_show(st) {
  const picture = st.part * STRIP_VARIANTS + Math.floor((st.spent % STRIP_LIGHT_PER_PX) / STRIP_LIGHT_PER_VARIANT);
  if (picture !== strip.shown_picture) {
    lv.image_set_src(strip.img, strip.dsc[picture]);
    strip.shown_picture = picture;
  }
  const x = strip_x(st.spent);
  if (x !== strip.shown_x) {
    lv.obj_set_pos(strip.img, x, 0);
    strip.shown_x = x;
  }
  if (st.days !== strip.shown_days) {
    turn_set(st.days + 1);
    strip.shown_days = st.days;
  }
}
