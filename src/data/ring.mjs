// The carry ring round his feet (render/ring.mjs): the pixel desk's frames at the walk's 48 px a tile, in the effects' pack: 2 px thick,
// dashes of 6 px with 4 px gaps, one flat cream. A frame is the ring of one radius in tiles, as three dash-crawl pictures and the "heard"
// picture. Each is stored as its lit pixels alone, one number a pixel: place * RING_PLACE_STEP + the walk palette's number of its colour,
// the place counted along the rows of the square picture ring_side(radius) wide, whose middle pixel is the one the ring is centred on.
import { TILE } from './walk.mjs';

export const RING_MIN = 1;               // the radius in tiles of the first frame, and the carry's lowest (data/ease.mjs CARRY_MIN)
export const RING_MAX = 8;               // and of the last: a carry beyond it is drawn at this radius
export const RING_CALM = 3;              // the dash-crawl pictures of a radius, in the order of their frames
export const RING_HEARD = 3;             // the picture of a radius for the beat in which a wild one hears him, after the calm ones
export const RING_PER_RADIUS = RING_CALM + 1;
export const RING_ENTRIES = (RING_MAX - RING_MIN + 1) * RING_PER_RADIUS;
export const RING_PLACE_STEP = 256;      // a lit pixel's number: its place times this, plus its palette number
export const RING_BEAT_MS = 250;         // the dash crawls a frame in this time, three frames to the round
export const RING_HEARD_MS = 600;        // the heard picture stands this long after a wild one hears him

// The side of the square picture of a ring of `radius` tiles: the circle's diameter and a pixel for its middle and one each side.
export function ring_side(radius) {
  return 2 * radius * TILE + 3;
}
