// The realm's checker (docs/land-maker-port.md, rule 7; job rewrite-land-realm-1): the reference's slotBiome / slotBiomes, shape.mjs's
// functions, rawRealm, heightAt and fieldsAt beside the port's, every array by its bits.
//   node tools/land/check-realm-1.mjs [--all] [--part biome|shape|raw]    the default seeds (tools/land/ref.mjs), the
//   48 with --all; no --part runs all three parts
// The reference tree is LAND_REF (tools/land/ref.mjs). Part shape needs a private copy with `export` on drainage and
// windRain of gen7/shape.mjs and a tap line at the head
// of erodeHeight, windGrid and spineRanges: `if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', <arguments>)` (made by bash
// tools/land/ref-make.sh <dir>, then LAND_REF=that); without them the part fails.
// equal by arithmetic: realm-fields.mjs rockiness `height > 0.5` to `>=`: the two differ only for a height
// of exactly 0.5, a double no seed's noise makes.
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line, diff_doubles, diff_ints, same_double } from './ref.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { land_raw_new, land_raw } from '../../src/land/realm-raw.mjs';
import { land_height_new, land_height, land_height_at, land_fields, land_fields_at } from '../../src/land/realm-fields.mjs';
import { land_slot_biome, land_slot_biomes, BIOME_WORDS } from '../../src/land/biome.mjs';
import { shape_ws_new, shape_drainage, shape_accumulate, shape_erode, shape_wind_rain, shape_wind_grid, shape_grid_at,
  shape_spine } from '../../src/land/realm-shape.mjs';
import { spine_fixtures } from './check-realm-1-spine-fixtures.mjs';

const VERSIONS = [1, 2, 3];
const ATLAS = 5;

async function open_ref() {
  const src_dir = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  const regions = await import(pathToFileURL(src_dir + 'logic/regions.mjs').href);
  const world = await import(pathToFileURL(src_dir + 'gen7/world.mjs').href);
  const shape = await import(pathToFileURL(src_dir + 'gen7/shape.mjs').href);
  return { regions, world, shape };
}

function biome_check(ref) {
  return (seed) => {
    for (const version of VERSIONS) {
      for (let ay = 0; ay < ATLAS; ay++) {
        for (let ax = 0; ax < ATLAS; ax++) {
          const want = ref.regions.slotBiome(seed, ax, ay, version), got = BIOME_WORDS[land_slot_biome(seed, ax, ay, version)];
          if (want !== got) return { key: `slotBiome v${version} (${ax},${ay}) ${got} want ${want}`, index: ay * ATLAS + ax };
        }
      }
    }
    const all = ref.world.slotBiomes(seed), out = new Int8Array(25);
    land_slot_biomes(seed, out);
    for (let slot = 0; slot < 25; slot++) if (BIOME_WORDS[out[slot]] !== all[slot]) return { key: 'slotBiomes', index: slot };
    return null;
  };
}

// ---- shape.mjs, each function alone on the inputs the reference gave it ----

function tapped_calls(ref, seed) {
  const calls = [];
  globalThis.LAND_TAP = (name, ...args) => calls.push({ name, args });
  ref.world.rawRealm(seed);
  globalThis.LAND_TAP = undefined;
  return calls;
}

function named(key, difference) {
  return difference ? { key: key + (difference.key ? '.' + difference.key : ''), index: difference.index } : null;
}

function check_erode(ref, ws, args) {
  const [elevation, wet, width, height] = args, out = new Float64Array(width * height);
  shape_erode(ws, elevation, wet, width, height, out);
  return named('erodeHeight', diff_doubles(ref.shape.erodeHeight(elevation, wet, width, height), out));
}

function check_drainage(ref, ws, elevation, width, height) {
  const want = ref.shape.drainage(elevation, width, height);
  shape_drainage(ws, elevation, width, height);
  return named('drainage.Z', diff_doubles(want.Z, ws.z)) || named('drainage.down', diff_ints(want.down, ws.down))
    || named('drainage.order', diff_ints(want.order, ws.order));
}

function check_accumulate(ref, ws, elevation, M0, width, height) {
  const wet = Float64Array.from(M0, (value) => 0.4 + value), want = ref.shape.drainage(elevation, width, height),
    mine = new Float64Array(width * height);
  shape_accumulate(want.order, want.down, wet, width * height, mine);
  return named('accumulate', diff_doubles(ref.shape.accumulate(want.order, want.down, wet), mine));
}

function check_wind(ref, ws, args) {
  const [elevation, M0, width, height] = args, size = width * height, grid = new Float64Array(size);
  shape_wind_grid(ws, elevation, M0, width, height, grid);
  const want = ref.shape.windGrid(elevation, M0, width, height);
  const difference = named('windGrid', diff_doubles(want, grid));
  if (difference) return difference;
  const dr = ref.shape.drainage(elevation, width, height),
    accumulation = ref.shape.accumulate(dr.order, dr.down, Float64Array.from(M0, (value) => 0.4 + value)), water = new Uint8Array(size);
  for (let cell = 0; cell < size; cell++) if (accumulation[cell] >= ref.shape.WIND.WATER_ACC
    || dr.Z[cell] - elevation[cell] >= ref.shape.WIND.WATER_DEPTH) water[cell] = 1;
  const rain = new Float64Array(size);
  shape_wind_rain(ws, elevation, water, width, height, rain);
  const dw = named('windRain', diff_doubles(ref.shape.windRain(elevation, water, width, height), rain));
  return dw || check_grid_at(ref, want, width, height);
}

function check_grid_at(ref, grid, width, height) {
  for (let i = 0; i < 4000; i++) {
    const sample_x = i * 0.0197 - 1.3 + (i % 7) * 0.11, sample_y = i * 0.0263 - 1.7 + (i % 5) * 0.13;
    if (!Object.is(ref.shape.gridAt(grid, width, height, sample_x, sample_y), shape_grid_at(grid, width, height, sample_x,
      sample_y))) return { key: 'gridAt', index: i };
  }
  return null;
}

function check_spine(ref, ws, args) {
  const [elevation, e0, avoid, width, height] = args, out = new Float64Array(width * height);
  shape_spine(ws, elevation, e0, avoid, width, height, out);
  return named('spineRanges', diff_doubles(ref.shape.spineRanges(elevation, e0, avoid, width, height), out));
}

// the range spines never run on a seed's own grids, so made ones (check-realm-1-spine-fixtures.mjs) run the code on every call
function spine_made_check(ref) {
  const made = spine_fixtures();
  return () => {
    for (const call of made) {
      const difference = check_spine(ref, shape_ws_new(call.args[0].length), call.args);
      if (difference) return { key: `${difference.key} on ${call.name}`, index: difference.index };
    }
    return null;
  };
}

function shape_check(ref) {
  const made = spine_made_check(ref);
  return (seed) => {
    const bad = made();
    if (bad) return bad;
    const calls = tapped_calls(ref, seed);
    for (const name of ['erodeHeight', 'windGrid', 'spineRanges']) {
      if (!calls.some((call) => call.name === name)) return { key: `no ${name} tap in the reference copy (see this file's head)`, index
        : -1 };
    }
    const ws = shape_ws_new(calls[0].args[0].length);
    for (const call of calls) {
      let difference = null;
      if (call.name === 'erodeHeight') difference = check_erode(ref, ws, call.args);
      else if (call.name === 'spineRanges') difference = check_spine(ref, ws, call.args);
      else if (call.name === 'windGrid') difference = check_wind(ref, ws, call.args)
        || check_drainage(ref, ws, call.args[0], call.args[2], call.args[3])
        || check_accumulate(ref, ws, call.args[0], call.args[1], call.args[2], call.args[3]);
      if (difference) return difference;
    }
    return null;
  };
}

// ---- rawRealm, heightAt and fieldsAt ----

const FIELD_KEYS = ['height', 'temperature', 'humidity', 'wildness', 'rockiness'];
const RAW_DOUBLES = ['E', 'Ee', 'M', 'T', 'F', 'K', 'Z', 'acc'];

// the positions the fields are read at: every cell's centre, then 4000 fractional ones (tiles) that run past the realm's edge
function positions() {
  const out = [];
  for (let slot_y = 0; slot_y < RH; slot_y++) for (let slot_x = 0; slot_x < RW; slot_x++) out.push(slot_x, slot_y);
  for (let i = 0; i < 4000; i++) out.push((i * 0.3711) % 85 - 2.3, (i * 0.5233) % 105 - 2.9);
  return out;
}

function raw_check(ref) {
  const pos = positions();
  return (seed) => {
    const want = ref.world.rawRealm(seed), mine = land_raw_new();
    land_raw(mine, seed);
    for (const k of RAW_DOUBLES) {
      const difference = diff_doubles(want[k], mine[k]);
      if (difference) return { key: 'rawRealm.' + k, index: difference.index };
    }
    const dd = diff_ints(want.down, mine.down);
    if (dd) return { key: 'rawRealm.down', index: dd.index };
    return height_check(ref, seed, pos) || fields_check(ref, seed, pos, mine.f);
  };
}

function height_check(ref, seed, pos) {
  const want = ref.world.heightAt(seed), heights = land_height_new();
  land_height(heights, seed);
  for (let i = 0; i < pos.length; i += 2) if (!same_double(want(pos[i], pos[i + 1]), land_height_at(heights, pos[i], pos[i + 1])))
    return { key: 'heightAt', index: i / 2 };
  return null;
}

function fields_check(ref, seed, pos, field) {
  const want = ref.world.fieldsAt(seed), out = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  land_fields(field, seed);
  for (let i = 0; i < pos.length; i += 2) {
    const expected = want(pos[i], pos[i + 1]);
    land_fields_at(field, pos[i], pos[i + 1], out);
    for (const k of FIELD_KEYS) if (!same_double(expected[k], out[k])) return { key: 'fieldsAt.' + k, index: i / 2 };
  }
  return null;
}

function first_diff(checks) {
  return (seed) => {
    for (const check of checks) {
      const difference = check(seed);
      if (difference) return difference;
    }
    return null;
  };
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const pi = args.indexOf('--part');
  const only = pi >= 0 ? args[pi + 1] : null;
  const ref = await open_ref();
  const seeds = seeds_of(all);
  const parts = { biome: biome_check(ref), shape: shape_check(ref), raw: raw_check(ref) };
  if (only) {
    const code = await run_module('realm-1 ' + only, seeds, parts[only]);
    parts_line('realm-1', [only]);
    process.exit(code);
  }
  const code = await run_module('realm-1', seeds, first_diff([parts.biome, parts.shape, parts.raw]));
  parts_line('realm-1', Object.keys(parts));
  process.exit(code);
}

await main();
