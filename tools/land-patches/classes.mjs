// The ground classes of a place's tiles. The tile kind (data/walk.mjs T_*) says what is certain: reeds, deep water, a bank, and what
// blocks. The ground's own drawing says the rest, because the kind does not (a meadow's lighter grass and its bare stone are both a
// walkable kind): `ground`, a letter a tile read from the ground picture at the tile's centre (ground_letter).
// One letter a tile: g grass, p path (sand or bare earth), r rock ground (stone a mibi can stand on), x blocked (a boulder or a trunk),
// w wall (cliff, cliff wall, face, lip, scree: blocked too), e reeds, s shallow water, d deep water, h shore (a bank, or grass,
// path or rock that touches water, in the patch of two places).
import { T_REEDS, T_ROCK, T_TRUNK, T_CLIFF, T_CWALL, T_DEEP, T_FACE, T_LIP, T_SCREE, T_BANK } from '../../src/data/walk.mjs';

const KIND = new Map([[T_REEDS, 'e'], [T_DEEP, 'd'], [T_BANK, 'h'], [T_ROCK, 'x'], [T_TRUNK, 'x'], [T_CLIFF, 'w'], [T_CWALL, 'w'],
  [T_FACE, 'w'], [T_LIP, 'w'], [T_SCREE, 'w']]);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DRY = new Set(['g', 'p', 'r']);
const is_wet = (letter) => letter === 's' || letter === 'd';

// a ground colour (the palette's rgb) as a letter: s water, p tan, r grey, else g
export function ground_letter(red, green, blue) {
  if (blue > red + 25 && blue >= green - 15) return 's';
  if (red > blue + 30 && red >= green - 6) return 'p';
  if (green < red + 12 && Math.abs(green - blue) < 24 && red > 90) return 'r';
  return 'g';
}

// rows: `place.height` strings of `place.width` letters; `ground`: the letters read from the ground picture, a letter a tile
export function place_classes(place, ground) {
  const rows = [];
  for (let y = 0; y < place.height; y++) {
    let row = '';
    for (let x = 0; x < place.width; x++) row += KIND.get(place.tiles[y * place.width + x]) ?? ground[y * place.width + x];
    rows.push(row);
  }
  return rows;
}

// the letter of a tile of the joined rows: grass, path or rock touching water becomes shore
function shore_of(rows, x, y) {
  const letter = rows[y][x];
  if (!DRY.has(letter)) return letter;
  return SIDES.some(([dx, dy]) => is_wet(rows[y + dy]?.[x + dx])) ? 'h' : letter;
}

// Two places side by side (left, right) as one patch of rows.
export function patch_classes(left, right) {
  const rows = left.map((row, y) => row + right[y]);
  return rows.map((row, y) => [...row].map((_, x) => shore_of(rows, x, y)).join(''));
}
