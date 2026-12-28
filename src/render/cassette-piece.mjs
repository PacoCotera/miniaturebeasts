// The cassettes lying in a place, as the world view draws them: one among the props by its tile's row, and the signed 32 px picture
// standing on the tile's foot (centred, its bottom on the tile's bottom, the box a print is centred in), through its tile's light.
import { TILE, APRON } from '../data/walk.mjs';
import { PIECE_BOX_DX, PIECE_BOX_DY, PIECE_TUFT_SORT } from '../data/look.mjs';
import { CASSETTE_GROUND } from '../data/cassette.mjs';
import { port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';

// Adds the cassettes lying in this place and in sight to the world's extra list: add(sort, slot) with slot = slot_base - k for cassette k;
// seen(sc, tx, ty) says whether a tile is in sight.
export function cassette_extra(sc, slot_base, add, seen) {
  const cassettes = sc.game.cassette;
  for (let k = 0; k < cassettes.count; k++) {
    const on_ground = cassettes.state[k] === CASSETTE_GROUND && cassettes.land[k] === sc.game.trip.atlas && cassettes.cell[k] === sc.game.cell;
    if (on_ground && seen(sc, cassettes.x[k] + APRON, cassettes.y[k] + APRON)) add(cassettes.y[k] * TILE + PIECE_TUFT_SORT, slot_base - k);
  }
}

// Cassette `k` of the realm's set, lying on its tile.
export function cassette_draw(port, art, sc, k) {
  const tx = sc.game.cassette.x[k];
  const ty = sc.game.cassette.y[k];
  const pic = sc.game.cassette.rare[k] === 1 ? art.cassette_rare : art.cassette;
  const lut = wl_sprite_table(sc.wl, tx + APRON, ty + APRON, port.x, sc.light.art);
  const left = (tx + APRON) * TILE + PIECE_BOX_DX + pic.dx;
  const top = (ty + APRON) * TILE + PIECE_BOX_DY + pic.dy;
  port_blit(port, left, top, pic, lut);
}
