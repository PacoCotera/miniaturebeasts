// What he has been shown of her habits, on her page (the reference's drawHer, f901589 :6841-6849): a block for each habit noted, in the
// order shake, calm, sleep: the habit's name, her keepsake of it ("whisker · in the Case") at the right, and three squares for what she has
// given (where she goes, her coat, her face), filled when got. Reads the record rules/her.mjs fills; writes nothing in the game. The tuft's
// picture that stands before a shake keepsake is not drawn: the rewrite gives no shake keepsake. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import {
  HAB_NONE, HAB_N, HAB_SAMPLE, HAB_NOUN, habit_row, GOT_COAT, GOT_FACE, GOT_PLACE, REC_KEPT, REC_SHARP_COAT, REC_SHARP_FACE,
} from '../data/habit.mjs';
import {
  HER_BLOCK_MAX, HER_BLOCK_X, HER_BLOCK_RIGHT, HER_BLOCK_STEP, HER_BLOCK_LINE, HER_BLOCK_SPACE, HER_BLOCK_SQUARE_X, HER_BLOCK_SQUARE_Y,
  HER_BLOCK_SQUARE, HER_BLOCK_WORD_DX, HER_BLOCK_WORD_DY, HER_BLOCK_GAP, HER_HABIT_HELD,
} from '../data/her.mjs';
import {
  WORD_HER_HABIT, WORD_HER_ROOMS, WORD_HER_SAMPLE, WORD_HER_SAMPLE_OWN, WORD_HER_SAMPLE_JOIN, WORD_HER_IN_CASE, WORD_HER_HOME,
} from '../data/her-words.mjs';
import { rect_make, type_label_make, label_colour, TYPE_NORMAL, COL_PAPER, COL_CLAY, COL_BARK,
  COL_SOIL, COL_TEAL, COL_DATA } from './parts.mjs';
import { put, put_right } from './cargo.mjs';
import { type_clean, type_w } from './type.mjs';

// What a square stands for, in the order drawn.
const ROOMS = [GOT_PLACE, GOT_COAT, GOT_FACE];
// The bit that says a square was filled by sharpening, by square (where she goes is never sharpened).
const SHARPED = [0, REC_SHARP_COAT, REC_SHARP_FACE];
const RING = 2;   // the clay ring's width: the paper square inside is this far in

const rows = [];   // for each habit: { name, sample, square: [outer], hole: [paper inside], word: [] }

export function her_block_build(root) {
  for (let i = 0; i < HER_BLOCK_MAX; i++) {
    const name = type_label_make(root, COL_SOIL, TYPE_NORMAL);
    const row = { name, sample: type_label_make(root, COL_BARK, TYPE_NORMAL), square: [], hole: [], word: [] };
    for (let k = 0; k < ROOMS.length; k++) {
      row.square.push(rect_make(root, { x: 0, y: SCREEN_H, w: HER_BLOCK_SQUARE, h: HER_BLOCK_SQUARE }, COL_CLAY));
      row.hole.push(rect_make(root, { x: 0, y: SCREEN_H, w: HER_BLOCK_SQUARE - 2 * RING, h: HER_BLOCK_SQUARE - 2 * RING }, COL_PAPER));
      row.word.push(type_label_make(root, COL_SOIL, TYPE_NORMAL));
    }
    rows.push(row);
  }
}

// Her keepsake of the habit `hab`: its word and where it is.
function sample_words(row, bits) {
  const noun = WORD_HER_SAMPLE_OWN[row] !== '' ? WORD_HER_SAMPLE_OWN[row] : WORD_HER_SAMPLE[HAB_NOUN[row]];
  return noun + WORD_HER_SAMPLE_JOIN + ((bits & HER_HABIT_HELD) !== 0 ? WORD_HER_IN_CASE : WORD_HER_HOME);
}

// The colour of square k of a habit's bits: teal when watched, the Data blue when sharpened and not yet
// watched, a clay ring (-1) when empty.
function square_colour(bits, k) {
  if ((bits & ROOMS[k]) !== 0) return COL_TEAL;
  return (bits & SHARPED[k]) !== 0 ? COL_DATA : -1;
}

// The three squares and their words of block `i` at y, or all of them put away (bits 0).
function squares_show(i, bits, y) {
  const row = rows[i];
  let x = HER_BLOCK_SQUARE_X;
  for (let k = 0; k < ROOMS.length; k++) {
    const colour = square_colour(bits, k);
    const word = type_clean(WORD_HER_ROOMS[k]);
    const at = bits !== 0 ? y + HER_BLOCK_SQUARE_Y : SCREEN_H;
    lv.obj_set_pos(row.square[k], x, at);
    lv.obj_set_style_bg_color(row.square[k], lv.color_hex(colour < 0 ? COL_CLAY : colour), 0);
    lv.obj_set_pos(row.hole[k], x + RING, bits !== 0 && colour < 0 ? at + RING : SCREEN_H);
    put(row.word[k], bits !== 0 ? word : '', x + HER_BLOCK_WORD_DX, bits !== 0 ? y + HER_BLOCK_WORD_DY : SCREEN_H);
    label_colour(row.word[k], colour < 0 ? COL_CLAY : COL_SOIL);
    x += HER_BLOCK_WORD_DX + type_w(word, 0) + HER_BLOCK_GAP;
  }
}

// Does the keepsake not fit at the right of the habit's name (the Wickle's longer words): it then goes on its own line below.
function stacked(row, bits) {
  if ((bits & REC_KEPT) === 0 || HAB_SAMPLE[row] === 0) return 0;
  const name_end = HER_BLOCK_X + type_w(type_clean(WORD_HER_HABIT[row]), 0);
  return name_end + HER_BLOCK_SPACE + type_w(type_clean(sample_words(row, bits)), 0) > HER_BLOCK_RIGHT ? 1 : 0;
}

// Block `i` for the habit of row `row` at y (bits: her page's record of it), or put away (row HAB_NONE). Returns the block's height.
function block_show(i, row, bits, y) {
  const kept = (bits & REC_KEPT) !== 0 && HAB_SAMPLE[row] !== 0;
  const below = row !== HAB_NONE && stacked(row, bits) === 1 ? HER_BLOCK_LINE : 0;
  put(rows[i].name, WORD_HER_HABIT[row], HER_BLOCK_X, row !== HAB_NONE ? y : SCREEN_H);
  const said = kept ? sample_words(row, bits) : '';
  if (below !== 0) put(rows[i].sample, said, HER_BLOCK_X, y + HER_BLOCK_LINE);
  else put_right(rows[i].sample, said, HER_BLOCK_RIGHT, kept ? y : SCREEN_H);
  squares_show(i, bits, y + below);
  return HER_BLOCK_STEP + below;
}

// The blocks from y down, shake, calm, sleep, each of a habit noted. Returns where the next piece of the page starts.
export function her_block_show(rec, y) {
  let i = 0;
  let at = y;
  for (let hab = HAB_N - 1; hab > HAB_NONE; hab--) {
    if (rec.habit[hab] === 0) continue;
    at += block_show(i, habit_row(rec.name_no >> 8, hab), rec.habit[hab], at);
    i += 1;
  }
  for (; i < HER_BLOCK_MAX; i++) block_show(i, HAB_NONE, 0, SCREEN_H);
  return at;
}
