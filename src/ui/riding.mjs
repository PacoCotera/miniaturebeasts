// The Riding page (the reference's drawRiding, commit f901589, and the sheet the UI desk drew on 12-26). With a grown mibi along: her name
// and kind over a rule, her picture at the left, "at your heel" (or "waiting here") and the one thing her kind does for you on the trip
// at the right, and the three places "also riding", each with a young one along (her walk sprite, her name under it) or dashed. With
// nobody along: "Nobody is with you" and where one comes from; with no mibi at the Station: "No mibi yet" and the first days' words. The
// screen's own state (open or shut), the paper, the rules and the dashed places painted into the view's picture, the words on LVGL
// labels in the reference's type, the pictures on LVGL images (main-riding-art.mjs). Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_W, VIEW_H, LINE_H } from '../data/walk.mjs';
import { ACT_LEFT, ACT_BACK, ACT_CASE } from '../data/codes.mjs';
import { CARRY_MAX } from '../data/save-limits.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { WORD_RIDING_TITLE } from '../data/log-words.mjs';
import {
  WORD_RIDING_NONE, WORD_RIDING_BRING, WORD_RIDING_ALSO, WORD_RIDING_PAGES, WORD_RIDING_NOBODY, WORD_RIDING_TAKE, WORD_RIDING_NO_HEEL,
  WORD_RIDING_YOUNG_ONE, WORD_RIDING_YOUNG_MANY, WORD_RIDING_YOUNG_SHORT, WORD_RIDING_HEEL, WORD_RIDING_WAITS, WORD_RIDING_HELP,
} from '../data/riding-words.mjs';
import { fill, panel, dashed } from '../render/cargo.mjs';
import { rect } from '../render/blit.mjs';
import { name_out } from '../state/restore-dock.mjs';
import { dock_mibi_find } from '../state/dock.mjs';
import { partner_heel } from '../state/partner-lights.mjs';
import { screen_root, screen_hide_message } from './screen.mjs';
import { bar_make, image_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_SOIL, COL_BARK, COL_CLAY } from './parts.mjs';
import { topbar_make, topbar_put, topbar_case } from './topbar.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_w, type_wrap } from './type.mjs';
import { put, put_centre, menu_back_word } from './cargo.mjs';
import { tabs_show, face_part, face_day_make, face_day_show, face_day_hide, FACE_RIDING } from './case-tabs.mjs';

export const RIDING_STAY = 0;    // the press changed nothing outside the page
export const RIDING_BACK = 1;    // ← : the screen it was opened over
export const RIDING_CASE = 2;    // ◀ : the page before, the Case

const INK = 1;
const PAPER = 9;
const SAND = 10;
const CLAY = 11;
const CENTRE = 225;
const PLACE_X = 145;             // the three places: the first's left, their step and size
const PLACE_STEP = 102;
const PLACE_SIZE = 60;
const PLACE_Y = 462;
const MARGIN = 22;               // the head's left edge
const NAME_Y = 74;               // her name in the big type
const KIND_Y = 82;
const HEAD_RULE_Y = 105;
const PIC_LEFT = 20;             // her picture: centred in the column from here, standing on one line
const PIC_WIDTH = 260;
const PIC_FOOT = 403;
const SIDE_X = 291;              // the words at her right
const HEEL_Y = 150;
const HELP_Y = 198;
const HELP_ROOM = 100;
const HELP_LINES = 4;
const LINE_STEP = 24;
const YOUNG_NAME_Y = PLACE_Y + PLACE_SIZE + 4;

const st = { open: 0 };
const obj = {
  top: null, day: null, line: 0, row: null, none: 0, bring: [], also: 0,
  name: 0, kind: 0, heel: 0, help: [], her: 0, young: [], young_name: [], pics: null,
};

// Builds the page's objects below the screen's edge. hud: the top bar's pieces; art: the face pictures ({ one: [6] }); art_pics: the
// pictures of the kinds, by kind ({ her, young }: { dsc, width, height } or null, main-riding-art.mjs).
export function riding_build(hud, art, art_pics = { her: [], young: [] }) {
  const root = screen_root();
  obj.pics = art_pics;
  obj.top = topbar_make(root, hud);
  obj.day = face_day_make(obj.top.bar, art.one);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.row = line_make(obj.line);
  obj.none = type_label_make(root, COL_SOIL, TYPE_BIG);
  for (let i = 0; i < WORD_RIDING_BRING.length; i++) obj.bring.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  obj.also = type_label_make(root, COL_CLAY, TYPE_NORMAL);
  obj.name = type_label_make(root, COL_SOIL, TYPE_BIG);
  obj.kind = type_label_make(root, COL_BARK, TYPE_NORMAL);
  obj.heel = type_label_make(root, COL_BARK, TYPE_NORMAL);
  for (let i = 0; i < HELP_LINES; i++) obj.help.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  obj.her = image_make(root, hud[0].dsc, 0, SCREEN_H);
  for (let i = 0; i < CARRY_MAX; i++) {
    obj.young.push(image_make(root, hud[0].dsc, 0, SCREEN_H));
    obj.young_name.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  }
  riding_hide();
}

export function riding_is_open() {
  return st.open;
}

export function riding_open() {
  st.open = 1;
}

export function riding_close() {
  st.open = 0;
  riding_hide();
}

// Every object of the page below the screen's edge.
export function riding_hide() {
  const all = [obj.line, obj.none, obj.also, obj.name, obj.kind, obj.heel, obj.her].concat(obj.bring, obj.help, obj.young, obj.young_name);
  for (let i = 0; i < all.length; i++) lv.obj_set_pos(all[i], 0, SCREEN_H);
  topbar_put(obj.top, SCREEN_H);
  face_day_hide(obj.day);
}

// The keys on the page: ← or the Case key leave it, ◀ turns to the Case; the others change nothing (the page has no key of its own).
export function riding_key(action) {
  if (action === ACT_BACK || action === ACT_CASE) return RIDING_BACK;
  return action === ACT_LEFT ? RIDING_CASE : RIDING_STAY;
}

// Who is with him: the grown one who walks (the dock's place of her, -1 for none) and the places in the dock's list of the others
// carried, in the order taken, at most CARRY_MAX.
function riders(game) {
  const dock = game.dock;
  const young = [];
  for (let k = 0; k < dock.carried_n && young.length < CARRY_MAX; k++) {
    const at = dock_mibi_find(dock, dock.carried[k]);
    if (at >= 0 && at !== game.partner) young.push(at);
  }
  return { partner: game.partner, young };
}

// A mibi's name, or her kind's where the Station has not named her.
function name_of(game, at) {
  const name = name_out(game.dock.mibi_name, at);
  return name.length > 0 ? name : WORD_SPECIES[game.dock.mibi_sp[at]];
}

function article(word) {
  return 'AEIOU'.includes(word[0]) ? 'an ' : 'a ';
}

// The page: the paper with its bound edge, the tabs, the rule above the row of places and the empty places dashed. head: 1 when a
// grown one is along (the rule under her name); young: how many places are filled.
function page_draw(view, head, young) {
  fill(view, rect(0, BAR_H, VIEW_W, VIEW_H), INK);
  panel(view, rect(6, 62, 438, 496), PAPER, -1);
  fill(view, rect(6, 66, 2, 488), SAND);
  tabs_show(view, FACE_RIDING);
  fill(view, rect(16, 434, 418, 1), SAND);
  if (head === 1) fill(view, rect(16, HEAD_RULE_Y, 418, 1), CLAY);
  for (let i = young; i < CARRY_MAX; i++) dashed(view, rect(PLACE_X + PLACE_STEP * i, PLACE_Y, PLACE_SIZE, PLACE_SIZE), CLAY);
}

// Her picture centred in its column, on the line her feet stand on.
function her_picture_put(sp) {
  const pic = obj.pics.her[sp];
  if (pic === null || pic === undefined) { lv.obj_set_pos(obj.her, 0, SCREEN_H); return; }
  lv.image_set_src(obj.her, pic.dsc);
  lv.obj_set_pos(obj.her, PIC_LEFT + Math.floor((PIC_WIDTH - pic.width) / 2), PIC_FOOT - pic.height);
}

// The grown one's block: her head, her picture and what is said at her right.
function partner_show(game, at) {
  const sp = game.dock.mibi_sp[at];
  const name = type_clean(name_of(game, at));
  const kind = article(WORD_SPECIES[sp]) + WORD_SPECIES[sp];
  put(obj.name, name, MARGIN, NAME_Y);
  put(obj.kind, kind, MARGIN + type_w(name, 0, 3) + 12, KIND_Y);
  her_picture_put(sp);
  const waits = game.phase === PHASE_PLACE && partner_heel(game) === 0;
  put(obj.heel, waits ? WORD_RIDING_WAITS : WORD_RIDING_HEEL, SIDE_X, HEEL_Y);
  const help = type_wrap(type_clean(WORD_RIDING_HELP[sp]), HELP_ROOM, HELP_LINES);
  for (let i = 0; i < HELP_LINES; i++) put(obj.help[i], i < help.length ? help[i] : '', SIDE_X, HELP_Y + i * LINE_STEP);
}

// The three places: a young one along has her walk sprite centred and her name under it.
function young_show(game, young) {
  for (let i = 0; i < CARRY_MAX; i++) {
    if (i >= young.length) {
      lv.obj_set_pos(obj.young[i], 0, SCREEN_H);
      put(obj.young_name[i], '', 0, SCREEN_H);
      continue;
    }
    const at = young[i];
    const pic = obj.pics.young[game.dock.mibi_sp[at]];
    const left = PLACE_X + PLACE_STEP * i;
    if (pic === null || pic === undefined) lv.obj_set_pos(obj.young[i], 0, SCREEN_H);
    else {
      lv.image_set_src(obj.young[i], pic.dsc);
      lv.obj_set_pos(obj.young[i], left + Math.floor((PLACE_SIZE - pic.width) / 2), PLACE_Y + Math.floor((PLACE_SIZE - pic.height) / 2));
    }
    put_centre(obj.young_name[i], name_of(game, at), left + PLACE_SIZE / 2, YOUNG_NAME_Y, 0);
  }
}

// Takes an object (or several) off the screen.
function away(items) {
  for (let i = 0; i < items.length; i++) lv.obj_set_pos(items[i], 0, SCREEN_H);
}

// The bar over the page and the line under it.
function frame_show(game) {
  screen_hide_message();
  topbar_put(obj.top, 0);
  const part = face_part(game);
  topbar_case(obj.top, WORD_RIDING_TITLE, part >= 0 ? WORD_PARTS[part] : '');
  if (part >= 0) face_day_show(obj.day, part, type_clean(WORD_PARTS[part])); else face_day_hide(obj.day);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  line_show(obj.row, { ok: '', back: type_clean(menu_back_word()), forms: [type_clean(WORD_RIDING_PAGES)] });
}

// The page with no grown one at his heel: the words in the middle of it, by who is along.
function nobody_show(game, young) {
  away([obj.name, obj.kind, obj.heel, obj.her].concat(obj.help));
  if (young.length > 0) {   // young ones ride but none walks
    put_centre(obj.none, WORD_RIDING_NO_HEEL, CENTRE, 150, TYPE_BIG);
    let why = young.length === 1 ? type_clean(name_of(game, young[0])) + WORD_RIDING_YOUNG_ONE : WORD_RIDING_YOUNG_MANY;
    if (type_w(why, 0, TYPE_NORMAL) > VIEW_W - 2 * MARGIN) why = WORD_RIDING_YOUNG_SHORT;
    put_centre(obj.bring[0], why, CENTRE, 200, TYPE_NORMAL);
    put_centre(obj.bring[1], '', CENTRE, 224, TYPE_NORMAL);
    return;
  }
  const first_days = game.dock.mibi_n === 0;
  const lines = first_days ? WORD_RIDING_BRING : [WORD_RIDING_TAKE, ''];
  put_centre(obj.none, first_days ? WORD_RIDING_NONE : WORD_RIDING_NOBODY, CENTRE, 150, TYPE_BIG);
  for (let i = 0; i < lines.length; i++) put_centre(obj.bring[i], lines[i], CENTRE, 200 + i * 24, TYPE_NORMAL);
}

// Shows the page. view: the view's palette numbers; game: the game record (read).
export function riding_show(view, game) {
  const { partner, young } = riders(game);
  page_draw(view, partner >= 0 ? 1 : 0, young.length);
  frame_show(game);
  if (partner >= 0) {
    away([obj.none].concat(obj.bring));
    partner_show(game, partner);
  } else nobody_show(game, young);
  put(obj.also, WORD_RIDING_ALSO, 22, 484);
  young_show(game, young);
}
