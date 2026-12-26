// The docked screen: while the Companion is seated mid-expedition, the field lies dimmed under one card (the Docked chip's ink fill
// and mint edge) with the Companion seated in its dock, "Docked at the Station" and "Your finds stay in the hold." (nothing
// carried: "The field waits for you."). Built once on a layer of the screen, put on or off the screen with docked_card_show. Only
// LVGL's own calls, from api.json. Words are in data/dock-words.mjs, where the editor keeps them.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, BAR_H, VIEW_H } from '../data/walk.mjs';
import { WORD_DOCKED_TITLE, WORD_DOCKED_HOLD, WORD_DOCKED_WAIT } from '../data/dock-words.mjs';
import { COL_INK, COL_MIST, COL_BONE, rect_make, type_label_make, TYPE_NORMAL } from './parts.mjs';
import { type_clean, type_w } from './type.mjs';

const COL_MINT = 0xadf6e0;   // the Docked chip's edge (the Station's token)
const DIM = 150;             // how much of the field the dim hides, of 255
const CARD_W = 300;
const CARD_H = 170;
const CARD_X = (SCREEN_W - CARD_W) / 2;
const CARD_Y = BAR_H + (VIEW_H - CARD_H) / 2;
const MARK_W = 26;           // the Companion in its dock: the outline of the Dock key's mark, on a flat base
const MARK_H = 38;
const BASE_W = 44;
const BASE_H = 8;
const MARK_Y = 22;
const TITLE_Y = 108;
const WAIT_Y = 134;

function centred(parent, words, colour, y) {
  const label = type_label_make(parent, colour, TYPE_NORMAL);
  centred_set(label, words, y);
  return label;
}
function centred_set(label, words, y) {
  const text = type_clean(words);
  lv.label_set_text(label, text);
  lv.obj_set_pos(label, Math.floor((CARD_W - 2 - type_w(text, 0)) / 2), y);
}

// parent: a layer of the screen's size. Returns the dim and the card (objects), both below the screen until docked_card_show.
export function docked_card_build(parent) {
  const dim = lv.obj_create(parent);
  lv.obj_set_scrollable(dim, 0);
  lv.obj_set_size(dim, SCREEN_W, VIEW_H);
  lv.obj_set_style_bg_color(dim, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(dim, DIM, 0);
  lv.obj_set_style_radius(dim, 0, 0);
  lv.obj_set_style_border_width(dim, 0, 0);
  const card = lv.obj_create(parent);
  lv.obj_set_scrollable(card, 0);
  lv.obj_set_size(card, CARD_W, CARD_H);
  lv.obj_set_style_bg_color(card, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(card, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(card, 2, 0);
  lv.obj_set_style_border_width(card, 2, 0);
  lv.obj_set_style_border_color(card, lv.color_hex(COL_MINT), 0);
  const mark = lv.obj_create(card);
  lv.obj_set_scrollable(mark, 0);
  lv.obj_set_size(mark, MARK_W, MARK_H);
  lv.obj_set_pos(mark, (CARD_W - 2 - MARK_W) / 2, MARK_Y);
  lv.obj_set_style_bg_opa(mark, 0, 0);
  lv.obj_set_style_radius(mark, 4, 0);
  lv.obj_set_style_border_width(mark, 2, 0);
  lv.obj_set_style_border_color(mark, lv.color_hex(COL_MINT), 0);
  rect_make(card, { x: (CARD_W - 2 - BASE_W) / 2, y: MARK_Y + MARK_H + 2, w: BASE_W, h: BASE_H }, COL_MINT);
  centred(card, WORD_DOCKED_TITLE, COL_BONE, TITLE_Y);
  const wait = centred(card, WORD_DOCKED_WAIT, COL_MIST, WAIT_Y);
  const parts = [dim, card, wait];
  docked_card_show(parts, 0);
  return parts;
}

// The card and the dim (docked_card_build's parts) are on the screen (1) or below it (0).
// carried: 1 when the hold carries pods or supplies (the plate says they stay in the hold), else the field waits.
export function docked_card_show([dim, card, wait], on, carried = 0) {
  lv.obj_set_pos(dim, 0, on === 1 ? BAR_H : 2 * VIEW_H);
  lv.obj_set_pos(card, CARD_X, on === 1 ? CARD_Y : 2 * VIEW_H);
  if (on === 1) centred_set(wait, carried === 1 ? WORD_DOCKED_HOLD : WORD_DOCKED_WAIT, WAIT_Y);
}
