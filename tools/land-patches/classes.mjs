// The ground classes of a place's tiles, read from the game's own tile kinds (data/walk.mjs T_*), never from a picture's colours.
// One letter a tile: g grass, p path (sand), r rock (rock, trunk, cliff, scree: not a place to stand), e reeds, s shallow water,
// d deep water, h shore (a bank, or grass or path touching water). Shared by scan.mjs and render.mjs, the build-time land-patch tools.
import { T_SAND, T_WATER, T_REEDS, T_ROCK, T_TRUNK, T_CLIFF, T_CWALL, T_DEEP, T_FACE, T_LIP, T_WADE, T_SCREE, T_BANK } from '../../src/data/walk.mjs';

const KIND = new Map([[T_SAND, 'p'], [T_WATER, 's'], [T_WADE, 's'], [T_REEDS, 'e'], [T_DEEP, 'd'], [T_BANK, 'h'],
  [T_ROCK, 'r'], [T_TRUNK, 'r'], [T_CLIFF, 'r'], [T_CWALL, 'r'], [T_FACE, 'r'], [T_LIP, 'r'], [T_SCREE, 'r']]);

// rows: an array of strings, `place.height` rows of `place.width` letters
export function place_classes(place) {
  const w = place.width, h = place.height, rows = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) row += KIND.get(place.tiles[y * w + x]) ?? 'g';
    rows.push(row);
  }
  return rows;
}

// Two places side by side (a left, b right) as one patch of rows; grass or path next to water becomes shore.
export function patch_classes(a, b) {
  const rows = a.map((row, y) => row + b[y]);
  const wet = (c) => c === 's' || c === 'd';
  return rows.map((row, y) => [...row].map((c, x) => {
    if (c !== 'g' && c !== 'p') return c;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (wet(rows[y + dy]?.[x + dx])) return 'h';
    return c;
  }).join(''));
}
