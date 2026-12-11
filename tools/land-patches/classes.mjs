// The ground classes of a place's tiles. The tile kind (data/walk.mjs T_*) says what is certain: reeds, deep water, a bank, and what
// blocks (rock, trunk, cliff, scree). The ground's own drawing says the rest, because the kind does not (a meadow's lighter grass and its
// bare stone are both a walkable kind): `ground`, a letter a tile read from the ground picture at the tile's centre (ground_letter).
// One letter a tile: g grass, p path (sand or bare earth), r rock ground (stone a mibi can stand on), x blocked (not a place to stand),
// e reeds, s shallow water, d deep water, h shore (a bank, or grass, path or rock touching water).
import { T_REEDS, T_ROCK, T_TRUNK, T_CLIFF, T_CWALL, T_DEEP, T_FACE, T_LIP, T_SCREE, T_BANK } from '../../src/data/walk.mjs';

const KIND = new Map([[T_REEDS, 'e'], [T_DEEP, 'd'], [T_BANK, 'h'], [T_ROCK, 'x'], [T_TRUNK, 'x'], [T_CLIFF, 'x'], [T_CWALL, 'x'], [T_FACE, 'x'],
  [T_LIP, 'x'], [T_SCREE, 'x']]);

// a ground colour (the palette's rgb) as a letter: s water, p tan, r grey, else g
export function ground_letter(r, g, b) {
  if (b > r + 25 && b >= g - 15) return 's';
  if (r > b + 30 && r >= g - 6) return 'p';
  if (g < r + 12 && Math.abs(g - b) < 24 && r > 90) return 'r';
  return 'g';
}

// rows: an array of strings, `place.height` rows of `place.width` letters; `ground`: the letters read from the ground picture, a letter a tile
export function place_classes(place, ground) {
  const w = place.width, h = place.height, rows = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) row += KIND.get(place.tiles[y * w + x]) ?? ground[y * w + x];
    rows.push(row);
  }
  return rows;
}

// Two places side by side (a left, b right) as one patch of rows; grass or path next to water becomes shore.
export function patch_classes(a, b) {
  const rows = a.map((row, y) => row + b[y]);
  const wet = (c) => c === 's' || c === 'd';
  return rows.map((row, y) => [...row].map((c, x) => {
    if (c !== 'g' && c !== 'p' && c !== 'r') return c;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (wet(rows[y + dy]?.[x + dx])) return 'h';
    return c;
  }).join(''));
}
