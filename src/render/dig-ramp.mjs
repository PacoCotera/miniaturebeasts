// The Rupar's ramp growing from its foot while she digs it (render/dig.mjs): the ramp's own picture (art.dug_way) cut along an upper edge,
// no new art. The spill at the foot (the clods and the low heap, under the cut's rock rows) is whole from the first dig; the first dig
// shows the lowest third of the cut, the second two thirds, the third the whole picture. The upper edge is a hollow with a round top:
// highest in the middle, where the path is, lowest at the two dark sides, and it steps along the picture's clods by 3 to 8 px a step
// (RISE, a fixed read-only table of picture columns), never a ruler line. One line in the picture's own darkest brown runs along it
// against the rock. Plain numbers only; one picture is made once for each of the two stages.
import { TILE } from '../data/walk.mjs';
import { FACE_ROWS } from '../data/round.mjs';
import { pic_of } from './blit.mjs';

export const RAMP_WHOLE = 3;                 // the stage that shows the whole picture: the third dig
const CUT_H = FACE_ROWS * TILE;               // the picture's rock rows; under them the spill
const SIDE_EDGE = [0, CUT_H - TILE, CUT_H - 2 * TILE];   // the edge's row at the two sides: a third, two thirds of the cut (stage 1, 2)
// From picture column `from`, the edge stands `rise` px above its sides' row: runs of 8 to 14 columns, steps of 3 to 5 px.
const RISE = [[0, 0], [22, 4], [30, 9], [40, 14], [52, 18], [66, 21], [80, 18], [92, 14], [102, 9], [112, 5], [120, 0]];

function rise_at(x) {
  let rise = 0;
  for (const [from, up] of RISE) if (x >= from) rise = up;
  return rise;
}

// The row the stage's edge stands at, in column x.
const edge_at = (x, stage) => SIDE_EDGE[stage] - rise_at(x);

// The piece's own darkest brown (a colour that is red over blue: not the rock's grey at its sides).
function darkest_brown(piece, palette) {
  let best = 0;
  let low = 1 << 30;
  for (let at = 0; at < piece.pixels.length; at++) {
    const colour = piece.pixels[at];
    if (colour === 0 || palette[colour * 3] <= palette[colour * 3 + 2] + 8) continue;
    const dark = palette[colour * 3] + palette[colour * 3 + 1] + palette[colour * 3 + 2];
    if (dark < low) { low = dark; best = colour; }
  }
  return best;
}

// The line's rows in column x: the edge row and down the step to the lower neighbour (a one pixel line round the step).
function line_end(x, stage, width) {
  const here = edge_at(x, stage);
  const left = x > 0 ? edge_at(x - 1, stage) : here;
  const right = x + 1 < width ? edge_at(x + 1, stage) : here;
  return Math.max(here + 1, left, right);
}

function cut_pic(piece, palette, stage) {
  const { width, height } = piece;
  const pixels = new Uint8Array(piece.pixels.length);
  const line = darkest_brown(piece, palette);
  for (let x = 0; x < width; x++) {
    const top = edge_at(x, stage);
    const end = line_end(x, stage, width);
    for (let y = Math.max(0, top); y < height; y++) {
      const colour = piece.pixels[y * width + x];
      pixels[y * width + x] = colour !== 0 && y < end ? line : colour;
    }
  }
  return pic_of(pixels, width, height, piece.flip);
}

const cuts = new WeakMap();

// The picture of the ramp at stage 1 to RAMP_WHOLE (the piece itself at the last); made once for each stage of a piece.
export function ramp_pic(piece, palette, stage) {
  if (stage >= RAMP_WHOLE) return piece;
  let own = cuts.get(piece);
  if (own === undefined) {
    own = [null, null, null];
    cuts.set(piece, own);
  }
  if (own[stage] === null) own[stage] = cut_pic(piece, palette, stage);
  return own[stage];
}
