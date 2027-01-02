// A cassette's card as picture 1 of the walkthrough draws it (owner
// 12-11): the title in the bigger type, the cassette's 32 x 32 card picture on a
// darker square at the left, the whose-bed line, a line a look in the lighter blue, then what ✓ does. Its parts are children of the message
// box (ui/screen.mjs), parked off the box while any other message stands in it. Pure LVGL calls; the words are ui/cassette-lines.mjs's.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W } from '../data/walk.mjs';
import { CASSETTE_LOOKS_MAX } from '../data/cassette.mjs';
import { image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_BONE, COL_FOG } from './parts.mjs';

const COL_SQUARE = 0x181831;      // the picture's darker square
const COL_LOOK = 0x8fd0e6;        // the look lines' lighter blue
const SQUARE_AT = [11, 13];       // inside the box's border
const SQUARE_SIZE = 48;
const PIC_AT = [8, 8];              // the 32 x 32 picture's place in its square: centred
const TEXT_X = 72;
const TITLE_Y = 8;
const BY_Y = 42;
const LOOK_Y = 68;
const LINE_STEP = 22;
const FOOT_GAP = 2;               // the foot stands a little further from the last look than the looks from each other
const FOOT_BELOW = 36;            // the box's height under the foot's top
const BOX_MARGIN = 16;            // the box keeps 8 px off each side of the screen

// Makes the parts as children of the message box (`dsc`, `dsc_rare`: the 32 x 32
// card pictures' image descriptors, the ordinary one and the rare one); the screen holds them and hands them back.
export function cassette_card_build(box, dsc, dsc_rare) {
  const card = { dsc, dsc_rare, square: 0, pic: 0, title: 0, by: 0, by2: 0, look: [0, 0, 0], foot: 0, parts: [] };
  card.square = lv.obj_create(box);
  lv.obj_set_scrollable(card.square, 0);
  lv.obj_set_size(card.square, SQUARE_SIZE, SQUARE_SIZE);
  lv.obj_set_style_bg_color(card.square, lv.color_hex(COL_SQUARE), 0);
  lv.obj_set_style_bg_opa(card.square, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(card.square, 0, 0);
  lv.obj_set_style_border_width(card.square, 0, 0);
  lv.obj_set_pos(card.square, SCREEN_W, 0);
  card.pic = image_make(box, dsc, SCREEN_W, 0);
  card.title = type_label_make(box, COL_BONE, TYPE_BIG);
  card.by = type_label_make(box, COL_FOG, TYPE_NORMAL);
  // by2: the rest of a whose-bed line that broke in two, a line of its own as the looks are
  card.by2 = type_label_make(box, COL_FOG, TYPE_NORMAL);
  for (let i = 0; i < CASSETTE_LOOKS_MAX; i++) card.look[i] = type_label_make(box, COL_LOOK, TYPE_NORMAL);
  card.foot = type_label_make(box, COL_FOG, TYPE_NORMAL);
  card.parts = [card.square, card.pic, card.title, card.by, card.by2, ...card.look, card.foot];
  return card;
}

// Any other message stands in the box: the parts wait off its right edge.
export function cassette_card_park(card) {
  for (const part of card.parts) lv.obj_set_pos(part, SCREEN_W, 0);
}

// The box's width and height for a card of `looks` look lines (a broken whose-bed line counts as one more).
export function cassette_card_size(looks) {
  return { width: SCREEN_W - BOX_MARGIN, height: LOOK_Y + looks * LINE_STEP + FOOT_GAP + FOOT_BELOW };
}

// Lays the card out: lines = [title, by, look..., foot] as cassette_card_lines gives them (clean words); rare: the realm's rare cassette,
// whose own card picture stands in the square.
export function cassette_card_put(card, lines, rare) {
  lv.image_set_src(card.pic, rare ? card.dsc_rare : card.dsc);
  const rows = lines[1].split('\n').length - 1;   // the whose-bed line broke in two: the looks stand one line lower
  const looks = lines.length - 3;
  lv.obj_set_pos(card.square, SQUARE_AT[0], SQUARE_AT[1]);
  lv.obj_set_pos(card.pic, SQUARE_AT[0] + PIC_AT[0], SQUARE_AT[1] + PIC_AT[1]);
  lv.label_set_text(card.title, lines[0]);
  lv.obj_set_pos(card.title, TEXT_X, TITLE_Y);
  const by = lines[1].split('\n');
  lv.label_set_text(card.by, by[0]);
  lv.obj_set_pos(card.by, TEXT_X, BY_Y);
  lv.label_set_text(card.by2, rows > 0 ? by[1] : '');
  if (rows > 0) lv.obj_set_pos(card.by2, TEXT_X, BY_Y + LINE_STEP);
  for (let i = 0; i < CASSETTE_LOOKS_MAX; i++) {
    lv.label_set_text(card.look[i], i < looks ? lines[2 + i] : '');
    if (i < looks) lv.obj_set_pos(card.look[i], TEXT_X, LOOK_Y + (i + rows) * LINE_STEP);
  }
  lv.label_set_text(card.foot, lines[lines.length - 1]);
  lv.obj_set_pos(card.foot, TEXT_X, LOOK_Y + (looks + rows) * LINE_STEP + FOOT_GAP);
}
