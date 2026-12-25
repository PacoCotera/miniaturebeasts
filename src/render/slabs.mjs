// What the world view draws of the hold: the slabs (32 x 32 pictures standing on their tiles, sorted among the props by their tile's top)
// and the pods lying in the place (over the crowns, 8 px in from the tile's corner, outlined with cream dots once a Call has shown them).
// Whole numbers; pictures are palette numbers (store/holdart.mjs) and go through the light's table when there is one. world.mjs says which
// are on lifted (and, at night, lit) tiles. Nothing here is drawn in code but the dots of the outline.
import { TILE, APRON, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { night_pod_shell } from '../state/pod-shell.mjs';
import { POD_DX, POD_DY, COLOUR_CREAM } from '../data/hold.mjs';
import { port_blit } from './blit.mjs';
import { shadow_lay } from './pieces.mjs';

// The slab's ground shadow, drawn first, through the stones' shadow tables: the slab's tile has its corner at (x, y) of the place's
// picture, the apron counted. `art` is the pieces art (null, or with no slab shadow: nothing is drawn).
export function slab_shadow_draw(port, art, x, y, lut) {
  const shadow = art === null || art === undefined ? null : art.slab_shadow;
  if (shadow) shadow_lay(port, shadow, x + shadow.dx, y + shadow.dy, lut);
}

// One slab: its picture on the tile whose corner is at (x, y) of the place's picture.
export function slab_draw(port, hart, x, y, lut) {
  const slab = hart.slab;
  port_blit(port, x + slab.dx, y + slab.dy, slab, lut);
}

// One 2 x 2 square of the outline with its top-left corner at (x, y) of the picture, where it lies in the view.
function outline_dot(port, x, y) {
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const vx = x + i - port.x;
      const vy = y + j - port.y;
      if (vx >= 0 && vy >= 0 && vx < VIEW_W && vy < VIEW_H) port.pixels[vy * VIEW_W + vx] = COLOUR_CREAM;
    }
  }
}

// The dots round a pod a Call has shown: 2 x 2 squares every 4 px along the tile's edges, 1 px in.
function outline_draw(port, x0, y0) {
  for (let k = 2; k < TILE - 2; k += 4) {
    outline_dot(port, x0 + k, y0 + 2); outline_dot(port, x0 + k, y0 + TILE - 4);
    outline_dot(port, x0 + 2, y0 + k); outline_dot(port, x0 + TILE - 4, y0 + k);
  }
}

// Pod i of the place's list.
export function pod_draw(port, hart, game, i, lut) {
  const pl = game_here(game);
  const x0 = (pl.pod.x[i] + APRON) * TILE;
  const y0 = (pl.pod.y[i] + APRON) * TILE;
  if (pl.pod.out[i]) outline_draw(port, x0, y0);
  const pod_art = hart.pod_one[night_pod_shell(game.night, pl.pod.loika[i], pl.pod.ground[i])];
  port_blit(port, x0 + POD_DX + pod_art.dx, y0 + POD_DY + pod_art.dy, pod_art, lut);
}
