// The watch screen: the watch view (picture 04) and, over it after a note, the field note card (picture 05). Both lie over the whole screen
// while a named wild one plays a habit. The view says "Watching <name>", the range and what a note gives from here, the stay that is left
// within 2 tiles, her picture's slot and the strip of the habit's four beats with the one she is on marked. The card says the note as the
// Log does: its lines are the Log's own entry rows (ui/log.mjs row_wrap), with the range, "+1 Data" when the note paid it and her picture's
// slot. The state is which of the two is up and whom it is about; the game is only read, its keys go through the field's own rules
// (main-watch.mjs). The panels are painted into the view's picture, the words are LVGL labels. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_W, VIEW_H, LINE_H } from '../data/walk.mjs';
import { BEATS, GOT_COAT, GOT_FACE, NOTE_B_FIRST, NOTE_B_SIGHTING } from '../data/habit.mjs';
import { WORD_NAME, WORD_NOTE_RANGE, WORD_CARD_JOIN } from '../data/habit-words.mjs';
import { loika_name } from '../data/loika-names.mjs';
import {
  WATCH_PIC, WATCH_POSES, WATCH_MASK,
  WATCH_CHIP_Y, WATCH_CHIP_H, WATCH_CHIP_PAD, WATCH_CHIP_GAP, WATCH_STAY_Y, WATCH_NOTED_Y, WATCH_STRIP, WATCH_STRIP_TEXT_Y, WATCH_CELL,
  NOTE_CARD, NOTE_HEAD_Y, NOTE_CHIP_Y, NOTE_CHIP_H, NOTE_RULE_Y, NOTE_TEXT_Y, NOTE_LINE_H, NOTE_LINES_MAX, NOTE_TEXT_X,
  NOTE_TEXT_W, NOTE_LINES_PER_ROW, NOTE_FRAME, NOTE_SAMPLE, SAMPLE_NONE,
} from '../data/watch.mjs';
import {
  WORD_WATCH_TITLE, WORD_WATCH_TILES, WORD_WATCH_RANGE, WORD_WATCH_GIVES, WORD_WATCH_SHAPE, WORD_WATCH_HINT, WORD_WATCH_STAY,
  WORD_WATCH_TELL, WORD_WATCH_BEAT, WORD_WATCH_NOTE, WORD_WATCH_NOTED, WORD_WATCH_LEAVE, WORD_WATCH_MOVES, WORD_FIELD_TITLE,
  WORD_FIELD_DATA, WORD_FIELD_KEEP, WORD_FIELD_WATCH,
  WORD_FIELD_SAMPLE,
} from '../data/watch-words.mjs';
import { fill, panel, dashed, brackets } from '../render/cargo.mjs';
import { rect } from '../render/blit.mjs';
import { screen_hide_message, screen_root } from './screen.mjs';
import {
  bar_make, rect_make, mark_put, image_make, type_label_make, TYPE_NORMAL, COL_BONE, COL_MIST, COL_AMBER, COL_SOIL, COL_BARK, COL_SLATE,
  COL_SAND, COL_STONE,
} from './parts.mjs';
import { topbar_make, topbar_put, topbar_title } from './topbar.mjs';
import { MID } from './text.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_w } from './type.mjs';
import { put, put_right } from './cargo.mjs';
import { row_wrap } from './log.mjs';

const INK = 1;
const NIGHT = 2;
const SLATE = 3;
const BONE = 7;
const STONE = 4;
const PAPER = 9;
const SAND = 10;
const CLAY = 11;
const ORANGE = 39;

// The screen's state, by the index each part has: ST_OPEN the screen is up; ST_CARD the note card is up over the view; ST_ID, ST_CELL whom
// it is about and the place she plays in. The card's own: ST_HAB the habit she did, ST_RANGE the range of the note, ST_DATA it paid a Data,
// ST_SAMPLE what it says of the sample (data/watch.mjs SAMPLE_*), and the Log rows it wrote, ST_FROM to ST_TO (exclusive). Kept as a
// static array, as the C port will.
const ST_OPEN = 0;
const ST_CARD = 1;
const ST_ID = 2;
const ST_CELL = 3;
const ST_HAB = 4;
const ST_RANGE = 5;
const ST_DATA = 6;
const ST_FROM = 7;
const ST_TO = 8;
const ST_SAMPLE = 9;
const ST_BEAT = 10;   // the beat she was on at the note: her picture on the card
const st = [0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0];

// The screen's objects by the index each has: the first ones stand off the screen until it is up (watch_hide), then the lines of the
// card's entry; the top bar's record and the keys' line row are last.
const L_LINE = 0;
const L_CHIP_RANGE = 1;
const L_CHIP_GIVES = 2;
const L_STAY = 3;
const L_HABIT = 4;
const L_BEAT = 5;
const L_HEAD = 6;
const L_NOTE_RANGE = 7;
const L_NOTE_DATA = 8;
const L_SAMPLE = 9;
const L_NOTED = 10;
const L_NOTE_LINE = 11;
const L_PARKED = L_NOTE_LINE + NOTE_LINES_MAX;
const L_TOP = L_PARKED;
const L_ROW = L_PARKED + 1;
const PLATES = 2;   // the noted line's and the stay line's
const WATCH_PLATE_H = 24;
const NOTE_PLATES = 2;
const labels = [];
const note_plates = [];   // the sand plates under the note card's range and Data chips
const plates = [];   // the dark plates under the noted line and the stay line: objects, as they stand over her picture
const pics = [];   // the signed cut of each pose, in the pack's order
let pose_masks = [];   // the mask of each pose, the strip's silhouettes

// cuts: the signed poses as image handles and masks their masks (the faces' pack, main-load.mjs face_images).
export function watch_build(hud, cuts, masks) {
  pose_masks = masks;
  const root = screen_root();
  labels[L_TOP] = topbar_make(root, hud);
  labels[L_LINE] = bar_make(root, SCREEN_H, LINE_H);
  labels[L_ROW] = line_make(labels[L_LINE]);
  labels[L_CHIP_RANGE] = type_label_make(root, COL_BONE, TYPE_NORMAL);
  labels[L_CHIP_GIVES] = type_label_make(root, COL_BONE, TYPE_NORMAL);
  labels[L_HABIT] = type_label_make(root, COL_BONE, TYPE_NORMAL);
  labels[L_BEAT] = type_label_make(root, COL_MIST, TYPE_NORMAL);
  labels[L_HEAD] = type_label_make(root, COL_SOIL, TYPE_NORMAL);
  labels[L_SAMPLE] = type_label_make(root, COL_BARK, TYPE_NORMAL);
  for (let i = 0; i < NOTE_LINES_MAX; i++) labels[L_NOTE_LINE + i] = type_label_make(root, COL_SOIL, TYPE_NORMAL);
  for (let pose = 0; pose < cuts.length; pose++) pics[pose] = image_make(root, cuts[pose], 0, SCREEN_H);
  // after her picture: the plates stand over it
  for (let i = 0; i < PLATES; i++) plates[i] = rect_make(root, { x: 0, y: SCREEN_H, w: 1, h: WATCH_PLATE_H }, COL_SLATE);
  for (let i = 0; i < NOTE_PLATES; i++) note_plates[i] = rect_make(root, { x: 0, y: SCREEN_H, w: 1, h: NOTE_CHIP_H }, COL_SAND);
  labels[L_NOTE_RANGE] = type_label_make(root, COL_BARK, TYPE_NORMAL);   // the card's chips stand over her picture too
  labels[L_NOTE_DATA] = type_label_make(root, COL_BARK, TYPE_NORMAL);
  labels[L_STAY] = type_label_make(root, COL_AMBER, TYPE_NORMAL);   // made after the plates: the words stand over them
  labels[L_NOTED] = type_label_make(root, COL_AMBER, TYPE_NORMAL);
  watch_hide();
}

export function watch_is_open() {
  return st[ST_OPEN];
}

// Which of the two is up over the place: 0 the view, 1 the note card.
export function watch_face() {
  return st[ST_CARD];
}

export function watch_id() {
  return st[ST_ID];
}

export function watch_cell() {
  return st[ST_CELL];
}

export function watch_open(id, cell) {
  st[ST_OPEN] = 1;
  st[ST_CARD] = 0;
  st[ST_ID] = id;
  st[ST_CELL] = cell;
}

export function watch_close() {
  st[ST_OPEN] = 0;
  st[ST_CARD] = 0;
}

// The note card opens over the view on the Log rows from `from` to the end, the note's. who: the reading of her when she was noted;
// parts: the note's line as the message kept it (0 when it is gone).
// sample: what the card says of the sample (data/watch.mjs SAMPLE_*), read from the note's own record.
export function watch_card_open(game, who, from, parts, sample) {
  st[ST_CARD] = 1;
  st[ST_HAB] = who.hab;
  st[ST_RANGE] = who.range;
  st[ST_BEAT] = who.beat;
  st[ST_DATA] = ((parts >> NOTE_B_FIRST) & 1) | ((parts >> NOTE_B_SIGHTING) & 1);
  st[ST_SAMPLE] = sample;
  st[ST_FROM] = from;
  st[ST_TO] = game.book.count;
}

export function watch_card_close() {
  st[ST_CARD] = 0;
}

// Every object of the screen below the screen's edge.
export function watch_hide() {
  for (let i = 0; i < L_PARKED; i++) lv.obj_set_pos(labels[i], 0, SCREEN_H);
  for (let pose = 0; pose < pics.length; pose++) lv.obj_set_pos(pics[pose], 0, SCREEN_H);
  for (let i = 0; i < PLATES; i++) lv.obj_set_pos(plates[i], 0, SCREEN_H);
  for (let i = 0; i < NOTE_PLATES; i++) lv.obj_set_pos(note_plates[i], 0, SCREEN_H);
  topbar_put(labels[L_TOP], SCREEN_H);
}

// What a note from this range gives, in words: the one thing its range gives now, else the shape only.
function gives_word(gives) {
  if (gives === 0) return WORD_WATCH_SHAPE;
  return WORD_WATCH_GIVES[gives === GOT_COAT ? 0 : gives === GOT_FACE ? 1 : 2];
}

// A chip: a slate box as wide as its word, the word on it. Returns where the next chip may start.
function chip(view, label, text, left) {
  const clean = type_clean(text);
  const width = type_w(clean, 0) + 2 * WATCH_CHIP_PAD;
  panel(view, rect(left, WATCH_CHIP_Y, width, WATCH_CHIP_H), SLATE, -1);
  put(label, clean, left + WATCH_CHIP_PAD, WATCH_CHIP_Y + 5);
  return left + width + WATCH_CHIP_GAP;
}

// A line on its plate: the chips' slate, as wide as the words, so the line reads over her picture in any pose.
function plate_line(plate, label, text, y) {
  const clean = type_clean(text);
  mark_put(plate, 12, y - 5, type_w(clean, 0) + 2 * WATCH_CHIP_PAD, WATCH_PLATE_H);
  put(label, clean, 12 + WATCH_CHIP_PAD, y);
}

// A pose's mask drawn as one flat colour in the middle of a cell, its feet on the same row in every cell.
function mask_show(view, mask, box, colour) {
  const left = box.x + ((box.w - WATCH_MASK) >> 1);
  const top = box.y + ((box.h - WATCH_MASK) >> 1);
  for (let y = 0; y < WATCH_MASK; y++) {
    for (let x = 0; x < WATCH_MASK; x++) if (mask[y * WATCH_MASK + x] === 1) fill(view, rect(left + x, top + y, 1, 1), colour);
  }
}

// The strip: a cell for each beat, only the current one bone and cornered, the others dim (all dim in her tell), and the habit's words.
function strip_show(view, read) {
  panel(view, rect(WATCH_STRIP.x, WATCH_STRIP.y, WATCH_STRIP.w, WATCH_STRIP.h), SLATE, STONE);
  for (let i = 0; i < BEATS; i++) {
    const box = rect(WATCH_CELL.x + i * WATCH_CELL.step, WATCH_CELL.y, WATCH_CELL.w, WATCH_CELL.h);
    panel(view, box, NIGHT, -1);
    if (i === read.beat) brackets(view, rect(box.x - 4, box.y - 4, box.w + 8, box.h + 8), ORANGE);
    mask_show(view, pose_masks[WATCH_POSES[read.hab][i + 1]], box, i === read.beat ? BONE : SLATE);
  }
  const said = read.beat < 0 ? WORD_WATCH_TELL : WORD_WATCH_BEAT[0] + (read.beat + 1) + WORD_WATCH_BEAT[1] + BEATS;
  put(labels[L_HABIT], WORD_NAME[read.hab], WATCH_STRIP.x + 12, WATCH_STRIP_TEXT_Y);
  put_right(labels[L_BEAT], said, WATCH_STRIP.x + WATCH_STRIP.w - 12, WATCH_STRIP_TEXT_Y);
}

// Her picture: the signed cut of the pose she is in (read.beat is below 0 for the whole tell).
function pic_show(read) {
  const pose = WATCH_POSES[read.hab][Math.max(read.beat + 1, 0)];
  lv.obj_set_pos(pics[pose], WATCH_PIC.x, WATCH_PIC.y);
}

// The view: her picture, the chips, the strip, the keys' line, on the place's ground (main.mjs draws it first).
// read: the reading of her (rules/watch.mjs).
function view_show(view, game, read) {
  pic_show(read);
  topbar_title(labels[L_TOP], WORD_WATCH_TITLE + loika_name(game.night.name_no, read.id), [], game.days + 1);
  const tiles = read.tiles + WORD_WATCH_TILES[read.tiles === 1 ? 0 : 1];
  const next = chip(view, labels[L_CHIP_RANGE], WORD_WATCH_RANGE[read.range] + WORD_CARD_JOIN + tiles, 12);
  chip(view, labels[L_CHIP_GIVES], gives_word(read.gives), next);
  // the row below the chips says what ✓ does from here, or once this range is noted (Note dimmed) why it does not; the stay is below
  plate_line(plates[0], labels[L_NOTED], read.noted === 1 ? WORD_WATCH_NOTED : WORD_WATCH_HINT, WATCH_STAY_Y);
  if (read.stay >= 0) plate_line(plates[1], labels[L_STAY], WORD_WATCH_STAY[0] + read.stay + WORD_WATCH_STAY[1], WATCH_NOTED_Y);
  strip_show(view, read);
  line_show(labels[L_ROW], { ok: WORD_WATCH_NOTE, dim: read.noted === 1, back: WORD_WATCH_LEAVE, forms: WORD_WATCH_MOVES.map(type_clean),
    ...moves_dim(read) });
}

// The half of "nearer · farther" whose press does nothing is dim: once this range is noted a press leaps to the next range, and does
// nothing when there is none (farther than far, nearer than near) or the way there is blocked (read.near / read.far are 0). Both can be.
export function moves_dim(read) {
  const [full] = WORD_WATCH_MOVES.map(type_clean);
  if (read.noted !== 1) return {};
  if (read.near === 0) {
    return { head: full.slice(0, full.indexOf(MID) + MID.length), cols: [COL_STONE, read.far === 0 ? COL_STONE : COL_BONE] };
  }
  if (read.far === 0) return { head: full.slice(0, full.indexOf(MID)), cols: [COL_BONE, COL_STONE] };
  return {};
}

// The entry's lines: each row the note wrote, wrapped as the Log wraps it, cut to what the card holds.
function entry_lines(game) {
  let lines = [];
  for (let i = st[ST_FROM]; i < st[ST_TO]; i++) {
    lines = lines.concat(row_wrap(game, i, NOTE_TEXT_W, NOTE_LINES_PER_ROW));
  }
  return lines.slice(0, NOTE_LINES_MAX);
}

// A chip of paper sand with its word on it.
function note_chip(plate, label, text, left) {
  const clean = type_clean(text);
  mark_put(plate, left, NOTE_CHIP_Y, type_w(clean, 0) + 2 * WATCH_CHIP_PAD, NOTE_CHIP_H);
  put(label, clean, left + WATCH_CHIP_PAD, NOTE_CHIP_Y + 4);
}

// The note card: the paper over the whole view, her name and what she did, the range, the Data, her picture and the entry.
function card_show(view, game) {
  fill(view, rect(0, BAR_H, VIEW_W, VIEW_H), INK);
  panel(view, rect(NOTE_FRAME.x, NOTE_FRAME.y, NOTE_FRAME.w, NOTE_FRAME.h), NIGHT, SLATE);
  panel(view, rect(NOTE_CARD.x, NOTE_CARD.y, NOTE_CARD.w, NOTE_CARD.h), PAPER, INK);
  fill(view, rect(NOTE_TEXT_X, NOTE_RULE_Y, NOTE_TEXT_W, 1), SAND);
  topbar_title(labels[L_TOP], WORD_FIELD_TITLE, [], game.days + 1);
  put(labels[L_HEAD], loika_name(game.night.name_no, st[ST_ID]) + WORD_CARD_JOIN + WORD_NAME[st[ST_HAB]], NOTE_TEXT_X, NOTE_HEAD_Y);
  note_chip(note_plates[0], labels[L_NOTE_RANGE], WORD_NOTE_RANGE[st[ST_RANGE]], NOTE_TEXT_X);
  if (st[ST_DATA] === 1) {
    const data_width = type_w(type_clean(WORD_FIELD_DATA), 0) + 2 * WATCH_CHIP_PAD;
    note_chip(note_plates[1], labels[L_NOTE_DATA], WORD_FIELD_DATA, NOTE_CARD.x + NOTE_CARD.w - 16 - data_width);
  }
  // her picture as in the view, standing just above the rule (the cut's feet are on its row 292)
  lv.obj_set_pos(pics[WATCH_POSES[st[ST_HAB]][Math.max(st[ST_BEAT] + 1, 0)]], WATCH_PIC.x, NOTE_RULE_Y - 6 - 292);
  const lines = entry_lines(game);
  for (let i = 0; i < lines.length; i++) put(labels[L_NOTE_LINE + i], lines[i], NOTE_TEXT_X, NOTE_TEXT_Y + i * NOTE_LINE_H);
  if (st[ST_SAMPLE] !== SAMPLE_NONE) {
    dashed(view, rect(NOTE_SAMPLE.x, NOTE_SAMPLE.y, NOTE_SAMPLE.w, NOTE_SAMPLE.h), CLAY);
    put(labels[L_SAMPLE], WORD_FIELD_SAMPLE[st[ST_SAMPLE]], NOTE_SAMPLE.x + 12, NOTE_SAMPLE.y + 12);
  }
  line_show(labels[L_ROW], { ok: WORD_FIELD_KEEP, back: WORD_FIELD_WATCH, forms: [] });
}

// Shows the face that is up: every object stands off the screen first, then the face's own are put where they go. read: the reading of
// her (not used by the card).
export function watch_show(view, game, read) {
  watch_hide();
  screen_hide_message();
  topbar_put(labels[L_TOP], 0);
  lv.obj_set_pos(labels[L_LINE], 0, BAR_H + VIEW_H);
  if (st[ST_CARD] === 1) card_show(view, game); else view_show(view, game, read);
}
