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
import { WORD_PARTS, WORD_LAND_NAME } from '../data/words.mjs';
import { WORD_HER_HAUNT } from '../data/prints-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import {
  FACE_PAGE_X, FACE_PAGE_Y, FACE_PAGE_W, FACE_PAGE_H, FACE_TAB_X, FACE_TAB_GAP, FACE_TAB_PAD, HER_NAME_X, HER_NAME_Y, HER_RULE_Y, HER_CUT_X, HER_CUT_Y, HER_TEXT_X, HER_TEXT_Y, HER_TEXT_W, HER_LINE_H,
  HER_NAME_ROOM, HER_NAME_ROOM_MANY, HER_LINES_MAX, HER_COUNT_X, HER_COUNT_Y, HER_KIND_Y, HER_KIND_GAP, HER_KIND_ROOM, HER_KIND_ROOM_MANY,
  HER_POD_MIN_Y, HER_POD_GAP, HER_KEEP_X, HER_KEEP_ROW_X, HER_KEEP_ROW_ROOM, HER_KEEP_LINE_H, HER_KEEP_END_Y,
  HER_POD_DOT_X, HER_POD_DOT_DY, HER_POD_TEXT_X,
  HER_FROM_FLAG, HER_FROM_NORTH, HER_FROM_EAST, HER_FROM_SOUTH, HER_STATE_FED, HER_STATE_ASLEEP, HER_STATE_CASE, HER_POD_NONE, HER_POD_BED, HER_POD_CASE,
} from '../data/her.mjs';
import {
  WORD_HER_KIND, WORD_HER_COUNT, WORD_HER_MET, WORD_HER_TURN, WORD_HER_PLACE, WORD_HER_AT_FLAG, WORD_HER_FROM_FLAG, WORD_HER_WAYS, WORD_HER_FED, WORD_HER_ASLEEP, WORD_HER_IN_CASE, WORD_HER_POD, WORD_HER_POD_BED,
  WORD_HER_HOME, WORD_HER_SEEN, WORD_HER_OTHERS, WORD_HER_BACK, WORD_HER_KEEPS, WORD_FACE_LOG, WORD_FACE_CASE, WORD_FACE_RIDING,
} from '../data/her-words.mjs';
import { screen_root, screen_hide_message } from './screen.mjs';
import {
  bar_make, rect_make, image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_INK, COL_NIGHT, COL_MIST, COL_BONE, COL_PAPER, COL_SAND, COL_BARK, COL_SOIL, COL_CLAY,
} from './parts.mjs';
import { put, put_right } from './cargo.mjs';
import { line_make, line_show } from './line.mjs';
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
  root: 0, title: 0, part: 0, name: 0, count: 0, kind: 0, cut: 0, rule: 0, dot: 0, pod: 0, keeps: 0, keep_rule: 0, keep_row: [], keep_pic: [],
  line: 0, row: null, art: null, part_pic: [], text: [], tab: [], tab_box: [],
};

// A panel as the reference's panel() cuts it: a filled box with its corners taken off.
function panel_make(parent, x, y, w, h, colour) {
  const box = rect_make(parent, x, y, w, h, colour);
  lv.obj_set_style_radius(box, 2, 0);
  return box;
}

// art: { day: [{ dsc }] by part, margin: [dsc] by part (the Log's margin pictures), her: { dsc } } as images; hud: the top bar's pieces ({
// dsc, w, h }).
export function herpage_build(art, hud) {
  const root = lv.obj_create(screen_root());
  ui.root = root;
  ui.art = art;
  lv.obj_set_scrollable(root, 0);
  lv.obj_set_size(root, SCREEN_W, SCREEN_H);
  lv.obj_set_style_bg_color(root, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(root, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(root, 0, 0);
  lv.obj_set_style_border_width(root, 0, 0);
  rect_make(root, 0, BAR_H - 1, SCREEN_W, 1, COL_NIGHT);
  ui.title = type_label_make(root, COL_BONE, TYPE_NORMAL);
  ui.part = type_label_make(root, COL_MIST, TYPE_NORMAL);
  for (let i = 0; i < art.day.length; i++) ui.part_pic.push(image_make(root, art.day[i].dsc, 0, SCREEN_H));
  image_make(root, hud[HUD_BATTERY].dsc, SCREEN_W - 6 - 27, 11);
  let x = FACE_TAB_X;
  for (let i = 0; i < TABS.length; i++) {
    const w = type_w(type_clean(TABS[i]), 0) + 2 * FACE_TAB_PAD;
    ui.tab_box.push(panel_make(root, x, i === 0 ? 36 : 40, w, i === 0 ? 30 : 22, i === 0 ? COL_PAPER : COL_NIGHT));
    const label = type_label_make(root, i === 0 ? COL_SOIL : COL_MIST, TYPE_NORMAL);
    put(label, TABS[i], x + FACE_TAB_PAD, i === 0 ? 43 : 44);
    ui.tab.push(label);
    x += w + FACE_TAB_GAP;
  }
  panel_make(root, FACE_PAGE_X, FACE_PAGE_Y, FACE_PAGE_W, FACE_PAGE_H, COL_PAPER);
  rect_make(root, FACE_PAGE_X, FACE_PAGE_Y + 4, 2, FACE_PAGE_H - 8, COL_SAND);
  ui.name = type_label_make(root, COL_SOIL, TYPE_BIG);
  ui.count = type_label_make(root, COL_BARK, TYPE_NORMAL);
  ui.kind = type_label_make(root, COL_BARK, TYPE_NORMAL);
  ui.rule = rect_make(root, 16, HER_RULE_Y, 418, 2, COL_CLAY);
  ui.cut = image_make(root, art.her.dsc, HER_CUT_X, HER_CUT_Y);
  for (let i = 0; i < HER_LINES_MAX; i++) ui.text.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  ui.dot = panel_make(root, 0, SCREEN_H, POD_DOT, POD_DOT, COL_CLAY);
  lv.obj_set_style_radius(ui.dot, POD_DOT >> 1, 0);
  ui.pod = type_label_make(root, COL_SOIL, TYPE_NORMAL);
  ui.keeps = type_label_make(root, COL_BARK, TYPE_NORMAL);
  ui.keep_rule = rect_make(root, 16, SCREEN_H, 418, 1, COL_SAND);
  for (let i = 0; i < DAY_PART_N; i++) {
    ui.keep_row.push(type_label_make(root, COL_SOIL, TYPE_NORMAL));
    ui.keep_pic.push(image_make(root, art.margin[0], HER_KEEP_X, SCREEN_H));
  }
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
function other(g, id, dir) {
  const n = g.night.met_n;
  let at = 0;
  for (let i = 0; i < n; i++) if (g.night.met_id[i] === id) at = i;
  if (n < 2) return id;
  return g.night.met_id[(at + (dir > 0 ? 1 : n - 1)) % n];
}

// The pad on her page: ◀ ▶ turn to the other Loikas met (when more than one is). Returns 1 when the page turned.
export function herpage_key(g, action) {
  if (action !== ACT_LEFT && action !== ACT_RIGHT) return 0;
  const to = other(g, state.id, action === ACT_RIGHT ? 1 : -1);
  if (to === state.id) return 0;
  state.id = to;
  return 1;
}

export function herpage_hide() {
  lv.obj_set_pos(ui.root, 0, SCREEN_H);
}

// Where from the flag, in the editor's words.
function from_words(from) {
  if (from === HER_FROM_FLAG) return WORD_HER_AT_FLAG;
  const way = from === HER_FROM_NORTH ? 0 : from === HER_FROM_EAST ? 1 : from === HER_FROM_SOUTH ? 2 : 3;
  return WORD_HER_WAYS[way] + WORD_HER_FROM_FLAG[0];
}

// The lines of her page that stand in the text column, in order: when she was met, where, her state.
const lines = { n: 0, text: [] };
function lines_fill(rec) {
  lines.n = 0;
  lines.text.length = 0;
  if (rec.met === 1) {
    lines.text.push(WORD_HER_MET[0] + rec.day + WORD_HER_MET[1] + (rec.turn > 0 ? WORD_HER_TURN + rec.turn + WORD_HER_MET[1] : '') + WORD_PARTS[rec.part]);
    lines.text.push(WORD_HER_PLACE + WORD_LAND_NAME[rec.land] + WORD_HER_MET[1] + from_words(rec.from));
  }
  // her state takes the when-line of the "last seen" pair: fed today, asleep in her pod, in the Case; the place line of the pair follows it
  if (rec.state === HER_STATE_FED) lines.text.push(WORD_HER_FED);
  else if (rec.state === HER_STATE_ASLEEP) lines.text.push(WORD_HER_ASLEEP);
  else if (rec.state === HER_STATE_CASE) lines.text.push(WORD_HER_IN_CASE);
  else if (rec.seen === 1) {
    const when = WORD_HER_SEEN[rec.seen_today === 1 ? 1 : 2];
    lines.text.push(WORD_HER_SEEN[0] + when + WORD_HER_MET[1] + WORD_HER_TURN + rec.seen_turn);
  }
  if (rec.seen === 1) lines.text.push(WORD_HER_PLACE + WORD_LAND_NAME[rec.seen_land]);
}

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
  lines_fill(rec);
  let k = 0;
  for (let i = 0; i < lines.text.length; i++) {
    const wrapped = type_wrap(type_clean(lines.text[i]), HER_TEXT_W, 3);
    for (let j = 0; j < wrapped.length && k < HER_LINES_MAX; j++) {
      put(ui.text[k], wrapped[j], HER_TEXT_X, y);
      y += HER_LINE_H;
      k += 1;
    }
  }
  for (; k < HER_LINES_MAX; k++) put(ui.text[k], '', 0, SCREEN_H);
  return y;
}

// Her own pod, once she has made one: a clay dot and its line, below the picture and the text.
function top_of(y) {
  return Math.max(HER_POD_MIN_Y, y + HER_POD_GAP);
}

function pod_show(rec, y) {
  if (rec.pod === HER_POD_NONE) {
    lv.obj_set_pos(ui.dot, 0, SCREEN_H);
    put(ui.pod, '', 0, SCREEN_H);
    return top_of(y);
  }
  const top = Math.max(HER_POD_MIN_Y, y + HER_POD_GAP);
  lv.obj_set_pos(ui.dot, HER_POD_DOT_X - (POD_DOT >> 1), top + HER_POD_DOT_DY - (POD_DOT >> 1));
  put(ui.pod, pod_words(rec.pod), HER_POD_TEXT_X, top);
  return top + 26;
}

// One haunt's row of where she keeps: the parts' words, then the haunt's. Returns the row's words and sets first to the first part (or -1).
function keep_words(rec, i) {
  let parts = '';
  let first = -1;
  for (let p = 0; p < DAY_PART_N; p++) {
    if ((rec.keep_parts[i] & (1 << p)) === 0) continue;
    if (first < 0) first = p;
    parts += (parts === '' ? '' : ', ') + WORD_PARTS[p];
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
  return shown ? 1 : 0;
}

// Where she keeps, below the pod: the header and its rule, then a row for each haunt. The reference's paw at the row's right end is an art
// slot
// with no picture yet: nothing is drawn there.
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
  keeps_show(rec, pod_show(rec, y));
  line_show(ui.row, '', type_clean(WORD_HER_BACK), false, many ? [type_clean(WORD_HER_OTHERS)] : [], '');
}

