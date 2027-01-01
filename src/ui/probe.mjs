// The Probe screen (the reference's drawProbe): the Shield, the reach grid, the hold with the Energy, the price of the next tier, the
// signs he has met as tiles, and the field guide. The screen's own state (open or shut, which sign the brackets are on), its objects on
// one LVGL object that lies over the walk's top bar's left part (the day strip, the turn and the battery stay) and over the view, its
// own bottom line, and the words in the reference's type. It reads the record rules/probe.mjs fills and writes nothing in the game.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT } from '../data/codes.mjs';
import { POD_MAX } from '../data/hold.mjs';
import { WORD_CLOSE } from '../data/end-words.mjs';
import {
  GRID_X, GRID_Y, GRID_DOT, GRID_PITCH, DOT_HERE, DOT_EXPLORED, DOT_SHOWN, DOT_RING, DOT_MAX, PLATE_X, PLATE_STEP, PLATE_Y, PLATE_W,
  PLATE_H, SLOT_X, SLOT_STEP, SLOT_Y, ENERGY_X, ENERGY_Y, ENERGY_N_X, ENERGY_N_Y,
  TILE_X0, TILE_Y0, TILE_PITCH, TILE_COLS, TILE_ROWS, TILE_SIZE, MARK_N, MARK_TILES, GUIDE_Y, PRICE_TIER2_ENERGY, PRICE_TIER2_DATA,
  GUIDE_SHOWN, GUIDE_STEP, GUIDE_PIC_DX, GUIDE_PIC_DY,
  PROBE_BAR_RIGHT, GROUND_TILE, PRICE_X, PRICE_Y, PRICE_W, PRICE_H, PRICE_TEXT_X, PRICE_TEXT_Y,
} from '../data/probe.mjs';
import { WORD_RING_CARD } from '../data/partner-words.mjs';
import { TILE_NAME, TILE_SHORT } from '../data/probe-tiles.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import {
  WORD_PROBE, WORD_TIER, WORD_SHIELD, WORD_REACH, WORD_HOLD, WORD_EXPLORED, WORD_LANDMARKS, WORD_TIER_TWO, WORD_TIER_TWO_WHERE, WORD_MARKS,
  WORD_SIGNS, WORD_SIGNS_NONE, WORD_GUIDE,
  WORD_GUIDE_NONE,
} from '../data/probe-words.mjs';
import { screen_root, screen_hide_message, screen_note_hide } from './screen.mjs';
import {
  bar_make, rect_make, image_make, type_label_make, brackets_make, brackets_put, mark_put, TYPE_NORMAL, COL_INK, COL_NIGHT, COL_STONE,
  COL_MIST, COL_FOG, COL_BONE, COL_AMBER,
} from './parts.mjs';
import { put, put_right } from './cargo.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_w, TYPE_H } from './type.mjs';

const COL_VOID = 0x0c0a12;       // the reference's void: the plates' outline
const COL_MINT = 0xadf6e0;       // an explored cell of the reach grid
const PLATE_MAX = 4;
const HEAD_H = 22;   // a heading's line in the list
// The list's lines, top to bottom: the marks' rows, the signs' heading, then the signs' rows or their empty word.
const LINE_ROW = 0;
const LINE_HEAD = 1;
const LINE_NONE = 2;
const MARK_ROWS = Math.ceil(MARK_N / TILE_COLS);

// top: the line of the list at the top of the band; at_y: where the focus' line stands
const state = { open: 0, focus: 0, top: 0, at_y: 0 };
const ui = {
  root: 0, title: 0, tier: 0, shield: 0, reach: 0, hold: 0, count: 0, lm: 0,
  ring: 0, energy_n: 0, energy: 0, price: 0, price_where: 0, price_box: 0, signs: 0,
  signs_head: 0, signs_none: 0, sign_name: 0, guide: 0, guide_none: 0, line: 0, row: null, art: null,
  plate_out: [], plate_face: [], plate_edge: [],
  dot_frame: 0, dot_face: [],
  slot: [], slot_pod: [],
  tile: [], brackets: [],
  guide_name: [], guide_pic: [],
};

function bg_set(obj, colour) {
  lv.obj_set_style_bg_color(obj, lv.color_hex(colour), 0);
}

function plates_make(root) {
  for (let i = 0; i < PLATE_MAX; i++) {
    const x = PLATE_X + PLATE_STEP * i;
    ui.plate_out.push(rect_make(root, { x: x - 1, y: SCREEN_H, w: PLATE_W + 2, h: PLATE_H + 2 }, COL_VOID));
    ui.plate_face.push(rect_make(root, { x, y: SCREEN_H, w: PLATE_W, h: PLATE_H }, COL_BONE));
    ui.plate_edge.push(rect_make(root, { x, y: SCREEN_H, w: PLATE_W, h: 2 }, COL_FOG));
  }
}

function dots_make(root) {
  ui.dot_frame = rect_make(root, { x: 0, y: SCREEN_H, w: GRID_DOT + 2, h: GRID_DOT + 2 }, COL_AMBER);   // the one cell he stands in
  for (let k = 0; k < DOT_MAX; k++) {
    const dot = rect_make(root, { x: 0, y: SCREEN_H, w: GRID_DOT, h: GRID_DOT }, COL_INK);   // a hollow dot: an ink square, a 2 px rim
    lv.obj_set_style_border_width(dot, 2, 0);
    ui.dot_face.push(dot);
  }
}

// The view's ground under the screen: its 64 px tile laid from the view's top, as the reference's viewBg.
function ground_make(root, tile) {
  for (let y = BAR_H; y < BAR_H + VIEW_H; y += GROUND_TILE) {
    for (let x = 0; x < SCREEN_W; x += GROUND_TILE) image_make(root, tile, x, y);
  }
}

// art: { tile: [{ dsc }] by sign, bg: { dsc }, slot: [{ dsc }] by place, energy: { dsc }, pods: [{ dsc, dx, dy }] by shell } as images.
export function probe_build(art) {
  const root = lv.obj_create(screen_root());
  ui.root = root;
  ui.art = art;
  lv.obj_set_scrollable(root, 0);
  lv.obj_set_size(root, SCREEN_W, SCREEN_H);
  lv.obj_set_style_bg_opa(root, 0, 0);
  lv.obj_set_style_radius(root, 0, 0);
  lv.obj_set_style_border_width(root, 0, 0);
  rect_make(root, { x: 0, y: 0, w: PROBE_BAR_RIGHT + 4, h: BAR_H - 1 }, COL_INK);
  ground_make(root, art.bg.dsc);
  ui.title = type_label_make(root, COL_BONE, TYPE_NORMAL);
  ui.tier = type_label_make(root, COL_MIST, TYPE_NORMAL);
  ui.shield = type_label_make(root, COL_MIST, TYPE_NORMAL);
  ui.reach = type_label_make(root, COL_MIST, TYPE_NORMAL);
  ui.hold = type_label_make(root, COL_MIST, TYPE_NORMAL);
  plates_make(root);
  dots_make(root);
  ui.count = type_label_make(root, COL_FOG, TYPE_NORMAL);
  ui.lm = type_label_make(root, COL_FOG, TYPE_NORMAL);   // the landmarks' count under the explored count
  ui.ring = type_label_make(root, COL_AMBER, TYPE_NORMAL);   // the partner's card under the count
  hold_make(root, art);
  signs_make(root, art);
  ui.line = bar_make(root, BAR_H + VIEW_H, LINE_H);
  ui.row = line_make(ui.line);
  probe_hide();
}

// The hold's pod slots, the Energy beside them and the price panel of the next tier.
function hold_make(root, art) {
  for (let i = 0; i < POD_MAX; i++) {
    ui.slot.push(image_make(root, art.slot[i].dsc, SLOT_X + SLOT_STEP * i, SCREEN_H));
    ui.slot_pod.push(image_make(root, art.pods[0].dsc, SLOT_X + SLOT_STEP * i, SCREEN_H));
  }
  ui.energy = image_make(root, art.energy.dsc, ENERGY_X, ENERGY_Y);
  ui.energy_n = type_label_make(root, COL_BONE, TYPE_NORMAL);
  // the reference's panel over the ground, which takes the dots off its band
  ui.price_box = rect_make(root, { x: PRICE_X, y: SCREEN_H, w: PRICE_W, h: PRICE_H }, COL_NIGHT);
  lv.obj_set_style_radius(ui.price_box, 2, 0);
  ui.price = type_label_make(root, COL_AMBER, TYPE_NORMAL);
  ui.price_where = type_label_make(root, COL_AMBER, TYPE_NORMAL);
}

// The signs met with their brackets and name, and the field guide.
function signs_make(root, art) {
  ui.signs = type_label_make(root, COL_MIST, TYPE_NORMAL);
  ui.signs_head = type_label_make(root, COL_MIST, TYPE_NORMAL);
  ui.signs_none = type_label_make(root, COL_STONE, TYPE_NORMAL);
  for (let i = 0; i < TILE_COLS * TILE_ROWS; i++) ui.tile.push(image_make(root, art.tile[0].dsc, 0, SCREEN_H));
  ui.brackets = brackets_make(root, COL_AMBER);
  ui.sign_name = type_label_make(root, COL_BONE, TYPE_NORMAL);
  ui.guide = type_label_make(root, COL_MIST, TYPE_NORMAL);
  ui.guide_none = type_label_make(root, COL_STONE, TYPE_NORMAL);
  for (let i = 0; i < GUIDE_SHOWN; i++) {
    ui.guide_name.push(type_label_make(root, COL_BONE, TYPE_NORMAL));
    ui.guide_pic.push(image_make(root, art.guide[0].dsc, 0, SCREEN_H));
  }
}

export function probe_is_open() {
  return state.open;
}

export function probe_open() {
  state.open = 1;
  state.focus = 0;
  state.top = 0;
}

export function probe_close() {
  state.open = 0;
}

// The tile a row down (dy 1) or up (dy -1) from `focus` in its own part of the list (the marks stand first, the signs after them),
// or -1 at the end of that part.
function focus_in_part(focus, first, last, dy) {
  const to = focus - first + dy * TILE_COLS;
  if (to >= 0 && first + to <= last) return first + to;
  const below = (((last - first) / TILE_COLS) | 0) > (((focus - first) / TILE_COLS) | 0);
  return dy > 0 && below ? last : -1;   // a short last row under it
}

// The first tile of the signs under the marks' last row, in the column of `focus`; and the marks' last row over the signs' first.
function focus_across(focus, marks, count, dy) {
  if (dy > 0 && focus < marks && count > marks) return marks + Math.min(focus % TILE_COLS, count - marks - 1);
  if (dy < 0 && focus >= marks && marks > 0 && focus - marks < TILE_COLS) {
    return Math.min((((marks - 1) / TILE_COLS) | 0) * TILE_COLS + focus - marks, marks - 1);
  }
  return -1;
}

// The focus one step on the list in reading order (left and right one tile, across from the marks to the signs; up and down a row of
// its own part, crossing to the other part at the end of the rows): the new place, or -1 when no tile lies that way.
function probe_focus_move(focus, marks, count, dx, dy) {
  if (dy === 0) {
    const to = focus + dx;
    return to < 0 || to >= count ? -1 : to;
  }
  const inside = focus < marks ? focus_in_part(focus, 0, marks - 1, dy) : focus_in_part(focus, marks, count - 1, dy);
  return inside >= 0 ? inside : focus_across(focus, marks, count, dy);
}

// The pad on the Probe: it moves the brackets over the list in reading order; a way with no tile leaves them where they are.
// pr: the record of rules/probe.mjs.
export function probe_key(pr, action) {
  if (state.focus >= MARK_N + pr.sign_n) state.focus = MARK_N + pr.sign_n - 1;
  const dx = action === ACT_LEFT ? -1 : action === ACT_RIGHT ? 1 : 0;
  const dy = action === ACT_UP ? -1 : action === ACT_DOWN ? 1 : 0;
  if (dx === 0 && dy === 0) return;
  const to = probe_focus_move(state.focus, MARK_N, MARK_N + pr.sign_n, dx, dy);
  if (to >= 0) state.focus = to;
}

// The whole screen below the screen's edge.
export function probe_hide() {
  lv.obj_set_pos(ui.root, 0, SCREEN_H);
}

// The Shield: a whole plate is bone with a fog foot, a gone one the stone's square round the ink.
function plates_show(pr) {
  for (let i = 0; i < PLATE_MAX; i++) {
    const x = PLATE_X + PLATE_STEP * i;
    if (i >= pr.shield_max) {
      lv.obj_set_pos(ui.plate_out[i], x - 1, SCREEN_H);
      lv.obj_set_pos(ui.plate_face[i], x, SCREEN_H);
      lv.obj_set_pos(ui.plate_edge[i], x, SCREEN_H);
      continue;
    }
    lv.obj_set_pos(ui.plate_out[i], x - 1, PLATE_Y - 1);
    lv.obj_set_pos(ui.plate_face[i], x, PLATE_Y);
    if (i < pr.shield) {
      bg_set(ui.plate_face[i], COL_BONE);
      bg_set(ui.plate_edge[i], COL_FOG);
      mark_put(ui.plate_edge[i], x, PLATE_Y + PLATE_H - 2, PLATE_W, 2);
    } else {
      bg_set(ui.plate_face[i], COL_STONE);
      bg_set(ui.plate_edge[i], COL_INK);
      mark_put(ui.plate_edge[i], x + 1, PLATE_Y + 1, PLATE_W - 2, PLATE_H - 2);
    }
  }
}

// A dot's face: mint where explored, gold in the partner's outer ring, else a stone square.
function dot_colour(bits) {
  if ((bits & DOT_EXPLORED) !== 0) return COL_MINT;
  return (bits & DOT_RING) !== 0 ? COL_AMBER : COL_STONE;
}

// The reach grid: a dot for each cell the Probe reaches, framed where he stands, mint where explored, a hollow stone square else
// (gold in the partner's outer ring); the count of explored under it.
function dots_show(pr) {
  let k = 0;
  lv.obj_set_pos(ui.dot_frame, 0, SCREEN_H);
  for (let cell = 0; cell < pr.side * pr.side && k < DOT_MAX; cell++) {
    const bits = pr.dot[cell];
    if ((bits & DOT_SHOWN) === 0) continue;
    const px = GRID_X + (cell % pr.side) * GRID_PITCH;
    const py = GRID_Y + ((cell / pr.side) | 0) * GRID_PITCH;
    const here = (bits & DOT_HERE) !== 0;
    const done = (bits & DOT_EXPLORED) !== 0;
    if (here) lv.obj_set_pos(ui.dot_frame, px - 1, py - 1);
    lv.obj_set_pos(ui.dot_face[k], px, py);
    bg_set(ui.dot_face[k], done ? COL_MINT : COL_INK);
    lv.obj_set_style_border_color(ui.dot_face[k], lv.color_hex(dot_colour(bits)), 0);
    k += 1;
  }
  for (; k < DOT_MAX; k++) lv.obj_set_pos(ui.dot_face[k], 0, SCREEN_H);
  counts_show(pr);
}

// The words under the grid: the explored count, the landmarks found of the land's (no line for a land with none), the partner's card.
function counts_show(pr) {
  const under = GRID_Y + pr.side * GRID_PITCH;
  const lm = pr.lm_total > 0;
  put(ui.count, pr.filled + WORD_EXPLORED[0] + pr.total + WORD_EXPLORED[1], GRID_X, under + 4);
  const words = WORD_LANDMARKS[0] + pr.lm_found + WORD_LANDMARKS[1] + pr.lm_total + WORD_LANDMARKS[2];
  put(ui.lm, lm ? words : '', GRID_X, lm ? under + 24 : SCREEN_H);
  put(ui.ring, pr.ring === 1 ? WORD_RING_CARD : '', GRID_X, pr.ring === 1 ? under + (lm ? 44 : 26) : SCREEN_H);
}

// The hold's places: a free one is the dashed slot, a pod in it is its shell's picture; the Energy held beside them.
function hold_show(pr) {
  for (let i = 0; i < POD_MAX; i++) {
    const has = i < pr.hold && i < pr.pod_n;
    const x = SLOT_X + SLOT_STEP * i;
    lv.obj_set_pos(ui.slot[i], x, i < pr.hold && !has ? SLOT_Y : SCREEN_H);
    if (has) {
      const pod = ui.art.pods[pr.pod_shell[i]];
      lv.image_set_src(ui.slot_pod[i], pod.dsc);
      lv.obj_set_pos(ui.slot_pod[i], x + pod.dx, SLOT_Y + pod.dy);
    } else lv.obj_set_pos(ui.slot_pod[i], 0, SCREEN_H);
  }
  put(ui.energy_n, '' + pr.energy, ENERGY_N_X, ENERGY_N_Y);
}

// The list's lines: the marks' rows, the signs' heading, then the signs' rows or their empty word.
function lines_count(pr) {
  return MARK_ROWS + 1 + (pr.sign_n === 0 ? 1 : Math.ceil(pr.sign_n / TILE_COLS));
}

function line_kind(pr, line) {
  if (line === MARK_ROWS) return LINE_HEAD;
  return line > MARK_ROWS && pr.sign_n === 0 ? LINE_NONE : LINE_ROW;
}

// A row's first tile in the list, and how many tiles it holds.
function line_from(line) {
  return line < MARK_ROWS ? line * TILE_COLS : MARK_N + (line - MARK_ROWS - 1) * TILE_COLS;
}

function line_n(pr, line) {
  return Math.min(TILE_COLS, (line < MARK_ROWS ? MARK_N : MARK_N + pr.sign_n) - line_from(line));
}

function tile_at(pr, at) {
  return at < MARK_N ? MARK_TILES[at] : pr.sign[at - MARK_N];
}

function line_h(kind) {
  return kind === LINE_ROW ? TILE_PITCH : HEAD_H;
}

function line_depth(kind) {
  return kind === LINE_ROW ? TILE_SIZE : HEAD_H;
}

// How far down the band the line `at` ends when the list starts at line `top`.
function line_end(pr, top, at) {
  let end = TILE_Y0;
  for (let line = top; line < at; line++) end += line_h(line_kind(pr, line));
  return end + line_depth(line_kind(pr, at));
}

// The line the brackets are on, and the list's first line moved so that it stands wholly in the band (a heading just over it comes too).
function list_scroll(pr) {
  const at = line_of(state.focus);
  if (state.top > at) state.top = at;
  if (at === state.top && line_kind(pr, at - 1) === LINE_HEAD) state.top = at - 1;
  while (state.top < at && line_end(pr, state.top, at) > GUIDE_Y) state.top += 1;
  return at;
}

// The row of the list that holds tile `tile` of it.
function line_of(tile) {
  return tile < MARK_N ? (tile / TILE_COLS) | 0 : MARK_ROWS + 1 + (((tile - MARK_N) / TILE_COLS) | 0);
}

// Puts the lines from the first one that fit in the band; the tiles' own pictures and places.
function list_place(pr, at) {
  let slot = 0;
  let top = TILE_Y0;
  put(ui.signs_head, '', 0, SCREEN_H);
  put(ui.signs_none, '', 0, SCREEN_H);
  for (let line = state.top; line < lines_count(pr); line++) {
    const kind = line_kind(pr, line);
    if (top + line_depth(kind) > GUIDE_Y) break;
    if (line === at) state.at_y = top;
    if (kind === LINE_HEAD) put(ui.signs_head, WORD_SIGNS, 24, top);
    if (kind === LINE_NONE) put(ui.signs_none, WORD_SIGNS_NONE, 24, top);
    for (let col = 0; kind === LINE_ROW && col < line_n(pr, line); col++, slot++) {
      lv.image_set_src(ui.tile[slot], ui.art.tile[tile_at(pr, line_from(line) + col)].dsc);
      lv.obj_set_pos(ui.tile[slot], TILE_X0 + TILE_PITCH * col, top);
    }
    top += line_h(kind);
  }
  for (; slot < TILE_COLS * TILE_ROWS; slot++) lv.obj_set_pos(ui.tile[slot], 0, SCREEN_H);
}

// The fixed heading names the part the band's first line belongs to; the signs' own heading stands in the list when it is first.
function list_heading() {
  put(ui.signs, state.top === MARK_ROWS ? '' : state.top < MARK_ROWS ? WORD_MARKS : WORD_SIGNS, 24, 208);
}

// The list: the map's marks under their heading, the signs met under theirs, nine to a row, as many lines as the band holds (the rest
// scroll in when the brackets reach them), the brackets on the one in focus and its name at the right of the first heading.
// Returns the tile in focus.
function signs_show(pr) {
  const at = list_scroll(pr);
  list_place(pr, at);
  list_heading();
  brackets_put(
    ui.brackets, TILE_X0 + TILE_PITCH * (state.focus - line_from(at)) - 3, state.at_y - 3, TILE_SIZE + 6, TILE_SIZE + 6
  );
  const tile = tile_at(pr, state.focus);
  put_right(ui.sign_name, TILE_NAME[tile], 432, 208);
  return tile;
}

function guide_show(pr) {
  put(ui.guide, WORD_GUIDE, 24, GUIDE_Y);
  put(ui.guide_none, pr.known_n === 0 ? WORD_GUIDE_NONE : '', 24, pr.known_n === 0 ? GUIDE_Y + 22 : SCREEN_H);
  for (let i = 0; i < GUIDE_SHOWN; i++) {
    if (i < pr.known_n) put(ui.guide_name[i], WORD_SPECIES[pr.known[i]], 24 + i * GUIDE_STEP + 42, GUIDE_Y + 32);
    else put(ui.guide_name[i], '', 0, SCREEN_H);
    // a kind the creature pack holds no frames of has no picture (null; a kind past the pack's rows too)
    if (i < pr.known_n && pr.known[i] < ui.art.guide.length && ui.art.guide[pr.known[i]] !== null) {
      lv.image_set_src(ui.guide_pic[i], ui.art.guide[pr.known[i]].dsc);
      lv.obj_set_pos(ui.guide_pic[i], 24 + i * GUIDE_STEP + GUIDE_PIC_DX, GUIDE_Y + GUIDE_PIC_DY);
    } else lv.obj_set_pos(ui.guide_pic[i], 0, SCREEN_H);
  }
}

// Shows the screen as the record says. pr: rules/probe.mjs's record.
export function probe_show(pr) {
  lv.obj_set_pos(ui.root, 0, 0);
  screen_hide_message();   // none over the Probe (docs/differences.md)
  screen_note_hide();   // nor the bar's note of the screen under it ("storm start")
  put(ui.title, WORD_PROBE, 10, 9);
  const tier = type_clean(WORD_TIER + pr.tier);
  put(ui.tier, tier, PROBE_BAR_RIGHT - type_w(tier, 0), 9);
  put(ui.shield, WORD_SHIELD, 24, 40);
  put(ui.reach, WORD_REACH, 160, 40);
  put(ui.hold, WORD_HOLD, 250, 40);
  plates_show(pr);
  dots_show(pr);
  hold_show(pr);
  lv.obj_set_pos(ui.price_box, PRICE_X, pr.tier_two ? PRICE_Y : SCREEN_H);
  put(
    ui.price, pr.tier_two ? WORD_TIER_TWO[0] + PRICE_TIER2_ENERGY + WORD_TIER_TWO[1] + PRICE_TIER2_DATA + WORD_TIER_TWO[2] : '',
    PRICE_TEXT_X, pr.tier_two ? PRICE_TEXT_Y : SCREEN_H
  );
  put(ui.price_where, pr.tier_two ? WORD_TIER_TWO_WHERE : '', PRICE_TEXT_X, pr.tier_two ? PRICE_TEXT_Y + TYPE_H : SCREEN_H);
  const sign = signs_show(pr);
  guide_show(pr);
  // the bottom line: read-only, one way out; the focused sign's name, then its short form
  const forms = sign < 0 ? [] : [type_clean(TILE_NAME[sign]), type_clean(TILE_SHORT[sign])];
  line_show(ui.row, { ok: '', back: type_clean(WORD_CLOSE), forms });
}
