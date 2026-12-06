// The spike's one screen in JS: the line-by-line twin of src/hello_screen.c.
// The Companion's frame: 450 x 600, a 32 px top bar, a 532 px view, a 36 px bottom line.
import { lv, font_get, asset_get } from './lv.mjs';
import { FONT_BODY, FONT_PIXEL, ASSET_LOIKA_CURL } from './gen/consts.mjs';

const SCR_W = 450;
const HUD_H = 32;
const LINE_H = 36;
const LINE_Y = 564;
const COL_GROUND = 0x22302b;
const COL_BAR = 0x121a18;
const COL_INK = 0xe8dfc4;
const COL_BUTTON = 0x3d6b5a;
const COL_BUTTON_DOWN = 0x2a4a3e;

const ui = {
  count_label: 0,
  presses: 0,
};

function on_press_clicked(e) {
  ui.presses += 1;
  lv.label_set_text_fmt(ui.count_label, 'Presses: %d', ui.presses);
}

function make_bar(parent, y, h) {
  const bar = lv.obj_create(parent);
  lv.obj_set_scrollable(bar, 0);
  lv.obj_set_pos(bar, 0, y);
  lv.obj_set_size(bar, SCR_W, h);
  lv.obj_set_style_bg_color(bar, lv.color_hex(COL_BAR), 0);
  lv.obj_set_style_bg_opa(bar, lv.OPA_COVER, 0);
  return bar;
}

function make_label(parent, font_id, text) {
  const label = lv.label_create(parent);
  lv.obj_set_style_text_font(label, font_get(font_id), 0);
  lv.obj_set_style_text_color(label, lv.color_hex(COL_INK), 0);
  lv.label_set_text(label, text);
  return label;
}

function make_picture(scr) {
  const picture = lv.image_create(scr);
  lv.image_set_src(picture, asset_get(ASSET_LOIKA_CURL));
  lv.obj_align(picture, lv.ALIGN_TOP_MID, 0, 200);

  const caption = make_label(scr, FONT_BODY, 'a 32x32 indexed picture at 1:1');
  lv.obj_align(caption, lv.ALIGN_TOP_MID, 0, 262);
}

function make_button(scr) {
  const button = lv.button_create(scr);
  lv.obj_set_size(button, 200, 56);
  lv.obj_align(button, lv.ALIGN_TOP_MID, 0, 330);
  lv.obj_set_style_bg_color(button, lv.color_hex(COL_BUTTON), 0);
  lv.obj_set_style_bg_color(button, lv.color_hex(COL_BUTTON_DOWN), lv.STATE_PRESSED);
  lv.obj_set_style_bg_opa(button, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(button, 6, 0);
  lv.obj_set_style_border_width(button, 2, 0);
  lv.obj_set_style_border_color(button, lv.color_hex(COL_INK), 0);
  lv.obj_add_event_cb(button, on_press_clicked, lv.EVENT_CLICKED, lv.NULL);

  const word = make_label(button, FONT_PIXEL, 'PRESS');
  lv.obj_align(word, lv.ALIGN_CENTER, 0, 0);
}

export function hello_screen_build() {
  ui.presses = 0;

  const scr = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(scr, 0);
  lv.obj_set_style_bg_color(scr, lv.color_hex(COL_GROUND), 0);
  lv.obj_set_style_bg_opa(scr, lv.OPA_COVER, 0);

  const top = make_bar(scr, 0, HUD_H);
  const title = make_label(top, FONT_PIXEL, 'COMPANION 450x600');
  lv.obj_align(title, lv.ALIGN_LEFT_MID, 8, 0);

  make_picture(scr);
  make_button(scr);

  const line = make_bar(scr, LINE_Y, LINE_H);
  ui.count_label = make_label(line, FONT_BODY, 'Presses: 0');
  lv.obj_align(ui.count_label, lv.ALIGN_LEFT_MID, 8, 0);

  lv.screen_load(scr);
  return scr;
}
