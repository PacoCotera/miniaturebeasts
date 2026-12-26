// What the field lays over what can be taken (the reference's draw, :5797-5812): the bolt over a charged stone, blinking between its yellow
// and cream pictures, and the find glint, bright for a short pulse and the same picture dimmer between pulses. Where they stand is
// rules/takemarks.mjs's; this draws them, through no light table, as the page does. Both pictures are the reference's own (the weather
// art's bolt, assets/weather; the effects' glint, assets/fx). Under reduced motion the bolt is yellow and the glint stands bright.
import { VIEW_W, VIEW_H, TILE, APRON } from '../data/walk.mjs';
import {
  TAKE_BOLT, TAKE_GLINT_MARK, TAKE_BOLT_DX, TAKE_BOLT_DY, TAKE_BOLT_BLINK_MS, TAKE_GLINT_DY, TAKE_GLINT_PERIOD_MS, TAKE_GLINT_BRIGHT_MS,
  TAKE_GLINT_DIM_PERCENT, TAKE_GLINT_MARK_TAG, TAKE_GLINT_FIND_TAG, TAKE_GLINT_COLOURS,
} from '../data/look.mjs';
import { FX_NOTHING } from '../data/effects.mjs';
import { is_added } from '../data/light-steps.mjs';
import { port_blit } from './blit.mjs';
import { hash_xy } from './pieces.mjs';

// What the dim glint is mixed with, made as the glint's colours come up: the dim picture's colour for each (glint colour, colour under it)
// is the palette number nearest in red, green and blue to the mix at the dim share. slot[c] is the table's row of glint colour c plus
// one (0: not met yet); each row is 256 numbers, 0 not made yet.
function dim_new(palette) {
  return { palette, slot: new Uint8Array(FX_NOTHING + 1), met: 0, table: new Uint8Array(TAKE_GLINT_COLOURS * 256) };
}

function dim_colour(palette, glint, under) {
  const keep = 100 - TAKE_GLINT_DIM_PERCENT;
  const mix = [0, 1, 2].map(
    (channel) => (palette[glint * 3 + channel] * TAKE_GLINT_DIM_PERCENT + palette[under * 3 + channel] * keep) / 100);
  let best = under;
  let best_d = 1 << 30;
  for (let i = 1; i < 256; i++) {
    if (is_added(i) === 1) continue;
    const dr = palette[i * 3] - mix[0];
    const dg = palette[i * 3 + 1] - mix[1];
    const db = palette[i * 3 + 2] - mix[2];
    const distance = dr * dr + dg * dg + db * db;
    if (distance < best_d) { best_d = distance; best = i; }
  }
  return best;
}

function dim_of(dim, glint, under) {
  if (dim.slot[glint] === 0) { dim.met += 1; dim.slot[glint] = dim.met; }
  const at = (dim.slot[glint] - 1) * 256 + under;
  if (dim.table[at] === 0) dim.table[at] = dim_colour(dim.palette, glint, under);
  return dim.table[at];
}

// The glint's picture with its corner at the place pixel (x, y): its own colours, or mixed over what is under it when `dim` is not null.
export function glint_blit(port, pic, x, y, dim) {
  for (let j = 0; j < pic.height; j++) {
    for (let i = 0; i < pic.width; i++) {
      const colour = pic.pixels[j * pic.width + i];
      const vx = x + i - port.x;
      const vy = y + j - port.y;
      if (colour === FX_NOTHING || vx < 0 || vy < 0 || vx >= VIEW_W || vy >= VIEW_H) continue;
      const k = vy * VIEW_W + vx;
      port.pixels[k] = dim === null ? colour : dim_of(dim, colour, port.pixels[k]);
    }
  }
}

function bolt_draw(port, sc, tile) {
  const cream = sc.motion === 1 && Math.floor(sc.now / TAKE_BOLT_BLINK_MS) % 2 === 1;
  const pic = cream ? sc.wart.bolt_cream : sc.wart.bolt_yellow;
  const x = (tile.x + APRON) * TILE + (TILE >> 1) - TAKE_BOLT_DX;
  const y = (tile.y + APRON) * TILE - TAKE_BOLT_DY;
  port_blit(port, x + pic.dx, y + pic.dy, pic, null);
}

function glint_draw(port, art, sc, tile) {
  const pic = sc.glint;
  const tag = tile.mark === 1 ? TAKE_GLINT_MARK_TAG : TAKE_GLINT_FIND_TAG;
  const shift = hash_xy(tile.x, tile.y, tag) % TAKE_GLINT_PERIOD_MS;
  const bright = sc.motion === 0 || (sc.now + shift) % TAKE_GLINT_PERIOD_MS < TAKE_GLINT_BRIGHT_MS;
  const at = {
    x: (tile.x + APRON) * TILE + (TILE >> 1) - (pic.width >> 1) + pic.dx,
    y: (tile.y + APRON) * TILE + (TILE >> 1) - TAKE_GLINT_DY - (pic.height >> 1) + pic.dy,
  };
  if (!bright && (sc.glint_dim === null || sc.glint_dim === undefined)) sc.glint_dim = dim_new(art.palette);
  glint_blit(port, pic, at.x, at.y, bright ? null : sc.glint_dim);
}

// The marks of the thing `i` of sc.st.take, whose tile the caller has found in sight (the lamp, the fog and the veil have their say there).
export function take_draw(port, art, sc, i) {
  const take = sc.st.take;
  const tile = { x: take.x[i], y: take.y[i], mark: (take.bits[i] & TAKE_GLINT_MARK) !== 0 ? 1 : 0 };
  if ((take.bits[i] & TAKE_BOLT) !== 0 && sc.wart !== null && sc.wart !== undefined) bolt_draw(port, sc, tile);
  if ((take.bits[i] & ~TAKE_BOLT) !== 0 && sc.glint !== null && sc.glint !== undefined) glint_draw(port, art, sc, tile);
}
