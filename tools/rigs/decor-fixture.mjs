// The decor tests' hand-made land of 64 x 64 tiles, read through the five readers: plain grass with one pond (a ring of sand round it),
// one raised block with a way up, a path along row 10, a patch each of dry grass,
// turf, scrub and scree. The west half (x < 32) is Woods, the east half Mixed; two atlas slots. The rules are the real ones
// (baked/land-rules). Other decor tests import make_decor.
import { readFileSync } from 'node:fs';
import { decor_rules } from '../../src/land/decor-rules.mjs';
import { land_decor_make, decor_new } from '../../src/land/decor.mjs';
import { TERR } from '../../src/land/decor-k.mjs';

const N = 64;
const RULES_DIR = new URL('../../baked/land-rules/', import.meta.url).pathname;
const json = (name) => JSON.parse(readFileSync(RULES_DIR + name, 'utf8'));
export const WAY = { x: 45, y: 46, w: 2, h: 1 };

export function make_rules() {
  return decor_rules(json('map-rules.json'), json('set.json'), json('pieces.json'));
}

function fill(grid, v, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y * N + x] = v;
}

// The terrain and the ground grids of the fixture.
export function make_grids() {
  const t = new Uint8Array(N * N).fill(TERR.GRASS), g = new Uint8Array(N * N).fill(TERR.GRASS);
  fill(t, TERR.SAND, 19, 19, 26, 26);
  fill(t, TERR.WATER, 20, 20, 25, 25);
  fill(t, TERR.PATH, 5, 10, 58, 10);
  fill(t, TERR.CLIFF, 40, 36, 52, 46);
  fill(t, TERR.DRY, 4, 40, 14, 55);
  fill(t, TERR.TURF, 4, 57, 14, 62);
  fill(t, TERR.SCRUB, 30, 50, 38, 58);
  fill(t, TERR.SCREE, 20, 50, 28, 58);
  g.set(t);
  fill(g, TERR.GRASS, 40, 36, 52, 46);
  return { t, g };
}

function at(grid, outside, x, y) {
  return x < 0 || y < 0 || x >= N || y >= N ? outside : grid[y * N + x];
}

// The land record over the grids: the five readers and the data; R gives the biome numbers.
export function make_land(R) {
  const { t, g } = make_grids(), woods = R.biomeWords.indexOf('woods'), mixed = R.biomeWords.indexOf('mixed');
  const rec = { t, g, woods, mixed };
  return {
    rec, w: N, h: N, nslots: 2, sax: Int32Array.of(0, 1), say: Int32Array.of(0, 0), sbiome: Int32Array.of(woods, mixed),
        sx0: Int32Array.of(0, 32), sy0: Int32Array.of(0, 0), sx1: Int32Array.of(31, 63), sy1: Int32Array.of(63, 63),
    t: (r, x, y) => at(r.t, TERR.THICKET, x, y),
    g: (r, x, y) => at(r.g, TERR.THICKET, x, y),
    biome: (r, x) => (x < 32 ? r.woods : r.mixed),
    mask: () => 0,
    ways: (r, x, y, out) => {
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
export function make_decor(seed = 7, R = make_rules()) {
  return land_decor_make(seed, make_land(R), R, decor_new());
}
