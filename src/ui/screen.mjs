// The Companion's screen on LVGL: a top bar, the world view, a bottom line. Step 1b has no words on the bars (the top bar and the bottom line say things from step 1c);
// the view is the one 450 x 532 indexed picture the platform's module holds. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';

const COL_BACK = 0x0b0f0e;
const COL_BAR = 0x121a18;

const ui = {
  screen: 0,
  view: 0,
};

function bar_make(parent, y, h) {
  const bar = lv.obj_create(parent);
  lv.obj_set_scrollable(bar, 0);
  lv.obj_set_pos(bar, 0, y);
  lv.obj_set_size(bar, SCREEN_W, h);
  lv.obj_set_style_bg_color(bar, lv.color_hex(COL_BAR), 0);
  lv.obj_set_style_bg_opa(bar, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(bar, 0, 0);
  lv.obj_set_style_border_width(bar, 0, 0);
  return bar;
}

// image: the module's view picture (an LVGL image descriptor handle).
export function screen_build(image) {
  ui.screen = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(ui.screen, 0);
  lv.obj_set_style_bg_color(ui.screen, lv.color_hex(COL_BACK), 0);
  lv.obj_set_style_bg_opa(ui.screen, lv.OPA_COVER, 0);
  bar_make(ui.screen, 0, BAR_H);
  ui.view = lv.image_create(ui.screen);
  lv.image_set_src(ui.view, image);
  lv.obj_set_pos(ui.view, 0, BAR_H);
  bar_make(ui.screen, BAR_H + VIEW_H, LINE_H);
  lv.screen_load(ui.screen);
}

// The world view was rewritten: LVGL redraws it on the next frame.
export function screen_view_changed() {
  lv.obj_invalidate(ui.view);
}
