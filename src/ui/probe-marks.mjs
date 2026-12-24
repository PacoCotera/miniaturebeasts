// The Probe's sign tiles that show a mark of the map: each is the map's own piece (data/map.mjs, baked/pack/mapmarks.pack) stood on the
// plate the reference's tiles share, never a picture drawn again. The plate is the colour most of the reference's tiles have at each pixel.
// The Pin's tile shows his four mark shapes, two by two. Pure: bytes in, bytes out (blue, green, red, alpha, as the pack's tiles are).
import {
  MAPMARK_CLEAR, MAPPIECE_LANDMARK_FOUND_20, MAPPIECE_LANDMARK_Q_20, MAPPIECE_BED_20, MAPPIECE_KEEPS_20, MAPPIECE_LOIKA_SEEN_20,
  MAPPIECE_TRODDEN_20, MAPPIECE_MARK_20, MARK_SHAPES,
} from '../data/map.mjs';
import {
  TILE_REF_COUNT, TILE_COUNT, TILE_PIN, TILE_LANDMARK, TILE_LANDMARKQ, TILE_BED, TILE_KEEPS, TILE_SEEN, TILE_DOTS,
} from '../data/probe-tiles.mjs';

export const MARKTILE_SIZE = 40;
const PIECE = 20;
const MIDDLE = (MARKTILE_SIZE - PIECE) >> 1;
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
  // his four shapes, one in each quarter of the tile, in the order of the MARK_* codes
  out[TILE_PIN] = plate.slice();
  for (let shape = 0; shape < MARK_SHAPES; shape++) {
    piece_put(out[TILE_PIN], from, MAPPIECE_MARK_20 + 2 * shape, (shape & 1) * PIECE, (shape >> 1) * PIECE);
  }
  return out;
}
