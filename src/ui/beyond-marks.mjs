// The land beyond, on the start map (owner line 2026-12-31 09:20): at the middle of each edge of the Meadows that has a baked land
// beyond it stands a small chip with an arrow off the edge and the land's name ("▲ the Cliffs"). The names are WORD_FAR_LAND's.
// A chip slides along its edge off the start places, the cursor, the flag, his own marks, the signs the map draws and the partner's ring;
// where none is clear for the name, it is the arrow alone.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_H } from '../data/walk.mjs';
import { WORD_FAR_LAND } from '../data/map-words.mjs';
import {
  map_whole_left, map_whole_top, map_whole_place_x, map_whole_place_y, MAP_PLACE_W, MAP_PLACE_H, MAP_WHOLE_W, MAP_WHOLE_H,
} from '../render/map.mjs';
import { COL_NIGHT, COL_SLATE, COL_BONE, rect_make, type_label_make, TYPE_NORMAL } from './parts.mjs';
import { type_clean, type_w, TYPE_H } from './type.mjs';

const CHIP_H = TYPE_H + 4;          // the chip: the type's line and 2 px over and under
const CHIP_PAD = 6;                 // room left and right of its words
const EDGE_GAP = 3;                 // the chip stands this far inside the edge of the land
const SLIDE_STEP = 4;               // the chip slides along its edge this many pixels at a time
const CLEAR = 6;                    // the room kept round a place it must not cover: the brackets and the cursor's corners
const BOX_GAP = 4;                  // the south chip stands this far above the message box while one shows
// The side's arrow and where it stands in the words: off the edge it points past (the sides N, S, W, E of data/land-beside.mjs).
const ARROW = ['▲', '▼', '◀', '▶'];
const SIDE_N = 0;
const SIDE_S = 1;
const SIDE_W = 2;
const SIDE_E = 3;
const marks = [];        // one { chip, label } for each side
const rect = { x: 0, y: 0, w: 0, h: 0 };

// parent: the screen. The chips stand below the screen until they are shown.
export function beyond_marks_build(parent) {
  for (let side = 0; side < 4; side++) {
    const chip = rect_make(parent, { x: 0, y: SCREEN_H, w: 1, h: CHIP_H }, COL_NIGHT);
    lv.obj_set_style_border_width(chip, 1, 0);
    lv.obj_set_style_border_color(chip, lv.color_hex(COL_SLATE), 0);
    const label = type_label_make(parent, COL_BONE, TYPE_NORMAL);
    lv.obj_set_pos(label, 0, SCREEN_H);
    marks.push({ chip, label });
  }
}

// The land's top in the view: the map is scrolled to the cursor, which is the status's cell.
const land_top_of = (status) => -map_whole_top(status.cell, 0);

// How many of the cells kept clear (status.start_clear) the rectangle (view pixels) covers, a CLEAR's room round each place counted in.
function covered(box, status) {
  let count = 0;
  for (const cell of status.start_clear) {
    const x = map_whole_place_x(cell) - CLEAR;
    const y = map_whole_place_y(cell, status.cell) - CLEAR;
    const across = box.x < x + MAP_PLACE_W + 2 * CLEAR && x < box.x + box.w;
    if (across && box.y < y + MAP_PLACE_H + 2 * CLEAR && y < box.y + box.h) count++;
  }
  return count;
}

// The words of a chip: the arrow off the edge on the edge's own side of the name, or the arrow alone (named 0).
function chip_words(side, kind, named) {
  if (named === 0) return ARROW[side];
  const name = WORD_FAR_LAND[kind];
  return type_clean(side === SIDE_E ? name + ' ' + ARROW[side] : ARROW[side] + ' ' + name);
}

// Puts the chip's coordinate across its edge (box.y for the north and south edges, box.x for the west and east ones): inside the
// edge, or at the rim of the view where the map's scroll has taken the edge out of it. land_top: the land's top in the view.
function edge_put(box, side, land_top) {
  const left = map_whole_left();
  if (side === SIDE_N) box.y = Math.max(land_top + EDGE_GAP, EDGE_GAP);
  else if (side === SIDE_S) box.y = Math.min(land_top + MAP_WHOLE_H - box.h - EDGE_GAP, VIEW_H - box.h - EDGE_GAP);
  else box.x = side === SIDE_W ? left + EDGE_GAP : left + MAP_WHOLE_W - box.w - EDGE_GAP;
}

// Puts the chip at `at` along its edge (across for the north and south edges, else down) and counts what it covers there.
function cover_at(box, along_x, at, status) {
  if (along_x) box.x = at; else box.y = at;
  return covered(box, status);
}

// Slides the chip along the whole of its edge from the middle, SLIDE_STEP pixels at a time, over range.low..range.high, to the first spot
// that covers none of the cells kept clear, else the one that covers the fewest; says how many it covers there.
function slide_to_clear(box, along_x, range, status) {
  const middle = (range.low + range.high) >> 1;
  let best = middle;
  let fewest = cover_at(box, along_x, middle, status);
  for (let away = SLIDE_STEP; fewest > 0 && away <= range.high - range.low; away += SLIDE_STEP) {
    for (const at of [middle + away, middle - away]) {
      const count = at < range.low || at > range.high ? Infinity : cover_at(box, along_x, at, status);
      if (count < fewest) { fewest = count; best = at; }
    }
  }
  cover_at(box, along_x, best, status);
  return fewest;
}

// Where the chip of `side` with `words` stands: the middle of the edge, else the nearest place along it that covers the fewest of the
// cells kept clear. Sets box's size, and says how many it covers there.
function spot_find(box, side, words, status) {
  const along_x = side === SIDE_N || side === SIDE_S;
  const left = map_whole_left();
  const land_top = land_top_of(status);
  box.w = type_w(words, 0) + 2 * CHIP_PAD;
  box.h = CHIP_H;
  edge_put(box, side, land_top);
  const range = along_x
    ? { low: left + EDGE_GAP, high: left + MAP_WHOLE_W - box.w - EDGE_GAP }
    : { low: Math.max(land_top, 0) + EDGE_GAP, high: Math.min(land_top + MAP_WHOLE_H, VIEW_H) - box.h - EDGE_GAP };
  return slide_to_clear(box, along_x, range, status);
}

// Shows the chips of status.start_beyond (rules/beyond.mjs: the LANDK_ kind beyond each side, -1 for none), clear of the cells of
// status.start_clear; every one below the screen when none is due. The map is scrolled to the cursor, which is the status's cell.
// message: the message box on the screen ({ x, y, w, h }, h 0 for none): the south chip, on the box's own edge, stands above it while it shows.
export function beyond_marks_show(status, message) {
  const beyond = status.start_beyond;
  for (let side = 0; side < 4; side++) {
    const mark = marks[side];
    if (beyond[side] < 0) {
      lv.obj_set_pos(mark.chip, 0, SCREEN_H);
      lv.obj_set_pos(mark.label, 0, SCREEN_H);
      continue;
    }
    let words = chip_words(side, beyond[side], 1);
    if (spot_find(rect, side, words, status) > 0) {   // no clear spot along the edge for the name: the arrow alone, at its clearest
      words = chip_words(side, beyond[side], 0);
      spot_find(rect, side, words, status);
    }
    if (side === SIDE_S && message.h > 0) rect.y = message.y - BOX_GAP - rect.h - BAR_H;
    lv.obj_set_size(mark.chip, rect.w, rect.h);
    lv.obj_set_pos(mark.chip, rect.x, BAR_H + rect.y);
    lv.label_set_text(mark.label, words);
    lv.obj_set_pos(mark.label, rect.x + CHIP_PAD, BAR_H + rect.y + 2);
  }
}
