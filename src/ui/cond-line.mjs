// The conditions at the right end of the bottom line, as the reference lays them out (drawLine, drawWx, lineCtx): a divider, then the
// storm's bolts (one to three, the peak's turning cream) with the way the band moves, the fog's mark with the way the bank drifts, then the
// wind's mark and its words; the whole section stands 8 px in from the right edge. Held with the peek too. The pictures are the repo's own
// baked ones (bolt, fog mark, the wind marks). Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, LINE_H } from '../data/walk.mjs';
import { WIND_NONE, WIND_DIRS, WIND_WORDS } from '../data/wind.mjs';
import {
  WIND_SECTION_PAD, WIND_MARK_DX, WIND_MARK_DY, WIND_WORD_DX, WIND_MARK_BOX, WIND_WORD_GAP,
  COND_BOLT_STEP, COND_ARROW_STEP, COND_ARROW_GAP, COND_BOLT_DY, COND_FOG_DY, COND_FOG_ARROW_DX, COND_BLINK_MS,
} from '../data/look.mjs';
import { COL_SLATE, COL_FOG, rect_make, image_make, type_label_make, label_colour, TYPE_NORMAL } from './parts.mjs';
import { type_w } from './type.mjs';

const LINE_Y = SCREEN_H - LINE_H;
const SEP_DY = 10;       // the divider's top under the line's top, as the other dividers
const TEXT_DY = 12;      // the words' top, as the rest of the line's
const BOLTS = 3;
const ARROW_E = '▶';
const ARROW_W = '◀';
const pk = { sep: 0, bolt: [], cream: [], bolt_arrow: 0, fog: 0, fog_arrow: 0, mark: [], word: 0, lvl: 0, edge: 0 };

// parent: the screen. art: { bolt, cream, fog, wind: [x4] } image descriptor handles, yellow: the arrows' colour (the bolt's own yellow).
// Everything stands below the screen until it is shown.
export function cond_line_build(parent, art, yellow) {
  pk.sep = rect_make(parent, { x: 0, y: SCREEN_H, w: 1, h: LINE_H - 16 }, COL_SLATE);
  for (let i = 0; i < BOLTS; i++) {
    pk.bolt.push(image_make(parent, art.bolt, 0, SCREEN_H));
    pk.cream.push(image_make(parent, art.cream, 0, SCREEN_H));
  }
  pk.bolt_arrow = type_label_make(parent, yellow, TYPE_NORMAL);
  pk.fog = image_make(parent, art.fog, 0, SCREEN_H);
  pk.fog_arrow = type_label_make(parent, COL_FOG, TYPE_NORMAL);
  for (let dir = 0; dir < WIND_DIRS; dir++) pk.mark.push(image_make(parent, art.wind[dir], 0, SCREEN_H));
  pk.word = type_label_make(parent, COL_FOG, TYPE_NORMAL);
  for (const label of [pk.bolt_arrow, pk.fog_arrow, pk.word]) lv.obj_set_pos(label, 0, SCREEN_H);
  label_colour(pk.bolt_arrow, yellow);
}

// The arrow's width.
function arrow_w() {
  return type_w(ARROW_W, 0);
}

// The section's width, divider's padding left out: the bolts and their arrow, the fog's mark and its arrow, the wind; with the wind's words
// or without them (the first part of the line to yield).
function cond_line_width(conditions, word) {
  let ww = 0;
  if (conditions.lvl > 0) ww += conditions.lvl * COND_BOLT_STEP + (conditions.fog !== 0 ? COND_ARROW_STEP : arrow_w());
  if (conditions.fog !== 0) ww += COND_FOG_ARROW_DX + arrow_w();
  if (conditions.wind !== WIND_NONE) {
    if (conditions.lvl > 0 || conditions.fog !== 0) ww += COND_ARROW_GAP;
    ww += WIND_MARK_BOX + (word !== 0 ? WIND_WORD_GAP + type_w(WIND_WORDS[conditions.wind], 0) : 0);
  }
  return ww;
}

// Where the section's divider stands: its width and the two paddings in from the right edge; the whole line's width when there
// is no section.
export function cond_line_sep(conditions, word) {
  const ww = cond_line_width(conditions, word);
  return ww === 0 ? SCREEN_W : SCREEN_W - WIND_SECTION_PAD - ww - WIND_SECTION_PAD;
}

function park(obj) {
  lv.obj_set_pos(obj, 0, SCREEN_H);
}

// Places the bolts at the section's content edge x: yellow, or cream (the peak's other half-beat).
function bolts_place(x, lvl, cream) {
  const set = cream !== 0 ? pk.cream : pk.bolt;
  for (let i = 0; i < BOLTS; i++) {
    park(pk.bolt[i]);
    park(pk.cream[i]);
  }
  for (let i = 0; i < lvl; i++) lv.obj_set_pos(set[i], x + i * COND_BOLT_STEP, LINE_Y + SEP_DY + COND_BOLT_DY);
}

// The conditions ({ lvl, dir, fog, fdir, wind }: rules/conditions.mjs) laid out; word: 1 when the wind's words have room.
// The peak's bolts start in their dark half-beat; cond_line_blink turns them on the clock.
export function cond_line_show(conditions, word) {
  park(pk.sep);
  bolts_place(0, 0, 0);
  for (const obj of [pk.bolt_arrow, pk.fog, pk.fog_arrow, pk.word]) park(obj);
  for (let dir = 0; dir < WIND_DIRS; dir++) park(pk.mark[dir]);
  pk.lvl = 0;
  const wind_word = conditions.wind !== WIND_NONE ? word : 0;
  const ww = cond_line_width(conditions, wind_word);
  if (ww === 0) return;
  const sep = SCREEN_W - WIND_SECTION_PAD - ww - WIND_SECTION_PAD;
  let x = sep + WIND_SECTION_PAD + 1;
  pk.edge = x;
  lv.obj_set_pos(pk.sep, sep, LINE_Y + SEP_DY);
  if (conditions.lvl > 0) x = bolts_show(conditions, x);
  if (conditions.fog !== 0) x = fog_show(conditions, x);
  if (conditions.wind !== WIND_NONE) wind_show(conditions, x, wind_word);
}

// The section taken away: the reference's lineWx() is null on every face but the map and a place, so a menu shows none of it.
export function cond_line_hide() {
  cond_line_show({ lvl: 0, dir: 0, fog: 0, fdir: -1, wind: WIND_NONE }, 0);
}

// Whether the peak's bolts are in their cream half-beat: on the clock while motion is on.
function beat(lvl, now, motion) {
  return lvl === 3 && motion !== 0 ? Math.floor(now / COND_BLINK_MS) % 2 : 0;
}

// The bolts and the band's arrow from content edge x; returns where the next part starts.
function bolts_show(conditions, x) {
  pk.lvl = conditions.lvl;
  bolts_place(x, conditions.lvl, 0);
  lv.label_set_text(pk.bolt_arrow, conditions.dir > 0 ? ARROW_E : ARROW_W);
  lv.obj_set_pos(pk.bolt_arrow, x + conditions.lvl * COND_BOLT_STEP, LINE_Y + TEXT_DY);
  return x + conditions.lvl * COND_BOLT_STEP + COND_ARROW_STEP;
}

// The fog's mark and its arrow from x; returns where the next part starts.
function fog_show(conditions, x) {
  lv.obj_set_pos(pk.fog, x, LINE_Y + SEP_DY + COND_FOG_DY);
  lv.label_set_text(pk.fog_arrow, conditions.fdir > 0 ? ARROW_E : ARROW_W);
  lv.obj_set_pos(pk.fog_arrow, x + COND_FOG_ARROW_DX, LINE_Y + TEXT_DY);
  return x + COND_FOG_ARROW_DX + arrow_w() + COND_ARROW_GAP;
}

// The wind's mark from x, and its words when `word` is 1.
function wind_show(conditions, x, word) {
  lv.obj_set_pos(pk.mark[conditions.wind], x + WIND_MARK_DX, LINE_Y + WIND_MARK_DY);
  if (word === 0) return;
  lv.label_set_text(pk.word, WIND_WORDS[conditions.wind]);
  lv.obj_set_pos(pk.word, x + WIND_WORD_DX, LINE_Y + TEXT_DY);
}

// Each frame: the three bolts of the peak turn cream and back on the clock (the reference's NOW / 400), nothing else moves.
export function cond_line_blink(now, motion) {
  if (pk.lvl !== 3) return;
  bolts_place(pk.edge, 3, beat(3, now, motion));
}
