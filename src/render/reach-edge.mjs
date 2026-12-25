// The Probe's reach in the field: where the place's edge is the reach's edge, the same pale dashed line the map draws round the reach
// (render/map.mjs reach_dash_draw), along that edge of the place, on the ground. It is there whenever the edge is in view. The land past the
// line is the place next door's, under the veil as it is (rules/seen.mjs seen_next_door: never lifted where he has not been). Our own
// blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, TILE, APRON, DIR_COUNT, COLOUR_CREAM, REACH_DASH_ON, REACH_DASH_OFF, REACH_LINE } from '../data/walk.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT } from '../data/walk.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { map_in_range } from '../rules/map.mjs';

const line = { x: 0, y: 0, w: 0, h: 0 };   // the strip of one edge in the picture's pixels

// Draws one strip: the pixels of the picture box `strip` that fall on the view, a dash by the picture's own pixel along `across` (1 when the
// strip runs across), so the dashes stay on the ground as the camera moves.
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
  return beside >= 0 && map_in_range(game, beside) === 0 ? 1 : 0;
}

// Draws the reach's line along each side of the place (lv: its level) that ends the reach, in the port's view.
export function reach_edge_draw(port, game, lv) {
  const left = APRON * TILE, top = APRON * TILE;
  const width = lv.grid.width * TILE, height = lv.grid.height * TILE;
  for (let dir = 0; dir < DIR_COUNT; dir++) {
    if (reach_edge_on(game, dir) === 0) continue;
    const across = dir === DIR_UP || dir === DIR_DOWN ? 1 : 0;
    line.x = dir === DIR_LEFT ? left : across === 1 ? left : left + width - REACH_LINE;
    line.y = dir === DIR_UP ? top : across === 0 ? top : top + height - REACH_LINE;
    line.w = across === 1 ? width : REACH_LINE;
    line.h = across === 1 ? REACH_LINE : height;
    strip_draw(port, line, across);
  }
}
