// The menu (the reference's menu). Over a place or the reach view it is a small box on the side away from the explorer: her page, in a
// place the Map, End expedition (dimmed where it does not work), on the reach view the Map after it, the Probe, the Case and the Log;
// its other rows (Wait, Leave this place) are not rows here. On the sealed screen it is the large centred box of the reference: Next
// expedition, Probe, Case, Riding (while no mibi is home), Log, and New world under a dotted rule, which takes two ✓
// (rules/new-world.mjs). The screen's own state (open, which row,
// whether New world is armed), the box painted on the cover (render/end.mjs) and the words on LVGL labels over it, set in the reference's
// type; the small box is as wide as its widest row (the reference's menuFieldW), and the bottom line names what ✓ does on the chosen
// row. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { MID } from './text.mjs';
import { SCREEN_W, SCREEN_H, BAR_H } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN } from '../data/codes.mjs';
import {
  ROW_END, ROW_CASE, ROW_LOG, ROW_PROBE, ROW_HER, ROW_MAP, ROW_NEXT, ROW_RIDING, ROW_WORLD, ROW_WAIT, ROW_STAY, MENU_ROWS_MAX,
  MENU_WAIT_NONE,
  MENU_WAIT_PLAIN,
} from '../data/end.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { WORD_MAP_ROW } from '../data/map-words.mjs';
import { WORD_LOG_TITLE, WORD_RIDING_TITLE } from '../data/log-words.mjs';
import {
  WORD_END, WORD_END_WHERE, WORD_OPEN, WORD_CLOSE, WORD_NEXT, WORD_NEW_WORLD, WORD_NEW_WORLD_KEEP, WORD_WAIT, WORD_WAIT_ONE,
} from '../data/end-words.mjs';
import { WORD_WAIT_TO } from '../data/ease-words.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { WORD_CASE_TITLE } from '../data/hold-words.mjs';
import { WORD_PROBE } from '../data/probe-words.mjs';
import { WORD_HER_ROW, WORD_HER_OPEN } from '../data/her-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { WORD_PARTNER_ROW } from '../data/partner-words.mjs';
import { name_out } from '../state/restore-dock.mjs';
import { end_can_send } from '../state/hold.mjs';
import { cover_clear, menu_draw, menu_big_draw, MENU_ROW_H } from '../render/end.mjs';
import { screen_cover, screen_cover_words, screen_line_set } from './screen.mjs';
import { type_label_make, label_colour, TYPE_NORMAL, TYPE_BIG, COL_INK, COL_STONE, COL_RUST } from './parts.mjs';
import { type_w, type_wrap, type_clean } from './type.mjs';
import { put } from './cargo.mjs';

const MENU_Y = BAR_H + 8;     // the view's top, 8 px on (the reference's VIEW_Y + 8)
const MENU_X_GAP = 8;
const TEXT_X = 64;            // the icon's column comes first (the reference's 64 px)
const TEXT_PAD = 14;
const MENU_W_MAX = 250;
const LINES_MAX = 3;          // a long row (a long name) wraps inside the box as the reference's wrapText does, three lines at most
const LINE_STEP = 16;
const BIG = { x: 60, y: 116, w: 330, row_h: 62 };   // the sealed screen's box (the reference's off-the-field menu: 3x type, rows 62 px)
const BIG_ROWS_Y = 10;        // the first row's top lies 10 px into the box; a row's words stand 11 px above its middle

const st = {
  open: 0, big: 0, arm: 0, rows: 0, sel: 0, her: -1, her_no: 0, pt_name: '', wait: MENU_WAIT_NONE,
  far_end: 0, far_wait: 0,    // the two rows that are dimmed where they do not work: End expedition away from the start, Wait while docked
  row: new Uint8Array(MENU_ROWS_MAX),
};
const label = [];             // LINES_MAX labels for each row
const big_label = [];         // one label for each row of the large box
let cover = null;             // the picture the box is painted on: { pixels() } (main-load.mjs's cover_image)

// picture: the cover's. The rows' words are made on the screen's layer for the words of a box over a screen.
export function menu_build(picture) {
  cover = picture;
  const root = screen_cover_words();
  for (let i = 0; i < MENU_ROWS_MAX * LINES_MAX; i++) label.push(type_label_make(root, COL_INK, TYPE_NORMAL));
  for (let i = 0; i < MENU_ROWS_MAX; i++) big_label.push(type_label_make(root, COL_INK, TYPE_BIG));
  menu_hide();
}

export function menu_is_open() {
  return st.open;
}

// Opens the menu. In the field: her page first when a Loika met is in sight (her id, else -1), then her partner's row when she walks at
// his heel (stay: 1), then in a place the Map, End expedition
// (dimmed away from the start), Wait (dimmed while the Companion is docked; wait: MENU_WAIT_*, rules/keep.mjs keep_wait_row), on the reach
// view the Map (it opens the whole land; the start map is the whole land already), the Probe, the Case and the Log. On the sealed screen:
// Next expedition, the Probe, the Case, Riding while the Station holds no mibi, the Log and New world.
export function menu_open(game, sealed, her, wait, stay) {
  st.open = 1;
  st.big = sealed;
  st.arm = 0;
  st.sel = 0;
  st.rows = 0;
  st.her = her;
  st.her_no = her >= 0 ? game.night.name_no[her] : 0;
  st.wait = wait;
  if (sealed) { sealed_rows(game); return; }
  st.far_end = end_can_send(game) ? 0 : 1;
  st.far_wait = game.dock.seated !== 0 ? 1 : 0;
  if (her >= 0) row_add(ROW_HER);
  st.pt_name = '';
  if (stay === 1) {   // her partner walks at his heel: the row that tells her to stay
    st.pt_name = name_out(game.dock.mibi_name, game.partner);
    row_add(ROW_STAY);
  }
  if (game.phase === PHASE_PLACE) row_add(ROW_MAP);
  row_add(ROW_END);
  if (wait !== MENU_WAIT_NONE) row_add(ROW_WAIT);
  if (game.phase === PHASE_MAP) row_add(ROW_MAP);
  row_add(ROW_PROBE);
  row_add(ROW_CASE);
  row_add(ROW_LOG);
}

function sealed_rows(game) {
  row_add(ROW_NEXT);
  row_add(ROW_PROBE);
  row_add(ROW_CASE);
  if (game.dock.mibi_n === 0) row_add(ROW_RIDING);
  row_add(ROW_LOG);
  row_add(ROW_WORLD);
}

function row_add(row) {
  st.row[st.rows] = row;
  st.rows += 1;
}

// The menu is up again as it was left (the Probe was opened from it and closed): the same rows, the same one chosen.
export function menu_back() {
  st.open = 1;
}

// The Wait row's words after a wait: the light moved on (MENU_WAIT_*).
export function menu_wait_set(wait) {
  st.wait = wait;
}

// The Loika whose page the first row opens.
export function menu_her() {
  return st.her;
}

export function menu_close() {
  st.open = 0;
}

// The pad on the menu: up and down move the chosen row round. Returns the row's code when the check button is on it (ROW_*), else -1.
export function menu_key(action, confirm) {
  if (confirm) return st.row[st.sel];
  if (action === ACT_UP) st.sel = (st.sel + st.rows - 1) % st.rows;
  else if (action === ACT_DOWN) st.sel = (st.sel + 1) % st.rows;
  return -1;
}

// Whether New world is armed (the first ✓ was pressed and nothing since: rules/new-world.mjs, which main-keys.mjs asks), and its setter.
export function menu_armed() {
  return st.arm;
}

export function menu_arm(armed) {
  st.arm = armed;
}

// 1 when the row is dimmed where it does not work: End expedition away from where it was set out from, Wait while the Companion is docked.
export function menu_far(row) {
  if (row === ROW_END) return st.far_end;
  return row === ROW_WAIT ? st.far_wait : 0;
}

function labels_hide() {
  for (let i = 0; i < label.length; i++) lv.obj_set_pos(label[i], 0, SCREEN_H);
  for (let i = 0; i < big_label.length; i++) lv.obj_set_pos(big_label[i], 0, SCREEN_H);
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
FIXED_WORDS[ROW_WORLD] = WORD_NEW_WORLD;
FIXED_WORDS[ROW_MAP] = WORD_MAP_ROW;
FIXED_WORDS[ROW_LOG] = WORD_LOG_TITLE;
FIXED_WORDS[ROW_PROBE] = WORD_PROBE;
FIXED_WORDS[ROW_CASE] = WORD_CASE_TITLE;

// The words of a row (the greyed End expedition says where he must stand).
export function menu_row_words(row) {
  if (row === ROW_END && st.far_end === 1) return WORD_END + MID + WORD_END_WHERE;
  if (row === ROW_HER) return loika_name_of(st.her_no) + WORD_HER_ROW;
  if (row === ROW_STAY) return st.pt_name + WORD_PARTNER_ROW;
  if (row === ROW_WAIT) return st.wait === MENU_WAIT_PLAIN ? WORD_WAIT : WORD_WAIT_TO + WORD_PARTS[st.wait];
  return FIXED_WORDS[row];
}

// The name, in the store's art record, of the picture in each row's icon column.
const ICON_OF = [];
ICON_OF[ROW_MAP] = 'icon_map';
ICON_OF[ROW_END] = 'icon_send';
ICON_OF[ROW_HER] = 'icon_her';
ICON_OF[ROW_STAY] = 'icon_her';   // her face; the partner's own mini on the row waits for the art step
ICON_OF[ROW_LOG] = 'icon_log';
ICON_OF[ROW_NEXT] = 'icon_next';
ICON_OF[ROW_RIDING] = 'icon_riding';
ICON_OF[ROW_WORLD] = 'icon_world';
ICON_OF[ROW_PROBE] = 'icon_probe';
ICON_OF[ROW_CASE] = 'icon_cargo';
ICON_OF[ROW_WAIT] = 'icon_wait';

function row_icon(hart, row) {
  return hart[ICON_OF[row]];
}

// What the check button says on the chosen row.
function row_ok(row) {
  if (row === ROW_WAIT) return WORD_WAIT_ONE;
  if (row === ROW_END) return WORD_END;   // the check button never carries the reason of the greyed row
  if (row === ROW_NEXT || row === ROW_STAY) return menu_row_words(row);
  if (row === ROW_WORLD) return st.arm === 1 ? WORD_NEW_WORLD_KEEP : WORD_NEW_WORLD;
  return row === ROW_HER ? WORD_HER_OPEN : WORD_OPEN + menu_row_words(row);
}

// The check button's words on the chosen row, for the sealed screen, which sets its own bottom line; its way out is WORD_CLOSE.
export function menu_ok() {
  return row_ok(st.row[st.sel]);
}

// The lines of a row before wrapping: the greyed End expedition keeps its name on one line and the reason on the next, so the reason never
// wraps into the row beneath; every other row is one run of words.
export function row_parts(row) {
  return row === ROW_END && st.far_end === 1 ? [WORD_END, WORD_END_WHERE] : [menu_row_words(row)];
}

// Row i's words from x, wrapped to the room: one line on the row's middle, more centred on it 16 px apart (as the reference does).
function row_put(i, x, room) {
  const parts = row_parts(st.row[i]);
  const lines = type_wrap(type_clean(parts[0]), room, LINES_MAX);
  if (parts.length > 1) lines.push(type_clean(parts[1]));
  const top = MENU_Y + 10 + i * MENU_ROW_H + (MENU_ROW_H >> 1) - 8 - (lines.length > 1 ? 8 : 0);
  for (let k = 0; k < lines.length; k++) {
    const obj = label[i * LINES_MAX + k];
    put(obj, lines[k], x, top + k * LINE_STEP);
    label_colour(obj, menu_far(st.row[i]) ? COL_STONE : COL_INK);
  }
}

// The large box: its rows 62 px apart, each row's words on one line in the 3x type, New world in rust.
function big_show(hart) {
  const icons = [];
  for (let i = 0; i < st.rows; i++) icons.push(row_icon(hart, st.row[i]));
  menu_big_draw(cover.pixels(), BIG, st.sel, icons);
  labels_hide();
  for (let i = 0; i < st.rows; i++) {
    const obj = big_label[i];
    put(obj, menu_row_words(st.row[i]), BIG.x + TEXT_X, BIG.y + BIG_ROWS_Y + i * BIG.row_h + (BIG.row_h >> 1) - 11);
    label_colour(obj, st.row[i] === ROW_WORLD ? COL_RUST : COL_INK);
  }
}

// Paints the box on the cover, puts the cover over the screen and the rows' words on it. left: the box stands on the left (the explorer is
// on the right half); hart: the pictures (store/holdart.mjs). The sealed screen's bottom line is its own (ui/end.mjs, with menu_ok), so the
// large box does not set one.
export function menu_show(left, hart) {
  cover_clear(cover.pixels());
  if (st.big === 1) {
    big_show(hart);
    screen_cover(1);
    return;
  }
  let widest = 0;
  let reason = 0;   // the greyed End row's reason stands on one line, so the box grows to hold it
  for (let i = 0; i < st.rows; i++) {
    const parts = row_parts(st.row[i]);
    widest = Math.max(widest, type_w(parts[0], 0));
    if (parts.length > 1) reason = type_w(parts[1], 0);
  }
  const width = Math.max(Math.min(MENU_W_MAX, TEXT_X + TEXT_PAD + widest), TEXT_X + TEXT_PAD + reason);
  const x = left ? MENU_X_GAP : SCREEN_W - width - MENU_X_GAP;
  const icons = [];
  for (let i = 0; i < st.rows; i++) icons.push(row_icon(hart, st.row[i]));
  menu_draw(cover.pixels(), { x, y: MENU_Y, w: width, row_h: MENU_ROW_H }, st.sel, icons);
  labels_hide();
  screen_cover(1);
  for (let i = 0; i < st.rows; i++) row_put(i, x + TEXT_X, width - TEXT_X - TEXT_PAD);
  const on = st.row[st.sel];
  screen_line_set(row_ok(on), WORD_CLOSE, menu_far(on) === 1, []);
}
