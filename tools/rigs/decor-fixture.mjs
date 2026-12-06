// The decor tests' hand-made land of 64 x 64 tiles, read through the five readers: plain grass with one pond (a ring of sand round it),
// one raised block with a way up, a path along row 10, a patch each of dry grass,
// turf, scrub and scree. The west half (x < 32) is Woods, the east half Mixed; two atlas slots. The rules are the real ones
// (baked/land-rules). Other decor tests import make_decor.
import { readFileSync } from 'node:fs';
import { decor_rules } from '../../src/land/decor-rules.mjs';
import { land_decor_make, decor_new } from '../../src/land/decor.mjs';
import { TERR } from '../../src/land/decor-k.mjs';

const GRID_SIZE = 64;
const RULES_DIR = new URL('../../baked/land-rules/', import.meta.url).pathname;
const json = (name) => JSON.parse(readFileSync(RULES_DIR + name, 'utf8'));
export const WAY = { x: 45, y: 46, w: 2, h: 1 };

export function make_rules() {
  return decor_rules(json('map-rules.json'), json('set.json'), json('pieces.json'));
}

function fill(grid, value, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y * GRID_SIZE + x] = value;
}

// The terrain and the ground grids of the fixture.
export function make_grids() {
  const terrain = new Uint8Array(GRID_SIZE * GRID_SIZE).fill(TERR.GRASS), ground = new Uint8Array(GRID_SIZE * GRID_SIZE).fill(TERR.GRASS);
  fill(terrain, TERR.SAND, 19, 19, 26, 26);
  fill(terrain, TERR.WATER, 20, 20, 25, 25);
  fill(terrain, TERR.PATH, 5, 10, 58, 10);
  fill(terrain, TERR.CLIFF, 40, 36, 52, 46);
  fill(terrain, TERR.DRY, 4, 40, 14, 55);
  fill(terrain, TERR.TURF, 4, 57, 14, 62);
  fill(terrain, TERR.SCRUB, 30, 50, 38, 58);
  fill(terrain, TERR.SCREE, 20, 50, 28, 58);
  ground.set(terrain);
  fill(ground, TERR.GRASS, 40, 36, 52, 46);
  return { t: terrain, g: ground };
}

function at(grid, outside, x, y) {
  return x < 0 || y < 0 || x >= GRID_SIZE || y >= GRID_SIZE ? outside : grid[y * GRID_SIZE + x];
}

// The land record over the grids: the five readers and the data; `rules` gives the biome numbers.
export function make_land(rules) {
  const { t: terrain, g: ground } = make_grids(), woods = rules.biomeWords.indexOf('woods'), mixed = rules.biomeWords.indexOf('mixed');
  const rec = { t: terrain, g: ground, woods, mixed };
  return {
    rec, w: GRID_SIZE, h: GRID_SIZE, nslots: 2, sax: Int32Array.of(0, 1), say: Int32Array.of(0, 0), sbiome: Int32Array.of(woods, mixed),
        sx0: Int32Array.of(0, 32), sy0: Int32Array.of(0, 0), sx1: Int32Array.of(31, 63), sy1: Int32Array.of(63, 63),
    t: (rec, x, y) => at(rec.t, TERR.THICKET, x, y),
    g: (rec, x, y) => at(rec.g, TERR.THICKET, x, y),
    biome: (rec, x) => (x < 32 ? rec.woods : rec.mixed),
    mask: () => 0,
    ways: (rec, x, y, out) => {
      out.n = 1;
      out.x[0] = WAY.x;
      out.y[0] = WAY.y;
      out.w[0] = WAY.w;
      out.h[0] = WAY.h;
      return 1;
    },
  };
}

// A decor of the fixture land (seed 7 by default), the rules record beside it for changes.
export function make_decor(seed = 7, rules = make_rules()) {
  return land_decor_make(seed, make_land(rules), rules, decor_new());
}
