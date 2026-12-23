// The open ways up of a place, drawn into its ground: each is a ground piece over the gap the face pieces leave in the wall (the level's
// gaps, store/level.mjs), the gap's left column less WAY_DX, the first rock row down. It is laid after the ground and before the veil, so the
// light and the edge of sight fall on it as on the wall, and whoever walks the way walks over it. The picture is the signed day one; its
// own steps by light (data/pieces.mjs) are laid on its numbers before the light's table, and the night has a picture of its own.
import { TILE, APRON } from '../data/walk.mjs';
import { LEVEL_NIGHT, LEVEL_DUSK, PART_AFTERNOON } from '../data/day.mjs';
import { WAY_UP_AFTERNOON, WAY_UP_DUSK, WAY_UP_RAIN } from '../data/pieces.mjs';
import { port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';

const WAY_DX = -24;   // the piece's left, from the gap's left column

// The identity table of 256 numbers with the steps of `pairs` set.
function steps_table(pairs) {
  const table = Uint8Array.from({ length: 256 }, (_, colour) => colour);
  for (let i = 0; i < pairs.length; i += 2) table[pairs[i]] = pairs[i + 1];
  return table;
}

const AFTERNOON = steps_table(WAY_UP_AFTERNOON);
const DUSK = steps_table(WAY_UP_DUSK);
const RAIN = steps_table(WAY_UP_RAIN);

// The picture and the steps laid on its numbers for a way whose left column stands on picture tile (tx, ty): the storm's where the storm
// takes that tile, else the clock's light. wl: the weather's record, null where the weather is not drawn (the peek).
function look_of(art, light, wl, tx, ty, cam_x) {
  const taken = wl === null ? light.ground : wl_sprite_table(wl, tx, ty, cam_x, light.ground);
  if (wl !== null && taken === wl.storm) return { picture: art.way_up, steps: RAIN };
  if (light.level === LEVEL_NIGHT) return { picture: art.way_up_night, steps: null };
  if (light.level === LEVEL_DUSK) return { picture: art.way_up, steps: DUSK };
  return { picture: art.way_up, steps: light.part === PART_AFTERNOON ? AFTERNOON : null };
}

// The open ways up of level lv (the place's, or the peek's) that touch the port, laid on its ground. sc: the scene (sc.pieces_art, sc.light).
export function wayups_draw(port, lv, sc, wl) {
  const art = sc.pieces_art;
  if (art === null || art === undefined) return;
  for (let i = 0; i < lv.gap_n; i++) {
    const tx = lv.gap_x[i] + APRON;
    const ty = lv.gap_y[i] + 1 + APRON;
    const { picture, steps } = look_of(art, sc.light, wl, tx, ty, port.x);
    port_blit(port, tx * TILE + WAY_DX, ty * TILE, picture, steps);
  }
}
