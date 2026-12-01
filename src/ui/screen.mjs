// The Companion's screen on LVGL: a top bar (the place, what is in the hand), the world view (the one 450 x 532 indexed picture the platform's module holds), a bottom line (what the check button does, and the place's
// words) and the message box laid over the view. Only LVGL's own calls, from api.json. The words come from ui/lines.mjs; the font is LVGL's built-in 8 x 8 pixel font (FONT_SMALL), 8 px a letter, so widths are counted in letters.
import { lv, font_get } from '../lvgl/lv.mjs';
import { FONT_SMALL } from '../lvgl/gen/consts.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { lines_check, lines_middle, lines_message, lines_top_left, lines_top_right, lines_ascii } from './lines.mjs';

const COL_BACK = 0x1a1725;      // the reference's ink
const COL_TEXT = 0xf4f0ea;
const COL_DIM = 0xa09cb8;
const COL_CHECK = 0xf2671b;     // the check mark's orange
const COL_AMBER = 0xffa83f;     // the message box's rim

const LETTER_W = 8;
const LETTER_H = 8;
const PAD = 8;
const MSG_H = 28;
const MSG_Y = BAR_H + VIEW_H - MSG_H - 8;   // lies over the foot of the view
const GAP = 12;

const ui = {
  screen: 0, view: 0,
  top_left: 0, top_right: 0,
  check_mark: 0, check_word: 0, middle: 0,
  msg_box: 0, msg_text: 0,
};

function bar_make(parent, y, h) {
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

function label_make(parent, colour) {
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

// image: the module's view picture (an LVGL image descriptor handle).
export function screen_build(image) {
  ui.screen = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(ui.screen, 0);
  lv.obj_set_style_bg_color(ui.screen, lv.color_hex(COL_BACK), 0);
  lv.obj_set_style_bg_opa(ui.screen, lv.OPA_COVER, 0);
  const top = bar_make(ui.screen, 0, BAR_H);
  ui.top_left = label_make(top, COL_TEXT);
  ui.top_right = label_make(top, COL_DIM);
  ui.view = lv.image_create(ui.screen);
  lv.image_set_src(ui.view, image);
  lv.obj_set_pos(ui.view, 0, BAR_H);
  const line = bar_make(ui.screen, BAR_H + VIEW_H, LINE_H);
  ui.check_mark = label_make(line, COL_CHECK);
  ui.check_word = label_make(line, COL_TEXT);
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

// Says what the status record (rules/status.mjs) holds, in the three places. land: the place's word, lower case.
export function screen_show(st, land) {
  lv.label_set_text(ui.top_left, lines_ascii(lines_top_left(land)));
  const right = lines_ascii(lines_top_right(st));
  lv.label_set_text(ui.top_right, right);
  lv.obj_set_pos(ui.top_right, SCREEN_W - PAD - right.length * LETTER_W, ((BAR_H - LETTER_H) >> 1));
  lv.obj_set_pos(ui.top_left, PAD, (BAR_H - LETTER_H) >> 1);

  const word = lines_ascii(lines_check(st));
  lv.label_set_text(ui.check_mark, word.length > 0 ? 'OK' : '');
  lv.label_set_text(ui.check_word, word);
  const word_x = PAD + 3 * LETTER_W;
  label_at(ui.check_mark, PAD);
  label_at(ui.check_word, word_x);
  const mid_x = word.length > 0 ? word_x + word.length * LETTER_W + GAP : PAD;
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

// The world view was rewritten: LVGL redraws it on the next frame.
export function screen_view_changed() {
  lv.obj_invalidate(ui.view);
}
