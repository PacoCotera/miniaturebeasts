// The see-through discs over the crowns besides the pawn's: a wild one, or her partner, who stands under a crown and is in sight gets
// the same disc, so the one the band speaks of can be seen. They are added to the dither disc (render/blit.mjs cut_new).
import { TILE, APRON } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { stand_hidden } from '../rules/stand.mjs';
import { creature_seen } from './veil.mjs';
import { partner_drawn } from './partner.mjs';

// Sets the discs of `cut` for this frame: the pawn's, then the extra ones; sc is the scene record of render/world.mjs.
export function cut_set(cut, port, sc) {
  cut.cx = sc.fx.pl.x + (TILE >> 1);
  cut.cy = sc.fx.pl.y + (TILE >> 1);
  cut.ox = port.x;
  cut.oy = port.y;
  const here = game_here(sc.game);
  const half = TILE >> 1;
  cut.count = 0;
  for (let i = 0; i < here.cr_n; i++) {
    const x = here.cr_x[i], y = here.cr_y[i];
    if (here.cr_hide[i] !== 0 || stand_hidden(sc.lv, x, y) === 0 || creature_seen(sc, x, y) === 0) continue;
    cut.xs[cut.count] = (x + APRON) * TILE + half;
    cut.ys[cut.count++] = (y + APRON) * TILE + half;
  }
  if (partner_drawn(sc.game) === 1 && stand_hidden(sc.lv, here.pt_x, here.pt_y) === 1) {
    cut.xs[cut.count] = (here.pt_x + APRON) * TILE + half;
    cut.ys[cut.count++] = (here.pt_y + APRON) * TILE + half;
  }
}
