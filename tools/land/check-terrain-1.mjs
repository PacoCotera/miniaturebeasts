// The land checker for a seed's place context (docs/land-maker-port.md, rule 7; job rewrite-land-terrain-1): the reference's
// contextOf(seed) and the functions of its place, ground, shore and streams modules
// beside land_ctx and the port's, by bits.
//   ctx       the cell arrays and wide-water arrays of contextOf, its ten noise fields (10,000 tile positions each)
//   chunk     the five tile-field arrays of 60 cells a seed
//   stairs    stairsInfo(seed) whole (the way up of every south stair too)
//   trails    trailsOf whole: the lists, the lists through each cell, the bridge banks
//   ports     portOff and portTiles on every edge of the realm from both sides, coastEdges at
//   five tiles of every cell and along the four sides
//   ground    recipeAt, shoreValue and sandWidth on 50,000 seeded tiles (blends, the coast and the shores among them)
//   streams   flowClasses and streamPieces for every cell, bridgeList
//   taps      drawStream, fallsSite and layBridge on every call the reference makes building 12 cells; windows compared byte for byte
// The private copy at LAND_REF has an export line at the end of gen7/place.mjs ({ chunk, tileField, stairsOf, trailsOf, portTiles,
// portOff, edgeKey, coastEdges, TF }) and four tap lines in gen7/streams.mjs:
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('drawStream', t, raised, mask, W, H, ox, oy, gx0, gy0,
//   piece, nP, falls, up);   at the head of drawStream
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('fallsSite', raised, W, H, ox, oy, portCol, wayups, gx0,
//   gy0);                  at the head of fallsSite
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('layBridge', t, W, H, gx0, gy0, br);
//   at the head of layBridge
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('bridgeList', S, portOffFn);                                                    at the
//   head of bridgeList (not read: the list is compared whole)
// usage: LAND_REF=<private copy> node tools/land/check-terrain-1.mjs [--all]
import { readFileSync } from 'node:fs';
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { land_ctx_new, land_ctx } from '../../src/land/ctx.mjs';
import { open_terrain_ref } from './check-terrain-1-util.mjs';
import { check_arrays, check_noise, check_chunks, check_stairs, check_trails, check_ports, check_coast } from './check-terrain-1-ctx.mjs';
import { check_ground } from './check-terrain-1-ground.mjs';
import { check_pieces, check_bridge_list, tap_build, check_taps, new_stats } from './check-terrain-1-streams.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
const json = (file) => JSON.parse(readFileSync(new URL(file, RULES), 'utf8'));

// The parts of one seed, each a function answering null or a difference.
function parts(ref, ref_ctx, ctx, seed, stats) {
  return [
    ['ctx', () => check_arrays(ref_ctx, ctx) || check_noise(ref_ctx, ctx, seed)],
    ['chunk', () => check_chunks(ref, ref_ctx, ctx, seed)],
    ['stairs', () => check_stairs(ref, ref_ctx, ctx)],
    ['trails', () => check_trails(ref, ref_ctx, ctx)],
    ['ports', () => check_ports(ref, ref_ctx, ctx) || check_coast(ref, ref_ctx, ctx)],
    ['ground', () => check_ground(ref, ref_ctx, ctx, seed)],
    ['streams', () => check_pieces(ref, ref_ctx, ctx) || check_bridge_list(ref, ref_ctx, ctx)],
    ['taps', () => check_taps(ref, ctx, tap_build(ref, ref_ctx, seed), stats)],
  ];
}

async function main() {
  const ref = await open_terrain_ref();
  const seeds = seeds_of(process.argv.includes('--all'), 'terrain-1');
  const ctx = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  const stats = new_stats();
  const results = new Map();
  for (const seed of seeds) {
    const ref_ctx = ref.place.contextOf(seed);
    land_ctx(seed, ctx);
    for (const [name, run] of parts(ref, ref_ctx, ctx, seed, stats)) {
      const difference = run();
      const prev = results.get(name) || new Map();
      prev.set(seed, difference);
      results.set(name, prev);
    }
  }
  let code = 0;
  for (const name of ['drawStream', 'layBridge'])
    if (stats[name] === 0) { console.log(`terrain-1 ${name}: no tap call seen (the copy of the reference lacks its tap line)`); code = 1; }
  for (const [name, by] of results) code |= await run_module('terrain-1 ' + name, seeds, (seed) => by.get(seed));
  parts_line('terrain-1', [...results.keys()]);
  const whole = (seed) => [...results.values()].map((by_seed) => by_seed.get(seed)).find((difference) => difference) || null;
  code |= await run_module('terrain-1', seeds, whole);
  console.log(`taps replayed: drawStream ${stats.drawStream}, fallsSite ${stats.fallsSite} (${stats.found} found), `
    + `layBridge ${stats.layBridge} (${stats.laid} tiles laid); reference ${ref_root()}`);
  process.exit(code);
}

main();
