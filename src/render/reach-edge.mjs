// The Probe's reach in the field: where the place's edge is the reach's edge, the same pale dashed line the map draws round the reach
// (render/map.mjs reach_dash_draw), along that edge of the place, on the ground. It is there whenever the edge is in view. The land
// past the line stays under the veil (rules/seen.mjs seen_far_fill). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, TILE, APRON, DIR_COUNT, COLOUR_CREAM, REACH_DASH_ON, REACH_DASH_OFF, REACH_LINE } from '../data/walk.mjs';
import { COLOUR_WATER, COLOUR_CREST, RIPPLE_BLOCK, RIPPLE_RISE, RIPPLE_PEAK, RIPPLE_THICK, RIPPLE_IN, RIPPLE_GAP } from '../data/walk.mjs';
import { realm_neighbour, realm_in_range, realm_crossable } from '../state/realm.mjs';

// Draws one strip: the pixels of the picture box `strip` that fall on the view, a dash by the picture's own pixel along `across` (1
// when the strip runs across), so the dashes stay on the ground as the camera moves.
function strip_draw(port, strip, across) {
  const period = REACH_DASH_ON + REACH_DASH_OFF;
  for (let py = Math.max(strip.y, port.y); py < Math.min(strip.y + strip.h, port.y + VIEW_H); py++) {
    for (let px = Math.max(strip.x, port.x); px < Math.min(strip.x + strip.w, port.x + VIEW_W); px++) {
      if ((across === 1 ? px : py) % period >= REACH_DASH_ON) continue;
      port.pixels[(py - port.y) * VIEW_W + (px - port.x)] = COLOUR_CREAM;
    }
  }
}

// Does this side of the place end the reach: the cell beyond it is on the map and out of the Probe's range.
export function reach_edge_on(game, dir) {
  const beside = realm_neighbour(game.cell, dir);
  return beside >= 0 && realm_in_range(game, beside) === 0 ? 1 : 0;
}

// Does this side of the place refuse the move for water: the cell beyond it is on the map and not crossable (the words' "Wide water",
// rules/expedition.mjs cross_verdict). `realm`: the realm the place is in (the scene's), or null: no side is water then.
export function water_edge_on(game, realm, dir) {
  if (!realm) return 0;
  const beside = realm_neighbour(game.cell, dir);
  return beside >= 0 && realm_crossable(realm, beside) === 0 ? 1 : 0;
}

// The ripple along a water side: two rows of a low wave (0, 1, 2, 1 px high in blocks of 3 px along: a period of 12 px, 2 px thick, a
// one-pixel crest on the peak), the first RIPPLE_IN px inside the place's edge, the second RIPPLE_GAP px further in and half a period
// along. A pixel of it is `pos` along the side (the picture's own pixel along it, as the dashes are) and `inset` in from the edge; the
// side's corner turns those into the picture's pixel.
const PERIOD = RIPPLE_BLOCK * RIPPLE_RISE.length;

function ripple_x(side, pos, inset) {
  if (side.dir < 2) return pos;
  return side.dir === 2 ? side.left + inset : side.left + side.width - 1 - inset;
}

function ripple_y(side, pos, inset) {
  if (side.dir >= 2) return pos;
  return side.dir === 0 ? side.top + inset : side.top + side.height - 1 - inset;
}

// Sets one pixel of the ripple if it is in the view; `ink` lights the colour where the ground would be lit (night, storm, the veil).
function ripple_put(port, side, cell, ink) {
  const px = ripple_x(side, cell.pos, cell.inset), py = ripple_y(side, cell.pos, cell.inset);
  if (px < port.x || py < port.y || px >= port.x + VIEW_W || py >= port.y + VIEW_H) return;
  port.pixels[(py - port.y) * VIEW_W + (px - port.x)] = ink(px, py, cell.colour);
}

// One row's wave at `pos`: how far it rises there (0 to RIPPLE_PEAK).
function ripple_rise(pos, row) {
  return RIPPLE_RISE[Math.floor(((pos + row * PERIOD / 2) % PERIOD) / RIPPLE_BLOCK)];
}

function ripple_draw(port, side, ink) {
  const cell = { pos: 0, inset: 0, colour: COLOUR_WATER };
  const first = side.dir < 2 ? side.left : side.top, length = side.dir < 2 ? side.width : side.height;
  for (cell.pos = first; cell.pos < first + length; cell.pos++) {
    for (let row = 0; row < 2; row++) {
      const rise = ripple_rise(cell.pos, row), base = RIPPLE_IN + row * RIPPLE_GAP + rise;
      cell.colour = COLOUR_WATER;
      for (let layer = 0; layer < RIPPLE_THICK; layer++) {
        cell.inset = base + layer;
        ripple_put(port, side, cell, ink);
      }
      if (rise !== RIPPLE_PEAK) continue;
      cell.inset = base + RIPPLE_THICK;
      cell.colour = COLOUR_CREST;
      ripple_put(port, side, cell, ink);
    }
  }
}

// Draws the ripple along each water side of the place, then the reach's line along each side that ends the reach, the line over the
// ripple where a side has both: the ripple's own light is `ink` (as veil_pixel gives it).
export function reach_edge_draw(port, game, lv, realm, ink) {
  const left = APRON * TILE, top = APRON * TILE;
  const width = lv.grid.width * TILE, height = lv.grid.height * TILE;
  for (let dir = 0; dir < DIR_COUNT; dir++) {
    if (water_edge_on(game, realm, dir) === 1) ripple_draw(port, { dir, left, top, width, height }, ink);
  }
  reach_line_draw(port, game, lv);
}

// Draws the reach's line along each side of the place (lv: its level) that ends the reach, in the port's view: each side's strip is
// [x, y, w, h] in the picture, from the place's own corner (APRON tiles in), the strip's thickness inside the place.
function reach_line_draw(port, game, lv) {
  const left = APRON * TILE, top = APRON * TILE;
  const width = lv.grid.width * TILE, height = lv.grid.height * TILE;
  const strips = [
    [left, top, width, REACH_LINE, 1], [left, top + height - REACH_LINE, width, REACH_LINE, 1],
    [left, top, REACH_LINE, height, 0], [left + width - REACH_LINE, top, REACH_LINE, height, 0],
  ];
  for (let dir = 0; dir < DIR_COUNT; dir++) {
    if (reach_edge_on(game, dir) === 0) continue;
    const [at_x, at_y, wide, high, across] = strips[dir];
    strip_draw(port, { x: at_x, y: at_y, w: wide, h: high }, across);
  }
}
