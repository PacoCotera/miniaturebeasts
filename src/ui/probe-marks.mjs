// The Probe's sign tiles that show a mark of the map: each is the map's own piece (data/map.mjs, baked/pack/mapmarks.pack) stood on the
// plate the reference's tiles share, never a picture drawn again. The plate is the colour most of the reference's tiles have at each pixel.
// The Pin's tile shows his four mark shapes, two by two. Pure: bytes in, bytes out (blue, green, red, alpha, as the pack's tiles are).
import {
  MAPMARK_CLEAR, MAPPIECE_LANDMARK_FOUND_20, MAPPIECE_LANDMARK_Q_20, MAPPIECE_BED_20, MAPPIECE_KEEPS_20, MAPPIECE_LOIKA_SEEN_20,
  MAPPIECE_TRODDEN_20, MAPPIECE_MARK_20, MARK_SHAPES, MAPPIECE_DOT_WAY_20, MAPPIECE_WAY_ARROW_20, MAPPIECE_CORNER_20, WAY_BEARING_E,
  MAPREACH_DASH_ON, MAPREACH_DASH_OFF,
} from '../data/map.mjs';
import {
  TILE_REF_COUNT, TILE_COUNT, TILE_PIN, TILE_LANDMARK, TILE_LANDMARKQ, TILE_BED, TILE_KEEPS, TILE_SEEN, TILE_DOTS, TILE_WAY, TILE_TARGET,
  TILE_REACH, TILE_CURSOR,
} from '../data/probe-tiles.mjs';

export const MARKTILE_SIZE = 40;
const PIECE = 20;
const MIDDLE = (MARKTILE_SIZE - PIECE) >> 1;
const BONE = [0xdf, 0xeb, 0xf1];       // the page's cream (ui/parts.mjs COL_BONE) as blue, green, red: the reach's dashes
const ORANGE = [0x1b, 0x67, 0xf2];     // the cursor's frame (COL_ORANGE)
const FRAME = 7;                       // a diagram's square stands this far in from the tile's edge
const DOT_AT = [[-12, 4], [-4, 1], [4, -1], [12, -4]];   // the way's dots: a trodden piece each, [across, down] from the middle

// The plate: the most common pixel (as one 32-bit number) at each place of the reference's tiles, which are all MARKTILE_SIZE square.
function plate_make(bgra) {
  const cells = MARKTILE_SIZE * MARKTILE_SIZE;
  const plate = new Uint8Array(cells * 4);
  const seen = new Map();
  for (let cell = 0; cell < cells; cell++) {
    seen.clear();
    let best = 0;
    let best_count = 0;
    for (let tile = 0; tile < bgra.length; tile++) {
      const at = cell * 4;
      const key = ((bgra[tile][at] << 24) | (bgra[tile][at + 1] << 16) | (bgra[tile][at + 2] << 8) | bgra[tile][at + 3]) >>> 0;
      const count = (seen.get(key) || 0) + 1;
      seen.set(key, count);
      if (count > best_count) { best_count = count; best = key; }
    }
    plate[cell * 4] = best >>> 24;
    plate[cell * 4 + 1] = (best >>> 16) & 255;
    plate[cell * 4 + 2] = (best >>> 8) & 255;
    plate[cell * 4 + 3] = best & 255;
  }
  return plate;
}

// A 20 px piece of the map's art with its top left at `left`, `top` of the tile. from: { art, palette }.
function piece_put(out, from, piece, left, top) {
  const { art, palette } = from;
  for (let row = 0; row < art.heights[piece]; row++) {
    for (let col = 0; col < art.widths[piece]; col++) {
      const colour = art.pixels[piece][row * art.widths[piece] + col];
      const to_x = left + col;
      const to_y = top + row;
      if (colour === MAPMARK_CLEAR || to_x < 0 || to_y < 0 || to_x >= MARKTILE_SIZE || to_y >= MARKTILE_SIZE) continue;
      const at = (to_y * MARKTILE_SIZE + to_x) * 4;
      out[at] = palette[colour * 3 + 2];
      out[at + 1] = palette[colour * 3 + 1];
      out[at + 2] = palette[colour * 3];
      out[at + 3] = 255;
    }
  }
}

// A square outline FRAME in from the tile's edge: `colour` as [blue, green, red], `thick` pixels wide, dashed when `dash` is set.
function frame_put(out, colour, thick, dash) {
  const last = MARKTILE_SIZE - FRAME - 1;
  for (let pos = FRAME; pos <= last; pos++) {
    if (dash !== null && (pos - FRAME) % (dash.on + dash.off) >= dash.on) continue;
    for (let edge = 0; edge < thick; edge++) {
      for (const [col, row] of [[pos, FRAME + edge], [pos, last - edge], [FRAME + edge, pos], [last - edge, pos]]) {
        const at = (row * MARKTILE_SIZE + col) * 4;
        out[at] = colour[0]; out[at + 1] = colour[1]; out[at + 2] = colour[2]; out[at + 3] = 255;
      }
    }
  }
}

// The tiles of the way, the target, the reach and the cursor: out[tile] gets a copy of the plate and what is drawn on it.
function way_tiles(out, plate, from) {
  // the way to a target: its dots and an arrow in the way's own pieces; the target: the four corner marks round the tile
  out[TILE_WAY] = plate.slice();
  for (const across of [-14, -8, -2]) piece_put(out[TILE_WAY], from, MAPPIECE_DOT_WAY_20, MIDDLE + across, MIDDLE);
  piece_put(out[TILE_WAY], from, MAPPIECE_WAY_ARROW_20 + WAY_BEARING_E, MIDDLE + 8, MIDDLE);
  out[TILE_TARGET] = plate.slice();
  for (let corner = 0; corner < 4; corner++) {
    piece_put(out[TILE_TARGET], from, MAPPIECE_CORNER_20 + corner, (corner & 1) * PIECE, (corner >> 1) * PIECE);
  }
  // the reach's dashed square and the cursor's frame are lines of the map, drawn here as diagrams
  out[TILE_REACH] = plate.slice();
  frame_put(out[TILE_REACH], BONE, 1, { on: MAPREACH_DASH_ON, off: MAPREACH_DASH_OFF });
  out[TILE_CURSOR] = plate.slice();
  frame_put(out[TILE_CURSOR], ORANGE, 2, null);
}

// The pictures of the tiles that stand on the map's pieces. ref: the pack's pictures of the reference's tiles (TILE_REF_COUNT of them, as
// BGRA bytes); art: the map's pieces (store/mapart.mjs); palette: the walk art's. Returns an array of TILE_COUNT entries, null where the
// tile keeps the pack's picture, else the BGRA bytes of MARKTILE_SIZE square.
export function marktiles_make(ref, art, palette) {
  const out = new Array(TILE_COUNT).fill(null);
  const plate = plate_make(ref.slice(0, TILE_REF_COUNT));
  const from = { art, palette };
  const one = (tile, piece) => {
    out[tile] = plate.slice();
    piece_put(out[tile], from, piece, MIDDLE, MIDDLE);
  };
  one(TILE_LANDMARK, MAPPIECE_LANDMARK_FOUND_20);
  one(TILE_LANDMARKQ, MAPPIECE_LANDMARK_Q_20);
  one(TILE_BED, MAPPIECE_BED_20);
  one(TILE_KEEPS, MAPPIECE_KEEPS_20);
  one(TILE_SEEN, MAPPIECE_LOIKA_SEEN_20);
  out[TILE_DOTS] = plate.slice();
  for (const [across, down] of DOT_AT) piece_put(out[TILE_DOTS], from, MAPPIECE_TRODDEN_20, MIDDLE + across, MIDDLE + down);
  way_tiles(out, plate, from);
  // his four shapes, one in each quarter of the tile, in the order of the MARK_* codes
  out[TILE_PIN] = plate.slice();
  for (let shape = 0; shape < MARK_SHAPES; shape++) {
    piece_put(out[TILE_PIN], from, MAPPIECE_MARK_20 + 2 * shape, (shape & 1) * PIECE, (shape >> 1) * PIECE);
  }
  return out;
}
