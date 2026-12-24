// The page's two sweeps over the view, kept out of main.mjs: the wipe after a change of screen and Wait's ripple. A press is looked at
// before and after (what screen was up, how many Waits were made), the sweeps are timed by ui/wipe.mjs and painted on the cover
// (render/wipe.mjs), over everything the view and its words show, as the reference's frame lays them. The message box lies above the
// cover and is not dimmed by the wipe, which the reference's does.
import { dock_on_exp } from './rules/dock.mjs';
import { screen_cover } from './ui/screen.mjs';
import { wipe_start, ripple_start, wipe_level, ripple_top } from './ui/wipe.mjs';
import { wipe_draw, ripple_draw } from './render/wipe.mjs';
import { cover_clear } from './render/end.mjs';
import { screen_up, SCREEN_FIELD, SCREEN_MENU } from './main-screen.mjs';
import { boxes_up } from './main-boxes.mjs';

let cover = null;            // the picture over the screens' words, which the menu's box is painted on too
let shown = 0;               // 1 while a sweep is on the cover
const was = { view: 0, waits: 0 };
let quiet = 0;               // 1 while a held rest repeats: its repeats start no ripple

export function wipe_quiet(on) {
  quiet = on;
}

export function wipe_build(picture) {
  cover = picture;
}

// The view a press leaves: the phase and the screen up, where the menu is a box over the view beneath it and not a view of its own
// (opening it or shutting it is no change of screen).
function view_of(game) {
  const up = screen_up();
  return game.phase * 16 + (up === SCREEN_MENU ? SCREEN_FIELD : up);
}

// Before a press.
export function wipe_before(game) {
  was.view = view_of(game);
  was.waits = game.waits;
}

// After it, at `now`: a change of screen wipes, a Wait ripples while an expedition is out. motion: 0
// with reduced motion, which has neither.
export function wipe_after(game, now, motion) {
  if (motion === 0) return;
  if (view_of(game) !== was.view) wipe_start(now);
  if (game.waits !== was.waits && quiet === 0 && dock_on_exp(game) === 1) ripple_start(now);
}

// The sweeps on the cover at `now`, after the view and the menu are painted; the cover goes off again once they are over.
export function wipe_paint(now) {
  const level = wipe_level(now);
  const top = ripple_top(now);
  if (level === 0 && top < 0) {
    if (shown === 1 && boxes_up(screen_up()) === 0) screen_cover(0);
    shown = 0;
    return;
  }
  if (boxes_up(screen_up()) === 0) cover_clear(cover.pixels());   // a box is on the cover already
  if (level > 0) wipe_draw(cover.pixels(), level);
  if (top >= 0) ripple_draw(cover.pixels(), top);
  screen_cover(1);
  shown = 1;
}
