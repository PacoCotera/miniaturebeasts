// The ground pass: a place's whole picture of palette numbers, made once when the place is loaded, from step 1a's baked place and tile set.
// As the reference's renderGround at clock 0: each ground layer's tiles laid half a tile up and left of their grid point, then the decals. Index 0 is "nothing" and leaves what lies under it.
import { TILE } from '../data/walk.mjs';
import { blit_raw, blit_rle } from './blit.mjs';

const TILE_BYTES = TILE * TILE;
const EMPTY = 0xffff;

// place: from baked_place_load; set: from baked_tiles_load. Returns the picture, place.w * 48 by place.h * 48.
export function ground_make(place, set) {
  const pic_w = place.w * TILE;
  const pic_h = place.h * TILE;
  const pic = new Uint8Array(pic_w * pic_h);
  const cols = place.w + 1;
  const half = TILE >> 1;
  for (let l = 0; l < place.ground.length; l++) {
    const layer = place.ground[l];
    for (let j = 0; j <= place.h; j++) {
      for (let i = 0; i <= place.w; i++) {
        const id = layer[j * cols + i];
        if (id === EMPTY) continue;
        blit_raw(pic, pic_w, pic_h, 0, 0, i * TILE - half, j * TILE - half, set.atlas, set.tiles[id].frames[0] * TILE_BYTES, TILE, TILE, false, null);
      }
    }
  }
  for (let d = 0; d < place.decals.length; d++) {
    const decal = place.decals[d];
    const s = set.sprites[decal.kind];
    blit_rle(pic, pic_w, pic_h, 0, 0, decal.x - s.anchor48[0], decal.y - s.anchor48[1], set.sprite_atlas, s.frames48[0], s.w48, s.h48, null);
  }
  return pic;
}
