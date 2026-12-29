// The see-through discs over the crowns besides the pawn's: a wild one, or her partner, who stands under a crown and is in sight gets
// a clear disc, so the one the band speaks of is seen whole. They are added to the pawn's dither disc, in render/blit.mjs.
import { TILE, APRON } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { LEVEL_DUSK } from '../data/day.mjs';
import { creature_seen } from './veil.mjs';
import { partner_drawn } from './partner.mjs';

// 1 when a mibi on tile (x, y) is under a crown (bit 2 of the level's decal_on, filled when the place loads: store/creatures.mjs).
function under_crown(lv, x, y) {
  return lv.decal_on && (lv.decal_on[y * lv.grid.width + x] & 2) !== 0 ? 1 : 0;
}

// 1 when he is under a crown: on the tile he is on, or on the tile he is drawn on (cut.cx, cut.cy), so the patch stays while a step out of
// the crown is still drawn under it.
function pawn_under_crown(sc, cut) {
  const dx = Math.floor(cut.cx / TILE) - APRON, dy = Math.floor(cut.cy / TILE) - APRON;
  return under_crown(sc.lv, sc.game.x, sc.game.y) === 1 || under_crown(sc.lv, dx, dy) === 1 ? 1 : 0;
}

// Sets the discs of `cut` for this frame: the pawn's, then the extra ones; sc is the scene record of render/world.mjs.
export function cut_set(cut, port, sc) {
  cut.cx = sc.fx.pl.x + (TILE >> 1);
  cut.cy = sc.fx.pl.y + (TILE >> 1);
  cut.ox = port.x;
  cut.oy = port.y;
  const here = game_here(sc.game);
  const half = TILE >> 1;
  cut.count = 0;
  // the dither disc alone leaves him a ghost under a crown (a speck in the dark one at night): by day and at night he has the clear patch a
  // wild one has; at dusk the disc is left as it was
  if (sc.light.level !== LEVEL_DUSK && pawn_under_crown(sc, cut) === 1) {
    cut.more_x[cut.count] = cut.cx;
    cut.more_y[cut.count++] = cut.cy;
  }
  for (let i = 0; i < here.cr_n; i++) {
    const x = here.cr_x[i], y = here.cr_y[i];
    if (here.cr_hide[i] !== 0 || under_crown(sc.lv, x, y) === 0 || creature_seen(sc, x, y) === 0) continue;
    cut.more_x[cut.count] = (x + APRON) * TILE + half;
    cut.more_y[cut.count++] = (y + APRON) * TILE + half;
  }
  if (partner_drawn(sc.game) === 1 && under_crown(sc.lv, here.pt_x, here.pt_y) === 1 && creature_seen(sc, here.pt_x, here.pt_y) === 1) {
    cut.more_x[cut.count] = (here.pt_x + APRON) * TILE + half;
    cut.more_y[cut.count++] = (here.pt_y + APRON) * TILE + half;
  }
}
