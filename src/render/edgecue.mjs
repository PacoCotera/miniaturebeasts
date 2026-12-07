// The edge cue on foot (docs/map.md, the target's cue): a small framed box at the middle of the side of the view he leaves by for the
// next place on the way to the target, holding the pixel desk's signed arrow of that side. A UI part drawn into the view picture after
// the place; the arrow is the map art's. Whole numbers only.
import { VIEW_W, VIEW_H, DIR_UP, DIR_DOWN, DIR_LEFT } from '../data/walk.mjs';
import {
  CUE_BOX, CUE_MARGIN, CUE_BAND, MAPPIECE_WAY_ARROW_20, WAY_BEARING_N, WAY_BEARING_E, WAY_BEARING_S, WAY_BEARING_W,
} from '../data/map.mjs';
import { mark_blit } from './mapmarks.mjs';
import { rect_fill, frame_draw } from './map.mjs';
import { target_cue_side, CUE_NONE } from '../state/target-cue.mjs';

// The arrow piece that points out through `side`.
function bearing_of(side) {
  if (side === DIR_UP) return WAY_BEARING_N;
  if (side === DIR_DOWN) return WAY_BEARING_S;
  return side === DIR_LEFT ? WAY_BEARING_W : WAY_BEARING_E;
}

// The box of `side`, its top left: centred along the side, CUE_MARGIN in from it.
function box_at(side) {
  const x = side === DIR_LEFT ? CUE_MARGIN : VIEW_W - CUE_MARGIN - CUE_BOX;
  const y = side === DIR_UP ? CUE_BAND + CUE_MARGIN : VIEW_H - CUE_MARGIN - CUE_BOX;
  const across = (VIEW_W - CUE_BOX) >> 1;
  const down = (VIEW_H - CUE_BOX) >> 1;
  return side === DIR_UP || side === DIR_DOWN ? { x: across, y } : { x, y: down };
}

// Draws the cue for `side` (DIR_*) into `view`: night ground, an orange frame, the arrow. art: the map art; realm: the realm's colours.
function cue_draw(view, art, realm, side) {
  const box = box_at(side);
  const rect = { x: box.x, y: box.y, w: CUE_BOX, h: CUE_BOX };
  rect_fill(view, rect, realm.col_night);
  frame_draw(view, rect, realm.col_orange);
  const piece = MAPPIECE_WAY_ARROW_20 + bearing_of(side);
  mark_blit(view, art, piece, box.x + ((CUE_BOX - art.widths[piece]) >> 1), box.y + ((CUE_BOX - art.heights[piece]) >> 1));
}

// The cue over the place in the view: drawn while a target is set and a way to it is known, nothing else. loaded: the page's files.
export function edgecue_over(view, loaded, game) {
  const side = target_cue_side(game);
  if (side !== CUE_NONE) cue_draw(view, loaded.mapart, loaded.realm, side);
}
