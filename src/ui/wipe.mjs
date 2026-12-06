// The two sweeps of the page's frame, timed from the press that began them (the reference's FX.transAt and FX.waitAt, index.html f901589
// :7630 and :7634): the wipe, the void's dither over the view that thins from whole to none in WIPE_MS after a change of screen, and Wait's
// ripple, two cream bands that go down the view in RIPPLE_MS after a Wait. This file holds the clock and says how far each has come; the
// cover's pixels are render/wipe.mjs's and main-wipe.mjs asks for both.
import { BAR_H, VIEW_H } from '../data/walk.mjs';
import { RIPPLE_BAND_H } from '../render/wipe.mjs';

const WIPE_MS = 200;
const RIPPLE_MS = 220;
const WIPE_LEVELS = 16;       // the dither's levels: a wipe starts whole (all 16 of a 4 x 4's pixels) and ends at none

const NEVER = -1e9;
const st = { wipe_at: NEVER, ripple_at: NEVER, drawn: 0 };

// A change of screen was made at `now`.
export function wipe_start(now) {
  st.wipe_at = now;
}

// A Wait was made at `now`.
export function ripple_start(now) {
  st.ripple_at = now;
}

// How much of the wipe is left at `now`, as the dither level: WIPE_LEVELS at the start down to 1 at the last step, 0 when it is over.
export function wipe_level(now) {
  const age = now - st.wipe_at;
  return age >= 0 && age < WIPE_MS ? WIPE_LEVELS - Math.floor((age / WIPE_MS) * WIPE_LEVELS) : 0;
}

// The screen y of the ripple's top at `now`: it goes from the view's top to a band's height above its foot; -1 when it is not running.
export function ripple_top(now) {
  const age = now - st.ripple_at;
  return age >= 0 && age < RIPPLE_MS ? BAR_H + Math.round((age / RIPPLE_MS) * (VIEW_H - RIPPLE_BAND_H)) : -1;
}

// Whether the view is to be drawn again for a sweep: while one runs and once more when it has just ended, so its last pixels go.
export function wipe_frame(now) {
  const live = wipe_level(now) > 0 || ripple_top(now) >= 0 ? 1 : 0;
  const redraw = live === 1 || st.drawn === 1 ? 1 : 0;
  st.drawn = live;
  return redraw;
}
