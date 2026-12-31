// The four corner marks round the tile the check button acts on (the page's brackets), drawn into the world view as picture pixels.
import { VIEW_W, VIEW_H, TILE, APRON, BRACKET_LEG, BRACKET_THICK, COLOUR_AMBER } from '../data/walk.mjs';
import { sign_tile_hidden } from './wild-marks.mjs';

// One pixel of a mark, picture pixels, if it lies in the view.
function mark_dot(port, x, y) {
  const vx = x - port.x;
  const vy = y - port.y;
  if (vx >= 0 && vy >= 0 && vx < VIEW_W && vy < VIEW_H) port.pixels[vy * VIEW_W + vx] = COLOUR_AMBER;
}

// The corner marks on the tile the check button acts on (sc.st.mark_x, mark_y; none when it acts on none): not on a creature the night
// hides, as her picture is (wild-marks.mjs).
export function check_brackets_draw(port, sc) {
  if (sc.st.mark_x < 0 || sign_tile_hidden(sc, sc.st.mark_x, sc.st.mark_y)) return;
  brackets_draw(port, sc.st.mark_x, sc.st.mark_y);
}

const BRACKET_INSET = 1;   // the page's brackets(f.x * ts + 1, f.y * ts + 1, ts - 2, ts - 2): one pixel in from the tile's edge

// The four corner marks round the faced tile: BRACKET_LEG long, BRACKET_THICK thick, BRACKET_INSET inside the tile.
export function brackets_draw(port, tile_x, tile_y) {
  const x0 = (tile_x + APRON) * TILE + BRACKET_INSET;
  const y0 = (tile_y + APRON) * TILE + BRACKET_INSET;
  const x1 = (tile_x + APRON + 1) * TILE - 1 - BRACKET_INSET;
  const y1 = (tile_y + APRON + 1) * TILE - 1 - BRACKET_INSET;
  for (let i = 0; i < BRACKET_LEG; i++) {
    for (let thickness = 0; thickness < BRACKET_THICK; thickness++) {
      mark_dot(port, x0 + i, y0 + thickness); mark_dot(port, x0 + thickness, y0 + i);
      mark_dot(port, x1 - i, y0 + thickness); mark_dot(port, x1 - thickness, y0 + i);
      mark_dot(port, x0 + i, y1 - thickness); mark_dot(port, x0 + thickness, y1 - i);
      mark_dot(port, x1 - i, y1 - thickness); mark_dot(port, x1 - thickness, y1 - i);
    }
  }
}
