// The raster's cleanup (gen7/levels.mjs:420-468): the opening and closing, then the pattern passes, until nothing changes; the small
// hills and hollows; a last
// sweep of one-tile slivers. And the cleanup kept only near an edit.
// The reference's `known` is the raster the last pattern fix made when that was a fixed point: it is always the current raster, so here
// it is a flag (S.known)
// and the current raster is passed as `from`. The three rasters of the loop (this round's, the last, the next) are S.cur, S.prev and
// S.nxt, rotated.
// The tools' sink (CLEAN_SINK, the first cleanup's steps for the measure tool) is not ported.
import { raster_elem, raster_open_close, raster_open_close_near } from './levels-raster-bits.mjs';
import { raster_fix_patterns, raster_drop_small, raster_relock } from './levels-raster-pat.mjs';
import { raster_no_block } from './levels-raster-viol.mjs';

const PASSES = 12;
const SWEEPS = 8;
const RECLEAN = 16;

// The pattern fix of rin into out, relocked; S.known says whether it ended on a fixed point.
function fix_into(S, out, rin, from, W, H, rule, lk) {
  S.known = raster_fix_patterns(S, out, rin, W, H, rule.faceRows, from, lk);
  raster_relock(out, lk, W * H);
}

function same(a, b, n) {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
  return true;
}

// The three rasters turn: this round's becomes the last, the new one this round's, the last one is free for the next.
function rotate(S) {
  const free = S.prev;
  S.prev = S.cur;
  S.cur = S.nxt;
  S.nxt = free;
}

// Opening and closing, then the pattern fix, over and over (at most 12 passes); returns 1 when a pass changed nothing.
function clean_loop(S, W, H, rule, E, lk) {
  const n = W * H;
  for (let pass = 0; pass < PASSES; pass++) {
    if (pass > 0) raster_open_close_near(S, S.co, S.cur, S.prev, S.co, W, H, E, lk);
    else raster_open_close(S, S.co, S.cur, W, H, E, lk);
    fix_into(S, S.nxt, S.co, S.known ? S.cur : null, W, H, rule, lk);
    const done = same(S.nxt, S.cur, n);
    rotate(S);
    if (done) return 1;
  }
  return 0;
}

// The tiles with no 2 x 2 block of their own level in the raster's inside are listed in S.flip; returns how many.
function slivers(S, r, W, H) {
  let nf = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (raster_no_block(r, W, i, r[i])) S.flip[nf++] = i;
    }
  }
  return nf;
}

// A one-tile sliver (a tile with no 2 x 2 block of its own level) is flipped to what rings it, never a held one;
// then the patterns are fixed again.
function clean_slivers(S, W, H, rule, lk) {
  const n = W * H;
  for (let round = 0; round < SWEEPS; round++) {
    const nf = slivers(S, S.cur, W, H);
    if (S.known) S.base.set(S.cur.subarray(0, n));
    const from = S.known ? S.base : null;
    let changed = 0;
    for (let k = 0; k < nf; k++) {
      const i = S.flip[k];
      if (lk && lk[i]) continue;
      S.cur[i] = 1 - S.cur[i];
      changed++;
    }
    if (!changed) return;
    fix_into(S, S.nxt, S.cur, from, W, H, rule, lk);
    rotate(S);
  }
}

// The cleanup of the raster r0: out gets the result (out must not be r0). lk: the held tiles (1 raised, 2 low) or null; rule:
// { minFeature: [w, h], faceRows }.
export function raster_cleanup(S, out, r0, W, H, rule, lk) {
  const n = W * H;
  raster_elem(S.E, rule.minFeature[0], rule.minFeature[1]);
  S.cur = S.ra;
  S.prev = S.rb;
  S.nxt = S.rc;
  S.known = 0;
  S.cur.set(r0.subarray(0, n));
  raster_relock(S.cur, lk, n);
  const fixed = clean_loop(S, W, H, rule, S.E, lk);
  if (!fixed) {
    raster_open_close(S, S.co, S.cur, W, H, S.E, lk);
    fix_into(S, S.nxt, S.co, null, W, H, rule, lk);
    rotate(S);
  }
  const had = S.known;
  if (had) S.kn.set(S.cur.subarray(0, n));
  raster_drop_small(S, S.cur, W, H);
  raster_relock(S.cur, lk, n);
  fix_into(S, S.nxt, S.cur, had ? S.kn : null, W, H, rule, lk);
  rotate(S);
  clean_slivers(S, W, H, rule, lk);
  out.set(S.cur.subarray(0, n));
}

// For each row the tiles within D of a tile where r differs from snap are marked in S.rh (a running count along the row).
function near_rows(S, r, snap, W, H) {
  const D = RECLEAN;
  const cnt = S.cnt;
  for (let y = 0; y < H; y++) {
    cnt[0] = 0;
    for (let x = 0; x < W; x++) cnt[x + 1] = cnt[x] + (r[y * W + x] !== snap[y * W + x] ? 1 : 0);
    for (let x = 0; x < W; x++) if (cnt[Math.min(W, x + D + 1)] - cnt[Math.max(0, x - D)] > 0) S.rh[y * W + x] = 1;
  }
}

function near_cols(S, W, H) {
  const D = RECLEAN;
  const cnt = S.cnt;
  for (let x = 0; x < W; x++) {
    cnt[0] = 0;
    for (let y = 0; y < H; y++) cnt[y + 1] = cnt[y] + S.rh[y * W + x];
    for (let y = 0; y < H; y++) if (cnt[Math.min(H, y + D + 1)] - cnt[Math.max(0, y - D)] > 0) S.rnear[y * W + x] = 1;
  }
}

// The cleanup again after the pocket edits, kept only within 16 tiles of an edited tile (a tile where r differs from snap): what a second
// cleanup does
// elsewhere (it is not a fixed point) would make a window that edited a pocket differ from one that did not, tile by tile far from the
// edit (the seam).
// out gets the result (out must not be r).
export function raster_reclean_near(S, out, r, snap, W, H, rule, lk) {
  const n = W * H;
  raster_cleanup(S, S.rn, r, W, H, rule, lk);
  S.rh.fill(0, 0, n);
  S.rnear.fill(0, 0, n);
  near_rows(S, r, snap, W, H);
  near_cols(S, W, H);
  for (let i = 0; i < n; i++) out[i] = S.rnear[i] ? S.rn[i] : r[i];
}
