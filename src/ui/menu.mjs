// The menu (the reference's menu). Over a place or the reach view it is a small box on the side away from the explorer: her page, in a
// place the Map, End expedition (dimmed where it does not work), on the reach view the Map after it, the Probe, the Case and the Log;
// its other rows (Wait, Leave this place) are not rows here. On the sealed screen it is the large centred box of the reference: Next
// expedition, Probe, Case, Riding (while no mibi is home), and Log. The screen's own state (open, which row),
// the box painted on the cover (render/end.mjs) and the words on LVGL labels over it, set in the reference's
// type; the small box is as wide as its widest row (the reference's menuFieldW), and the bottom line names what ✓ does on the chosen
// row. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { MID } from './text.mjs';
import { SCREEN_W, SCREEN_H, BAR_H } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import {
  ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_NEXT, ROW_RIDING, ROW_WAIT, ROW_STAY, ROW_FIND, ROW_KIND, MENU_ROWS_MAX,
  MENU_WAIT_NONE,
} from '../data/end.mjs';
import { PHASE_START } from '../data/expedition.mjs';
import { WORD_MAP_ROW } from '../data/map-words.mjs';
import { WORD_LOG_TITLE, WORD_RIDING_TITLE } from '../data/log-words.mjs';
import {
  WORD_END, WORD_END_WHERE, WORD_WAYS, WORD_OPEN, WORD_CLOSE, WORD_NEXT,
} from '../data/end-words.mjs';
import { WORD_WAIT_TO } from '../data/ease-words.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { WORD_CASE_TITLE } from '../data/hold-words.mjs';
import { WORD_PROBE } from '../data/probe-words.mjs';
import { WORD_HER_ROW, WORD_HER_OPEN } from '../data/her-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import {
  WORD_FIND_ROW, WORD_FIND_HEAD, WORD_FIND_PICKED, WORD_FIND_NONE, WORD_FIND_SHORT, WORD_FIND_SET, WORD_FIND_SET_SHORT, WORD_FIND_BACK,
} from '../data/find-words.mjs';
import { HUD_DATA } from '../data/hud.mjs';
import { FIND_NONE, FIND_EMPTY as FIND_EMPTY_CODE, FIND_SHORT as FIND_SHORT_CODE } from '../data/find.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { WORD_FAR_LAND } from '../data/map-words.mjs';
import { MAT_D } from '../data/hold.mjs';
import { CREATURE_MINI_SIZE, creature_row_get, CREATURE_ROW_MINI } from '../data/creatures.mjs';
import { find_kinds, find_out_new, find_in_land } from '../rules/find-kind.mjs';
import { realm_land_kind } from '../state/realm.mjs';
import { WORD_PARTNER_ROW, WORD_PARTNER_COME, WORD_PARTNER_COME_ROW } from '../data/partner-words.mjs';
import { name_out } from '../state/restore-dock.mjs';
import { end_can_send } from '../state/hold.mjs';
import { cover_clear, menu_draw, menu_big_draw, MENU_ROW_H } from '../render/end.mjs';
import { screen_cover, screen_cover_words, screen_line_set } from './screen.mjs';
import { type_label_make, image_make, label_colour, TYPE_NORMAL, TYPE_BIG, COL_INK, COL_STONE } from './parts.mjs';
import { type_w, type_wrap, type_clean } from './type.mjs';
import { put, menu_from_set } from './cargo.mjs';

const MENU_Y = BAR_H + 8;     // the view's top, 8 px on (the reference's VIEW_Y + 8)
const MENU_X_GAP = 8;
const TEXT_X = 64;            // the icon's column comes first (the reference's 64 px)
const TEXT_PAD = 14;
const MENU_W_MAX = 250;
const LINES_MAX = 3;          // a long row (a long name) wraps inside the box as the reference's wrapText does, three lines at most
const LINE_STEP = 16;
const BIG = { x: 60, y: 116, w: 330, row_h: 62 };   // the sealed screen's box (the reference's off-the-field menu: 3x type, rows 62 px)
const FIND_HEAD_H = 26;       // the band of Find a kind's list for its heading
const ICON_W = 28;            // a row's icon column: a picture this wide and high
const BIG_ROWS_Y = 10;        // the first row's top lies 10 px into the box; a row's words stand 11 px above its middle

const st = {
  open: 0, big: 0, rows: 0, sel: 0, her: -1, her_no: 0, pt_name: '', pt_come: 0, wait: MENU_WAIT_NONE, waited: 0,
  box_x: 0, box_y: 0, box_w: 0, box_h: 0,   // where the rows were last drawn (menu_show); box_w 0 while no box stands
  far_end: 0, far_way: 0, far_wait: 0,    // the dimmed rows: End expedition away from the start (and the way there), Wait while docked
  row: new Uint8Array(MENU_ROWS_MAX),
  // Find a kind (rules/find-kind.mjs): the menu's second level, the list of the kinds he knows. level 1 while it is up; the rows are then
  // the kinds (kind[i], found[i] 1 where the land holds it today) and the first level's are kept in `up`.
  level: 0, find: FIND_NONE, known: 0, head: 0, up_rows: 0, up_sel: 0, say: '', land: '', data: 0,
  kinds: find_out_new(), found: new Uint8Array(MENU_ROWS_MAX),
};
const KIND_ICONS = [];        // by kind: its mini at twice the size in an icon's picture, made when the list is first shown
const BLANK_ICON = { pixels: new Uint8Array(ICON_W * ICON_W), width: ICON_W, height: ICON_W, flip: false, rim: null };
let data_glyph = null;        // the Data glyph of the top bar (an LVGL image), laid over the Find a kind row's blank icon
const glyph_size = { width: 0, height: 0 };

const label = [];             // LINES_MAX labels for each row
let head_label = null;        // Find a kind's list heading
const big_label = [];         // one label for each row of the large box
let cover = null;             // the picture the box is painted on: { pixels() } (main-load.mjs's cover_image)

// picture: the cover's. The rows' words are made on the screen's layer for the words of a box over a screen.
export function menu_build(picture, hud) {
  cover = picture;
  const root = screen_cover_words();
  data_glyph = hud ? image_make(root, hud[HUD_DATA].dsc, 0, SCREEN_H) : null;
  glyph_size.width = hud ? hud[HUD_DATA].width : 0;
  glyph_size.height = hud ? hud[HUD_DATA].height : 0;
  for (let i = 0; i < MENU_ROWS_MAX * LINES_MAX; i++) label.push(type_label_make(root, COL_INK, TYPE_NORMAL));
  for (let i = 0; i < MENU_ROWS_MAX; i++) big_label.push(type_label_make(root, COL_INK, TYPE_BIG));
  head_label = type_label_make(root, COL_INK, TYPE_NORMAL);
  menu_hide();
}

export function menu_is_open() {
  return st.open;
}

// Opens the menu with the ring on the Map. In the field the rows keep their places: the Map (it opens the whole land from the reach view),
// the Probe, the Case and the Log, then her page's row when a Loika met is in sight (her id, else -1), then her partner's row
// (stay: 1 at his heel, 2 on a pod she smelled, 3 told to stay: the last two say come), then End expedition (dimmed away from the start)
// and Wait (dimmed while the Companion is docked; wait: MENU_WAIT_*, rules/keep.mjs keep_wait_row). On the sealed screen: Next expedition,
// the Probe, the Case, Riding while the Station holds no mibi and the Log.
export function menu_open(game, sealed, her, wait, stay) {
  st.open = 1;
  st.big = sealed;
  st.sel = 0;
  menu_from_set(0);
  st.rows = 0;
  st.her = her;
  st.her_no = her >= 0 ? game.night.name_no[her] : 0;
  st.wait = wait;
  st.waited = 0;
  st.level = 0;
  st.say = '';
  st.find = game.find_kind;
  if (sealed) { sealed_rows(game); return; }
  st.far_end = end_can_send(game) ? 0 : 1;
  st.far_way = 0;   // set by menu_end_way_set when he is in a place
  st.far_wait = game.dock.seated !== 0 ? 1 : 0;
  if (game.phase !== PHASE_START) row_add(ROW_MAP);   // the start map is the whole land already
  row_add(ROW_PROBE);
  find_row(game);
  row_add(ROW_CASE);
  row_add(ROW_LOG);
  if (her >= 0) row_add(ROW_HER);
  st.pt_name = '';
  partner_row(game, stay);
  row_add(ROW_END);
  if (wait !== MENU_WAIT_NONE) row_add(ROW_WAIT);
}

// Find a kind sits under the Probe on the start screen, once he knows a kind (the field guide's list).
function find_row(game) {
  if (game.phase !== PHASE_START) return;
  find_kinds(st.kinds, game);
  if (st.kinds.count > 0) row_add(ROW_FIND);
}

// Her partner's row: at his heel (stay: 1) it tells her to stay; while she waits (stay: 2 on a pod she smelled, 3 told to stay) it
// says come, and calls her back.
function partner_row(game, stay) {
  st.pt_come = stay >= 2 ? 1 : 0;
  if (!(stay >= 1)) return;
  st.pt_name = name_out(game.dock.mibi_name, game.partner);
  row_add(ROW_STAY);
}

function sealed_rows(game) {
  row_add(ROW_NEXT);
  row_add(ROW_PROBE);
  row_add(ROW_CASE);
  if (game.dock.mibi_n === 0) row_add(ROW_RIDING);
  row_add(ROW_LOG);
}

function row_add(row) {
  st.row[st.rows] = row;
  st.rows += 1;
}

// The menu is up again as it was left (the Probe was opened from it and closed): the same rows, the same one chosen.
export function menu_back() {
  st.open = 1;
}

// Find a kind's list (the menu's second level) opens on the chosen kind, or on the first; `game` says which kinds the land holds today.
export function menu_find_open(game) {
  st.up_rows = st.rows;
  st.up_sel = st.sel;
  st.level = 1;
  st.rows = st.kinds.count;
  st.head = FIND_HEAD_H;
  st.sel = 0;
  for (let i = 0; i < st.rows; i++) {
    st.found[i] = find_in_land(game, st.kinds.kind[i]);
    if (st.kinds.kind[i] === st.find) st.sel = i;
  }
  st.say = '';
  st.data = game.hold.mat[MAT_D];
  st.land = WORD_FAR_LAND[realm_land_kind(game.world.realm, game.world.slot)];
}

// 1 while Find a kind's list is up.
export function menu_level() {
  return st.level;
}

// ← in the list goes back to the menu, on the row that opened it.
export function menu_level_back() {
  st.level = 0;
  st.head = 0;
  st.rows = st.up_rows;
  st.sel = st.up_sel;
  st.say = '';
}

// The kind the list's ring is on.
export function menu_kind() {
  return st.kinds.kind[st.sel];
}

// The list's line after a press on a kind: what the pick did (rules/find-kind.mjs FIND_*), with the Data he has left for a refusal.
export function menu_find_said(code, game) {
  const name = WORD_SPECIES[menu_kind()];
  st.data = game.hold.mat[MAT_D];
  st.find = game.find_kind;
  st.say = code === FIND_SHORT_CODE ? WORD_FIND_SHORT[0] + st.data + WORD_FIND_SHORT[1]
    : (code === FIND_EMPTY_CODE ? none_words(name) : name + WORD_FIND_PICKED[0]);
}

// The Wait row's words after a wait: the light moved on (MENU_WAIT_*). A wait pressed under the menu also marks this opening as waited.
export function menu_wait_set(wait) {
  st.wait = wait;
  st.waited = 1;
}

// 1 when a Wait was pressed under the menu since it opened (its line, if quiet, is on the box for ← to leave there).
export function menu_waited_is() {
  return st.waited;
}

// The way to the start (a WAY_ code, 0 none) that the dimmed End row adds to its words, from a place.
export function menu_end_way_set(way) {
  st.far_way = way;
}

// The Loika whose page the first row opens.
export function menu_her() {
  return st.her;
}

export function menu_close() {
  st.open = 0;
  st.box_w = 0;
}

// The row under a tap at the screen point (x, y): the row as drawn, the box's full width, else -1.
export function menu_row_at(tap_x, tap_y) {
  if (st.open === 0 || st.box_w === 0 || tap_x < st.box_x || tap_x >= st.box_x + st.box_w) return -1;
  const i = Math.floor((tap_y - st.box_y - 10 - st.head) / st.box_h);
  return tap_y >= st.box_y + 10 + st.head && i < st.rows ? i : -1;
}

function box_set(left, top, width, row_h) {
  st.box_x = left;
  st.box_y = top;
  st.box_w = width;
  st.box_h = row_h;
}

// The ring on row i, as the pad's arrows leave it.
export function menu_sel_set(i) {
  st.sel = i;
}

// The pad on the menu: up and down move the chosen row round. Returns the row's code when the check button is on it (ROW_*), else -1.
export function menu_key(action, confirm) {
  if (confirm) return st.level === 1 ? ROW_KIND : st.row[st.sel];
  if (action === ACT_UP) st.sel = (st.sel + st.rows - 1) % st.rows;
  else if (action === ACT_DOWN) st.sel = (st.sel + 1) % st.rows;
  st.say = '';
  return -1;
}

// 1 when the row is dimmed where it does not work: End expedition away from where it was set out from, Wait while the Companion is docked.
export function menu_far(row) {
  if (row === ROW_END) return st.far_end;
  return row === ROW_WAIT ? st.far_wait : 0;
}

function labels_hide() {
  for (let i = 0; i < label.length; i++) lv.obj_set_pos(label[i], 0, SCREEN_H);
  for (let i = 0; i < big_label.length; i++) lv.obj_set_pos(big_label[i], 0, SCREEN_H);
  lv.obj_set_pos(head_label, 0, SCREEN_H);
  if (data_glyph !== null) lv.obj_set_pos(data_glyph, 0, SCREEN_H);
}

// The menu is not shown: its words and the cover are off the screen.
export function menu_hide() {
  labels_hide();
  screen_cover(0);
}

// The words of the rows that never change; her page's row carries her name and the Wait row the part of day it runs to.
const FIXED_WORDS = [];
FIXED_WORDS[ROW_END] = WORD_END;
FIXED_WORDS[ROW_NEXT] = WORD_NEXT;
FIXED_WORDS[ROW_RIDING] = WORD_RIDING_TITLE;
FIXED_WORDS[ROW_MAP] = WORD_MAP_ROW;
FIXED_WORDS[ROW_LOG] = WORD_LOG_TITLE;
FIXED_WORDS[ROW_PROBE] = WORD_PROBE;
FIXED_WORDS[ROW_CASE] = WORD_CASE_TITLE;

// Where he must stand to end it, and the way there when he is in a place: "only at the start · north-west".
function end_where() {
  return st.far_way > 0 ? WORD_END_WHERE + MID + WORD_WAYS[st.far_way] : WORD_END_WHERE;
}

// The Find a kind row's words: its price, then once a kind is picked which one and that he may change it; the short form when the long one
// would not fit two lines of the box with the longest kind name (decided once; the row's own words take two).
let find_short = -1;
function find_row_words() {
  if (st.find === FIND_NONE) return WORD_FIND_ROW;
  if (find_short < 0) {
    let longest = '';
    for (const name of WORD_SPECIES) if (type_w(name, 0) > type_w(longest, 0)) longest = name;
    const whole = type_clean(WORD_FIND_SET[0] + longest + WORD_FIND_SET[1]);
    find_short = type_wrap(whole, MENU_W_MAX - TEXT_X - TEXT_PAD, LINES_MAX).length > 2 ? 1 : 0;
  }
  const words = find_short === 1 ? WORD_FIND_SET_SHORT : WORD_FIND_SET;
  return words[0] + WORD_SPECIES[st.find] + words[1];
}

// The foot of a kind the land does not hold today: "Loika · none in the Meadows today".
function none_words(name) {
  return name + WORD_FIND_NONE[0] + st.land + WORD_FIND_NONE[1];
}

// The words of a row (the greyed End expedition says where he must stand).
export function menu_row_words(row) {
  if (row === ROW_FIND) return find_row_words();
  if (row === ROW_END && st.far_end === 1) return WORD_END + MID + end_where();
  if (row === ROW_HER) return loika_name_of(st.her_no) + WORD_HER_ROW;
  if (row === ROW_STAY) return st.pt_name + (st.pt_come === 1 ? WORD_PARTNER_COME_ROW : WORD_PARTNER_ROW);
  if (row === ROW_WAIT) return WORD_WAIT_TO + WORD_PARTS[st.wait];
  return FIXED_WORDS[row];
}

// The name, in the store's art record, of the picture in each row's icon column; Find a kind's is blank (the Data glyph lies on it).
const ICON_OF = [];
ICON_OF[ROW_MAP] = 'icon_map';
ICON_OF[ROW_END] = 'icon_send';
ICON_OF[ROW_HER] = 'icon_her';
ICON_OF[ROW_STAY] = 'icon_her';   // her face; the partner's own mini on the row waits for the art step
ICON_OF[ROW_LOG] = 'icon_log';
ICON_OF[ROW_NEXT] = 'icon_next';
ICON_OF[ROW_RIDING] = 'icon_riding';
ICON_OF[ROW_PROBE] = 'icon_probe';
ICON_OF[ROW_CASE] = 'icon_cargo';
ICON_OF[ROW_WAIT] = 'icon_wait';

function row_icon(hart, row) {
  return row === ROW_FIND ? BLANK_ICON : hart[ICON_OF[row]];
}

// Kind `kind`'s mini at twice its size, centred in an icon's picture; blank where the page has no creature art or the kind has no mini.
function kind_icon(creature, kind) {
  if (KIND_ICONS[kind] !== undefined) return KIND_ICONS[kind];
  const at = creature === null ? 0 : creature_row_get(creature.creature_rows, kind, CREATURE_ROW_MINI);
  if (at === 0) return BLANK_ICON;   // not kept: the art may load later
  const pixels = new Uint8Array(ICON_W * ICON_W);
  const size = CREATURE_MINI_SIZE * 2;
  const mini = creature.creature_minis[at - 1];
  const edge = (ICON_W - size) >> 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) pixels[(edge + y) * ICON_W + edge + x] = mini[(y >> 1) * CREATURE_MINI_SIZE + (x >> 1)];
  }
  KIND_ICONS[kind] = { pixels, width: ICON_W, height: ICON_W, flip: false, rim: null };
  return KIND_ICONS[kind];
}

// What the check button says on the chosen row.
function row_ok(row) {
  if (row === ROW_FIND) return WORD_FIND_ROW;   // the check button says what ✓ opens, with its price
  if (row === ROW_WAIT) return menu_row_words(row);
  if (row === ROW_END) return WORD_END;   // the check button never carries the reason of the greyed row
  if (row === ROW_STAY && st.pt_come === 1) return st.pt_name + WORD_PARTNER_COME;
  if (row === ROW_NEXT || row === ROW_STAY) return menu_row_words(row);
  return row === ROW_HER ? WORD_HER_OPEN : WORD_OPEN + menu_row_words(row);
}

// The check button's words on the chosen row, for the sealed screen, which sets its own bottom line; its way out is WORD_CLOSE.
export function menu_ok() {
  return row_ok(st.row[st.sel]);
}

// The lines of a row before wrapping: the greyed End expedition keeps its name on one line and the reason on the next, so the reason never
// wraps into the row beneath; every other row is one run of words.
export function row_parts(row) {
  return row === ROW_END && st.far_end === 1 ? [WORD_END, end_where()] : [menu_row_words(row)];
}

// The words of row i of the box as it stands: a row of the menu, or a kind of the list.
function parts_at(i) {
  return st.level === 1 ? [WORD_SPECIES[st.kinds.kind[i]]] : row_parts(st.row[i]);
}

// 1 when row i is dimmed: a far row of the menu, a kind the land does not hold today.
function dim_at(i) {
  return st.level === 1 ? 1 - st.found[i] : menu_far(st.row[i]);
}

// Row i's words from x, wrapped to the room: one line on the row's middle, more centred on it 16 px apart (as the reference does).
function row_put(i, x, room) {
  const parts = parts_at(i);
  const lines = type_wrap(type_clean(parts[0]), room, LINES_MAX);
  if (parts.length > 1) lines.push(type_clean(parts[1]));
  const top = MENU_Y + 10 + st.head + i * MENU_ROW_H + (MENU_ROW_H >> 1) - 8 - (lines.length > 1 ? 8 : 0);
  for (let k = 0; k < lines.length; k++) {
    const obj = label[i * LINES_MAX + k];
    put(obj, lines[k], x, top + k * LINE_STEP);
    label_colour(obj, dim_at(i) ? COL_STONE : COL_INK);
  }
}

// The large box: its rows 62 px apart, each row's words on one line in the 3x type, New world in rust.
function big_show(hart) {
  box_set(BIG.x, BIG.y, BIG.w, BIG.row_h);
  const icons = [];
  for (let i = 0; i < st.rows; i++) icons.push(row_icon(hart, st.row[i]));
  menu_big_draw(cover.pixels(), BIG, st.sel, icons);
  labels_hide();
  for (let i = 0; i < st.rows; i++) {
    const obj = big_label[i];
    put(obj, menu_row_words(st.row[i]), BIG.x + TEXT_X, BIG.y + BIG_ROWS_Y + i * BIG.row_h + (BIG.row_h >> 1) - 11);
    label_colour(obj, COL_INK);
  }
}

// Paints the box on the cover, puts the cover over the screen and the rows' words on it. left: the box stands on the left (the explorer is
// on the right half); hart: the pictures (store/holdart.mjs). The sealed screen's bottom line is its own (ui/end.mjs, with menu_ok), so the
// large box does not set one.
export function menu_show(left, hart, creature) {
  cover_clear(cover.pixels());
  if (st.big === 1) {
    big_show(hart);
    screen_cover(1);
    return;
  }
  let widest = 0;
  let reason = 0;   // the greyed End row's reason stands on one line, so the box grows to hold it
  for (let i = 0; i < st.rows; i++) {
    const parts = parts_at(i);
    widest = Math.max(widest, type_w(parts[0], 0));
    if (parts.length > 1) reason = type_w(parts[1], 0);
  }
  const width = Math.max(Math.min(MENU_W_MAX, TEXT_X + TEXT_PAD + widest), TEXT_X + TEXT_PAD + reason);
  const x = left ? MENU_X_GAP : SCREEN_W - width - MENU_X_GAP;
  const icons = [];
  for (let i = 0; i < st.rows; i++) icons.push(st.level === 1 ? kind_icon(creature, st.kinds.kind[i]) : row_icon(hart, st.row[i]));
  box_set(x, MENU_Y, width, MENU_ROW_H);
  menu_draw(cover.pixels(), { x, y: MENU_Y, w: width, row_h: MENU_ROW_H, head: st.head }, st.sel, icons);
  labels_hide();
  screen_cover(1);
  for (let i = 0; i < st.rows; i++) row_put(i, x + TEXT_X, width - TEXT_X - TEXT_PAD);
  if (st.level === 1) { find_show(x); return; }
  glyph_put(x);
  const on = st.row[st.sel];
  screen_line_set(row_ok(on), WORD_CLOSE, menu_far(on) === 1, []);
}

// The Data glyph on the Find a kind row's icon column, centred in the 28 x 28 the icon has.
function glyph_put(x) {
  for (let i = 0; i < st.rows; i++) {
    if (st.row[i] !== ROW_FIND || data_glyph === null) continue;
    const left = x + 24 + ((ICON_W - glyph_size.width) >> 1);
    const top = MENU_Y + 10 + i * MENU_ROW_H + ((MENU_ROW_H - glyph_size.height) >> 1);
    lv.obj_set_pos(data_glyph, left, top);
  }
}

// Find a kind's list: its heading, and the bottom line: what ✓ does on the kind, the way back, and either what the press said or, on a
// kind the land does not hold today, why ✓ takes nothing.
function find_show(x) {
  put(head_label, WORD_FIND_HEAD, x + 24, MENU_Y + 10);
  const name = WORD_SPECIES[menu_kind()];
  const none = st.found[st.sel] === 0;
  const forms = st.say !== '' ? [st.say] : (none ? [none_words(name)] : []);
  screen_line_set(name, WORD_FIND_BACK, none, forms);   // the row already says the price: the room of the middle is short
}
