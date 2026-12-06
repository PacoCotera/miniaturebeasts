// Her page (the reference's drawHer on faceFrame): one page of the Log's frame for each wild Loika met: the top bar with the face's title,
// the part of day and the battery, the tabs with the Log's open, the paper
// page, her name and kind, her picture, when and where she was met, her state and her pod. It lies over the whole screen. The screen's own
// state (open, which Loika) and its objects are here; it reads the record
// rules/her.mjs fills and writes nothing in the game. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, LINE_H } from '../data/walk.mjs';
import { ACT_LEFT, ACT_RIGHT } from '../data/codes.mjs';
import { DAY_PART_N } from '../data/day.mjs';
import { HUD_BATTERY } from '../data/hud.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { WORD_HER_HAUNT } from '../data/prints-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import {
  FACE_PAGE_X, FACE_PAGE_Y, FACE_PAGE_W, FACE_PAGE_H, FACE_TAB_X, FACE_TAB_GAP, FACE_TAB_PAD, HER_NAME_X, HER_NAME_Y, HER_RULE_Y, HER_CUT_X, HER_CUT_Y, HER_TEXT_X, HER_TEXT_Y, HER_TEXT_W, HER_LINE_H,
  HER_NAME_ROOM, HER_NAME_ROOM_MANY, HER_LINES_MAX, HER_COUNT_X, HER_COUNT_Y, HER_KIND_Y, HER_KIND_GAP, HER_KIND_ROOM, HER_KIND_ROOM_MANY,
  HER_POD_MIN_Y, HER_POD_GAP, HER_KEEP_X, HER_KEEP_ROW_X, HER_KEEP_ROW_ROOM, HER_KEEP_PAW_X, HER_KEEP_LINE_H, HER_KEEP_END_Y,
  HER_POD_DOT_X, HER_POD_DOT_DY, HER_POD_TEXT_X,
  HER_POD_NONE, HER_POD_BED, HER_POD_CASE,
} from '../data/her.mjs';
import {
  WORD_HER_KIND, WORD_HER_COUNT, WORD_HER_IN_CASE, WORD_HER_POD, WORD_HER_POD_BED,
  WORD_HER_HOME, WORD_HER_OTHERS, WORD_HER_BACK, WORD_HER_KEEPS, WORD_FACE_LOG, WORD_FACE_CASE, WORD_FACE_RIDING,
} from '../data/her-words.mjs';
import { WORD_FIND_HER } from '../data/map-words.mjs';
import { screen_root, screen_hide_message } from './screen.mjs';
import {
  bar_make, rect_make, image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_INK, COL_NIGHT, COL_MIST, COL_BONE, COL_PAPER, COL_SAND, COL_BARK, COL_SOIL, COL_CLAY,
} from './parts.mjs';
import { put, put_right } from './cargo.mjs';
import { line_make, line_show } from './line.mjs';
import { her_lines } from './her-lines.mjs';
import { her_block_build, her_block_show } from './her-block.mjs';
import { type_clean, type_clip, type_w, type_wrap } from './type.mjs';

const TABS = [WORD_FACE_LOG, WORD_FACE_CASE, WORD_FACE_RIDING];
const TITLE_X = 10;
const TITLE_Y = 9;
const PART_RIGHT = 404;
const PART_PIC_W = 20;   // the part of day's picture stands this far left of its word
const POD_DOT = 14;
// What one Loika met and several differ in: her name's room, the room her kind may take beside it, where the count "2 of 3"
// stands (below the screen's edge, so none, when she is alone).
const ROOM_ONE = { name: HER_NAME_ROOM, kind: HER_KIND_ROOM, count_y: SCREEN_H };
const ROOM_MANY = { name: HER_NAME_ROOM_MANY, kind: HER_KIND_ROOM_MANY, count_y: HER_COUNT_Y };

const state = { open: 0, id: -1 };
const keep_at = { first: -1 };   // the first part of the haunt row keep_words last made
const ui = {
  root: 0, title: 0, part: 0, name: 0, count: 0, kind: 0, cut: 0, rule: 0, dot: 0, pod: 0, keeps: 0, keep_rule: 0, keep_row: [], keep_pic: [], keep_paw: [],
  line: 0, row: null, art: null, part_pic: [], text: [], tab: [], tab_box: [],
};

// A panel as the reference's panel() cuts it: a filled box with its corners taken off.
function panel_make(parent, box, colour) {
  const panel = rect_make(parent, box, colour);
  lv.obj_set_style_radius(panel, 2, 0);
  return panel;
}

// The page's bar: the rule under it, the title, the part of day with its pictures, the battery.
function bar_build(root, art, hud) {
  rect_make(root, { x: 0, y: BAR_H - 1, w: SCREEN_W, h: 1 }, COL_NIGHT);
  ui.title = type_label_make(root, COL_BONE, TYPE_NORMAL);
  ui.part = type_label_make(root, COL_MIST, TYPE_NORMAL);
  for (let i = 0; i < art.day.length; i++) ui.part_pic.push(image_make(root, art.day[i].dsc, 0, SCREEN_H));
  image_make(root, hud[HUD_BATTERY].dsc, SCREEN_W - 6 - 27, 11);
}

// The tabs above the paper: the first raised, the others sunk.
function tabs_build(root) {
  let x = FACE_TAB_X;
  for (let i = 0; i < TABS.length; i++) {
    const width = type_w(type_clean(TABS[i]), 0) + 2 * FACE_TAB_PAD;
    ui.tab_box.push(panel_make(root, { x, y: i === 0 ? 36 : 40, w: width, h: i === 0 ? 30 : 22 }, i === 0 ? COL_PAPER : COL_NIGHT));
    const label = type_label_make(root, i === 0 ? COL_SOIL : COL_MIST, TYPE_NORMAL);
    put(label, TABS[i], x + FACE_TAB_PAD, i === 0 ? 43 : 44);
    ui.tab.push(label);
    x += width + FACE_TAB_GAP;
  }
}

// The page's ground: one screen-sized ink-coloured box that everything else stands on.
function root_make() {
  const root = lv.obj_create(screen_root());
  lv.obj_set_scrollable(root, 0);
  lv.obj_set_size(root, SCREEN_W, SCREEN_H);
  lv.obj_set_style_bg_color(root, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(root, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(root, 0, 0);
  lv.obj_set_style_border_width(root, 0, 0);
  return root;
}

// The pod's dot and word, then the keeps' rule and their rows (each a word, a picture of the part of day and a paw), all parked below
// the screen until a page is shown.
function keeps_build(root, art) {
  ui.dot = panel_make(root, { x: 0, y: SCREEN_H, w: POD_DOT, h: POD_DOT }, COL_CLAY);
  lv.obj_set_style_radius(ui.dot, POD_DOT >> 1, 0);
  ui.pod = type_label_make(root, COL_SOIL, TYPE_NORMAL);
  ui.keeps = type_label_make(root, COL_BARK, TYPE_NORMAL);
  ui.keep_rule = rect_make(root, { x: 16, y: SCREEN_H, w: 418, h: 1 }, COL_SAND);
  for (let i = 0; i < DAY_PART_N; i++) {
    ui.keep_row.push(type_label_make(root, COL_SOIL, TYPE_NORMAL));
    ui.keep_pic.push(image_make(root, art.margin[0], HER_KEEP_X, SCREEN_H));
    ui.keep_paw.push(image_make(root, art.paw.dsc, HER_KEEP_PAW_X, SCREEN_H));
  }
}

// art: { day: [{ dsc }] by part, margin: [dsc] by part (the Log's margin pictures), her: { dsc } } as images; hud: the top bar's pieces ({
// dsc, w, h }).
export function herpage_build(art, hud) {
  const root = root_make();
  ui.root = root;
  ui.art = art;
  bar_build(root, art, hud);
  tabs_build(root);
  panel_make(root, { x: FACE_PAGE_X, y: FACE_PAGE_Y, w: FACE_PAGE_W, h: FACE_PAGE_H }, COL_PAPER);
  rect_make(root, { x: FACE_PAGE_X, y: FACE_PAGE_Y + 4, w: 2, h: FACE_PAGE_H - 8 }, COL_SAND);
  ui.name = type_label_make(root, COL_SOIL, TYPE_BIG);
  ui.count = type_label_make(root, COL_BARK, TYPE_NORMAL);
  ui.kind = type_label_make(root, COL_BARK, TYPE_NORMAL);
  ui.rule = rect_make(root, { x: 16, y: HER_RULE_Y, w: 418, h: 2 }, COL_CLAY);
  ui.cut = image_make(root, art.her.dsc, HER_CUT_X, HER_CUT_Y);
  for (let i = 0; i < HER_LINES_MAX; i++) ui.text.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  her_block_build(root);
  keeps_build(root, art);
  ui.line = bar_make(root, SCREEN_H - LINE_H, LINE_H);
  ui.row = line_make(ui.line);
  herpage_hide();
}

export function herpage_is_open() {
  return state.open;
}

// Opens her page: the page of the Loika with this id (the reference's openHer).
export function herpage_open(id) {
  state.open = 1;
  state.id = id;
}

export function herpage_close() {
  state.open = 0;
}

export function herpage_id() {
  return state.id;
}

// The Loika met after (dir 1) or before (dir -1) this one, round; the same one when only she is met.
function other(game, id, dir) {
  const met_count = game.night.met_n;
  let at = 0;
  for (let i = 0; i < met_count; i++) if (game.night.met_id[i] === id) at = i;
  if (met_count < 2) return id;
  return game.night.met_id[(at + (dir > 0 ? 1 : met_count - 1)) % met_count];
}

// The pad on her page: ◀ ▶ turn to the other Loikas met (when more than one is). Returns 1 when the page turned.
export function herpage_key(game, action) {
  if (action !== ACT_LEFT && action !== ACT_RIGHT) return 0;
  const to = other(game, state.id, action === ACT_RIGHT ? 1 : -1);
  if (to === state.id) return 0;
  state.id = to;
  return 1;
}

export function herpage_hide() {
  lv.obj_set_pos(ui.root, 0, SCREEN_H);
}

const lines = [];   // the text column's lines, filled by her_lines

function pod_words(pod) {
  return WORD_HER_POD + (pod === HER_POD_BED ? WORD_HER_POD_BED : pod === HER_POD_CASE ? WORD_HER_IN_CASE : WORD_HER_HOME);
}

// The top bar: the face's title, the part of day and its picture ahead of the word.
function bar_show(part) {
  put(ui.title, WORD_FACE_LOG, TITLE_X, TITLE_Y);
  const word = type_clean(WORD_PARTS[part]);
  const at = PART_RIGHT - type_w(word, 0);
  put(ui.part, word, at, TITLE_Y);
  for (let i = 0; i < ui.part_pic.length; i++) {
    lv.obj_set_pos(ui.part_pic[i], i === part ? at - PART_PIC_W : 0, i === part ? TITLE_Y : SCREEN_H);
  }
}

// Her kind beside her name, or under it where the name is long. Returns where the text column starts.
function kind_show(name, room) {
  const kind = type_clean(WORD_HER_KIND);
  const kx = HER_NAME_X + type_w(name, 0, 3) + HER_KIND_GAP;
  const beside = kx + type_w(kind, 0) <= room;
  put(ui.kind, kind, beside ? kx : HER_TEXT_X, beside ? HER_KIND_Y : HER_TEXT_Y);
  return beside ? HER_TEXT_Y : HER_TEXT_Y + HER_LINE_H;
}

// The lines of the text column, wrapped, down from y: one label for each wrapped line, the labels left over below the screen.
// Returns where the next block starts.
function text_show(rec, y) {
  her_lines(rec, lines);
  let k = 0;
  for (let i = 0; i < lines.length; i++) {
    const wrapped = type_wrap(type_clean(lines[i]), HER_TEXT_W, 3);
    for (let j = 0; j < wrapped.length && k < HER_LINES_MAX; j++) {
      put(ui.text[k], wrapped[j], HER_TEXT_X, y);
      y += HER_LINE_H;
      k += 1;
    }
  }
  for (; k < HER_LINES_MAX; k++) put(ui.text[k], '', 0, SCREEN_H);
  return y;
}

// Her own pod, once she has made one: a clay dot and its line at y, below the habits' blocks. Returns where the next piece starts.
function pod_show(rec, y) {
  if (rec.pod === HER_POD_NONE) {
    lv.obj_set_pos(ui.dot, 0, SCREEN_H);
    put(ui.pod, '', 0, SCREEN_H);
    return y;
  }
  lv.obj_set_pos(ui.dot, HER_POD_DOT_X - (POD_DOT >> 1), y + HER_POD_DOT_DY - (POD_DOT >> 1));
  put(ui.pod, pod_words(rec.pod), HER_POD_TEXT_X, y);
  return y + 26;
}

// One haunt's row of where she keeps: the parts' words, then the haunt's. Returns the row's words and sets first to the first part (or -1).
function keep_words(rec, i) {
  let parts = '';
  let first = -1;
  for (let part = 0; part < DAY_PART_N; part++) {
    if ((rec.keep_parts[i] & (1 << part)) === 0) continue;
    if (first < 0) first = part;
    parts += (parts === '' ? '' : ', ') + WORD_PARTS[part];
  }
  keep_at.first = first;
  const word = WORD_HER_HAUNT[rec.keep_haunt[i]];
  return parts === '' ? word : parts + ' \u00b7 ' + word;
}

// One haunt's row of where she keeps at y (or none, below the screen): the day's picture of its first part, then its words.
function keep_row_show(rec, i, y) {
  const shown = i < rec.keep_n && y <= HER_KEEP_END_Y;
  const said = shown ? keep_words(rec, i) : '';
  put(ui.keep_row[i], shown ? type_clip(type_clean(said), HER_KEEP_ROW_ROOM, 0) : '', HER_KEEP_ROW_X, shown ? y : SCREEN_H);
  const pic = shown && keep_at.first >= 0;
  if (pic) lv.image_set_src(ui.keep_pic[i], ui.art.margin[keep_at.first]);
  lv.obj_set_pos(ui.keep_pic[i], HER_KEEP_X, pic ? y - 4 : SCREEN_H);
  lv.obj_set_pos(ui.keep_paw[i], HER_KEEP_PAW_X, pic ? y - 2 : SCREEN_H);
  return shown ? 1 : 0;
}

// Where she keeps, below the pod: the header and its rule, then a row for each haunt; a row that names parts of day ends in the paw sign.
function keeps_show(rec, y) {
  const any = rec.keep_n > 0;
  put(ui.keeps, any ? WORD_HER_KEEPS : '', HER_KEEP_X, any ? y : SCREEN_H);
  lv.obj_set_pos(ui.keep_rule, 16, any ? y + 22 : SCREEN_H);
  y += 28;
  for (let i = 0; i < DAY_PART_N; i++) y += keep_row_show(rec, i, y) * HER_KEEP_LINE_H;
}

// Shows her page as the record says. rec: rules/her.mjs's record (her_fill);
// part: the part of day now (for the top bar).
export function herpage_show(rec, part) {
  lv.obj_set_pos(ui.root, 0, 0);
  screen_hide_message();   // her page shows no message box (nor does the reference's)
  bar_show(part);
  const many = rec.n > 1;
  const room = many ? ROOM_MANY : ROOM_ONE;
  const name = type_clean(loika_name_of(rec.name_no));
  put(ui.name, type_clip(name, room.name, 3), HER_NAME_X, HER_NAME_Y);
  put_right(ui.count, many ? rec.at + WORD_HER_COUNT + rec.n : '', HER_COUNT_X, room.count_y);
  const y = text_show(rec, kind_show(name, room.kind));
  const below = Math.max(HER_POD_MIN_Y, y + HER_POD_GAP);   // never above y 214, under her picture
  keeps_show(rec, pod_show(rec, her_block_show(rec, below)));
  line_show(ui.row, {
    ok: rec.find === 1 ? type_clean(WORD_FIND_HER) : '', back: type_clean(WORD_HER_BACK), forms: many ? [type_clean(WORD_HER_OTHERS)] : [],
  });
}

