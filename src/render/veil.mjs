// The survey veil on the ground, as the reference draws it (render/edge.mjs and places/src/ground.mjs applyLight, at clear light): a soft
// mask over the place and EDGE_M tiles round it, opened in eighths of a tile by a disc of two tiles (cut only, so the edge rounds and never
// shows more than the rule), then dithered per pixel on the 4 x 4 ordered matrix: where the mask says far a pixel takes the "dark" light
// table, or the night colour on a quarter of the matrix. Whole numbers only. Writes palette numbers into the view picture; no LVGL call.
// The dither of an eighth is a table read from the light's pack (baked/pack/light.pack; render/veil-cover.mjs makes it for the baker).
import { VIEW_W, VIEW_H, APRON, EDGE_M, BAYER4, COLOUR_NIGHT, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { EIGHTH, COVER_BYTES, NB_X, NB_Y } from './veil-cover.mjs';
import { storm_wobble, band_hit, fog_hit } from './weather.mjs';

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

// room_w, room_h: the most tiles the mask will hold (the walk's own size when none is given: the peek's window of nine places
// asks for more).
export function veil_new(room_w = MASK_W, room_h = MASK_H) {
  const eighths = 16 * room_w * room_h;
  return {
    w: 0, h: 0, far: new Uint8Array(room_w * room_h), grid: new Uint8Array(eighths),
    hf: new Uint8Array(eighths), hc: new Uint8Array(eighths), core: new Uint8Array(eighths),
  };
}

// A tile's four quarters as bits (nw 1, ne 2, sw 4, se 8) from its 8-neighbour far bits: a quarter is far when both sides meeting at its
// corner are, unless all four orthogonal neighbours are far.
function quarter_far(m8) {
  if ((m8 & 0x55) === 0x55) return 0;
  const n = m8 & 1;
  const e = (m8 >> 2) & 1;
  const s = (m8 >> 4) & 1;
  const w = (m8 >> 6) & 1;
  return (n & w) | ((n & e) << 1) | ((s & w) << 2) | ((s & e) << 3);
}

// For each row, the distance (capped at 9) to the nearest eighth where src is 1, along the row.
function row_dist(src, d, ew, eh) {
  for (let y = 0; y < eh; y++) {
    let run = 9;
    for (let x = 0; x < ew; x++) {
      run = src[y * ew + x] ? 0 : (run < 9 ? run + 1 : 9);
      d[y * ew + x] = run;
    }
    run = 9;
    for (let x = ew - 1; x >= 0; x--) {
      run = src[y * ew + x] ? 0 : (run < 9 ? run + 1 : 9);
      if (run < d[y * ew + x]) d[y * ew + x] = run;
    }
  }
}

// Whether any eighth of src within the disc of DISC eighths round (x, y) is 1, reading the row distances d.
function disc_hit(d, ew, eh, x, y) {
  for (let dy = -DISC; dy <= DISC; dy++) {
    const yy = y + dy;
    if (yy < 0 || yy >= eh) continue;
    const dd = d[yy * ew + x];
    if (dd * dd + dy * dy <= DISC * DISC) return 1;
  }
  return 0;
}

// The far bit of the tile that eighth (ex, ey) lies in.
function tile_far(m, ex, ey) {
  return m.far[(ey >> 2) * m.w + (ex >> 2)];
}

// The grid of the mask before the lone near tiles are looked at: an eighth is far when its tile is, or when no near core of the mask lies
// within the disc.
function grid_open(m, ew, eh) {
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) m.core[y * ew + x] = tile_far(m, x, y);
  row_dist(m.core, m.hf, ew, eh);
  grid_core(m, ew, eh);
  row_dist(m.core, m.hc, ew, eh);
  for (let y = 0; y < eh; y++) {
    for (let x = 0; x < ew; x++) m.grid[y * ew + x] = tile_far(m, x, y) === 1 || disc_hit(m.hc, ew, eh, x, y) === 0 ? 1 : 0;
  }
}

// The near core: the eighths of near tiles with no far eighth within the disc (hf holds the row distances to the far ones).
function grid_core(m, ew, eh) {
  for (let y = 0; y < eh; y++) {
    for (let x = 0; x < ew; x++) m.core[y * ew + x] = tile_far(m, x, y) === 0 && disc_hit(m.hf, ew, eh, x, y) === 0 ? 1 : 0;
  }
}

// Whether all sixteen eighths of the near tile (tx, ty) came out far.
function tile_all_far(m, ew, tx, ty) {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (m.grid[(4 * ty + j) * ew + 4 * tx + i] === 0) return 0;
  return 1;
}

// The far bits of the tile's eight neighbours (bit b for the neighbour at NB_X[b], NB_Y[b]).
function tile_m8(m, tx, ty) {
  let m8 = 0;
  for (let b = 0; b < 8; b++) {
    const x = tx + NB_X[b];
    const y = ty + NB_Y[b];
    if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.far[y * m.w + x]) m8 |= 1 << b;
  }
  return m8;
}

// The eighths of the mask: 1 far. A near tile whose sixteen eighths all came out far takes its quarter look, so a lone near tile or a
// narrow lift never vanishes.
function eighth_grid(m) {
  const ew = 4 * m.w;
  const eh = 4 * m.h;
  grid_open(m, ew, eh);
  for (let ty = 0; ty < m.h; ty++) {
    for (let tx = 0; tx < m.w; tx++) {
      if (m.far[ty * m.w + tx] || tile_all_far(m, ew, tx, ty) === 0) continue;
      const q = quarter_far(tile_m8(m, tx, ty));
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) m.grid[(4 * ty + j) * ew + 4 * tx + i] = (q >> ((j >> 1) * 2 + (i >> 1))) & 1;
    }
  }
}

// Sets the mask from far (w x h tiles, 1 under the veil); nothing is redone while the bits stand. Returns 1 when the mask changed.
export function veil_make(m, far, w, h) {
  if (m.w === w && m.h === h) {
    let same = 1;
    for (let i = 0; i < w * h; i++) if (m.far[i] !== far[i]) { same = 0; break; }
    if (same) return 0;
  }
  m.w = w;
  m.h = h;
  m.far.set(far.subarray(0, w * h));
  eighth_grid(m);
  return 1;
}

// The far bit of eighth (x, y) of the grid; past the mask's side it reads as the nearest one.
function grid_at(m, x, y) {
  const ew = 4 * m.w;
  const eh = 4 * m.h;
  return m.grid[Math.min(eh - 1, Math.max(0, y)) * ew + Math.min(ew - 1, Math.max(0, x))];
}

// The far state of eighth (ex, ey) (bit 8) and its 8 neighbours (bits 0 to 7): 0 all near, 511 all far.
function mask_at(m, ex, ey) {
  let v = grid_at(m, ex, ey) ? 256 : 0;
  for (let b = 0; b < 8; b++) if (grid_at(m, ex + NB_X[b], ey + NB_Y[b])) v |= 1 << b;
  return v;
}

// Is the pixel (px, py), inside the eighth e, under the veil: its eighth is all far, or the cover table says so.
function pixel_far(e, px, py) {
  return e.mv === 511 || cover[e.mv * EIGHTH_CELLS + (py - e.ey * EIGHTH) * EIGHTH + (px - e.ex * EIGHTH)] !== 0;
}

// One eighth of the view's picture (the box e.x0..e.x1 by e.y0..e.y1, in picture pixels) under state e.mv: a pixel the cover says is far
// takes dark[c] (or the night colour on a quarter of the matrix when dots is 1); the others, and a pixel of nothing, take the day's table
// lut when there is one. The view holds the ground's own colours until here.
function eighth_apply(look, e) {
  const { view, lut, dark, dots } = look;
  for (let py = e.y0; py < e.y1; py++) {
    for (let px = e.x0; px < e.x1; px++) {
      const o = (py - look.cam_y) * VIEW_W + (px - look.cam_x);
      const c = view[o];
      if (c === 0 || !pixel_far(e, px, py)) {
        if (lut) view[o] = lut[c];
        continue;
      }
      view[o] = dots === 1 && BAYER4[(py & 3) * 4 + (px & 3)] < 4 ? COLOUR_NIGHT : dark[c];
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

// The colour pixel (px, py) of colour c takes under the weather's soft edges and the veil (render/weather.mjs): a pixel the fog's edge
// takes is the fog table's colour and nothing else; one the storm band's edge takes is the storm table's colour and, under the veil, the
// step over it (the dusk keeps its flat step: the reference's L === DUSK is the clock's level). The others as eighth_apply.
function pixel_wx(look, e, px, py, c) {
  const wl = look.wl;
  if (wl.fog_on !== 0 && fog_hit(wl, px, py)) return wl.fog[c];
  const storm = pixel_storm(look, px, py);
  if (!pixel_far(e, px, py)) return storm ? wl.storm[c] : look.lut ? look.lut[c] : c;
  if (look.dots === 0) return look.dark[c];
  if (BAYER4[(py & 3) * 4 + (px & 3)] < 4) return COLOUR_NIGHT;
  return storm ? wl.veil_storm[c] : look.dark[c];
}

// The same with the weather's soft edges, per pixel.
function eighth_apply_wx(look, e) {
  const { view, wl } = look;
  for (let py = e.y0; py < e.y1; py++) {
    look.wob = wl.band !== 0 ? storm_wobble(py, wl.band_seed) : 0;
    for (let px = e.x0; px < e.x1; px++) {
      const o = (py - look.cam_y) * VIEW_W + (px - look.cam_x);
      if (view[o] !== 0) view[o] = pixel_wx(look, e, px, py, view[o]);
    }
  }
}

// The eighth being drawn: its place in the grid, its far state, and its box in picture pixels cut to the view.
const eighth = { ex: 0, ey: 0, mv: 0, x0: 0, y0: 0, x1: 0, y1: 0 };

// Applies the veil and the day's light to the view (VIEW_W x VIEW_H palette numbers) which holds the ground as render/ground.mjs drew it,
// showing the picture from (cam_x, cam_y); pic_w, pic_h the picture's size in pixels (the ground past it is left as it is); lut: the day's
// table for the ground (null by day); dark: the table a far pixel takes (the tile set's "dark" by day, the step over the night's or dusk's
// table at those hours); dots: 1 for the night colour on a quarter of the matrix (by day and at night), 0 for a flat step (dusk).
// A picture of the place next door (the edge peek) is read from the same mask, its tile 0 lying at_x, at_y tiles from the place's own.
export function veil_apply(view, cam_x, cam_y, pic_w, pic_h, m, lut, dark, dots, at_x = 0, at_y = 0, wl = null) {
  const ew = pic_w / EIGHTH;
  const eh = pic_h / EIGHTH;
  const ex0 = Math.max(0, Math.floor(cam_x / EIGHTH));
  const ex1 = Math.min(ew - 1, Math.floor((cam_x + VIEW_W - 1) / EIGHTH));
  const ey0 = Math.max(0, Math.floor(cam_y / EIGHTH));
  const ey1 = Math.min(eh - 1, Math.floor((cam_y + VIEW_H - 1) / EIGHTH));
  const look = { view, cam_x, cam_y, lut, dark, dots, wl, wob: 0 };
  for (let ey = ey0; ey <= ey1; ey++) {
    for (let ex = ex0; ex <= ex1; ex++) {
      eighth.mv = mask_at(m, ex + 4 * (TILE_OFF + at_x), ey + 4 * (TILE_OFF + at_y));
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

// Whether pixel (u, v) of a picture drawn t px a tile (t a multiple of 4), whose corner is the mask's tile (0, 0), lies under the veil: the
// walk's eighths read at the size shown (the reference's applyLight on a small picture: an eighth is t / 4 px and each of its pixels reads
// the cover table at the same share of the eighth).
export function veil_far_small(m, t, u, v) {
  const eb = t >> 2;
  const ex = Math.floor(u / eb);
  const ey = Math.floor(v / eb);
  const mv = mask_at(m, ex, ey);
  if (mv === 0) return 0;
  if (mv === 511) return 1;
  const k = Math.floor((v - ey * eb) * EIGHTH / eb) * EIGHTH + Math.floor((u - ex * eb) * EIGHTH / eb);
  return cover[mv * EIGHTH_CELLS + k];
}

// Whether the tile (cx, cy) of the picture (the apron's tile 0 included) is under the veil: what stands on it is not drawn.
export function veil_hidden(m, cx, cy) {
  const x = cx + TILE_OFF;
  const y = cy + TILE_OFF;   // (for a place next door, cx and cy are in the place's own picture tiles, the neighbour's offset added)
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return 1;
  return m.far[y * m.w + x];
}
