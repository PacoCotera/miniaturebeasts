// Her page (the reference's drawHer on faceFrame): one page of the Log's frame for each wild Loika met: the top bar, tabs and
// paper page the faces share (ui/topbar.mjs, ui/case-tabs.mjs, data/log.mjs), her name and kind, her picture, when and where
// she was met, her state and her pod. It lies over the whole screen. The screen's own state (open, which Loika) and its objects
// are here; it reads the record rules/her.mjs fills and writes nothing in the game. Only LVGL's own calls, from api.json.
import { her_pages, her_pages_new } from '../state/her-list.mjs';
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, LINE_H } from '../data/walk.mjs';
import { ACT_LEFT, ACT_RIGHT, ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import { DAY_PART_N } from '../data/day.mjs';
import { WORD_PARTS, word_of_land } from '../data/words.mjs';
import { FACE_PAGE_X, FACE_PAGE_Y, FACE_PAGE_W, FACE_PAGE_H } from '../data/log.mjs';
import { WORD_HER_HAUNT } from '../data/prints-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { WORD_SPECIES_PLURAL } from '../data/species-words.mjs';
import { WORD_KIND_SEEN, WORD_KIND_COUNT } from '../data/her-kind-words.mjs';
import {
  HER_NAME_X, HER_NAME_Y, HER_RULE_Y, HER_CUT_X, HER_CUT_Y, HER_TEXT_X, HER_TEXT_Y, HER_TEXT_W, HER_LINE_H,
  HER_NAME_ROOM, HER_NAME_ROOM_MANY, HER_LINES_MAX, HER_COUNT_X, HER_COUNT_Y, HER_KIND_Y, HER_KIND_GAP, HER_KIND_ROOM, HER_KIND_ROOM_MANY,
  HER_KIND_PAGE_ROOM,
  HER_POD_MIN_Y, HER_POD_GAP, HER_KEEP_X, HER_KEEP_ROW_X, HER_KEEP_ROW_ROOM, HER_KEEP_PAW_X, HER_KEEP_LINE_H, HER_KEEP_END_Y,
  HER_POD_DOT_X, HER_POD_DOT_DY, HER_POD_TEXT_X, YOUNG_HEAD_GAP, YOUNG_H, YOUNG_X, YOUNG_BAR_RIGHT, YOUNG_BAR_Y, YOUNG_BAR_STEP,
  HER_KEEP_HOW_ROOM, WORD_HER_HOW, HER_FOCUS_FIND, HER_FOCUS_TINT, HER_FOCUS_EYES, SHARPEN_PRICE, SHARP_DONE, SHARP_SHORT,
  HER_POD_NONE, HER_POD_BED, HER_POD_CASE,
} from '../data/her.mjs';
import {
  WORD_HER_KIND, WORD_HER_COUNT, WORD_HER_IN_CASE, WORD_HER_POD, WORD_HER_POD_BED,
  WORD_HER_HOME, WORD_HER_OTHERS, WORD_HER_BACK, WORD_HER_KEEPS,
} from '../data/her-words.mjs';
import { WORD_FIND_HER } from '../data/map-words.mjs';
import { WORD_HER_KIND_UNTUVA, WORD_HER_KIND_TUIKIS, WORD_HER_KIND_PEPLOS, WORD_HER_KIND_RUPAR,
  WORD_HER_KIND_AZKON, WORD_HER_KIND_WICKLE, WORD_HER_KIND_TULIKO } from '../data/ease-words.mjs';
import { SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_PEPLOS, SP_RUPAR, SP_AZKON, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { WORD_SHARP, WORD_SHARP_LEFT, WORD_SHARP_SAID, WORD_SHARP_LIKE, WORD_SHARP_PAID, WORD_SHARP_REFUSE, WORD_SHARP_SHORT } from '../data/young-words.mjs';
import { screen_root, screen_hide_message, message_lines_show } from './screen.mjs';
import { topbar_make, topbar_put, topbar_case } from './topbar.mjs';
import { FACE_LOG, FACE_N, tab_box, tab_word, face_day_make, face_day_show } from './case-tabs.mjs';
import {
  bar_make, rect_make, image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_INK, COL_NIGHT, COL_MIST, COL_PAPER, COL_SAND, COL_BARK,
  COL_SOIL, COL_CLAY, COL_AMBER, brackets_make, brackets_put,
} from './parts.mjs';
import { put, put_right } from './cargo.mjs';
import { line_make, line_show } from './line.mjs';
import { her_lines } from './her-lines.mjs';
import { her_block_build, her_block_show } from './her-block.mjs';
import { her_young_build, her_young_show } from './her-young.mjs';
import { type_clean, type_clip, type_w, type_wrap, MSG_ROOM } from './type.mjs';

const POD_DOT = 14;
// What one page and several differ in: the name's room and the room her kind may take beside it (the count "2 of 3" takes the right).
const ROOM_ONE = { name: HER_NAME_ROOM, kind: HER_KIND_ROOM };
const ROOM_MANY = { name: HER_NAME_ROOM_MANY, kind: HER_KIND_ROOM_MANY };

const BRACKET_PAD = 8;     // the brackets stand this far left of the bars' name and 7 above the bar
const BRACKET_H = 44;      // a bar with its end words
const state = { open: 0, id: -1, kind: -1, focus: HER_FOCUS_FIND, young_on: 0, said: [] };   // said: the message's lines, [] for none
const keep_at = { first: -1 };   // the first part of the haunt row keep_words last made
const ui = {
  root: 0, top: null, day: null, name: 0, count: 0, kind: 0, cut: 0, rule: 0, dot: 0, pod: 0, keeps: 0, keep_rule: 0, how: 0, keep_row: [],
  keep_pic: [], keep_paw: [], brackets: [],
  line: 0, row: null, art: null, text: [],
};

// A panel as the reference's panel() cuts it: a filled box with its corners taken off.
function panel_make(parent, box, colour) {
  const panel = rect_make(parent, box, colour);
  lv.obj_set_style_radius(panel, 2, 0);
  return panel;
}

// The page's bar is the faces' own (ui/topbar.mjs, with the part of day's picture of ui/case-tabs.mjs): the title, the
// part of day and the battery.
function bar_build(root, art, hud) {
  ui.top = topbar_make(root, hud);
  ui.day = face_day_make(ui.top.bar, art.day.map((piece) => piece.dsc));
}

const BOX = { x: 0, y: 0, w: 0, h: 0, text_x: 0, text_y: 0 };   // the tab being built (ui/case-tabs.mjs tab_box fills it)

// The tabs above the paper, the Log's raised, where ui/case-tabs.mjs puts them. Here they are objects of the page's own; the
// Log's are painted into the view.
function tabs_build(root) {
  for (let face = 0; face < FACE_N; face++) {
    tab_box(face, FACE_LOG, BOX);
    panel_make(root, BOX, face === FACE_LOG ? COL_PAPER : COL_NIGHT);
    const label = type_label_make(root, face === FACE_LOG ? COL_SOIL : COL_MIST, TYPE_NORMAL);
    put(label, tab_word(face), BOX.text_x, BOX.text_y);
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
  ui.how = type_label_make(root, COL_BARK, TYPE_NORMAL);
  for (let i = 0; i < DAY_PART_N; i++) {
    ui.keep_row.push(type_label_make(root, COL_SOIL, TYPE_NORMAL));
    ui.keep_pic.push(image_make(root, art.margin[0], HER_KEEP_X, SCREEN_H));
    ui.keep_paw.push(image_make(root, art.paw.dsc, HER_KEEP_PAW_X, SCREEN_H));
  }
}

// art: { day: [{ dsc }] by part, margin: [dsc] by part (the Log's margin pictures), her: { dsc } } as images; hud: the top bar's
// pieces ({ dsc, width, height }).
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
  ui.cut = image_make(root, art.her.dsc, HER_CUT_X, HER_CUT_Y);   // art.her: a Loika's; art.her_<kind>: theirs
  for (let i = 0; i < HER_LINES_MAX; i++) ui.text.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  her_block_build(root);
  her_young_build(root);
  ui.brackets = brackets_make(root, COL_AMBER);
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
  state.kind = -1;
  state.focus = HER_FOCUS_FIND;
  state.said = [];
}

export function herpage_close() {
  state.open = 0;
  state.said = [];
}

export function herpage_id() {
  return state.id;
}

const PAGES = her_pages_new();

// The page turned to from the one shown, round, in the list of the listed ones and then the kinds: the ones met
// that are listed (state/her-list.mjs), then a page for each kind with named ones that are not. A page of one who is not listed turns to
// the first (dir 1) or the last (dir -1). Returns the page's number in the list, -1 when there is none to turn to.
function other(game, dir) {
  her_pages(game, PAGES);
  const listed = PAGES.ids.length;
  const total = listed + PAGES.kinds.length;
  const row = state.kind >= 0 ? PAGES.kinds.findIndex((kind) => kind.sp === state.kind) : -1;
  const at = state.kind >= 0 ? (row < 0 ? -1 : listed + row) : PAGES.ids.indexOf(state.id);
  if (total === 0 || (at >= 0 && total < 2)) return -1;
  if (at < 0) return dir > 0 ? 0 : total - 1;
  return (at + (dir > 0 ? 1 : total - 1)) % total;
}

// The pad on her page: ◀ ▶ turn to the other pages (the named ones he knows, then the kinds) when there is more than one.
// Returns 1 when the page turned.
export function herpage_key(game, action) {
  if (action !== ACT_LEFT && action !== ACT_RIGHT) return 0;
  const to = other(game, action === ACT_RIGHT ? 1 : -1);
  if (to < 0) return 0;
  const listed = PAGES.ids.length;
  state.kind = to >= listed ? PAGES.kinds[to - listed].sp : -1;
  if (to < listed) state.id = PAGES.ids[to];
  state.focus = HER_FOCUS_FIND;
  state.said = [];
  return 1;
}

// The kind whose page is shown (the kind's number), -1 when a named one's is.
export function herpage_kind() {
  return state.kind;
}

// The pad's ▲ ▼ on her page: down from "Find her" to the tint bar and the eyes bar, up again; only while the bars are
// drawn. Returns 1 when it moved.
export function herpage_move(action) {
  const to = state.focus + (action === ACT_DOWN ? 1 : action === ACT_UP ? -1 : 0);
  if (action !== ACT_UP && action !== ACT_DOWN) return 0;
  if (to < HER_FOCUS_FIND || to > HER_FOCUS_EYES || (to > HER_FOCUS_FIND && state.young_on === 0)) return 0;
  state.focus = to;
  return 1;
}

// Any press takes the message away.
export function herpage_unsay() {
  state.said = [];
}

// The bar the pad is on (YOUNG_TINT 0 or YOUNG_EYES 1), or -1 when it is on "Find her".
export function herpage_bar() {
  return state.focus - HER_FOCUS_TINT >= 0 && state.young_on === 1 ? state.focus - HER_FOCUS_TINT : -1;
}

// What a sharpening said (SHARP_*), as the message box: the Loika's name, the bar, and the number of sharpenings left today.
export function herpage_said(rec, code, bar) {
  const name = type_clean(loika_name_of(rec.name_no));
  if (code === SHARP_DONE) {
    state.said = [name + type_clean(WORD_SHARP_SAID[bar]), type_clean(WORD_SHARP_LIKE),
      type_clean(WORD_SHARP_PAID[0] + SHARPEN_PRICE + WORD_SHARP_PAID[1] + rec.sharp_left + WORD_SHARP_PAID[2])];
  } else {
    const short = WORD_SHARP_SHORT[0] + SHARPEN_PRICE + WORD_SHARP_SHORT[1] + rec.sharp_data;
    const said = code === SHARP_SHORT ? short : WORD_SHARP_REFUSE[code - 1];
    state.said = type_wrap(type_clean(said), MSG_ROOM, 3);
  }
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
  topbar_put(ui.top, 0);
  topbar_case(ui.top, tab_word(FACE_LOG), WORD_PARTS[part]);
  face_day_show(ui.day, part, type_clean(WORD_PARTS[part]));
}

// What her page shows of her kind, by number: the words under her name and the key of her picture in `ui.art` (an Untuva's if none).
const PAGE_KIND = new Map([
  [SP_LOIKA, { word: WORD_HER_KIND, picture: 'her' }],
  [SP_TUIKIS, { word: WORD_HER_KIND_TUIKIS, picture: 'her_tuikis' }],
  [SP_PEPLOS, { word: WORD_HER_KIND_PEPLOS, picture: 'her_peplos' }],
  [SP_RUPAR, { word: WORD_HER_KIND_RUPAR, picture: 'her_rupar' }],
  [SP_AZKON, { word: WORD_HER_KIND_AZKON, picture: 'her_azkon' }],
  [SP_WICKLE, { word: WORD_HER_KIND_WICKLE, picture: 'her_wickle' }],
  [SP_TULIKO, { word: WORD_HER_KIND_TULIKO, picture: 'her_tuliko' }],
]);
const PAGE_KIND_UNTUVA = { word: WORD_HER_KIND_UNTUVA, picture: 'her_untuva' };
const page_kind = (rec) => PAGE_KIND.get(rec.name_no >> 8) ?? PAGE_KIND_UNTUVA;
const kind_word = (rec) => page_kind(rec).word;
// The key in the probe art of a kind's page picture; null for the Loika (her face) and for a kind with none (the Riding page's).
export function her_picture_key(sp) {
  if (sp === SP_UNTUVA) return PAGE_KIND_UNTUVA.picture;
  return sp === SP_LOIKA ? null : (PAGE_KIND.get(sp)?.picture ?? null);
}
const kind_name = (rec) => type_clean(WORD_SPECIES_PLURAL[rec.kind_sp]);
// What follows a kind's name on its page: "· 14 seen · the rock field".
const kind_seen_words = (rec) => WORD_KIND_SEEN[0].trimStart() + rec.kind_n + WORD_KIND_SEEN[1] + word_of_land(rec.kind_land);
const picture_of = (rec) => ui.art[page_kind(rec).picture].dsc;

// Her kind beside her name, or under it where the name is long; on a kind's own page the words after the kind's name take its place.
// Returns where the text column starts.
function kind_show(rec, name, room) {
  const kind = type_clean(rec.is_kind === 1 ? kind_seen_words(rec) : kind_word(rec));
  const kx = HER_NAME_X + type_w(name, 0, 3) + HER_KIND_GAP;
  const beside = kx + type_w(kind, 0) <= (rec.is_kind === 1 ? Math.min(room, HER_KIND_PAGE_ROOM) : room);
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

// The line of how her kind comes to him, under the header at y (below the screen when the header is left out), from the first meeting
// (none for a kind with no words yet); it gives way when the rows would not then fit. Returns the room it takes.
function how_show(rec, y) {
  const how = WORD_HER_HOW.get(rec.how) ?? '';
  const said = how !== '' && y + rec.keep_n * HER_KEEP_LINE_H <= HER_KEEP_END_Y;
  put(ui.how, said ? type_clip(type_clean(how), HER_KEEP_HOW_ROOM, 0) : '', HER_KEEP_X, said ? y : SCREEN_H);
  return said ? HER_KEEP_LINE_H : 0;
}

// Is there anything to say under the header at y, with room for a first row above the foot.
function keeps_any(rec, y) {
  return (rec.keep_n > 0 || WORD_HER_HOW.has(rec.how)) && y + 28 <= HER_KEEP_END_Y ? 1 : 0;
}

// Where she keeps, below the pod: the header and its rule, the line of how her kind comes, then a row for each haunt; a row that names
// parts of day ends in the paw sign. Returns where the page ends below it.
function keeps_show(rec, y) {
  const any = keeps_any(rec, y);   // left out, header and rows, when not even the first row fits above the foot
  put(ui.keeps, any ? WORD_HER_KEEPS : '', HER_KEEP_X, any ? y : SCREEN_H);
  lv.obj_set_pos(ui.keep_rule, 16, any ? y + 22 : SCREEN_H);
  y += 28;
  y += how_show(rec, any ? y : SCREEN_H);
  for (let i = 0; i < DAY_PART_N; i++) y += keep_row_show(rec, i, any ? y : SCREEN_H) * HER_KEEP_LINE_H;
  return any ? y : y - 28;
}

// Her young's two bars before where she keeps, when she has them and they fit above the foot line, and the brackets on
// the one the pad is on. Returns where the page goes on.
function young_show(rec, y) {
  const at = y + YOUNG_HEAD_GAP;
  const on = rec.young === 1 && at + YOUNG_H <= SCREEN_H - LINE_H ? 1 : 0;
  state.young_on = on;
  if (on === 0) state.focus = HER_FOCUS_FIND;
  her_young_show(rec, on, at);
  const bar = herpage_bar();
  const top = bar >= 0 ? at + YOUNG_BAR_Y - 7 + bar * YOUNG_BAR_STEP : SCREEN_H;
  brackets_put(ui.brackets, YOUNG_X - BRACKET_PAD, top, YOUNG_BAR_RIGHT - YOUNG_X + 2 * BRACKET_PAD, BRACKET_H);
  return on === 1 ? at + YOUNG_H + YOUNG_HEAD_GAP : y;   // where she keeps has the same gap above it
}

// The foot's words: "Find her" on her page, or what the pad can do on a bar (sharpen it), with the day's sharpenings left in the middle.
function foot_words(rec, many) {
  const back = type_clean(WORD_HER_BACK);
  if (herpage_bar() < 0) {
    return { ok: rec.find === 1 ? type_clean(WORD_FIND_HER) : '', back, forms: many ? [type_clean(WORD_HER_OTHERS)] : [] };
  }
  return { ok: type_clean(WORD_SHARP[0] + SHARPEN_PRICE + WORD_SHARP[1]), back, forms: [type_clean(rec.sharp_left + WORD_SHARP_LEFT)] };
}

// Shows her page as the record says. rec: rules/her.mjs's record (her_fill);
// part: the part of day now (for the top bar).
export function herpage_show(rec, part) {
  lv.obj_set_pos(ui.root, 0, 0);
  screen_hide_message();   // her page shows no message box (nor does the reference's)
  bar_show(part);
  const many = rec.pages > 1;
  const counted = rec.is_kind === 1 ? rec.kind_at > 0 : rec.at > 0 && rec.met_count > 1;
  const room = many ? ROOM_MANY : ROOM_ONE;
  const name = rec.is_kind === 1 ? kind_name(rec) : type_clean(loika_name_of(rec.name_no));
  const count = rec.is_kind === 1
    ? WORD_KIND_COUNT[0] + rec.kind_at + WORD_KIND_COUNT[1] + rec.kind_of
    : rec.at + WORD_HER_COUNT + rec.met_count;
  lv.image_set_src(ui.cut, picture_of(rec));
  put(ui.name, type_clip(name, room.name, 3), HER_NAME_X, HER_NAME_Y);
  put_right(ui.count, counted ? count : '', HER_COUNT_X, HER_COUNT_Y);
  const y = text_show(rec, kind_show(rec, name, room.kind));
  const below = Math.max(HER_POD_MIN_Y, y + HER_POD_GAP);   // never above y 214, under her picture
  keeps_show(rec, young_show(rec, pod_show(rec, her_block_show(rec, below))));
  line_show(ui.row, foot_words(rec, many));
  if (state.said.length > 0) message_lines_show(state.said, -1, 0);
}

