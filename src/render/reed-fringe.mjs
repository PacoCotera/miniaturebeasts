// The reed fringe over him and over her while she hides him (art's signed picture, assets/pieces/reed-fringe.png): one tile wide, its main
// tuft centred, its last row the foot line. It is drawn as a reed is, through the table of the tile they stand on (day, dusk, night, rain),
// and only where the lamp sees that tile.
import { APRON, PAWN_SIZE } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';
import { tile_seen } from './veil.mjs';

export const FRINGE_PAWN = 0;      // the fringe of the pawn, on his tile
export const FRINGE_PARTNER = 1;   // the fringe of her partner, on her tile

// The fringe of `who` (FRINGE_PAWN or FRINGE_PARTNER), whose 32 px picture has its top left at (left, top): its centre under the picture,
// its last row one pixel below the feet.
export function fringe_draw(port, sc, left, top, who) {
  const fringe = sc.pieces_art ? sc.pieces_art.reed_fringe : null;
  const place = game_here(sc.game);
  const tx = (who === FRINGE_PAWN ? sc.game.x : place.pt_x) + APRON, ty = (who === FRINGE_PAWN ? sc.game.y : place.pt_y) + APRON;
  if (!fringe || tile_seen(sc, tx, ty) === 0) return;
  const lut = wl_sprite_table(sc.wl, tx, ty, port.x, sc.light.prop);
  port_blit(port, left - ((fringe.width - PAWN_SIZE) >> 1), top + PAWN_SIZE + 1 - fringe.height, fringe, lut);
}
