// The frame the map draws round the mini of the kind he paid to find: outwards from the mini a 1 px dark edge, 2 px of cream, a 1 px dark
// edge. Its colours are the palette numbers nearest the two of data/find.mjs. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { FIND_FRAME_RGB, FIND_EDGE_RGB } from '../data/find.mjs';

const RINGS = 4;   // edge, cream, cream, edge

// The palette number (1 up; 0 is clear) nearest `rgb`.
function palette_near(palette, rgb) {
  const want = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
  let best = 1 << 30;
  let at = -1;
  for (let i = 1; i * 3 + 2 < palette.length; i++) {
    const gap = Math.abs(palette[i * 3] - want[0]) + Math.abs(palette[i * 3 + 1] - want[1]) + Math.abs(palette[i * 3 + 2] - want[2]);
    if (gap < best) { best = gap; at = i; }
  }
  return at;
}

// The cream's and the edge's palette numbers for the palette the page loaded, found once.
const colours = { palette: null, cream: -1, edge: -1 };
export function findframe_colours(palette) {
  if (colours.palette !== palette) {
    colours.cream = palette_near(palette, FIND_FRAME_RGB);
    colours.edge = palette_near(palette, FIND_EDGE_RGB);
    colours.palette = palette;
  }
  return colours;
}

// The frame into `view` (VIEW_W by VIEW_H palette numbers) round the mini, `size` square, with its top left at (x, y);
// `frame` is what findframe_colours gave.
export function findframe_draw(view, x, y, size, frame) {
  for (let ring = 1; ring <= RINGS; ring++) {
    const side = size + 2 * ring;
    const left = x - ring;
    const top = y - ring;
    const colour = ring === 1 || ring === RINGS ? frame.edge : frame.cream;
    for (let k = 0; k < side; k++) {
      for (const [px, py] of [[left + k, top], [left + k, top + side - 1], [left, top + k], [left + side - 1, top + k]]) {
        if (px >= 0 && py >= 0 && px < VIEW_W && py < VIEW_H) view[py * VIEW_W + px] = colour;
      }
    }
  }
}
