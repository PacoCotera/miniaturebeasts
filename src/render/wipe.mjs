// The sweeps over the view, painted on the cover (the picture over the screens' words; ui/screen.mjs): the wipe's dither of the void and
// Wait's two cream bands, as the reference's frame lays them (index.html f901589 :7630 and :7634) with its ditherFill. How far each has
// come is ui/wipe.mjs's; no art is drawn here, only the palette's void and cream in the page's own Bayer dither.
import { VIEW_W, VIEW_H, BAR_H } from '../data/walk.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';
import { dither } from './cargo.mjs';
import { rect } from './blit.mjs';

const VOID = 0;
export const RIPPLE_BAND_H = 24;   // the ripple's outer band; its inner one is the middle half of it
const BAND_LEVEL = 3;          // the ripple's outer band: 3 of the 16 pixels of each 4 x 4
const MIDDLE_LEVEL = 5;        // and the middle of it, denser
const MIDDLE_TOP = 6;
const MIDDLE_H = 12;

// The void's dither over the whole view at `level` of 16 (a level of 0 paints nothing).
export function wipe_draw(cover, level) {
  dither(cover, rect(0, BAR_H, VIEW_W, VIEW_H), VOID, level);
}

// The ripple's two bands, the outer one from screen row `top` and the denser one inside it.
export function ripple_draw(cover, top) {
  dither(cover, rect(0, top, VIEW_W, RIPPLE_BAND_H), COLOUR_CREAM, BAND_LEVEL);
  dither(cover, rect(0, top + MIDDLE_TOP, VIEW_W, MIDDLE_H), COLOUR_CREAM, MIDDLE_LEVEL);
}
