// The survey veil on the ground picture, as the reference draws it (render/edge.mjs and places/src/ground.mjs applyLight, at clear light): a soft mask over the place and EDGE_M tiles round it,
// opened in eighths of a tile by a disc of two tiles (cut only, so the edge rounds and never shows more than the rule), then dithered per pixel on the 4 x 4 ordered matrix: where the mask says far a pixel
// takes the "dark" light table, or the night colour on a quarter of the matrix. Whole numbers only. Writes palette numbers into the view picture; no LVGL call.
import { VIEW_W, VIEW_H, TILE, APRON, EDGE_M, BAYER4, COLOUR_NIGHT, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';

const MASK_W = PLACE_MAX_W + 2 * EDGE_M;
const MASK_H = PLACE_MAX_H + 2 * EDGE_M;
const EIGHTH = TILE >> 2;                 // 12 px
const DISC = 8;                           // the opening disc: 8 eighths, squared 64
const NB_X = [0, 1, 1, 1, 0, -1, -1, -1];   // N, NE, E, SE, S, SW, W, NW
const NB_Y = [-1, -1, 0, 1, 1, 1, 0, -1];
const TILE_OFF = EDGE_M - APRON;          // the picture's tile 0 is this many tiles into the mask

export function veil_new() {
  const eighths = 16 * MASK_W * MASK_H;
  return {
    w: 0, h: 0, far: new Uint8Array(MASK_W * MASK_H), grid: new Uint8Array(eighths),
    hf: new Uint8Array(eighths), hc: new Uint8Array(eighths), core: new Uint8Array(eighths),
  };
}

// A tile's four quarters as bits (nw 1, ne 2, sw 4, se 8) from its 8-neighbour far bits: a quarter is far when both sides meeting at its corner are, unless all four orthogonal neighbours are far.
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

// The eighths of the mask: 1 far. A near tile whose sixteen eighths all came out far takes its quarter look, so a lone near tile or a narrow lift never vanishes.
function eighth_grid(m) {
  const w = m.w;
  const h = m.h;
  const ew = 4 * w;
  const eh = 4 * h;
  const tile_far = (ex, ey) => m.far[(ey >> 2) * w + (ex >> 2)];
  const src = m.core;
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) src[y * ew + x] = tile_far(x, y);
  row_dist(src, m.hf, ew, eh);
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) m.core[y * ew + x] = tile_far(x, y) === 0 && disc_hit(m.hf, ew, eh, x, y) === 0 ? 1 : 0;
  row_dist(m.core, m.hc, ew, eh);
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) m.grid[y * ew + x] = tile_far(x, y) === 1 || disc_hit(m.hc, ew, eh, x, y) === 0 ? 1 : 0;
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (m.far[ty * w + tx]) continue;
      let any = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (m.grid[(4 * ty + j) * ew + 4 * tx + i] === 0) any = 1;
      if (any) continue;
      let m8 = 0;
      for (let b = 0; b < 8; b++) {
        const x = tx + NB_X[b];
        const y = ty + NB_Y[b];
        if (x >= 0 && y >= 0 && x < w && y < h && m.far[y * w + x]) m8 |= 1 << b;
      }
      const q = quarter_far(m8);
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

// The far state of eighth (ex, ey) (bit 8) and its 8 neighbours (bits 0 to 7): 0 all near, 511 all far. Past the mask's side an eighth reads as the nearest one.
function mask_at(m, ex, ey) {
  const ew = 4 * m.w;
  const eh = 4 * m.h;
  const at = (x, y) => m.grid[Math.min(eh - 1, Math.max(0, y)) * ew + Math.min(ew - 1, Math.max(0, x))];
  let v = at(ex, ey) ? 256 : 0;
  for (let b = 0; b < 8; b++) if (at(ex + NB_X[b], ey + NB_Y[b])) v |= 1 << b;
  return v;
}

// The dither of one eighth from its 9-bit far state: 12 x 12 numbers, 1 far. A pixel samples a 5 x 5 grid (6 px either way, 3 apart) and is far when 32 * c > (2 * bayer + 1) * 25 (c = samples on far eighths).
const cover_cache = new Array(512).fill(null);
function cover_e(m9e) {
  let f = cover_cache[m9e];
  if (f !== null) return f;
  f = new Uint8Array(EIGHTH * EIGHTH);
  const far_of = (dx, dy) => {
    if (dx === 0 && dy === 0) return (m9e >> 8) & 1;
    for (let b = 0; b < 8; b++) if (NB_X[b] === dx && NB_Y[b] === dy) return (m9e >> b) & 1;
    return 0;
  };
  for (let y = 0; y < EIGHTH; y++) {
    for (let x = 0; x < EIGHTH; x++) {
      let c = 0;
      for (let oy = -6; oy <= 6; oy += 3) for (let ox = -6; ox <= 6; ox += 3) c += far_of(Math.floor((x + ox + EIGHTH) / EIGHTH) - 1, Math.floor((y + oy + EIGHTH) / EIGHTH) - 1);
      f[y * EIGHTH + x] = 32 * c > (2 * BAYER4[(y & 3) * 4 + (x & 3)] + 1) * 25 ? 1 : 0;
    }
  }
  cover_cache[m9e] = f;
  return f;
}

// Applies the veil to the view (VIEW_W x VIEW_H palette numbers) showing the picture from (cam_x, cam_y); pic_w, pic_h the picture's size in pixels; picture: the ground as it was made (the veil reads
// the colour before the day's light table); dark: the table a far pixel takes (the tile set's "dark" by day, the step over the night's or dusk's table at those hours); dots: 1 for the night
// colour on a quarter of the matrix (by day and at night), 0 for a flat step (dusk).
export function veil_apply(view, cam_x, cam_y, pic_w, pic_h, m, picture, dark, dots) {
  const ew = pic_w / EIGHTH;
  const eh = pic_h / EIGHTH;
  const ex0 = Math.max(0, Math.floor(cam_x / EIGHTH));
  const ex1 = Math.min(ew - 1, Math.floor((cam_x + VIEW_W - 1) / EIGHTH));
  const ey0 = Math.max(0, Math.floor(cam_y / EIGHTH));
  const ey1 = Math.min(eh - 1, Math.floor((cam_y + VIEW_H - 1) / EIGHTH));
  for (let ey = ey0; ey <= ey1; ey++) {
    for (let ex = ex0; ex <= ex1; ex++) {
      const mv = mask_at(m, ex + 4 * TILE_OFF, ey + 4 * TILE_OFF);
      if (mv === 0) continue;
      const cover = mv === 511 ? null : cover_e(mv);
      const px0 = Math.max(ex * EIGHTH, cam_x);
      const px1 = Math.min(ex * EIGHTH + EIGHTH, cam_x + VIEW_W);
      const py0 = Math.max(ey * EIGHTH, cam_y);
      const py1 = Math.min(ey * EIGHTH + EIGHTH, cam_y + VIEW_H);
      for (let py = py0; py < py1; py++) {
        for (let px = px0; px < px1; px++) {
          const o = (py - cam_y) * VIEW_W + (px - cam_x);
          const c = picture[py * pic_w + px];
          if (c === 0) continue;
          if (cover !== null && cover[(py - ey * EIGHTH) * EIGHTH + (px - ex * EIGHTH)] === 0) continue;
          view[o] = dots === 1 && BAYER4[(py & 3) * 4 + (px & 3)] < 4 ? COLOUR_NIGHT : dark[c];
        }
      }
    }
  }
}

// Whether the tile (cx, cy) of the picture (the apron's tile 0 included) is under the veil: what stands on it is not drawn.
export function veil_hidden(m, cx, cy) {
  const x = cx + TILE_OFF;
  const y = cy + TILE_OFF;
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return 1;
  return m.far[y * m.w + x];
}
