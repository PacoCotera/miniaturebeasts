// The Companion's screen on LVGL: a top bar (the reference's own pieces: the reach grid, shield bars, pod slots, counters, battery and radio), the world view (the one 450 x 532 indexed picture the platform's module holds),
// a bottom line (what the check button does, the way out and the place's words) and the message box laid over the view. Only LVGL's own calls, from api.json. The words come from ui/lines.mjs; their font is LVGL's
// built-in 8 x 8 pixel font (FONT_SMALL), 8 px a letter, so widths are counted in letters. The pieces are pictures baked from the reference (data/hud.mjs, store/hudart.mjs) and shown at 1:1.
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_SMALL } from '../lvgl/gen/consts.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import {
  HUD_TOP, HUD_CHECK, HUD_LEAVE, HUD_LINE_CHECK_Y, HUD_LINE_LEAVE_Y, HUD_CHECK_GAP, HUD_DOT_GAP, HUD_DOT_SIZE, HUD_DOT_Y, HUD_DIVIDER_Y, HUD_DIVIDER_H, HUD_DIVIDER_GAP,
} from '../data/hud.mjs';
import { lines_check, lines_middle, lines_message, lines_ascii } from './lines.mjs';
import { daystrip_build, daystrip_show } from './daystrip.mjs';   // step 2: the day strip of the top bar

const COL_BACK = 0x1a1725;      // the reference's ink
const COL_NIGHT = 0x29253a;     // the 1 px line at the bar's edge facing the view
const COL_SLATE = 0x3d3954;     // the dot and the divider of the bottom line
const COL_TEXT = 0xf1ebdf;
const COL_DIM = 0xa09cb8;
const COL_AMBER = 0xffa83f;     // the message box's rim

const LETTER_W = 8;
const LETTER_H = 8;
const PAD = 8;
const MSG_H = 28;
const MSG_Y = BAR_H + VIEW_H - MSG_H - 8;   // lies over the foot of the view
const GAP = 12;

const ui = {
  screen: 0, view: 0,
  check_img: 0, check_word: 0, dot: 0, leave_img: 0, divider: 0, middle: 0,
  msg_box: 0, msg_text: 0,
  check_w: 0, leave_w: 0, check_dsc: 0,
};

export function bar_make(parent, y, h) {
  const bar = lv.obj_create(parent);
  lv.obj_set_scrollable(bar, 0);
  lv.obj_set_pos(bar, 0, y);
  lv.obj_set_size(bar, SCREEN_W, h);
  lv.obj_set_style_bg_color(bar, lv.color_hex(COL_BACK), 0);
  lv.obj_set_style_bg_opa(bar, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(bar, 0, 0);
  lv.obj_set_style_border_width(bar, 0, 0);
  return bar;
}

// A plain filled rectangle: a line, a dot, a divider.
function rect_make(parent, x, y, w, h, colour) {
  const r = lv.obj_create(parent);
  lv.obj_set_scrollable(r, 0);
  lv.obj_set_pos(r, x, y);
  lv.obj_set_size(r, w, h);
  lv.obj_set_style_bg_color(r, lv.color_hex(colour), 0);
  lv.obj_set_style_bg_opa(r, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(r, 0, 0);
  lv.obj_set_style_border_width(r, 0, 0);
  return r;
}

function image_make(parent, dsc, x, y) {
  const img = lv.image_create(parent);
  lv.image_set_src(img, dsc);
  lv.obj_set_pos(img, x, y);
  return img;
}

export function label_make(parent, colour) {
  const label = lv.label_create(parent);
  lv.obj_set_style_text_font(label, font_get(FONT_SMALL), 0);
  lv.obj_set_style_text_color(label, lv.color_hex(colour), 0);
  lv.label_set_text(label, '');
  return label;
}

// The bottom line's labels sit (LINE_H - LETTER_H) / 2 below its top.
function label_at(label, x) {
  lv.obj_set_pos(label, x, (LINE_H - LETTER_H) >> 1);
}

// image: the module's view picture (an LVGL image descriptor handle). hud: one { dsc, w, h } a piece of data/hud.mjs, dsc an LVGL image descriptor handle.
export function screen_build(image, hud, day) {
  ui.screen = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(ui.screen, 0);
  lv.obj_set_style_bg_color(ui.screen, lv.color_hex(COL_BACK), 0);
  lv.obj_set_style_bg_opa(ui.screen, lv.OPA_COVER, 0);
  const top = bar_make(ui.screen, 0, BAR_H);
  for (let i = 0; i < HUD_TOP.length; i++) image_make(top, hud[HUD_TOP[i][0]].dsc, HUD_TOP[i][1], HUD_TOP[i][2]);
  rect_make(top, 0, BAR_H - 1, SCREEN_W, 1, COL_NIGHT);
  daystrip_build(top, day);
  ui.view = lv.image_create(ui.screen);
  lv.image_set_src(ui.view, image);
  lv.obj_set_pos(ui.view, 0, BAR_H);
  const line = bar_make(ui.screen, BAR_H + VIEW_H, LINE_H);
  rect_make(line, 0, 0, SCREEN_W, 1, COL_NIGHT);
  ui.check_dsc = hud[HUD_CHECK].dsc;
  ui.check_w = hud[HUD_CHECK].w;
  ui.leave_w = hud[HUD_LEAVE].w;
  ui.check_img = image_make(line, hud[HUD_CHECK].dsc, 0, SCREEN_H);
  ui.check_word = label_make(line, COL_TEXT);
  ui.dot = rect_make(line, 0, SCREEN_H, HUD_DOT_SIZE, HUD_DOT_SIZE, COL_SLATE);
  ui.leave_img = image_make(line, hud[HUD_LEAVE].dsc, 0, HUD_LINE_LEAVE_Y);
  ui.divider = rect_make(line, 0, HUD_DIVIDER_Y, 1, HUD_DIVIDER_H, COL_SLATE);
  ui.middle = label_make(line, COL_DIM);
  ui.msg_box = lv.obj_create(ui.screen);
  lv.obj_set_scrollable(ui.msg_box, 0);
  lv.obj_set_style_bg_color(ui.msg_box, lv.color_hex(COL_BACK), 0);
  lv.obj_set_style_bg_opa(ui.msg_box, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(ui.msg_box, 4, 0);
  lv.obj_set_style_border_width(ui.msg_box, 1, 0);
  lv.obj_set_style_border_color(ui.msg_box, lv.color_hex(COL_AMBER), 0);
  lv.obj_set_pos(ui.msg_box, 0, SCREEN_H);
  lv.obj_set_size(ui.msg_box, 8, MSG_H);
  ui.msg_text = label_make(ui.msg_box, COL_TEXT);
  lv.screen_load(ui.screen);
}

// The first of the middle's forms that fits the room, else the last cut to it.
function middle_pick(forms, room) {
  const fit = Math.max(0, Math.floor(room / LETTER_W));
  for (let i = 0; i < forms.length; i++) if (lines_ascii(forms[i]).length <= fit) return lines_ascii(forms[i]);
  return lines_ascii(forms[forms.length - 1]).slice(0, fit);
}

// The bottom line as the reference lays it out (drawLine): [check mark, its words, dot, arrow and Leave] divider [the place's words]. With no words for the check button, the arrow stands first.
// Returns where the place's words start. A piece with nothing to show is moved below the screen.
function line_place(word) {
  let x = PAD;
  if (word.length > 0) {
    lv.obj_set_pos(ui.check_img, PAD, HUD_LINE_CHECK_Y);
    label_at(ui.check_word, PAD + ui.check_w + HUD_CHECK_GAP);
    x = PAD + ui.check_w + HUD_CHECK_GAP + word.length * LETTER_W + HUD_DOT_GAP;
    lv.obj_set_pos(ui.dot, x, HUD_DOT_Y);
    x += HUD_DOT_SIZE + HUD_DOT_GAP;
  } else {
    lv.obj_set_pos(ui.check_img, 0, SCREEN_H);
    lv.obj_set_pos(ui.dot, 0, SCREEN_H);
  }
  lv.obj_set_pos(ui.leave_img, x, HUD_LINE_LEAVE_Y);
  x += ui.leave_w;
  lv.obj_set_pos(ui.divider, x + HUD_DIVIDER_GAP, HUD_DIVIDER_Y);
  return x + HUD_DIVIDER_GAP + 1 + HUD_DIVIDER_GAP;
}

// Says what the status record (rules/status.mjs) holds, in the bottom line and the message box. land: the place's word, lower case. (The top bar's pieces are fixed for now: the day, the counters and the
// shields are later steps'.)
export function screen_show(st, land) {
  daystrip_show(st);
  const word = lines_ascii(lines_check(st));
  lv.label_set_text(ui.check_word, word);
  const mid_x = line_place(word);
  lv.label_set_text(ui.middle, middle_pick(lines_middle(st, land), SCREEN_W - PAD - mid_x));
  label_at(ui.middle, mid_x);

  const msg = lines_ascii(lines_message(st, land));
  if (msg.length === 0) {
    lv.obj_set_pos(ui.msg_box, 0, SCREEN_H);
    lv.label_set_text(ui.msg_text, '');
    return;
  }
  const box_w = msg.length * LETTER_W + 2 * GAP;
  lv.label_set_text(ui.msg_text, msg);
  lv.obj_set_size(ui.msg_box, box_w, MSG_H);
  lv.obj_set_pos(ui.msg_box, (SCREEN_W - box_w) >> 1, MSG_Y);
  lv.obj_set_pos(ui.msg_text, GAP - 1, ((MSG_H - LETTER_H) >> 1) - 1);
}

// The orange check mark's picture (an LVGL image descriptor) and its width, for the bottom lines of the other faces.
export function screen_check_dsc() {
  return ui.check_dsc;
}

export function screen_check_w() {
  return ui.check_w;
}

// The screen object the other faces of the Companion (the Case, step 4) add their own objects to.
export function screen_root() {
  return ui.screen;
}

// The message box goes below the screen (the Case shows none, as the reference's).
export function screen_hide_message() {
  lv.obj_set_pos(ui.msg_box, 0, SCREEN_H);
}

// The world view was rewritten: LVGL redraws it on the next frame.
export function screen_view_changed() {
  lv.obj_invalidate(ui.view);
}
