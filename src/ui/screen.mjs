// The Companion's screen on LVGL, laid out as the reference lays out its 450 x 600 canvas: a top bar (the reference's own pieces: the
// corner map, shield bars, pod slots, counters, battery and radio and the day strip), the world view (the one 450 x 532 indexed picture
// the platform's module holds), the goal line's band over the view's top, the message box over its foot and the bottom line. Only
// LVGL's own calls, from api.json. The words are set in the reference's own type (ui/parts.mjs, the baked fonts of
// tools/bake-font.mjs); where each piece stands is the reference's (drawGoalBand, msgGeom, drawMessage; the line is ui/line.mjs's). The
// pieces of the top bar are pictures baked from the reference (data/hud.mjs, store/hudart.mjs) and shown at 1:1. What lies over what is
// made once, here, as named layers (plain objects the screen's size), bottom to top: the bars, the view, the goal band and the bottom
// line; the faces' layer (every screen's own words and pictures: screen_root); the cover's words (the words of a box laid over a
// screen); the top layer (the cards); the message box. The reference paints all of these into one canvas in that order; here the order
// was the order of the build calls in main.mjs, written nowhere.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import {
  HUD_TOP, HUD_CORNER_X, HUD_CORNER_Y, HUD_DIR_FIRST, HUD_DIR_HERE, HUD_DIR_SIZE, HUD_SIGN_FIRST, HUD_CASSETTE_CARD,
  HUD_CASSETTE_CARD_RARE, HUD_BAND_X,
  HUD_BAND_MARGIN,
  HUD_BAND_ROOM,
} from '../data/hud.mjs';
import { GOAL_TARGET, GOAL_LAST, LAST_NO_WAY, MSG_CASSETTE_CARD, MSG_SWAP_ASK, CHECK_LIFT } from '../data/codes.mjs';
import { sign_piece } from '../data/signs.mjs';
import { MAPCARD_LINES, MAPCARD_ICON_STEP } from '../data/map.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { BACK_MENU, BACK_CLOSE } from '../data/back-words.mjs';
import { WORD_DOCK_CHIP, WORD_DOCKED_LINE } from '../data/dock-words.mjs';
import { docked_card_build, docked_card_show } from './docked-card.mjs';
import { WORD_EXPEDITION } from '../data/end-words.mjs';
import { WORD_START_NOTE, WORD_START_COLD, WORD_TOWARD } from '../data/map-words.mjs';
import { lines_check, lines_goal, lines_middle, lines_message, lines_sweep_need, lines_middles } from './lines.mjs';
import { cassette_card_lines } from './cassette-lines.mjs';
import { night_swap_foot } from './night-lines.mjs';
import { cassette_card_build, cassette_card_park, cassette_card_size, cassette_card_put } from './cassette-card.mjs';
import { swap_box_park, swap_box_show } from './swap-box.mjs';
import { MID } from './text.mjs';
import { map_layers_join } from './map-layers.mjs';
import { type_clean, type_clip, type_w, type_wrap, MSG_ROOM } from './type.mjs';
import { daystrip_build, daystrip_show } from './daystrip.mjs';   // the day strip of the top bar
import { line_make, line_show } from './line.mjs';
import { counters_build } from './counters.mjs';
import { topbar_make, topbar_put, topbar_title } from './topbar.mjs';
import { plates_build } from './plates.mjs';
import { partner_bar_name, partner_bar_show } from './partner-bar.mjs';
import { nametag_build } from './nametag.mjs';
import { beyond_marks_build, beyond_marks_show } from './beyond-marks.mjs';
import { cond_line_show, cond_line_hide, cond_line_sep } from './cond-line.mjs';
import {
  COL_INK, COL_NIGHT, COL_SLATE, COL_BONE, COL_AMBER, bar_make, rect_make, image_make, type_label_make, TYPE_NORMAL,
} from './parts.mjs';


const GOAL_H = 24;              // the goal line's band
const GOAL_X = HUD_BAND_X;      // its words: 8, the goal mark's empty slot (12) and 8
const BAND_ARROW_MARGIN = HUD_BAND_MARGIN;   // the arrow of the target's way stands this far off the screen's right edge
const BAND_ARROW_X = SCREEN_W - BAND_ARROW_MARGIN - HUD_DIR_SIZE;
const BAND_ARROW_Y = 7;
const BAND_CHIP_X = 6;          // the last-seen line's chip, 16 x 16 (the reference's panel(6, y + 4, 16, 16)) and her mini 2 px inside it
const BAND_CHIP_Y = 4;
const BAND_CHIP_SIZE = 16;
const BAND_MINI_X = 8;
const BAND_MINI_Y = 6;
const MSG_MAX = 3;              // lines a message is wrapped to
const MSG_LABELS = MAPCARD_LINES;   // the box's labels: the map's card is the longest thing it says

const MSG_LINE = 20;
const MSG_ICONS = 3;   // the pieces a card line says before its words: the skull, the slow beat, the bolt
const MSG_EDGE = 8;             // the box stands 8 px off the bottom line or the view's top
const SIGN_CARD_H = 48;         // a sign's card: the picture's 32, 8 over and 8 under
const SIGN_CARD_EXTRA = 60;     // its width over the line's: 8, the picture, 8, and 12 at the right
const SIGN_CARD_MARGIN = 16;    // a card keeps 8 px off each side of the screen
const SIGN_PIC_AT = 7;          // the picture's top left (the reference's 8 from the box's outer edge, less the 1 px border)
const SIGN_TEXT_X = 47;         // the line's left, the reference's 48 less the border

const CHIP_X = 104;             // the top bar's free room after the shield bars and the pod slots
const CHIP_Y = 6;
const COL_MINT = 0xadf6e0;      // the reference's mint (the Station's token)

const ui = {
  screen: 0, view: 0, corner: 0, faces: 0, cover: 0, cover_words: 0, top: 0, band: 0, band_text: 0, swap: null,
  bar: 0, pt_name: 0, band_arrow: 0, band_chip: 0, band_mini: 0, minis: null, hud: null, line: 0, row: null,
  msg_box: 0, msg_pic: 0, msg_line: [0, 0, 0, 0], msg_icon: [], msg_art: null, cassette: null, docked: null, chip: 0, title: null,
  msg_rect: { x: 0, y: 0, w: 0, h: 0 },   // where the box stands on the screen; h 0 while it is empty or off (message_rect)
  sep_a: SCREEN_W, sep_b: SCREEN_W,   // where the conditions' divider stands with and without the wind's words (ui/cond-line.mjs)
};

// The chip of the top bar while the field is frozen: "Docked" in mint on ink with a mint edge (the reference's DOCK_TEXT.chip, in the
// panel it draws after the pods).
function chip_make(parent) {
  const width = type_w(WORD_DOCK_CHIP, 0) + 16;
  ui.chip = lv.obj_create(parent);
  lv.obj_set_scrollable(ui.chip, 0);
  lv.obj_set_size(ui.chip, width, 22);
  lv.obj_set_style_bg_color(ui.chip, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(ui.chip, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(ui.chip, 2, 0);
  lv.obj_set_style_border_width(ui.chip, 1, 0);
  lv.obj_set_style_border_color(ui.chip, lv.color_hex(COL_MINT), 0);
  const text = type_label_make(ui.chip, COL_MINT, TYPE_NORMAL);
  lv.label_set_text(text, type_clean(WORD_DOCK_CHIP));
  lv.obj_set_pos(text, 7, 2);
  lv.obj_set_pos(ui.chip, CHIP_X, SCREEN_H);
}

// The 16 x 16 slate-edged chip behind her mini on the goal band's last-seen line (the reference's panel(6, y + 4, 16, 16, night, slate)),
// off the screen until the band says that line.
function band_chip_make(parent) {
  const chip = lv.obj_create(parent);
  lv.obj_set_scrollable(chip, 0);
  lv.obj_set_size(chip, BAND_CHIP_SIZE, BAND_CHIP_SIZE);
  lv.obj_set_style_bg_color(chip, lv.color_hex(COL_NIGHT), 0);
  lv.obj_set_style_bg_opa(chip, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(chip, 2, 0);
  lv.obj_set_style_border_width(chip, 1, 0);
  lv.obj_set_style_border_color(chip, lv.color_hex(COL_SLATE), 0);
  lv.obj_set_pos(chip, SCREEN_W, BAND_CHIP_Y);
  return chip;
}

// The chip is on (1) while the field is frozen by the dock, off (0) otherwise.
export function screen_chip(on) {
  lv.obj_set_pos(ui.chip, CHIP_X, on === 1 ? CHIP_Y : SCREEN_H);
}

// A layer: the screen's size at 0, 0, with no style, so it draws nothing and a child stands where it is put.
function layer_make(parent) {
  const layer = lv.obj_create(parent);
  lv.obj_set_scrollable(layer, 0);
  lv.obj_set_pos(layer, 0, 0);
  lv.obj_set_size(layer, SCREEN_W, SCREEN_H);
  return layer;
}

function message_box_make(parent) {
  const box = lv.obj_create(parent);
  lv.obj_set_scrollable(box, 0);
  lv.obj_set_style_bg_color(box, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(box, lv.OPA_COVER, 0);
  lv.obj_set_style_radius(box, 2, 0);
  lv.obj_set_style_border_width(box, 1, 0);
  lv.obj_set_style_border_color(box, lv.color_hex(COL_AMBER), 0);
  lv.obj_set_pos(box, 0, SCREEN_H);
  lv.obj_set_size(box, 8, 8);
  return box;
}

// The top bar of the field: the corner map, the fixed pieces, the plates, the day strip, the dock chip and the counters.
function top_bar_build(hud, day, corner) {
  const top = bar_make(ui.screen, 0, BAR_H);
  ui.corner = image_make(top, corner, HUD_CORNER_X, HUD_CORNER_Y);
  for (let i = 0; i < HUD_TOP.length; i++) image_make(top, hud[HUD_TOP[i][0]].dsc, HUD_TOP[i][1], HUD_TOP[i][2]);
  rect_make(top, { x: 0, y: BAR_H - 1, w: SCREEN_W, h: 1 }, COL_NIGHT);
  plates_build(top, hud);
  daystrip_build(top, day);
  chip_make(top);
  counters_build(top, hud);
  ui.pt_name = partner_bar_name(top);
  ui.bar = top;
}

// The goal line's band, off the screen until a goal fills it: the words, the arrow of a way, and her chip.
function band_build(hud) {
  ui.band = bar_make(ui.screen, SCREEN_H, GOAL_H);
  rect_make(ui.band, { x: 0, y: GOAL_H - 1, w: SCREEN_W, h: 1 }, COL_NIGHT);
  ui.band_text = type_label_make(ui.band, COL_BONE, TYPE_NORMAL);
  ui.hud = hud;
  ui.band_arrow = image_make(ui.band, hud[HUD_DIR_FIRST].dsc, SCREEN_W, BAND_ARROW_Y);
  ui.band_chip = band_chip_make(ui.band);
}

// Her mini on the band's chip, laid over it: minis is one { dsc } for each kind of the creature pack, null for a kind with no mini
// (the Loika's kind has one, so at least one kind does).
export function band_minis_build(minis) {
  ui.minis = minis;
  ui.band_mini = image_make(ui.band, minis.find((mini) => mini !== null).dsc, SCREEN_W, BAND_MINI_Y);
}

// image: the module's view picture, cover: the cover's, corner: the corner map's (LVGL image descriptor handles). hud: one { dsc, width,
// height } a piece of data/hud.mjs, same kind of handle.
export function screen_build(image, cover, hud, day, corner) {
  ui.screen = lv.obj_create(lv.NULL);
  lv.obj_set_scrollable(ui.screen, 0);
  lv.obj_set_style_bg_color(ui.screen, lv.color_hex(COL_INK), 0);
  lv.obj_set_style_bg_opa(ui.screen, lv.OPA_COVER, 0);
  top_bar_build(hud, day, corner);
  ui.title = topbar_make(ui.screen, hud);   // the start map's title bar, over the top bar while that map is up
  ui.view = lv.image_create(ui.screen);
  lv.image_set_src(ui.view, image);
  lv.obj_set_pos(ui.view, 0, BAR_H);
  beyond_marks_build(ui.screen);   // the start map's land-beyond chips, right over the view
  // Right over the view and under the goal band, the bottom line and the message box, as the reference draws it (after the crowns, before
  // the bars); the menus and pages are built later still.
  nametag_build(ui.screen);
  band_build(hud);
  ui.line = bar_make(ui.screen, BAR_H + VIEW_H, LINE_H);
  ui.row = line_make(ui.line);
  ui.faces = layer_make(ui.screen);
  ui.cover = lv.image_create(ui.screen);
  lv.image_set_src(ui.cover, cover);
  lv.obj_set_pos(ui.cover, 0, SCREEN_H);
  ui.cover_words = layer_make(ui.screen);
  ui.top = layer_make(ui.screen);
  ui.docked = docked_card_build(ui.top);
  ui.msg_box = message_box_make(ui.screen);   // over the cards: a card's night line stands on its painting (cassettes picture 2)
  ui.msg_pic = image_make(ui.msg_box, hud[HUD_SIGN_FIRST].dsc, SCREEN_W, 0);
  for (let i = 0; i < MSG_LABELS; i++) ui.msg_line[i] = type_label_make(ui.msg_box, COL_BONE, TYPE_NORMAL);
  ui.cassette = cassette_card_build(ui.msg_box, hud[HUD_CASSETTE_CARD].dsc, hud[HUD_CASSETTE_CARD_RARE].dsc);
  lv.screen_load(ui.screen);
}

// The places in the message box for the pieces the map's card puts before its lines. mapicons: { MAPPIECE_* code: image handle }.
export function card_icons_build(mapicons) {
  ui.msg_art = mapicons;
  const first = Object.values(mapicons)[0];
  for (let i = 0; i < MSG_LABELS; i++) {
    ui.msg_icon.push([]);
    for (let k = 0; k < MSG_ICONS; k++) ui.msg_icon[i].push(image_make(ui.msg_box, first, SCREEN_W, 0));
  }
}

// The back part of the line: ← opens the menu everywhere in the field, so it says "menu"; "close" while a cassette's card is open.
function back_words(st) {
  if (st.msg_kind === MSG_CASSETTE_CARD) return BACK_CLOSE;   // a cassette's card is open: back shuts it
  return BACK_MENU;
}

// The bottom line: the land's name in mist and what is to take in fog in a place (the reference's two parts);
// every other line is mist throughout.
function line_set(st, land) {
  const in_place = st.phase === PHASE_PLACE && !st.edge && st.wild < 0;
  ui.sep_a = cond_line_sep(st.wx, 1);
  ui.sep_b = cond_line_sep(st.wx, 0);
  const { middle, far, far_forms } = lines_middles(st, land);
  const start = st.phase === PHASE_START;
  // words the start's foot must not lose
  const kept = start ? [st.start_cold === 1 ? WORD_START_COLD : '', st.start_toward >= 0 ? WORD_TOWARD : ''] : [];
  const swap = st.msg_kind === MSG_SWAP_ASK ? night_swap_foot(st) : null;   // the swap question's foot follows its marked row
  const words = {
    ok: type_clean(swap === null ? lines_check(st) : swap.ok), plain: st.check === CHECK_LIFT,
    back: swap === null ? back_words(st) : swap.back, head: in_place ? land + MID : '',
    forms: (st.phase === PHASE_PLACE ? middle : map_layers_join(middle, kept)).map(type_clean),   // the maps name the layers
    need: st.phase === PHASE_PLACE && st.wild < 0 ? lines_sweep_need(st) : '',
    far: type_clean(far), far_forms: far_forms.map(type_clean),
  };
  const word = line_show(ui.row, words, { with_wind: ui.sep_a, without_wind: ui.sep_b });
  cond_line_show(st.wx, word);
}

// The bottom line of the view's screen set by another face laid over it (the menu): what ✓ does, the way out, dim, the middle's forms.
export function screen_line_set(ok, back, dim, forms) {
  line_show(ui.row, { ok: type_clean(ok), back: type_clean(back), dim, forms: forms.map(type_clean) });
  cond_line_hide();
}

// Docked in the middle of an expedition (on 1): the field lies dimmed under the docked card, the goal band and the message box are gone and
// the bottom line says only how to go on. Called after the screen's own show, which it covers; off (0) takes the card away and the next
// show puts the field's own words back.
export function screen_docked(on, carried = 0) {
  docked_card_show(ui.docked, on, carried);
  if (on !== 1) return;
  screen_hide_band();
  screen_hide_message();
  line_show(ui.row, { ok: '', back: '', forms: [type_clean(WORD_DOCKED_LINE)] });
  lv.obj_set_pos(ui.row.sep, 0, LINE_H);
  lv.obj_set_pos(ui.row.mid_a, 8, 12);
  cond_line_hide();
}

// The start map's top bar is a title (the reference's drawTop): "Expedition 2" with the storm's note, the world turn and the battery;
// over any other screen the bar is the pieces below it.
function title_show(st) {
  if (st.phase !== PHASE_START) {
    topbar_put(ui.title, SCREEN_H);
    return;
  }
  topbar_put(ui.title, 0);
  topbar_title(ui.title, type_clean(WORD_EXPEDITION + st.exp_n), [WORD_START_NOTE], st.days + 1);
}

// A face laid over the screen (the Probe) puts its own words at the bar's right: the screen's note there is taken off, and screen_show
// puts it back when the face closes.
export function screen_note_hide() {
  lv.label_set_text(ui.title.right, '');
}

// The way the band's arrow points (a WAY_* code, WAY_CLOSE for "here"), or LAST_NO_WAY when the goal has no arrow.
function band_way(st) {
  if (st.goal === GOAL_TARGET) return st.goal_id;
  return st.goal === GOAL_LAST ? st.goal_way : LAST_NO_WAY;
}

// The arrow of the way at the band's right end: cream for a sighting of today or a place, mist for an earlier day. Off the screen when
// the goal has no way to point.
function band_arrow_show(st) {
  const way = band_way(st);
  if (way === LAST_NO_WAY) {
    lv.obj_set_pos(ui.band_arrow, SCREEN_W, BAND_ARROW_Y);
    return;
  }
  const piece = way === 0 ? HUD_DIR_HERE : way - 1;
  lv.image_set_src(ui.band_arrow, ui.hud[HUD_DIR_FIRST + 2 * piece + (st.goal_seen === 1 ? 0 : 1)].dsc);
  lv.obj_set_pos(ui.band_arrow, BAND_ARROW_X, BAND_ARROW_Y);
}

// Her mini on its chip, where the goal mark's slot is, on the last-seen line; off the screen with any other goal.
function band_chip_show(st) {
  const on = st.goal === GOAL_LAST;
  const mini = on && st.goal_kind < ui.minis.length ? ui.minis[st.goal_kind] : null;
  if (mini !== null) lv.image_set_src(ui.band_mini, mini.dsc);
  lv.obj_set_pos(ui.band_mini, mini !== null ? BAND_MINI_X : SCREEN_W, BAND_MINI_Y);
  lv.obj_set_pos(ui.band_chip, on ? BAND_CHIP_X : SCREEN_W, BAND_CHIP_Y);
}

// The goal line's band over the view's top: its words after the mark's slot, cut to the room.
// With the target as the goal the band ends in the arrow of its way (the reference's targetLine): the words give up the arrow's
// width and its margins to it. On the last-seen line her mini stands first on its chip, where the goal mark's slot is, and the arrow
// is there when the tile she was seen on is known.
function band_show(st, on) {
  const goal = on && (st.phase === PHASE_PLACE || st.phase === PHASE_MAP) ? type_clean(lines_goal(st)) : '';
  if (goal.length === 0) {
    lv.obj_set_pos(ui.band, 0, SCREEN_H);
    return 0;
  }
  lv.obj_set_pos(ui.band, 0, BAR_H);
  band_arrow_show(st);
  band_chip_show(st);
  const room = st.goal === GOAL_TARGET || st.goal === GOAL_LAST ? HUD_BAND_ROOM : SCREEN_W - 16 - 12 - 8;
  lv.label_set_text(ui.band_text, type_clip(goal, room));
  lv.obj_set_pos(ui.band_text, GOAL_X, 4);
  return 1;
}

// The message box (the reference's msgGeom and drawMessage): up to three lines centred in a box 26 px wider than the longest, 20 px a line
// and 12 over; it stands 8 px above the bottom line, or at the view's top (under the goal band) when the explorer's tile would reach it.
// text: clean words. her: the screen y of the foot of the creature the line is about (her name label included), or -1 for none: the box
// keeps clear of her as of him, and if it cannot be clear of both she comes first.
export function message_show(text, foot, band, her = -1) {
  message_lines_show(type_wrap(text, MSG_ROOM, MSG_MAX), foot, band, null, her);
}

// The same box for lines already broken (the map's card: one fact a line, whatever its spaces). lines: clean words, MSG_LABELS at
// most, each within the box's room. icons: for each line the map's pieces (MAPPIECE_* codes) before its words, [] for none; null for none.
export function message_lines_show(lines, foot, band, icons = null, her = -1) {
  if (lines.length === 0) {
    screen_hide_message();
    return;
  }
  let room = 0;
  const lead = (i) => (icons === null ? 0 : icons[i].length * MAPCARD_ICON_STEP);   // the pieces' room before line i's words
  for (let i = 0; i < lines.length; i++) room = Math.max(room, type_w(lines[i], 0) + lead(i));
  const width = room + 26;
  const height = lines.length * MSG_LINE + 12;
  const x = message_box_put(width, height, foot, band, her);
  lv.obj_set_pos(ui.msg_pic, SCREEN_W, 0);
  for (let i = 0; i < MSG_LABELS; i++) {
    lv.label_set_text(ui.msg_line[i], i < lines.length ? lines[i] : '');
    const left = i < lines.length ? (SCREEN_W >> 1) - Math.round((type_w(lines[i], 0) + lead(i)) / 2) - x - 1 : 0;
    if (i < lines.length) lv.obj_set_pos(ui.msg_line[i], left + lead(i), 7 + i * MSG_LINE);
    card_icons_put(i, i < lines.length && icons !== null ? icons[i] : [], left);
  }
}

// Stands the pieces of card line `i` side by side from `left`; the places left over wait off the screen's right edge.
function card_icons_put(i, pieces, left) {
  for (let k = 0; k < MSG_ICONS; k++) {
    if (k < pieces.length) lv.image_set_src(ui.msg_icon[i][k], ui.msg_art[pieces[k]]);
    lv.obj_set_pos(ui.msg_icon[i][k], k < pieces.length ? left + k * MAPCARD_ICON_STEP : SCREEN_W, 6 + i * MSG_LINE);
  }
}

// A sign's card (the reference's msgGeom with a sign): 48 high, the 32 px picture 8 px in from the box's top left, the line to its right
// (the line alone: centred on its height; two lines: 7 from the top, 20 apart), the box 60 px wider than the longest line. text: clean
// words; a line too wide for the screen goes on two. piece: the HUD piece of the picture (HUD_SIGN_FIRST on).
export function message_sign_show(text, piece, foot, band) {
  const one = text.indexOf('\n') < 0 && type_w(text, 0) + SIGN_CARD_EXTRA <= SCREEN_W - SIGN_CARD_MARGIN;
  const lines = one ? [text] : type_wrap(text, SCREEN_W - SIGN_CARD_MARGIN - SIGN_CARD_EXTRA, 2);
  let room = 0;
  for (let i = 0; i < lines.length; i++) room = Math.max(room, type_w(lines[i], 0));
  message_box_put(room + SIGN_CARD_EXTRA, SIGN_CARD_H, foot, band);
  lv.image_set_src(ui.msg_pic, ui.hud[piece].dsc);
  lv.obj_set_pos(ui.msg_pic, SIGN_PIC_AT, SIGN_PIC_AT);
  for (let i = 0; i < MSG_LABELS; i++) {
    lv.label_set_text(ui.msg_line[i], i < lines.length ? lines[i] : '');
    if (i < lines.length) lv.obj_set_pos(ui.msg_line[i], SIGN_TEXT_X, (lines.length > 1 ? 6 : 14) + i * MSG_LINE);
  }
}

// A cassette's card (picture 1 of the walkthrough; its parts: ui/cassette-card.mjs). lines: clean words, as cassette_card_lines gives them.
export function message_cassette_show(lines, foot, band, rare) {
  const size = cassette_card_size(lines.length - 3 + lines[1].split('\n').length - 1);
  message_box_put(size.width, size.height, foot, band);
  lv.obj_set_pos(ui.msg_pic, SCREEN_W, 0);
  for (let i = 0; i < MSG_LABELS; i++) lv.label_set_text(ui.msg_line[i], '');
  cassette_card_put(ui.cassette, lines, rare);
}

// Stands the box at its place, 8 px above the bottom line or at the view's top (under the goal band) when the explorer's tile would reach
// it, and keeps the rect for what has to clear it. Returns the box's x. her: the foot of the creature the line is about, or -1: the low
// place is kept only if her foot is above it, the high only if she stands below it; if no place is clear of both, she comes first.
function message_box_put(width, height, foot, band, her = -1) {
  cassette_card_park(ui.cassette); swap_box_park(ui);   // a cassette's card and the swap question put their parts again after this
  const low = SCREEN_H - LINE_H - height - MSG_EDGE;
  const x = Math.round((SCREEN_W - width) / 2);
  const high = BAR_H + MSG_EDGE + (band === 1 ? GOAL_H : 0);
  const low_free = her <= low;
  const high_free = her < 0 || her > high + height;
  const y = foot <= low && low_free ? low : high_free ? high : low;
  lv.obj_set_size(ui.msg_box, width, height);
  lv.obj_set_pos(ui.msg_box, x, y);
  ui.msg_rect.x = x;
  ui.msg_rect.y = y;
  ui.msg_rect.w = width;
  ui.msg_rect.h = height;
  return x;
}

// Says what the status record (rules/status.mjs) holds, in the goal band, the bottom line and the message box. land: the place's word,
// lower case. foot: the screen y of the foot of the explorer's tile, or -1 when he is not in a place. her: see message_show.
// goal_on: 0 while a menu or the peek covers the view. (The top bar is ui/daystrip.mjs's.)
export function screen_show(st, land, foot, goal_on, her = -1) {
  daystrip_show(st);
  partner_bar_show(st, ui.pt_name);
  title_show(st);
  const band = band_show(st, goal_on);
  line_set(st, land);
  const words = type_clean(lines_message(st, land));
  const piece = sign_piece(st.msg_kind);
  if (st.msg_kind === MSG_CASSETTE_CARD) {
    message_cassette_show(cassette_card_lines(st).map(type_clean), foot, band, st.cassettes.rare[st.msg_a] === 1);
  }
  else if (st.msg_kind === MSG_SWAP_ASK) swap_box_show(ui, st, words, { foot, band, message_lines_show, message_box_put });
  else if (piece >= 0) message_sign_show(words, piece, foot, band);
  else message_show(words, foot, band, her);
  beyond_marks_show(st, ui.msg_rect);   // after the box: the south chip stands above it
}

// The screen while the peek is held (the reference's view over the place: no goal line, no message, a bottom line with only the
// conditions): the top bar as it stands.
export function screen_peek(st, line) {   // line: a found landmark near him, named ('' when none)
  daystrip_show(st);
  partner_bar_show(st, ui.pt_name);
  band_show(st, 0);
  ui.sep_a = cond_line_sep(st.wx, 1);
  ui.sep_b = cond_line_sep(st.wx, 0);
  const forms = line === '' ? [] : [type_clean(line)];   // a found landmark near him names itself
  const word = line_show(ui.row, { ok: '', back: '', forms }, { with_wind: ui.sep_a, without_wind: ui.sep_b });
  message_show('', -1, 0);
  cond_line_show(st.wx, word);
}

// The cover is on (1) over the view at its top left, or off (0) below the screen's edge. On, it is drawn again: its numbers were rewritten.
export function screen_cover(on) {
  lv.obj_set_pos(ui.cover, 0, on === 1 ? BAR_H : SCREEN_H);
  if (on === 1) lv.obj_invalidate(ui.cover);
}

// The game's screen itself, for a face of the boot that is laid over it and loads it again when it goes.
export function screen_game() {
  return ui.screen;
}

// The faces' layer: the objects of every screen of the Companion (the Case, the Log, the Probe) are made on it.
export function screen_root() {
  return ui.faces;
}

// The layer for the words of a box laid over a screen (the menu's rows), above the cover.
export function screen_cover_words() {
  return ui.cover_words;
}

// The layer above everything but the message box (the cards).
export function screen_top() {
  return ui.top;
}

// The goal band goes below the screen: a sheet opened straight from the field (the watch screen) is drawn over a band the field left up.
export function screen_hide_band() {
  lv.obj_set_pos(ui.band, 0, SCREEN_H);
}

// The message box goes below the screen (the Case shows none, as the reference's).
export function screen_hide_message() {
  lv.obj_set_pos(ui.msg_box, 0, SCREEN_H);
  ui.msg_rect.h = 0;
}

// Where the message box stands now, for what has to keep clear of it (the name tag): out is { x, y, w, h } on the screen, h
// 0 when there is no box.
export function message_rect(out) {
  out.x = ui.msg_rect.x;
  out.y = ui.msg_rect.y;
  out.w = ui.msg_rect.w;
  out.h = ui.msg_rect.h;
}

// The world view was rewritten: LVGL redraws it on the next frame.
export function screen_view_changed() {
  lv.obj_invalidate(ui.view);
}

// The corner map's picture was rewritten: LVGL redraws it on the next frame.
export function screen_corner_changed() {
  lv.obj_invalidate(ui.corner);
}
