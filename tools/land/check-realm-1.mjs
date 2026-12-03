// The realm's checker (docs/land-maker-port.md, rule 7; job rewrite-land-realm-1): the reference's slotBiome / slotBiomes, shape.mjs's functions, rawRealm, heightAt and fieldsAt beside the port's, every array by its bits.
//   node tools/land/check-realm-1.mjs [--all] [--part biome|shape|raw]    the default seeds (tools/land/ref.mjs), the 48 with --all; no --part runs all three parts
// The reference tree is LAND_REF (tools/land/ref.mjs). Part shape needs a private copy with `export` on drainage and windRain of gen7/shape.mjs and a tap line at the head
// of erodeHeight, windGrid and spineRanges: `if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', <arguments>)` (made by bash tools/land/ref-make.sh <dir>, then LAND_REF=that); without them the part fails.
// equal by arithmetic: realm-fields.mjs rockiness `height > 0.5` to `>=`: the two differ only for a height of exactly 0.5, a double no seed's noise makes.
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line, diff_doubles, diff_ints, same_double } from './ref.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { land_raw_new, land_raw } from '../../src/land/realm-raw.mjs';
import { land_height_new, land_height, land_height_at, land_fields, land_fields_at } from '../../src/land/realm-fields.mjs';
import { land_slot_biome, land_slot_biomes, BIOME_WORDS } from '../../src/land/biome.mjs';
import { shape_ws_new, shape_drainage, shape_accumulate, shape_erode, shape_wind_rain, shape_wind_grid, shape_grid_at, shape_spine } from '../../src/land/realm-shape.mjs';
import { spine_fixtures } from './check-realm-1-spine-fixtures.mjs';

const VERSIONS = [1, 2, 3];
const ATLAS = 5;

async function open_ref() {
  const P = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  const regions = await import(pathToFileURL(P + 'logic/regions.mjs').href);
  const world = await import(pathToFileURL(P + 'gen7/world.mjs').href);
  const shape = await import(pathToFileURL(P + 'gen7/shape.mjs').href);
  return { regions, world, shape };
}

function biome_check(ref) {
  return (seed) => {
    for (const v of VERSIONS) {
      for (let ay = 0; ay < ATLAS; ay++) {
        for (let ax = 0; ax < ATLAS; ax++) {
          const want = ref.regions.slotBiome(seed, ax, ay, v), got = BIOME_WORDS[land_slot_biome(seed, ax, ay, v)];
          if (want !== got) return { key: `slotBiome v${v} (${ax},${ay}) ${got} want ${want}`, index: ay * ATLAS + ax };
        }
      }
    }
    const all = ref.world.slotBiomes(seed), out = new Int8Array(25);
    land_slot_biomes(seed, out);
    for (let s = 0; s < 25; s++) if (BIOME_WORDS[out[s]] !== all[s]) return { key: 'slotBiomes', index: s };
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

function named(key, d) {
  return d ? { key: key + (d.key ? '.' + d.key : ''), index: d.index } : null;
}

function check_erode(ref, ws, args) {
  const [E, wet, W, H] = args, out = new Float64Array(W * H);
  shape_erode(ws, E, wet, W, H, out);
  return named('erodeHeight', diff_doubles(ref.shape.erodeHeight(E, wet, W, H), out));
}

function check_drainage(ref, ws, E, W, H) {
  const want = ref.shape.drainage(E, W, H);
  shape_drainage(ws, E, W, H);
  return named('drainage.Z', diff_doubles(want.Z, ws.z)) || named('drainage.down', diff_ints(want.down, ws.down)) || named('drainage.order', diff_ints(want.order, ws.order));
}

function check_accumulate(ref, ws, E, M0, W, H) {
  const wet = Float64Array.from(M0, (v) => 0.4 + v), want = ref.shape.drainage(E, W, H), mine = new Float64Array(W * H);
  shape_accumulate(want.order, want.down, wet, W * H, mine);
  return named('accumulate', diff_doubles(ref.shape.accumulate(want.order, want.down, wet), mine));
}

function check_wind(ref, ws, args) {
  const [E, M0, W, H] = args, N = W * H, g = new Float64Array(N);
  shape_wind_grid(ws, E, M0, W, H, g);
  const want = ref.shape.windGrid(E, M0, W, H);
  const d = named('windGrid', diff_doubles(want, g));
  if (d) return d;
  const dr = ref.shape.drainage(E, W, H), A = ref.shape.accumulate(dr.order, dr.down, Float64Array.from(M0, (v) => 0.4 + v)), water = new Uint8Array(N);
  for (let c = 0; c < N; c++) if (A[c] >= ref.shape.WIND.WATER_ACC || dr.Z[c] - E[c] >= ref.shape.WIND.WATER_DEPTH) water[c] = 1;
  const rain = new Float64Array(N);
  shape_wind_rain(ws, E, water, W, H, rain);
  const dw = named('windRain', diff_doubles(ref.shape.windRain(E, water, W, H), rain));
  return dw || check_grid_at(ref, want, W, H);
}

function check_grid_at(ref, g, W, H) {
  for (let i = 0; i < 4000; i++) {
    const X = i * 0.0197 - 1.3 + (i % 7) * 0.11, Y = i * 0.0263 - 1.7 + (i % 5) * 0.13;
    if (!Object.is(ref.shape.gridAt(g, W, H, X, Y), shape_grid_at(g, W, H, X, Y))) return { key: 'gridAt', index: i };
  }
  return null;
}

function check_spine(ref, ws, args) {
  const [E, e0, avoid, W, H] = args, out = new Float64Array(W * H);
  shape_spine(ws, E, e0, avoid, W, H, out);
  return named('spineRanges', diff_doubles(ref.shape.spineRanges(E, e0, avoid, W, H), out));
}

// the range spines never run on a seed's own grids, so made ones (check-realm-1-spine-fixtures.mjs) run the code on every call
function spine_made_check(ref) {
  const made = spine_fixtures();
  return () => {
    for (const f of made) {
      const d = check_spine(ref, shape_ws_new(f.args[0].length), f.args);
      if (d) return { key: `${d.key} on ${f.name}`, index: d.index };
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
      if (!calls.some((c) => c.name === name)) return { key: `no ${name} tap in the reference copy (see this file's head)`, index: -1 };
    }
    const ws = shape_ws_new(calls[0].args[0].length);
    for (const c of calls) {
      let d = null;
      if (c.name === 'erodeHeight') d = check_erode(ref, ws, c.args);
      else if (c.name === 'spineRanges') d = check_spine(ref, ws, c.args);
      else if (c.name === 'windGrid') d = check_wind(ref, ws, c.args) || check_drainage(ref, ws, c.args[0], c.args[2], c.args[3]) || check_accumulate(ref, ws, c.args[0], c.args[1], c.args[2], c.args[3]);
      if (d) return d;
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
  for (let Y = 0; Y < RH; Y++) for (let X = 0; X < RW; X++) out.push(X, Y);
  for (let i = 0; i < 4000; i++) out.push((i * 0.3711) % 85 - 2.3, (i * 0.5233) % 105 - 2.9);
  return out;
}

function raw_check(ref) {
  const pos = positions();
  return (seed) => {
    const want = ref.world.rawRealm(seed), mine = land_raw_new();
    land_raw(mine, seed);
    for (const k of RAW_DOUBLES) {
      const d = diff_doubles(want[k], mine[k]);
      if (d) return { key: 'rawRealm.' + k, index: d.index };
    }
    const dd = diff_ints(want.down, mine.down);
    if (dd) return { key: 'rawRealm.down', index: dd.index };
    return height_check(ref, seed, pos) || fields_check(ref, seed, pos, mine.f);
  };
}

function height_check(ref, seed, pos) {
  const want = ref.world.heightAt(seed), h = land_height_new();
  land_height(h, seed);
  for (let i = 0; i < pos.length; i += 2) if (!same_double(want(pos[i], pos[i + 1]), land_height_at(h, pos[i], pos[i + 1]))) return { key: 'heightAt', index: i / 2 };
  return null;
}

function fields_check(ref, seed, pos, f) {
  const want = ref.world.fieldsAt(seed), out = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  land_fields(f, seed);
  for (let i = 0; i < pos.length; i += 2) {
    const w = want(pos[i], pos[i + 1]);
    land_fields_at(f, pos[i], pos[i + 1], out);
    for (const k of FIELD_KEYS) if (!same_double(w[k], out[k])) return { key: 'fieldsAt.' + k, index: i / 2 };
  }
  return null;
}

function first_diff(checks) {
  return (seed) => {
    for (const c of checks) {
      const d = c(seed);
      if (d) return d;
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
