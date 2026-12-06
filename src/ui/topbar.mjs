// The plain top bar of the faces that have no day strip (the Case, the sealed screen), as the reference's drawTop and faceFrame lay it out:
// the title in bone at 10, 9; on the right the status (the radio and the battery, the small sun and the world turn "T1" left of them) with
// the screen's words in mist ahead of it, or the part of day in mist at 404, and the battery. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H } from '../data/walk.mjs';
import { HUD_BATTERY, HUD_RADIO, HUD_SUN } from '../data/hud.mjs';
import { bar_make, rect_make, image_make, type_label_make, TYPE_NORMAL, COL_NIGHT, COL_BONE, COL_MIST, COL_FOG } from './parts.mjs';
import { type_clean, type_clip, type_w } from './type.mjs';

const TURN_RIGHT = 407;       // where the world turn's number ends (the reference's right - STATUS_W - 6)
const PART_RIGHT = 404;       // where the Case's part of day ends

// parent: the screen. hud: the pieces ({ dsc, width, height } in the order of data/hud.mjs). Returns the record of the bar's objects,
// the bar below the screen's edge.
export function topbar_make(parent, hud) {
  const bar = bar_make(parent, SCREEN_H, BAR_H);
  rect_make(bar, { x: 0, y: BAR_H - 1, w: SCREEN_W, h: 1 }, COL_NIGHT);
  return {
    bar,
    title: type_label_make(bar, COL_BONE, TYPE_NORMAL),
    right: type_label_make(bar, COL_MIST, TYPE_NORMAL),
    clock: type_label_make(bar, COL_FOG, TYPE_NORMAL),
    battery: image_make(bar, hud[HUD_BATTERY].dsc, 417, 11),
    radio: image_make(bar, hud[HUD_RADIO].dsc, 435, 11),
    sun: image_make(bar, hud[HUD_SUN].dsc, 0, BAR_H),
  };
}

export function topbar_put(rec, y) {
  lv.obj_set_pos(rec.bar, 0, y);
}

// A bar with a title ("Expedition 1 ended" on the sealed screen, "Expedition 2" on the start map), the screen's words in the room that is
// left (the long form, then the shorter), and the status with the turn. forms: clean words, longest first.
export function topbar_title(rec, title, forms, turn) {
  lv.label_set_text(rec.title, title);
  lv.obj_set_pos(rec.title, 10, 9);
  const label = 'T' + turn;
  const x = TURN_RIGHT - type_w(label, 0);
  lv.label_set_text(rec.clock, label);
  lv.obj_set_pos(rec.clock, x, 9);
  lv.obj_set_pos(rec.sun, x - 13, 10);
  lv.obj_set_pos(rec.radio, 435, 11);
  const rx = x - 26;
  const room = rx - 12 - type_w(title, 0);
  let words = forms.length > 0 ? forms[forms.length - 1] : '';
  for (let i = 0; i < forms.length; i++) if (type_w(forms[i], 0) <= room) { words = forms[i]; break; }
  words = type_clip(words, room);
  lv.label_set_text(rec.right, words);
  lv.obj_set_pos(rec.right, rx - type_w(words, 0), 9);
}

// The Case's bar: its title, the part of day at the right, the battery. (The Log and Riding tabs are ui/case-tabs.mjs's; the reference's
// small picture of the part is not made.)
export function topbar_case(rec, title, part) {
  lv.label_set_text(rec.title, title);
  lv.obj_set_pos(rec.title, 10, 9);
  const words = type_clean(part);
  lv.label_set_text(rec.right, words);
  lv.obj_set_pos(rec.right, PART_RIGHT - type_w(words, 0), 9);
  lv.label_set_text(rec.clock, '');
  lv.obj_set_pos(rec.sun, 0, BAR_H);
  lv.obj_set_pos(rec.radio, 0, BAR_H);
}
