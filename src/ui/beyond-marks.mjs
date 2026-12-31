// The land beyond, on the start map (owner line 2026-12-31 09:20): at the middle of each edge of the Meadows that has a baked land
// beyond it stands a small chip with an arrow off the edge and the land's name ("▲ the Cliffs"). The names are WORD_FAR_LAND's.
// A chip slides along its edge off the start places, the cursor, the flag, his own marks and the partner's ring.
// Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { WORD_FAR_LAND } from '../data/map-words.mjs';
import { map_whole_left, map_whole_top } from '../render/map.mjs';
import { COL_NIGHT, COL_SLATE, COL_BONE, rect_make, type_label_make, TYPE_NORMAL } from './parts.mjs';
import { type_clean, type_w, TYPE_H } from './type.mjs';

const CHIP_H = TYPE_H + 4;          // the chip: the type's line and 2 px over and under
const CHIP_PAD = 6;                 // room left and right of its words
const EDGE_GAP = 3;                 // the chip stands this far inside the edge of the land
const CLEAR = 6;                    // the room kept round a place it must not cover: the brackets and the cursor's corners
const LAND_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;
const LAND_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;
// The side's arrow and where it stands in the words: off the edge it points past (the sides N, S, W, E of data/land-beside.mjs).
const ARROW = ['▲', '▼', '◀', '▶'];
const SIDE_N = 0;
const SIDE_S = 1;
const SIDE_W = 2;
const SIDE_E = 3;
const marks = [];        // one { chip, label } for each side
const rect = { x: 0, y: 0, w: 0, h: 0 };
const scene = { left: 0, land_top: 0, blocked: null };   // the land's left and top in the view this draw, and the cells kept clear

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

// How many of the cells in `blocked` the rectangle (view pixels) covers, a CLEAR's room round each cell's place counted in.
function covered(box) {
  let count = 0;
  for (const cell of scene.blocked) {
    const x = scene.left + (cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W - CLEAR;
    const y = scene.land_top + ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H - CLEAR;
    const across = box.x < x + MAPFILE_TILES_W + 2 * CLEAR && x < box.x + box.w;
    if (across && box.y < y + MAPFILE_TILES_H + 2 * CLEAR && y < box.y + box.h) count++;
  }
  return count;
}

// The words of a chip: the arrow off the edge on the edge's own side of the name.
function chip_words(side, kind) {
  const name = WORD_FAR_LAND[kind];
  return type_clean(side === SIDE_E ? name + ' ' + ARROW[side] : ARROW[side] + ' ' + name);
}

// Puts the chip's coordinate across its edge (box.y for the north and south edges, box.x for the west and east ones): inside the
// edge, or at the rim of the view where the map's scroll has taken the edge out of it. land_top: the land's top in the view.
function edge_put(box, side) {
  const { left, land_top } = scene;
  if (side === SIDE_N) box.y = Math.max(land_top + EDGE_GAP, EDGE_GAP);
  else if (side === SIDE_S) box.y = Math.min(land_top + LAND_H - box.h - EDGE_GAP, VIEW_H - box.h - EDGE_GAP);
  else box.x = side === SIDE_W ? left + EDGE_GAP : left + LAND_W - box.w - EDGE_GAP;
}

// Slides the chip along its edge from `middle` by whole places, over low..high, to the first spot that covers none of the cells kept
// clear, else the one that covers the fewest. along_x: it slides across (the north and south edges), else down.
function slide_to_clear(box, along_x, range) {
  const step = along_x ? MAPFILE_TILES_W : MAPFILE_TILES_H;
  const middle = (range.low + range.high) >> 1;
  let best = middle;
  let fewest = Infinity;
  for (let k = 0; fewest > 0 && k * step <= range.high - range.low; k++) {
    for (const at of [middle + k * step, middle - k * step]) {
      if (at < range.low || at > range.high) continue;
      if (along_x) box.x = at; else box.y = at;
      const count = covered(box);
      if (count < fewest) { fewest = count; best = at; }
    }
  }
  if (along_x) box.x = best; else box.y = best;
}

// Where the chip of `side` stands: the middle of the edge, else the nearest place along it that covers the fewest of the cells kept clear.
function spot_find(box, side) {
  const along_x = side === SIDE_N || side === SIDE_S;
  const { left, land_top } = scene;
  edge_put(box, side);
  const range = along_x
    ? { low: left + EDGE_GAP, high: left + LAND_W - box.w - EDGE_GAP }
    : { low: Math.max(land_top, 0) + EDGE_GAP, high: Math.min(land_top + LAND_H, VIEW_H) - box.h - EDGE_GAP };
  slide_to_clear(box, along_x, range);
}

// Shows the chips of status.start_beyond (rules/beyond.mjs: the LANDK_ kind beyond each side, 0 for none), clear of the cells of
// status.start_clear; every one below the screen when none is due. The map is scrolled to the cursor, which is the status's cell.
export function beyond_marks_show(status) {
  const beyond = status.start_beyond;
  scene.left = map_whole_left();
  scene.land_top = -map_whole_top(status.cell, 0);
  scene.blocked = status.start_clear;
  for (let side = 0; side < 4; side++) {
    const mark = marks[side];
    if (beyond[side] === 0) {
      lv.obj_set_pos(mark.chip, 0, SCREEN_H);
      lv.obj_set_pos(mark.label, 0, SCREEN_H);
      continue;
    }
    const words = chip_words(side, beyond[side]);
    rect.w = type_w(words, 0) + 2 * CHIP_PAD;
    rect.h = CHIP_H;
    spot_find(rect, side);
    lv.obj_set_size(mark.chip, rect.w, rect.h);
    lv.obj_set_pos(mark.chip, rect.x, BAR_H + rect.y);
    lv.label_set_text(mark.label, words);
    lv.obj_set_pos(mark.label, rect.x + CHIP_PAD, BAR_H + rect.y + 2);
  }
}
