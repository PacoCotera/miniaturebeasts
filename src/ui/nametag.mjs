// The wild one's name tag over the place (the reference's drawTag, index.html :5973): an ink panel with a bone rim and her name in bone,
// joined to her by a bone pointer. Where it stands is render/tag.mjs.
// Only LVGL's own calls. Built once; shown or put off the screen each frame.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import { tag_new, tag_spot } from '../render/tag.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { type_w } from './type.mjs';
import { COL_INK, COL_BONE, rect_make, type_label_make, TYPE_NORMAL } from './parts.mjs';

const TEXT_X = 4;   // the reference's text stands 5 px in from the panel's edge, 1 of them the rim
const TEXT_Y = 2;

const tag = { box: null, pointer: null, label: null, spot: tag_new() };

export function nametag_build(parent) {
  tag.pointer = rect_make(parent, { x: 0, y: SCREEN_H, w: 2, h: 5 }, COL_BONE);
  tag.box = lv.obj_create(parent);
  lv.obj_set_scrollable(tag.box, 0);
  lv.obj_set_pos(tag.box, 0, SCREEN_H);
  lv.obj_set_style_bg_color(tag.box, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(tag.box, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(tag.box, 2, 0);
  lv.obj_set_style_border_width(tag.box, 1, 0);
  lv.obj_set_style_border_color(tag.box, lv.color_hex(COL_BONE), 0);
  tag.label = type_label_make(tag.box, COL_BONE, TYPE_NORMAL);
  lv.obj_set_pos(tag.label, TEXT_X, TEXT_Y);
}

function hide() {
  lv.obj_set_pos(tag.pointer, 0, SCREEN_H);
  lv.obj_set_pos(tag.box, 0, SCREEN_H);
}

// The tag of the wild Loika `id` (-1: none) of the place; inp is the record render/tag.mjs asks from (its scene, art, camera, her place
// in the creature list `self`, the clock), filled by the caller except her name's width. `on` 0 puts it off (another screen is in
// front, or no place is shown).
export function nametag_show(inp, names, id, on) {
  if (on === 0 || id < 0 || inp.self < 0) { hide(); return; }
  const name = loika_name(names, id);
  inp.name_w = type_w(name, 0);
  if (tag_spot(tag.spot, inp) === 0) { hide(); return; }
  const spot = tag.spot;
  lv.obj_set_pos(tag.pointer, spot.px, spot.ph === 0 ? SCREEN_H : spot.py);   // a plain box (beside or above her) has no pointer
  lv.obj_set_size(tag.box, spot.w, spot.h);
  lv.obj_set_pos(tag.box, spot.x, spot.y);
  lv.label_set_text(tag.label, name);
}
