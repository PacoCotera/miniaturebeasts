// The face of the screens outside the game, as the reference's boot-screens.mjs lays it out: an empty top bar over the plain ground (the
// night tile with its slate dots), up to three lines centred in the view, ten pips under the first line (the notice may carry up to six
// lines), and the bottom line that carries only what ✓ does. The wait, the notice and the failure screens each set this one face
// (boot.mjs, fail.mjs); it has its own LVGL screen, built before any file of the game is loaded, so it needs the fonts and nothing else.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import {
  COL_INK, COL_NIGHT, COL_SLATE, COL_BONE, bar_make, rect_make, image_make, type_label_make, label_colour, TYPE_NORMAL
} from './parts.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_w } from './type.mjs';
import { small_picture, small_w } from './boot-small.mjs';

export const PIPS = 10;               // the wait's pips (the reference's logic/waitpips.mjs)
const PIP_W = 14;
const PIP_H = 8;
const PIP_GAP = 4;
const PIP_MINT = 0xadf6e0;            // the reference's mint
const LINES = 6;
const SMALLS = 2;
const LINE_NONE = { text: '', top: 0, colour: COL_BONE };   // what a slot the spec gives no line holds
const SMALL_NONE = { text: '', top: 0 };
const TILE = 64;                      // the ground's tile and where its dot sits in each 8 x 8 square
const DOT = 3;
const CENTRE = SCREEN_W >> 1;

const face = {
  screen: 0, lines: [], line_text: ['', '', '', '', '', ''], smalls: [], small_text: ['', ''], pips: [], row: null, make: null
};

// The view's ground as one picture of blue, green, red, alpha bytes: the night colour with a slate dot in every second 8 x 8 square, the
// reference's viewBg tile laid from the top of the view.
function face_ground() {
  const width = SCREEN_W;
  const height = VIEW_H;
  const bgra = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tx = x % TILE;
      const ty = y % TILE;
      const dot = tx % 8 === DOT && ty % 8 === DOT && ((tx - DOT) / 8 + (ty - DOT) / 8) % 2 === 0;
      const colour = dot ? COL_SLATE : COL_NIGHT;
      const i = (y * width + x) * 4;
      bgra[i] = colour & 255;
      bgra[i + 1] = (colour >> 8) & 255;
      bgra[i + 2] = (colour >> 16) & 255;
      bgra[i + 3] = 255;
    }
  }
  return { width, height, bgra };
}

// make(w, h, bgra) gives an LVGL image descriptor of a picture (the platform's). Builds the screen and loads it.
export function face_build(make) {
  face.screen = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(face.screen, 0);
  lv.obj_set_style_bg_color(face.screen, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(face.screen, lv.OPA_COVER, 0);
  const top = bar_make(face.screen, 0, BAR_H);
  rect_make(top, { x: 0, y: BAR_H - 1, w: SCREEN_W, h: 1 }, COL_NIGHT);
  const ground = face_ground();
  image_make(face.screen, make(ground.width, ground.height, ground.bgra), 0, BAR_H);
  for (let i = 0; i < LINES; i++) face.lines.push(type_label_make(face.screen, COL_BONE, TYPE_NORMAL));
  for (let i = 0; i < SMALLS; i++) face.smalls.push(image_make(face.screen, make(1, 1, new Uint8Array(4)), 0, 0));
  for (let i = 0; i < PIPS; i++) {
    const outer = rect_make(face.screen, { x: 0, y: 0, w: PIP_W, h: PIP_H }, COL_SLATE);
    const inner = rect_make(face.screen, { x: 0, y: 0, w: PIP_W - 4, h: PIP_H - 4 }, COL_INK);
    face.pips.push({ outer, inner });
  }
  const bar = bar_make(face.screen, BAR_H + VIEW_H, LINE_H);
  face.row = line_make(bar);
  face.make = make;
  lv.screen_load(face.screen);
}

// The pips: `lit` of them mint, the rest ink with a 2 px slate edge, centred 32 under the line at y; -1 puts them away.
function pips_set(lit, y) {
  const x0 = Math.round(CENTRE - (PIPS * PIP_W + (PIPS - 1) * PIP_GAP) / 2);
  const y0 = y + 32 - PIP_H / 2;
  for (let i = 0; i < PIPS; i++) {
    const pip = face.pips[i];
    const x = x0 + i * (PIP_W + PIP_GAP);
    const on = lit >= 0 && i < lit;
    lv.obj_set_pos(pip.outer, lit >= 0 ? x : 0, lit >= 0 ? y0 : 700);
    lv.obj_set_pos(pip.inner, lit >= 0 && !on ? x + 2 : 0, lit >= 0 && !on ? y0 + 2 : 700);
    lv.obj_set_style_bg_color(pip.outer, lv.color_hex(on ? PIP_MINT : COL_SLATE), 0);
  }
}

function line_put(i, text, y, colour, dx) {
  const label = face.lines[i];
  if (text === '') {
    lv.obj_set_pos(label, 0, 700);
    face.line_text[i] = '';
    return;
  }
  const clean = type_clean(text);
  if (face.line_text[i] !== clean) lv.label_set_text(label, clean);
  face.line_text[i] = clean;
  label_colour(label, colour);
  lv.obj_set_pos(label, CENTRE + dx - Math.round(type_w(clean, 0) / 2), y);
}

function small_put(i, text, y) {
  const img = face.smalls[i];
  if (text === '') {
    lv.obj_set_pos(img, 0, 700);
    face.small_text[i] = '';
    return;
  }
  if (face.small_text[i] !== text) {
    const picture = small_picture(text, COL_BONE);
    lv.image_set_src(img, face.make(picture.width, picture.height, picture.bgra));
    face.small_text[i] = text;
  }
  lv.obj_set_pos(img, CENTRE - Math.round(small_w(text) / 2), y);
}

// The face comes over the game's screen (a notice after a file is opened), and goes: `target` is the screen that was under it.
export function face_enter() {
  lv.screen_load(face.screen);
}

export function face_leave(target) {
  lv.screen_load(target);
}

// What the face shows: lines [{ text, top, colour }] in the type at 2x (centred, moved dx sideways), small [{ text, top }] in the type at
// 1x, pips (-1: none; else how many are lit, under the first line) and ok, the words of ✓ ('' for none). Every slot not given is put away.
export function face_set(spec) {
  const dx = spec.dx === undefined ? 0 : spec.dx;
  for (let i = 0; i < LINES; i++) {
    const line = i < spec.lines.length ? spec.lines[i] : LINE_NONE;
    line_put(i, line.text, line.top, line.colour, dx);
  }
  for (let i = 0; i < SMALLS; i++) {
    const small = i < spec.small.length ? spec.small[i] : SMALL_NONE;
    small_put(i, small.text, small.top);
  }
  pips_set(spec.pips, spec.lines.length > 0 ? spec.lines[0].top : 0);
  line_show(face.row, { ok: type_clean(spec.ok), back: '', forms: [] });
}
