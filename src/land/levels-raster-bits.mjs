// The raster's opening and closing on bit rows (gen7/levels.mjs:211-292 and :387-419). 32 tiles to a word. A tile x of a row is bit P + x
// of its words;
// the P bits before it and the bits after it (to the end of the last word) hold the row's first and last tile (the raster's rim read as
// itself);
// the rows above and below are the first and last row repeated PV times. A window of n tiles along a row is the AND (erosion) or OR
// (dilation) of the
// row shifted by 0 .. n - 1, along a column of the same rows 0 .. n - 1 apart.
// The element is a w x h rectangle, anchored at its top-left. The reference holds it as two rectangles that are the same one twice, and
// meets their
// results by AND (an erosion) or OR (a dilation): a result met with itself is itself, so the port does one rectangle.
// Every function works on the arrays of the scratch record S that raster_new (levels-raster.mjs) made; the sizes the caller gives never
// exceed it.

const OC_REACH = 16;
const BOX = 16;

// The element of a minimum feature w x h tiles.
export function raster_elem(E, w, h) {
  E.w = w;
  E.h = h;
}

// The bit rows of a raster: a tile whose value is `want` sets its bit. b gets H * WW words.
export function bits_pack(b, r, W, H, P, WW, want) {
  b.fill(0, 0, H * WW);
  for (let y = 0; y < H; y++) {
    const row = y * WW;
    const src = y * W;
    for (let x = 0; x < W; x++) {
      if (r[src + x] !== want) continue;
      const j = P + x;
      b[row + (j >> 5)] |= 1 << (j & 31);
    }
  }
}

export function bits_unpack(out, b, W, H, P, WW) {
  for (let y = 0; y < H; y++) {
    const row = y * WW;
    const dst = y * W;
    for (let x = 0; x < W; x++) {
      const j = P + x;
      out[dst + x] = (b[row + (j >> 5)] >>> (j & 31)) & 1;
    }
  }
}

function bit_at(b, row, j) {
  return (b[row + (j >> 5)] >>> (j & 31)) & 1;
}

// The bits before and after each row are its first and last tile again.
export function bits_repad(b, W, H, P, WW) {
  const lowMask = P >= 32 ? -1 : (1 << P) - 1;
  const e = P + W;
  const ew = e >> 5;
  const hi = -1 << (e & 31);
  for (let y = 0; y < H; y++) {
    const row = y * WW;
    const l = bit_at(b, row, P);
    const rr = bit_at(b, row, e - 1);
    b[row] = l ? b[row] | lowMask : b[row] & ~lowMask;
    b[row + ew] = rr ? b[row + ew] | hi : b[row + ew] & ~hi;
    for (let i = ew + 1; i < WW; i++) b[row + i] = rr ? -1 : 0;
  }
}

// The word i of a row moved s bits toward the row's start (not flipped) or end (flipped), the neighbour word's bits shifted in.
function shifted(b, src, i, WW, s, flip) {
  if (s === 0) return b[src + i];
  if (!flip) return (b[src + i] >>> s) | (i + 1 < WW ? b[src + i + 1] << (32 - s) : 0);
  return (b[src + i] << s) | (i > 0 ? b[src + i - 1] >>> (32 - s) : 0);
}

function stage_rows(V, b, H, WW, PV, w, all, flip) {
  for (let y = 0; y < H; y++) {
    const src = y * WW;
    const dst = (y + PV) * WW;
    for (let i = 0; i < WW; i++) {
      let acc = all ? -1 : 0;
      for (let k = 0; k < w; k++) {
        const v = shifted(b, src, i, WW, k, flip);
        if (all) acc &= v;
        else acc |= v;
      }
      V[dst + i] = acc;
    }
  }
}

// The rows above and below repeat the first and last row of the result.
function stage_pad(V, H, WW, PV) {
  for (let k = 0; k < PV; k++) {
    for (let i = 0; i < WW; i++) {
      V[k * WW + i] = V[PV * WW + i];
      V[(PV + H + k) * WW + i] = V[(PV + H - 1) * WW + i];
    }
  }
}

function stage_cols(out, V, H, WW, PV, h, all, flip) {
  for (let y = 0; y < H; y++) {
    const dst = y * WW;
    for (let i = 0; i < WW; i++) {
      let acc = all ? -1 : 0;
      for (let k = 0; k < h; k++) {
        const v = V[(flip ? y + PV - k : y + PV + k) * WW + i];
        if (all) acc &= v;
        else acc |= v;
      }
      out[dst + i] = acc;
    }
  }
}

// One erosion (all) or dilation of the element, from rows whose pads are made: out gets the result, whose pads are not made.
export function bits_stage(S, out, b, W, H, E, P, PV, WW, all, flip) {
  stage_rows(S.bv, b, H, WW, PV, E.w, all, flip);
  stage_pad(S.bv, H, WW, PV);
  stage_cols(out, S.bv, H, WW, PV, E.h, all, flip);
}

// The opening of the bit rows a, in place: an erosion then a dilation (the second turned over).
function bits_open(S, a, W, H, E, P, PV, WW) {
  const t = S.bt;
  bits_repad(a, W, H, P, WW);
  bits_stage(S, t, a, W, H, E, P, PV, WW, true, false);
  bits_repad(t, W, H, P, WW);
  bits_stage(S, a, t, W, H, E, P, PV, WW, false, true);
}

function relock_bits(a, n, one, zero) {
  for (let i = 0; i < n; i++) a[i] = (a[i] | one[i]) & ~zero[i];
}

function complement(b, n) {
  for (let i = 0; i < n; i++) b[i] = ~b[i];
}

// The opening then the closing of a raster, relocked after each (the closing is the opening of the raster turned over, turned back): out
// gets the result.
// lk: the held tiles (1 = raised, 2 = low) or null. Returns 0 when the element is wider than 31 tiles (the reference throws), else 1.
export function raster_open_close(S, out, r, W, H, E, lk) {
  const P = E.w;
  const PV = E.h;
  if (P > 31) return 0;
  const WW = (W + 2 * P + 31) >> 5;
  const n = H * WW;
  const b = S.ba;
  if (lk) {
    bits_pack(S.bone, lk, W, H, P, WW, 1);
    bits_pack(S.bzero, lk, W, H, P, WW, 2);
  }
  bits_pack(b, r, W, H, P, WW, 1);
  bits_open(S, b, W, H, E, P, PV, WW);
  if (lk) relock_bits(b, n, S.bone, S.bzero);
  complement(b, n);
  bits_open(S, b, W, H, E, P, PV, WW);
  complement(b, n);
  if (lk) relock_bits(b, n, S.bone, S.bzero);
  bits_unpack(out, b, W, H, P, WW);
  return 1;
}

// ---- the opening and closing of the tiles near a change ----

function box_grow(bx, k, x, y) {
  if (x < bx[k]) bx[k] = x;
  if (x > bx[k + 2]) bx[k + 2] = x;
  if (y < bx[k + 1]) bx[k + 1] = y;
  if (y > bx[k + 3]) bx[k + 3] = y;
}

// The changed tiles are grouped into boxes, one per 16 x 16 block of tiles in the order the blocks are first
// met; returns the number of boxes.
function boxes_of(S, r, prev, W, H) {
  const bw = Math.ceil(W / BOX);
  const bmap = S.bmap;
  bmap.fill(-1, 0, bw * Math.ceil(H / BOX));
  let nb = 0;
  for (let i = 0; i < W * H; i++) {
    if (r[i] === prev[i]) continue;
    const x = i % W;
    const y = (i / W) | 0;
    const k = ((y / BOX) | 0) * bw + ((x / BOX) | 0);
    if (bmap[k] < 0) {
      bmap[k] = nb;
      S.bx[nb * 4] = x;
      S.bx[nb * 4 + 1] = y;
      S.bx[nb * 4 + 2] = x;
      S.bx[nb * 4 + 3] = y;
      nb++;
    } else {
      box_grow(S.bx, bmap[k] * 4, x, y);
    }
  }
  return nb;
}

// The area of the crop round a box, a crop being the box grown by 2 OC_REACH and cut to the raster.
function crop_area(x0, y0, x1, y1, W, H) {
  const M = 2 * OC_REACH;
  return (Math.min(W - 1, x1 + M) - Math.max(0, x0 - M) + 1) * (Math.min(H - 1, y1 + M) - Math.max(0, y0 - M) + 1);
}

function box_area(bx, k, W, H) {
  return crop_area(bx[k * 4], bx[k * 4 + 1], bx[k * 4 + 2], bx[k * 4 + 3], W, H);
}

// Boxes a and c are merged into a when one crop round the merged box is no larger than the two crops apart; c is taken
// out (the later ones move up).
function box_merge(bx, nb, a, c) {
  const u0 = Math.min(bx[a * 4], bx[c * 4]);
  const u1 = Math.min(bx[a * 4 + 1], bx[c * 4 + 1]);
  const u2 = Math.max(bx[a * 4 + 2], bx[c * 4 + 2]);
  const u3 = Math.max(bx[a * 4 + 3], bx[c * 4 + 3]);
  bx[a * 4] = u0;
  bx[a * 4 + 1] = u1;
  bx[a * 4 + 2] = u2;
  bx[a * 4 + 3] = u3;
  for (let k = c; k + 1 < nb; k++) {
    for (let j = 0; j < 4; j++) bx[k * 4 + j] = bx[(k + 1) * 4 + j];
  }
}

function union_area(bx, a, c, W, H) {
  const x0 = Math.min(bx[a * 4], bx[c * 4]);
  const y0 = Math.min(bx[a * 4 + 1], bx[c * 4 + 1]);
  const x1 = Math.max(bx[a * 4 + 2], bx[c * 4 + 2]);
  const y1 = Math.max(bx[a * 4 + 3], bx[c * 4 + 3]);
  return crop_area(x0, y0, x1, y1, W, H);
}

// The first pair of boxes (in order) worth merging is merged; returns the new number of boxes (the same when none).
function merge_once(bx, nb, W, H) {
  for (let a = 0; a < nb; a++) {
    for (let c = a + 1; c < nb; c++) {
      if (union_area(bx, a, c, W, H) > box_area(bx, a, W, H) + box_area(bx, c, W, H)) continue;
      box_merge(bx, nb, a, c);
      return nb - 1;
    }
  }
  return nb;
}

// One box made again: the crop round it (the box grown by 2 OC_REACH) is opened and closed, and the tiles within OC_REACH of
// the box are copied to out.
function near_box(S, out, r, k, W, H, E, lk) {
  const M = 2 * OC_REACH;
  const x0 = S.bx[k * 4];
  const y0 = S.bx[k * 4 + 1];
  const x1 = S.bx[k * 4 + 2];
  const y1 = S.bx[k * 4 + 3];
  const cx0 = Math.max(0, x0 - M);
  const cy0 = Math.max(0, y0 - M);
  const cw = Math.min(W - 1, x1 + M) - cx0 + 1;
  const ch = Math.min(H - 1, y1 + M) - cy0 + 1;
  for (let y = 0; y < ch; y++) {
    const s = (cy0 + y) * W + cx0;
    for (let x = 0; x < cw; x++) {
      S.cr[y * cw + x] = r[s + x];
      if (lk) S.cl[y * cw + x] = lk[s + x];
    }
  }
  raster_open_close(S, S.oc, S.cr, cw, ch, E, lk ? S.cl : null);
  const ry1 = Math.min(H - 1, y1 + OC_REACH);
  const rx1 = Math.min(W - 1, x1 + OC_REACH);
  for (let y = Math.max(0, y0 - OC_REACH); y <= ry1; y++) {
    for (let x = Math.max(0, x0 - OC_REACH); x <= rx1; x++) out[y * W + x] = S.oc[(y - cy0) * cw + x - cx0];
  }
}

// The opening then the closing of r (relocked after each) where r differs from prev, whose result co is known elsewhere: a tile of the
// result depends
// on the raster within OC_REACH tiles, so only the tiles within OC_REACH of a changed tile are made again, each box from its own crop.
// out gets the
// result; out may be co itself.
export function raster_open_close_near(S, out, r, prev, co, W, H, E, lk) {
  let nb = boxes_of(S, r, prev, W, H);
  if (out !== co) out.set(co.subarray(0, W * H));
  if (nb === 0) return;
  for (let again = nb; again > 1;) {
    const next = merge_once(S.bx, nb, W, H);
    again = next === nb ? 0 : next;
    nb = next;
  }
  for (let k = 0; k < nb; k++) near_box(S, out, r, k, W, H, E, lk);
}
