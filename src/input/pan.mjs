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
  const out = ms >= PAN_MS ? PAN_ONE : Math.floor(ms * PAN_ONE / PAN_MS);
  const rest = PAN_ONE - out;
  return PAN_ONE - Math.floor(rest * rest / PAN_ONE);
}

// The arrow dir was refused at the press in realm cell `cell`: the wait begins.
export function pan_arm(pan, dir, cell, now) {
  pan.dir = dir;
  pan.cell = cell;
  pan.at = now;
  pan.live = 0;
  pan.rel = 0;
}

export function pan_active(pan) {
  return pan.dir >= 0 ? 1 : 0;
}

// How far out the slide is, 0 to PAN_ONE.
export function pan_frac(pan, now) {
  if (pan.dir < 0 || pan.live === 0) return 0;
  if (pan.rel === 1) return Math.floor(pan.rel_from * (PAN_ONE - ease(now - pan.rel_at)) / PAN_ONE);
  return ease(now - pan.at);
}

// Let go, or another key: the slide eases back; a wait that never began just ends.
export function pan_release(pan, now) {
  if (pan.dir < 0) return;
  if (pan.live === 0) { pan.dir = -1; return; }
  if (pan.rel === 1) return;
  pan.rel_from = pan_frac(pan, now);
  pan.rel_at = now;
  pan.rel = 1;
}

// The slide stops at once (the place is left, a screen opens).
export function pan_end(pan) {
  pan.dir = -1;
  pan.live = 0;
  pan.rel = 0;
}

// Each frame: `down` is whether the arrow is still down, `here` whether the place is still the one it was armed in and shows alone. After
// the wait with the arrow down the slide begins; a finished ease back ends it.
export function pan_tick(pan, now, down, here) {
  if (pan.dir < 0) return;
  if (here === 0) { pan_end(pan); return; }
  if (pan.live === 0) {
    if (down === 0) { pan.dir = -1; return; }
    if (now - pan.at >= PAN_WAIT_MS) { pan.live = 1; pan.at = now; }
    return;
  }
  if (pan.rel === 1) { if (now - pan.rel_at >= PAN_MS) pan_end(pan); return; }
  if (down === 0) pan_release(pan, now);
}
