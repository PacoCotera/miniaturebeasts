// The edge peek's clock (the reference's PAN): an arrow held against a refused step waits PAN_WAIT_MS, then the view slides that way in
// PAN_MS, stays while the arrow is down, and eases back in PAN_MS when it is let go (or another key is pressed). Free: nothing of the game
// changes. This file is only the timing; the platform says whether the arrow is still down, render/panview.mjs draws the slide. Whole
// numbers: the fraction of the slide is in 1024ths (PAN_ONE), the time in milliseconds.
import { PAN_WAIT_MS, PAN_MS, PAN_ONE } from '../data/walk.mjs';

export function pan_new() {
  return { dir: -1, cell: -1, at: 0, live: 0, rel: 0, rel_at: 0, rel_from: 0 };
}

// 1024ths of the way out after ms of the slide, eased as the reference's 1 - (1 - p)^2.
function ease(ms) {
  const q = ms >= PAN_MS ? PAN_ONE : Math.floor(ms * PAN_ONE / PAN_MS);
  const rest = PAN_ONE - q;
  return PAN_ONE - Math.floor(rest * rest / PAN_ONE);
}

// The arrow dir was refused at the press in realm cell `cell`: the wait begins.
export function pan_arm(p, dir, cell, now) {
  p.dir = dir;
  p.cell = cell;
  p.at = now;
  p.live = 0;
  p.rel = 0;
}

export function pan_active(p) {
  return p.dir >= 0 ? 1 : 0;
}

// How far out the slide is, 0 to PAN_ONE.
export function pan_frac(p, now) {
  if (p.dir < 0 || p.live === 0) return 0;
  if (p.rel === 1) return Math.floor(p.rel_from * (PAN_ONE - ease(now - p.rel_at)) / PAN_ONE);
  return ease(now - p.at);
}

// Let go, or another key: the slide eases back; a wait that never began just ends.
export function pan_release(p, now) {
  if (p.dir < 0) return;
  if (p.live === 0) { p.dir = -1; return; }
  if (p.rel === 1) return;
  p.rel_from = pan_frac(p, now);
  p.rel_at = now;
  p.rel = 1;
}

// The slide stops at once (the place is left, a screen opens).
export function pan_end(p) {
  p.dir = -1;
  p.live = 0;
  p.rel = 0;
}

// Each frame: `down` is whether the arrow is still down, `here` whether the place is still the one it was armed in and shows alone. After
// the wait with the arrow down the slide begins; a finished ease back ends it.
export function pan_tick(p, now, down, here) {
  if (p.dir < 0) return;
  if (here === 0) { pan_end(p); return; }
  if (p.live === 0) {
    if (down === 0) { p.dir = -1; return; }
    if (now - p.at >= PAN_WAIT_MS) { p.live = 1; p.at = now; }
    return;
  }
  if (p.rel === 1) { if (now - p.rel_at >= PAN_MS) pan_end(p); return; }
  if (down === 0) pan_release(p, now);
}
