// What the world view draws of the hold: the slabs (32 x 32 pictures standing on their tiles, sorted among the props by their tile's top)
// and the pods lying in the place (over the crowns, 8 px in from the tile's corner, outlined with cream dots once a Call has shown them).
// Whole numbers; pictures are palette numbers (store/holdart.mjs) and go through the light's table when there is one. world.mjs says which
// are on lifted (and, at night, lit) tiles. Nothing here is drawn in code but the dots of the outline.
import { TILE, APRON, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { POD_DX, POD_DY, COLOUR_CREAM } from '../data/hold.mjs';
import { blit_raw } from './blit.mjs';

// One slab: its picture on the tile it lies on now.
export function slab_draw(view, hart, cam, x, y, lut) {
  const s = hart.slab;
  const bx = (x + APRON) * TILE + s.dx;
  const by = (y + APRON) * TILE + s.dy;
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, bx, by, s.pixels, 0, s.w, s.h, false, null, lut);
}

// One 2 x 2 square of the outline with its top-left corner at (x, y) of the picture, where it lies in the view.
function outline_dot(view, cam, x, y) {
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const vx = x + i - cam.x;
      const vy = y + j - cam.y;
      if (vx >= 0 && vy >= 0 && vx < VIEW_W && vy < VIEW_H) view[vy * VIEW_W + vx] = COLOUR_CREAM;
    }
  }
}

// The dots round a pod a Call has shown: 2 x 2 squares every 4 px along the tile's edges, 1 px in.
function outline_draw(view, cam, x0, y0) {
  for (let k = 2; k < TILE - 2; k += 4) {
    outline_dot(view, cam, x0 + k, y0 + 2); outline_dot(view, cam, x0 + k, y0 + TILE - 4);
    outline_dot(view, cam, x0 + 2, y0 + k); outline_dot(view, cam, x0 + TILE - 4, y0 + k);
  }
}

// Pod i of the place's list.
export function pod_draw(view, hart, g, i, cam, lut) {
  const pl = game_here(g);
  const x0 = (pl.pod.x[i] + APRON) * TILE;
  const y0 = (pl.pod.y[i] + APRON) * TILE;
  if (pl.pod.out[i]) outline_draw(view, cam, x0, y0);
  const p = hart.pod_one[pl.pod.ground[i]];
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, x0 + POD_DX + p.dx, y0 + POD_DY + p.dy, p.pixels, 0, p.w, p.h, false, null, lut);
}
