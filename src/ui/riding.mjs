// The Riding page when no mibi is home yet (the reference's drawRiding on drawRidingNone, commit f901589): the paper page under the
// Riding tab, "No mibi yet" and where one comes from, and the row of three empty places "also riding". The page of a mibi that is
// home is not built: the Case's ▶ opens this page only while the Station holds none (main-keys.mjs). The screen's own state (open or
// shut), the paper, the rule and the dashed places painted into the view's picture, the words on LVGL labels in the reference's type.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_W, VIEW_H, LINE_H } from '../data/walk.mjs';
import { ACT_LEFT, ACT_BACK, ACT_CASE } from '../data/codes.mjs';
import { CARRY_MAX } from '../data/save-limits.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { WORD_CASE_BACK } from '../data/hold-words.mjs';
import { WORD_RIDING_TITLE } from '../data/log-words.mjs';
import { WORD_RIDING_NONE, WORD_RIDING_BRING, WORD_RIDING_ALSO, WORD_RIDING_PAGES } from '../data/riding-words.mjs';
import { fill, panel, dashed } from '../render/cargo.mjs';
import { rect } from '../render/blit.mjs';
import { screen_root, screen_hide_message } from './screen.mjs';
import { bar_make, type_label_make, TYPE_NORMAL, TYPE_BIG, COL_SOIL, COL_BARK, COL_CLAY } from './parts.mjs';
import { topbar_make, topbar_put, topbar_case } from './topbar.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean } from './type.mjs';
import { put, put_centre } from './cargo.mjs';
import { tabs_show, face_part, face_day_make, face_day_show, face_day_hide, FACE_RIDING } from './case-tabs.mjs';

export const RIDING_STAY = 0;    // the press changed nothing outside the page
export const RIDING_BACK = 1;    // ← : the screen it was opened over
export const RIDING_CASE = 2;    // ◀ : the page before, the Case

const INK = 1;
const PAPER = 9;
const SAND = 10;
const CLAY = 11;
const CENTRE = 225;
const PLACE_X = 145;             // the three empty places: the first's left, their step and size
const PLACE_STEP = 102;
const PLACE_SIZE = 60;
const PLACE_Y = 462;

const st = { open: 0 };
const obj = { top: null, day: null, line: 0, row: null, none: 0, bring: [], also: 0 };

// Builds the page's objects below the screen's edge. hud: the top bar's pieces; art: the face pictures ({ one: [6] }).
export function riding_build(hud, art) {
  const root = screen_root();
  obj.top = topbar_make(root, hud);
  obj.day = face_day_make(obj.top.bar, art.one);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.row = line_make(obj.line);
  obj.none = type_label_make(root, COL_SOIL, TYPE_BIG);
  for (let i = 0; i < WORD_RIDING_BRING.length; i++) obj.bring.push(type_label_make(root, COL_BARK, TYPE_NORMAL));
  obj.also = type_label_make(root, COL_CLAY, TYPE_NORMAL);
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
  const all = [obj.line, obj.none, obj.also].concat(obj.bring);
  for (let i = 0; i < all.length; i++) lv.obj_set_pos(all[i], 0, SCREEN_H);
  topbar_put(obj.top, SCREEN_H);
  face_day_hide(obj.day);
}

// The keys on the page: ← or the Case key leave it, ◀ turns to the Case; the others change nothing (the page has no one to move between).
export function riding_key(action) {
  if (action === ACT_BACK || action === ACT_CASE) return RIDING_BACK;
  return action === ACT_LEFT ? RIDING_CASE : RIDING_STAY;
}

// The page: the paper with its bound edge, the tabs, the rule above the row of places and the places dashed.
function page_draw(view) {
  fill(view, rect(0, BAR_H, VIEW_W, VIEW_H), INK);
  panel(view, rect(6, 62, 438, 496), PAPER, -1);
  fill(view, rect(6, 66, 2, 488), SAND);
  tabs_show(view, FACE_RIDING);
  fill(view, rect(16, 434, 418, 1), SAND);
  for (let i = 0; i < CARRY_MAX; i++) dashed(view, rect(PLACE_X + PLACE_STEP * i, PLACE_Y, PLACE_SIZE, PLACE_SIZE), CLAY);
}

// Shows the page. view: the view's palette numbers; game: the game record (read).
export function riding_show(view, game) {
  page_draw(view);
  screen_hide_message();
  topbar_put(obj.top, 0);
  const part = face_part(game);
  topbar_case(obj.top, WORD_RIDING_TITLE, part >= 0 ? WORD_PARTS[part] : '');
  if (part >= 0) face_day_show(obj.day, part, type_clean(WORD_PARTS[part])); else face_day_hide(obj.day);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  line_show(obj.row, { ok: '', back: type_clean(WORD_CASE_BACK), forms: [type_clean(WORD_RIDING_PAGES)] });
  put_centre(obj.none, WORD_RIDING_NONE, CENTRE, 150, TYPE_BIG);
  for (let i = 0; i < WORD_RIDING_BRING.length; i++) put_centre(obj.bring[i], WORD_RIDING_BRING[i], CENTRE, 200 + i * 24, TYPE_NORMAL);
  put(obj.also, WORD_RIDING_ALSO, 22, 484);
}
