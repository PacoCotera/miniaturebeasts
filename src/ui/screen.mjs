// The Companion's screen on LVGL, laid out as the reference lays out its 450 x 600 canvas: a top bar (the reference's own pieces: the reach grid, shield bars, pod slots, counters, battery and radio and the day strip),
// the world view (the one 450 x 532 indexed picture the platform's module holds), the goal line's band over the view's top, the message box over its foot and the bottom line. Only LVGL's own calls, from api.json.
// The words are set in the reference's own type (the baked fonts FONT_REF and FONT_REF_TIGHT, tools/bake-font.mjs); where each piece stands is the reference's (drawLine, drawGoalBand, msgGeom, drawMessage).
// The pieces of the top bar are pictures baked from the reference (data/hud.mjs, store/hudart.mjs) and shown at 1:1.
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_REF, FONT_REF_TIGHT, FONT_SMALL } from '../lvgl/gen/consts.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { HUD_TOP, HUD_CHECK } from '../data/hud.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { lines_check, lines_goal, lines_middle, lines_message } from './lines.mjs';
import { MID } from './text.mjs';
import { type_clean, type_clip, type_w, type_wrap } from './type.mjs';
import { daystrip_build, daystrip_show } from './daystrip.mjs';   // the day strip of the top bar

const COL_INK = 0x1a1725;      // the reference's palette: ink, night, slate, mist, fog, bone, orange, amber
const COL_NIGHT = 0x29253a;
const COL_SLATE = 0x3d3954;
const COL_MIST = 0x8d8aa6;
const COL_FOG = 0xc6c4d8;
const COL_BONE = 0xf1ebdf;
const COL_ORANGE = 0xf2671b;
const COL_AMBER = 0xffa83f;

const PAD = 8;                  // the bottom line's padding
const TEXT_Y = 12;              // the line's words stand 12 px under its top
const OK_MAX = 29;              // a check label past this many letters is cut with an ellipsis
const GOAL_H = 24;              // the goal line's band
const GOAL_X = 28;              // its words: 8, the goal mark's empty slot (12) and 8
const MSG_MAX = 3;              // lines in the message box
const MSG_ROOM = 400;
const MSG_LINE = 20;
const MSG_EDGE = 8;             // the box stands 8 px off the bottom line or the view's top

const ui = {
  screen: 0, view: 0, band: 0, band_text: 0, line: 0,
  check: 0, ok: 0, dot: 0, arrow: 0, back: 0, sep: 0, mid_a: 0, mid_b: 0,
  msg_box: 0, msg_line: [0, 0, 0], check_w: 0, check_dsc: 0,
};

export function bar_make(parent, y, h) {
  const bar = lv.obj_create(parent);
  lv.obj_set_scrollable(bar, 0);
  lv.obj_set_pos(bar, 0, y);
  lv.obj_set_size(bar, SCREEN_W, h);
  lv.obj_set_style_bg_color(bar, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(bar, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(bar, 0, 0);
  lv.obj_set_style_border_width(bar, 0, 0);
  return bar;
}

// A plain filled rectangle: a line, a divider.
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

// A label in LVGL's built-in 8 x 8 pixel font: the Case's and the end screens' words until they take the reference's type.
export function label_make(parent, colour) {
  const label = lv.label_create(parent);
  lv.obj_set_style_text_font(label, font_get(FONT_SMALL), 0);
  lv.obj_set_style_text_color(label, lv.color_hex(colour), 0);
  lv.label_set_text(label, '');
  return label;
}

// A label in the reference's type; tight: the glyphs one screen pixel apart (the bottom line's setting) instead of one glyph pixel.
export function type_label_make(parent, colour, tight) {
  const label = lv.label_create(parent);
  lv.obj_set_style_text_font(label, font_get(tight ? FONT_REF_TIGHT : FONT_REF), 0);
  lv.obj_set_style_text_color(label, lv.color_hex(colour), 0);
  lv.label_set_text(label, '');
  return label;
}

function message_box_make(parent) {
  const box = lv.obj_create(parent);
  lv.obj_set_scrollable(box, 0);
  lv.obj_set_style_bg_color(box, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(box, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(box, 2, 0);
  lv.obj_set_style_border_width(box, 1, 0);
  lv.obj_set_style_border_color(box, lv.color_hex(COL_AMBER), 0);
  lv.obj_set_pos(box, 0, SCREEN_H);
  lv.obj_set_size(box, 8, 8);
  return box;
}

// image: the module's view picture (an LVGL image descriptor handle). hud: one { dsc, w, h } a piece of data/hud.mjs, dsc an LVGL image descriptor handle.
export function screen_build(image, hud, day) {
  ui.screen = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(ui.screen, 0);
  lv.obj_set_style_bg_color(ui.screen, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(ui.screen, lv.OPA_COVER, 0);
  const top = bar_make(ui.screen, 0, BAR_H);
  for (let i = 0; i < HUD_TOP.length; i++) image_make(top, hud[HUD_TOP[i][0]].dsc, HUD_TOP[i][1], HUD_TOP[i][2]);
  rect_make(top, 0, BAR_H - 1, SCREEN_W, 1, COL_NIGHT);
  daystrip_build(top, day);
  ui.view = lv.image_create(ui.screen);
  lv.image_set_src(ui.view, image);
  lv.obj_set_pos(ui.view, 0, BAR_H);
  ui.band = bar_make(ui.screen, SCREEN_H, GOAL_H);
  rect_make(ui.band, 0, GOAL_H - 1, SCREEN_W, 1, COL_NIGHT);
  ui.band_text = type_label_make(ui.band, COL_BONE, 0);
  ui.line = bar_make(ui.screen, BAR_H + VIEW_H, LINE_H);
  rect_make(ui.line, 0, 0, SCREEN_W, 1, COL_NIGHT);
  ui.check = type_label_make(ui.line, COL_ORANGE, 0);
  ui.ok = type_label_make(ui.line, COL_BONE, 1);
  ui.dot = type_label_make(ui.line, COL_SLATE, 0);
  ui.arrow = type_label_make(ui.line, COL_FOG, 0);
  ui.back = type_label_make(ui.line, COL_FOG, 1);
  ui.sep = rect_make(ui.line, 0, SCREEN_H, 1, LINE_H - 16, COL_SLATE);
  ui.mid_a = type_label_make(ui.line, COL_MIST, 1);
  ui.mid_b = type_label_make(ui.line, COL_FOG, 1);
  ui.msg_box = message_box_make(ui.screen);
  for (let i = 0; i < MSG_MAX; i++) ui.msg_line[i] = type_label_make(ui.msg_box, COL_BONE, 0);
  ui.check_dsc = hud[HUD_CHECK].dsc;
  ui.check_w = hud[HUD_CHECK].w;
  lv.screen_load(ui.screen);
}

// What the check button does, cut to 29 letters.
function ok_words(st) {
  const ok = type_clean(lines_check(st));
  return ok.length > OK_MAX ? ok.slice(0, OK_MAX - 1) + '…' : ok;
}

// The back part of the line: the way out of the place; on the map End expedition where it can be sent from, else the menu.
function back_words(st) {
  if (st.phase === PHASE_PLACE) return 'Leave';
  return st.send ? 'End expedition' : 'menu';
}

// The middle's text, cut at its last " · " until it fits the room; "" when not even the first part does.
function middle_cut(form, room) {
  let r = form;
  while (type_w(r, 1) > room && r.includes(MID)) r = r.slice(0, r.lastIndexOf(MID));
  return type_w(r, 1) > room ? '' : r;
}

// The first of the forms that fits the room, else the last cut to it.
function middle_pick(forms, room) {
  for (let i = 0; i < forms.length; i++) if (type_w(forms[i], 1) <= room) return forms[i];
  return middle_cut(forms[forms.length - 1], room);
}

// The bottom line as the reference lays it out (drawLine): [check mark, its words, dot, arrow and the way out] divider [the place's words]. With no words for the check button, the arrow stands first.
// Returns where the place's words start.
function line_left(ok, back) {
  let x = PAD;
  lv.label_set_text(ui.check, ok.length > 0 ? '✓' : '');
  lv.label_set_text(ui.ok, ok);
  lv.label_set_text(ui.dot, ok.length > 0 && back.length > 0 ? '·' : '');
  if (ok.length > 0) {
    lv.obj_set_pos(ui.check, x, TEXT_Y);
    x += type_w('✓', 0) + 5;
    lv.obj_set_pos(ui.ok, x, TEXT_Y);
    x += type_w(ok, 1);
    if (back.length > 0) {
      x += 7;
      lv.obj_set_pos(ui.dot, x, TEXT_Y);
      x += type_w('·', 0) + 7;
    }
  }
  lv.label_set_text(ui.arrow, back.length > 0 ? '←' : '');
  lv.label_set_text(ui.back, back);
  if (back.length > 0) {
    lv.obj_set_pos(ui.arrow, x, TEXT_Y);
    x += type_w('←', 0) + 2;
    lv.obj_set_pos(ui.back, x, TEXT_Y);
    x += type_w(back, 1);
  }
  return x;
}

// The place's words: the land's name in mist and what is to take in fog, as the reference's two parts; every other line is mist throughout.
function line_middle(st, land, x_end) {
  lv.obj_set_pos(ui.sep, x_end + PAD, 10);
  const mx = x_end + PAD + 1 + PAD;
  const forms = lines_middle(st, land).map(type_clean);
  const r = middle_pick(forms, SCREEN_W - PAD - mx);
  const head = land + MID;
  const a = st.phase === PHASE_PLACE && !st.edge && r.startsWith(head) ? head : '';
  const b = st.phase === PHASE_PLACE && !st.edge ? r.slice(a.length) : '';
  lv.label_set_text(ui.mid_a, st.phase === PHASE_PLACE && !st.edge ? a : r);
  lv.label_set_text(ui.mid_b, b);
  lv.obj_set_pos(ui.mid_a, mx, TEXT_Y);
  lv.obj_set_pos(ui.mid_b, mx + (a.length > 0 ? type_w(a, 1) + 2 : 0), TEXT_Y);
}

// The goal line's band over the view's top: its words after the mark's slot, cut to the room.
function band_show(st, on) {
  const goal = on && (st.phase === PHASE_PLACE || st.phase === PHASE_MAP) ?type_clean(lines_goal(st)) : '';
  if (goal.length === 0) {
    lv.obj_set_pos(ui.band, 0, SCREEN_H);
    return 0;
  }
  lv.obj_set_pos(ui.band, 0, BAR_H);
  lv.label_set_text(ui.band_text, type_clip(goal, SCREEN_W - 16 - 12 - 8));
  lv.obj_set_pos(ui.band_text, GOAL_X, 4);
  return 1;
}

// The message box (the reference's msgGeom and drawMessage): up to three lines centred in a box 26 px wider than the longest, 20 px a line and 12 over; it stands 8 px above the bottom line, or at the
// view's top (under the goal band) when the explorer's tile would reach it.
function message_show(st, land, foot, band) {
  const lines = type_wrap(type_clean(lines_message(st, land)), MSG_ROOM, MSG_MAX);
  if (lines.length === 0) {
    lv.obj_set_pos(ui.msg_box, 0, SCREEN_H);
    return;
  }
  let room = 0;
  for (let i = 0; i < lines.length; i++) room = Math.max(room, type_w(lines[i], 0));
  const w = room + 26;
  const h = lines.length * MSG_LINE + 12;
  const low = SCREEN_H - LINE_H - h - MSG_EDGE;
  const x = Math.round((SCREEN_W - w) / 2);
  const y = foot > low ? BAR_H + MSG_EDGE + (band === 1 ? GOAL_H : 0) : low;
  lv.obj_set_size(ui.msg_box, w, h);
  lv.obj_set_pos(ui.msg_box, x, y);
  for (let i = 0; i < MSG_MAX; i++) {
    lv.label_set_text(ui.msg_line[i], i < lines.length ? lines[i] : '');
    if (i < lines.length) lv.obj_set_pos(ui.msg_line[i], (SCREEN_W >> 1) - Math.round(type_w(lines[i], 0) / 2) - x - 1, 7 + i * MSG_LINE);
  }
}

// Says what the status record (rules/status.mjs) holds, in the goal band, the bottom line and the message box. land: the place's word, lower case. foot: the screen y of the foot of the explorer's tile, or a
// number past the screen when he is not in a place. goal_on: 0 while a menu or the peek covers the view. (The top bar is ui/daystrip.mjs's.)
export function screen_show(st, land, foot, goal_on) {
  daystrip_show(st);
  const band = band_show(st, goal_on);
  const x_end = line_left(ok_words(st), back_words(st));
  line_middle(st, land, x_end);
  message_show(st, land, foot, band);
}

// The orange check mark's picture (an LVGL image descriptor) and its width, for the bottom lines of the other faces.
export function screen_check_dsc() {
  return ui.check_dsc;
}

export function screen_check_w() {
  return ui.check_w;
}

// The screen object the other faces of the Companion (the Case) add their own objects to.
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
