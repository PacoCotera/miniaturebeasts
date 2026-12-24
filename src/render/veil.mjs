// The survey veil on the ground, as the reference draws it (render/edge.mjs and places/src/ground.mjs applyLight, at clear light): a soft
// mask over the place and EDGE_M tiles round it, opened in eighths of a tile by a disc of two tiles (cut only, so the edge rounds and never
// shows more than the rule), then dithered per pixel on the 4 x 4 ordered matrix: where the mask says far a pixel takes the "dark" light
// table, or the night colour on a quarter of the matrix. Whole numbers only. Writes palette numbers into the view picture; no LVGL call.
// The dither of an eighth is a table read from the light's pack (baked/pack/light.pack; render/veil-cover.mjs makes it for the baker).
import { VIEW_W, VIEW_H, APRON, EDGE_M, BAYER4, COLOUR_NIGHT, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { EIGHTH, COVER_BYTES, NB_X, NB_Y } from './veil-cover.mjs';
import { storm_wobble, band_hit, fog_hit, wl_sees } from './weather.mjs';

export const VEIL_OK = 0;
export const VEIL_ERR_COVER = 1;   // the cover table is not the size the baker writes

const MASK_W = PLACE_MAX_W + 2 * EDGE_M;
const MASK_H = PLACE_MAX_H + 2 * EDGE_M;
const EIGHTH_CELLS = EIGHTH * EIGHTH;
const DISC = 8;                           // the opening disc: 8 eighths, squared 64
const TILE_OFF = EDGE_M - APRON;          // the picture's tile 0 is this many tiles into the mask

let cover = null;   // the dither of each state of an eighth, EIGHTH_CELLS numbers a state (1 far); read from the file, never made here

export function veil_cover_load(bytes) {
  if (bytes.length !== COVER_BYTES) return VEIL_ERR_COVER;
  cover = bytes;
  return VEIL_OK;
}

// room_w, room_h: the most tiles the mask will hold (the walk's own size when none is given: the peek's window
// of nine places asks for more).
export function veil_new(room_w = MASK_W, room_h = MASK_H) {
  const eighths = 16 * room_w * room_h;
  return {
    width: 0, height: 0, far: new Uint8Array(room_w * room_h), grid: new Uint8Array(eighths),
    hf: new Uint8Array(eighths), hc: new Uint8Array(eighths), core: new Uint8Array(eighths),
  };
}

// A tile's four quarters as bits (nw 1, ne 2, sw 4, se 8) from its 8-neighbour far bits: a quarter is far when both sides meeting at its
// corner are, unless all four orthogonal neighbours are far.
function quarter_far(m8) {
  if ((m8 & 0x55) === 0x55) return 0;
  const north = m8 & 1;
  const east = (m8 >> 2) & 1;
  const south = (m8 >> 4) & 1;
  const west = (m8 >> 6) & 1;
  return (north & west) | ((north & east) << 1) | ((south & west) << 2) | ((south & east) << 3);
}

// One walk along a row of `count` eighths from index `start`, `step` (1 or -1) at a time: the distance (capped at 9) to the last eighth
// where src is 1, kept in distances where it is the nearer.
function row_run(src, distances, start, count, step) {
  let run = 9;
  for (let walked = 0, at = start; walked < count; walked++, at += step) {
    run = src[at] ? 0 : (run < 9 ? run + 1 : 9);
    if (run < distances[at]) distances[at] = run;
  }
}

// For each row, the distance (capped at 9) to the nearest eighth where src is 1, along the row.
function row_dist(src, distances, ew, eh) {
  for (let y = 0; y < eh; y++) {
    distances.fill(9, y * ew, (y + 1) * ew);
    row_run(src, distances, y * ew, ew, 1);
    row_run(src, distances, y * ew + ew - 1, ew, -1);
  }
}

// Whether any eighth of src within the disc of DISC eighths round (x, y) is 1, reading the row `distances`.
function disc_hit(distances, ew, eh, x, y) {
  for (let dy = -DISC; dy <= DISC; dy++) {
    const yy = y + dy;
    if (yy < 0 || yy >= eh) continue;
    const dd = distances[yy * ew + x];
    if (dd * dd + dy * dy <= DISC * DISC) return 1;
  }
  return 0;
}

// The far bit of the tile that eighth (ex, ey) lies in.
function tile_far(mask, ex, ey) {
  return mask.far[(ey >> 2) * mask.width + (ex >> 2)];
}

// The grid of the mask before the lone near tiles are looked at: an eighth is far when its tile is, or when no near core of
// the mask lies within the disc.
function grid_open(mask, ew, eh) {
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) mask.core[y * ew + x] = tile_far(mask, x, y);
  row_dist(mask.core, mask.hf, ew, eh);
  grid_core(mask, ew, eh);
  row_dist(mask.core, mask.hc, ew, eh);
  for (let y = 0; y < eh; y++) {
    for (let x = 0; x < ew; x++) mask.grid[y * ew + x] = tile_far(mask, x, y) === 1 || disc_hit(mask.hc, ew, eh, x, y) === 0 ? 1 : 0;
  }
}

// The near core: the eighths of near tiles with no far eighth within the disc (hf holds the row distances to the far ones).
function grid_core(mask, ew, eh) {
  for (let y = 0; y < eh; y++) {
    for (let x = 0; x < ew; x++) mask.core[y * ew + x] = tile_far(mask, x, y) === 0 && disc_hit(mask.hf, ew, eh, x, y) === 0 ? 1 : 0;
  }
}

// Whether all sixteen eighths of the near tile (tx, ty) came out far.
function tile_all_far(mask, ew, tx, ty) {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (mask.grid[(4 * ty + j) * ew + 4 * tx + i] === 0) return 0;
  return 1;
}

// The far bits of the tile's eight neighbours (bit `side` for the neighbour at NB_X[side], NB_Y[side]).
function tile_m8(mask, tx, ty) {
  let m8 = 0;
  for (let side = 0; side < 8; side++) {
    const x = tx + NB_X[side];
    const y = ty + NB_Y[side];
    if (x >= 0 && y >= 0 && x < mask.width && y < mask.height && mask.far[y * mask.width + x]) m8 |= 1 << side;
  }
  return m8;
}

// The eighths of the mask: 1 far. A near tile whose sixteen eighths all came out far takes its quarter look, so a lone near tile
// or a narrow lift never vanishes.
function eighth_grid(mask) {
  const ew = 4 * mask.width;
  const eh = 4 * mask.height;
  grid_open(mask, ew, eh);
  for (let ty = 0; ty < mask.height; ty++) {
    for (let tx = 0; tx < mask.width; tx++) {
      if (mask.far[ty * mask.width + tx] || tile_all_far(mask, ew, tx, ty) === 0) continue;
      const quarters = quarter_far(tile_m8(mask, tx, ty));
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) mask.grid[(4 * ty + j) * ew + 4 * tx + i] = (quarters >> ((j >> 1) * 2 + (i >> 1))) & 1;
    }
  }
}

// Sets the mask from far (width x height tiles, 1 under the veil); nothing is redone while the bits stand. Returns 1 when the mask changed.
export function veil_make(mask, far, width, height) {
  if (mask.width === width && mask.height === height) {
    let same = 1;
    for (let i = 0; i < width * height; i++) if (mask.far[i] !== far[i]) { same = 0; break; }
    if (same) return 0;
  }
  mask.width = width;
  mask.height = height;
  mask.far.set(far.subarray(0, width * height));
  eighth_grid(mask);
  return 1;
}

// The far bit of eighth (x, y) of the grid; past the mask's side it reads as the nearest one.
function grid_at(mask, x, y) {
  const ew = 4 * mask.width;
  const eh = 4 * mask.height;
  return mask.grid[Math.min(eh - 1, Math.max(0, y)) * ew + Math.min(ew - 1, Math.max(0, x))];
}

// The far state of eighth (ex, ey) (bit 8) and its 8 neighbours (bits 0 to 7): 0 all near, 511 all far.
function mask_at(mask, ex, ey) {
  let state = grid_at(mask, ex, ey) ? 256 : 0;
  for (let side = 0; side < 8; side++) if (grid_at(mask, ex + NB_X[side], ey + NB_Y[side])) state |= 1 << side;
  return state;
}

// Is the pixel (px, py), inside the eighth `drawn`, under the veil: its eighth is all far, or the cover table says so.
function pixel_far(drawn, px, py) {
  return drawn.mv === 511 || cover[drawn.mv * EIGHTH_CELLS + (py - drawn.ey * EIGHTH) * EIGHTH + (px - drawn.ex * EIGHTH)] !== 0;
}

// One eighth of the view's picture (the box drawn.x0..drawn.x1 by drawn.y0..drawn.y1, in picture pixels) under state
// drawn.mv: a pixel the cover says is far takes dark[colour] (or the night colour on a quarter of the matrix when dots is 1); the others,
// and a pixel of nothing, take the day's table lut when there is one. The view holds the ground's own colours until here.
function eighth_apply(look, drawn) {
  const { view, lut, dark, dots } = look;
  for (let py = drawn.y0; py < drawn.y1; py++) {
    for (let px = drawn.x0; px < drawn.x1; px++) {
      const at = (py - look.cam_y) * VIEW_W + (px - look.cam_x);
      const colour = view[at];
      if (colour === 0 || !pixel_far(drawn, px, py)) {
        if (lut) view[at] = lut[colour];
        continue;
      }
      view[at] = dots === 1 && BAYER4[(py & 3) * 4 + (px & 3)] < 4 ? COLOUR_NIGHT : dark[colour];
    }
  }
}

// Does the storm band's soft edge take pixel (px, py): the band's wobble of this row (look.wob) decides, from the side the band comes from.
function pixel_storm(look, px, py) {
  const wl = look.wl;
  if (wl.band === 0) return 0;
  const sx = px - look.cam_x;
  return band_hit(wl.dark_left !== 0 ? sx : VIEW_W - 1 - sx, look.wob, wl.dark_w, py, px) ? 1 : 0;
}

// The colour pixel (px, py) of `colour` takes under the weather's soft edges and the veil (render/weather.mjs): a pixel the fog's edge
// takes is the fog table's colour and nothing else; one the storm band's edge takes is the storm table's colour and, under the veil, the
// step over it (the dusk keeps its flat step: the reference's L === DUSK is the clock's level). The others as eighth_apply.
function pixel_wx(look, drawn, px, py, colour) {
  const wl = look.wl;
  if (wl.fog_on !== 0 && fog_hit(wl, px, py)) return wl.fog[colour];
  const storm = pixel_storm(look, px, py);
  if (!pixel_far(drawn, px, py)) return storm ? wl.storm[colour] : look.lut ? look.lut[colour] : colour;
  if (look.dots === 0) return look.dark[colour];
  if (BAYER4[(py & 3) * 4 + (px & 3)] < 4) return COLOUR_NIGHT;
  return storm ? wl.veil_storm[colour] : look.dark[colour];
}

// The same with the weather's soft edges, per pixel.
function eighth_apply_wx(look, drawn) {
  const { view, wl } = look;
  for (let py = drawn.y0; py < drawn.y1; py++) {
    look.wob = wl.band !== 0 ? storm_wobble(py + wl.band_y, wl.band_seed) : 0;
    for (let px = drawn.x0; px < drawn.x1; px++) {
      const at = (py - look.cam_y) * VIEW_W + (px - look.cam_x);
      if (view[at] !== 0) view[at] = pixel_wx(look, drawn, px, py, view[at]);
    }
  }
}

// The eighth being drawn: its place in the grid, its far state, and its box in picture pixels cut to the view.
const eighth = { ex: 0, ey: 0, mv: 0, x0: 0, y0: 0, x1: 0, y1: 0 };

// Applies the veil and the day's light to the view (VIEW_W x VIEW_H palette numbers) which holds the ground as render/ground.mjs drew it,
// showing the picture from the port's corner; `world` holds pic_w, pic_h, the picture's size in pixels (the ground past it is left as it
// is); `tint` = { lut, dark, dots }: lut: the day's table for the ground (null by day); dark: the table a far pixel takes (the tile set's
// "dark" by day, the step over the night's or dusk's table at those hours); dots: 1 for the night colour on a quarter of the matrix (by
// day and at night), 0 for a flat step (dusk). `read` = { at_x, at_y, wl }: a picture of the place next door (the edge peek) is read from
// the same mask, its tile 0 lying at_x, at_y tiles from the place's own (0, 0 for the place itself); wl: the weather's record when it
// softens the veil's edges, else null.
export function veil_apply(port, world, mask, tint, read) {
  const { pixels: view, x: cam_x, y: cam_y } = port;
  const { lut, dark, dots } = tint;
  const { at_x, at_y, wl } = read;
  const pic_w = world.pic_w;
  const pic_h = world.pic_h;
  const ew = pic_w / EIGHTH;
  const eh = pic_h / EIGHTH;
  const ex0 = Math.max(0, Math.floor(cam_x / EIGHTH));
  const ex1 = Math.min(ew - 1, Math.floor((cam_x + VIEW_W - 1) / EIGHTH));
  const ey0 = Math.max(0, Math.floor(cam_y / EIGHTH));
  const ey1 = Math.min(eh - 1, Math.floor((cam_y + VIEW_H - 1) / EIGHTH));
  const look = { view, cam_x, cam_y, lut, dark, dots, wl, wob: 0 };
  for (let ey = ey0; ey <= ey1; ey++) {
    for (let ex = ex0; ex <= ex1; ex++) {
      eighth.mv = mask_at(mask, ex + 4 * (TILE_OFF + at_x), ey + 4 * (TILE_OFF + at_y));
      if (eighth.mv === 0 && lut === null && wl === null) continue;
      eighth.ex = ex;
      eighth.ey = ey;
      eighth.x0 = Math.max(ex * EIGHTH, cam_x);
      eighth.y0 = Math.max(ey * EIGHTH, cam_y);
      eighth.x1 = Math.min(ex * EIGHTH + EIGHTH, cam_x + VIEW_W);
      eighth.y1 = Math.min(ey * EIGHTH + EIGHTH, cam_y + VIEW_H);
      if (wl !== null) eighth_apply_wx(look, eighth);
      else eighth_apply(look, eighth);
    }
  }
}

// The colour that `colour` (a palette number, not 0) takes lying on pixel (px, py) of the picture where the ground would: the very reading
// veil_apply makes of the ground there, with the same tables in the same order (the clock's, the storm's, the fog's, the veil's). For what
// is drawn over the ground and must be lit as it is (the Wickle's grass clump). `look` is the ground's tint as render/world-ground.mjs
// ground_tint gives it, with the weather's soft edges (look.wl, or null) and the camera's left edge (look.cam_x); mask as in veil_apply.
export function veil_pixel(mask, look, px, py, colour) {
  const ex = Math.floor(px / EIGHTH), ey = Math.floor(py / EIGHTH);
  const here = { ex, ey, mv: mask_at(mask, ex + 4 * TILE_OFF, ey + 4 * TILE_OFF) };
  if (look.wl !== null) {
    look.wob = look.wl.band !== 0 ? storm_wobble(py, look.wl.band_seed) : 0;
    return pixel_wx(look, here, px, py, colour);
  }
  if (!pixel_far(here, px, py)) return look.lut ? look.lut[colour] : colour;
  return look.dots === 1 && BAYER4[(py & 3) * 4 + (px & 3)] < 4 ? COLOUR_NIGHT : look.dark[colour];
}

// Whether pixel (pixel_x, pixel_y) of a picture drawn tile_size px a tile (tile_size a multiple of 4), whose
// corner is the mask's tile (0, 0), lies under the veil: the walk's eighths read at the size shown (the reference's applyLight on a small
// picture: an eighth is tile_size / 4 px and each of its pixels reads the cover table at the same share of the eighth).
export function veil_far_small(mask, tile_size, pixel_x, pixel_y) {
  const eb = tile_size >> 2;
  const ex = Math.floor(pixel_x / eb);
  const ey = Math.floor(pixel_y / eb);
  const mv = mask_at(mask, ex, ey);
  if (mv === 0) return 0;
  if (mv === 511) return 1;
  const k = Math.floor((pixel_y - ey * eb) * EIGHTH / eb) * EIGHTH + Math.floor((pixel_x - ex * eb) * EIGHTH / eb);
  return cover[mv * EIGHTH_CELLS + k];
}

// Whether the tile (cx, cy) of the picture (the apron's tile 0 included) is under the veil: what stands on it is not drawn.
export function veil_hidden(mask, cx, cy) {
  const x = cx + TILE_OFF;
  const y = cy + TILE_OFF;   // (for a place next door, cx and cy are in the place's own picture tiles, the neighbour's offset added)
  if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) return 1;
  return mask.far[y * mask.width + x];
}

// ---------- what is in sight: the veil, the lamp at night and the weather's reach (asked by the world's picture and the tags) ----------
// What the explorer sees of a tile (picture tile coordinates): not under the veil and, at night, within the lamp (sight_d2).
export function tile_seen(sc, tx, ty) {
  if (veil_hidden(sc.veil, tx, ty)) return 0;
  return lamp_sees(sc, tx, ty);
}

// The lamp alone, without the veil: by day every tile, at night the sight's tiles round the pawn (state/night.mjs sight_d2).
function lamp_sees(sc, tx, ty) {
  if (sc.light.lamp === 0 || sc.wl.d2 === 0) return 1;   // (d2 0: a night picture drawn at dusk or dawn)
  const dx = tx - (sc.game.x + APRON);
  const dy = ty - (sc.game.y + APRON);
  return dx * dx + dy * dy <= sc.wl.d2 ? 1 : 0;
}

// What stands on a tile to act on (a find, a Loika, a pod, fruit) is drawn only within the sight, the fog's four tiles too (the
// veil and the lamp as tile_seen).
export function find_seen(sc, tx, ty) {
  return tile_seen(sc, tx, ty) === 1 && wl_sees(sc.wl, tx, ty) === 1 ? 1 : 0;
}

// Fruit he put down is drawn under the veil too, as far as the lamp and the fog's sight reach (the reference's `f.put && inS`).
export function put_seen(sc, tx, ty) {
  return lamp_sees(sc, tx, ty) === 1 && wl_sees(sc.wl, tx, ty) === 1 ? 1 : 0;
}

// A wild creature is in the picture when the lamp reaches it (by day always: it shows under the veil too, as the page draws it). It
// follows the picture being drawn, not the clock: outside a fog bank, a picture drawn without the lamp has no limit, so while the day
// changes over the animals fade with their ground by the matrix, as everything else does.
export function creature_seen(sc, x, y) {
  if (sc.wl.d2 === 0 || (sc.wl.fog_on === 0 && sc.light.lamp === 0)) return 1;
  const dx = x - sc.game.x;
  const dy = y - sc.game.y;
  return dx * dx + dy * dy <= sc.wl.d2 ? 1 : 0;
}
