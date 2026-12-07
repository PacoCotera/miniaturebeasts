// The dotted trail in a place (docs/map.md, Follow): from the explorer's tile toward the haunt the card's Follow chose, one signed dot
// piece (MAPPIECE_DOT_WAY_20, the map's way) every TRAIL_PITCH pixels along the straight line between the two tiles' middles, none on the
// tile he stands on or on the haunt's. A UI part drawn into the view picture after the place, as the edge cue is. Whole numbers only.
import { TILE, APRON } from '../data/walk.mjs';
import { MAPPIECE_DOT_WAY_20, TRAIL_PITCH } from '../data/map.mjs';
import { mark_blit } from './mapmarks.mjs';

// The view pixel the middle of tile `tile` (on the place's picture, apron included) stands on, on one axis; `rest` is the view's start.
function middle(tile, rest) {
  return (tile + APRON) * TILE + (TILE >> 1) - rest;
}

// The trail over the place in the view: nothing without a haunt followed. art: the map art; cam: the place's camera.
export function trail_over(view, art, cam, game) {
  if (game.haunt.follow_x < 0) return;
  const from_x = middle(game.x, cam.x);
  const from_y = middle(game.y, cam.y);
  const across = middle(game.haunt.follow_x, cam.x) - from_x;
  const down = middle(game.haunt.follow_y, cam.y) - from_y;
  const length = Math.max(Math.abs(across), Math.abs(down));
  const half = art.widths[MAPPIECE_DOT_WAY_20] >> 1;
  for (let at = TILE; at < length - (TILE >> 1); at += TRAIL_PITCH) {
    const x = from_x + Math.trunc((across * at) / length) - half;
    const y = from_y + Math.trunc((down * at) / length) - half;
    mark_blit(view, art, MAPPIECE_DOT_WAY_20, x, y);
  }
}
