// The realm's second checker (docs/land-maker-port.md, rule 7; job rewrite-land-realm-2): the reference's buildRealm(seed, tries)
// beside land_realm,
// once with no tries and once with tries drawn by a fixed stream (0 to 3 a slot). The doubles by their bits, the bytes whole, the cuts
// as
// check-features.mjs compares them (level, ravines, gaps, stats). No tap or export lines are needed: buildRealm is exported by the
// reference.
//   node tools/land/check-realm-2.mjs [--all]    the default seeds (tools/land/ref.mjs), the 48 with --all
// The reference tree is LAND_REF (tools/land/ref.mjs).
// equal by arithmetic, each a tie of two doubles (it differs only where the two are exactly equal, which no seed's noise makes):
//   realm-water.mjs `a >= b` to `>` (the water kind, river or lake); `F[c] >= w.wtc[c]` to `>` (the
//   wood); `M[c] < w.pondc[c]` to `<=` (the pond);
//   realm.mjs `out.e0[c] < out.E[c] + EDIT_CUT` to `<=` (the cut edit).
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line, diff_doubles, diff_ints, diff_record } from './ref.mjs';
import { land_realm_new, land_realm } from '../../src/land/realm.mjs';
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { AXIS_WORDS } from '../../src/land/features-k.mjs';

const BYTE_KEYS = ['land', 'wkind', 'ford', 'level'];
const DOUBLE_KEYS = ['E', 'M', 'T', 'F', 'K', 'acc', 'e0', 'line'];

async function open_ref() {
  const prefix = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  return import(pathToFileURL(prefix + 'gen7/world.mjs').href);
}

// A fixed stream of tries: xorshift32 from the seed, 0 to 3 a slot.
function tries_of(seed) {
  let x = (seed * 2654435761 + 12345) | 0 || 1;
  const tries = new Uint8Array(25);
  for (let slot = 0; slot < 25; slot++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    tries[slot] = (x >>> 8) % 4;
  }
  return tries;
}

// The same stream, 16 to 24 a slot: from attempt 17 the cap's factor can reach 0 and the reference's threshold is NaN.
function high_tries_of(seed) {
  return tries_of(seed).map((tries) => 16 + tries * 2 + (seed & 1));
}

const run_of =(arr, start, count) => Array.from(arr.subarray(start, start + count));

// The port's cuts in the reference's shape.
function view_cuts(cw) {
  const ravines = [];
  for (let i = 0; i < cw.nrav; i++) {
    const cells = run_of(cw.rav_cells, cw.rav_start[i], cw.rav_count[i]);
    ravines.push({ cells, head: cw.rav_head[i], mouth: cw.rav_mouth[i], flow: cw.rav_flow[i] });
  }
  const gaps = [];
  for (let i = 0; i < cw.ngap; i++) {
    const cells = run_of(cw.gap_cells, cw.gap_start[i], cw.gap_count[i]);
    gaps.push({ cells, mid: cw.gap_mid[i], axis: AXIS_WORDS[cw.gap_axis[i]] });
  }
  return { level: Array.from(cw.level), ravines, gaps, stats: { ...cw.stats } };
}

function plain(x) {
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).map((k) => [k, plain(x[k])]));
  return x;
}

// The first key of the realm that differs, in the order buildRealm makes them, or null.
function diff_realm(want, got) {
  if (want.seed !== got.seed) return { key: 'seed', index: -1 };
  const dt = diff_ints(want.tries, got.tries);
  if (dt) return { key: 'tries', index: dt.index };
  const words = Array.from(got.slot_biome, (biome) => BIOME_WORDS[biome]);
  for (let slot = 0; slot < 25; slot++) if (want.slotBiome[slot] !== words[slot]) return { key: 'slotBiome', index: slot };
  for (const k of BYTE_KEYS.slice(0, 3)) {
    const difference = diff_ints(want[k], got[k]);
    if (difference) return { key: k, index: difference.index };
  }
  const dc = diff_record(plain(want.cuts), view_cuts(got.cuts));
  if (dc) return { key: 'cuts' + (dc.key ? '.' + dc.key : ''), index: dc.index };
  const dl = diff_ints(want.level, got.level);
  if (dl) return { key: 'level', index: dl.index };
  const dw = diff_doubles(want.worn, got.worn);
  if (dw) return { key: 'worn', index: dw.index };
  for (const k of DOUBLE_KEYS) {
    const difference = diff_doubles(want[k], got[k]);
    if (difference) return { key: k, index: difference.index };
  }
  return null;
}

function realm_check(ref, out, tries_for) {
  return (seed) => {
    const tries = tries_for(seed);
    const want = ref.buildRealm(seed, tries);
    land_realm(seed, tries, out);
    return diff_realm(want, out);
  };
}

async function main() {
  const all = process.argv.includes('--all');
  const ref = await open_ref();
  const out = land_realm_new();
  const seeds = seeds_of(all, 'realm-2');
  const parts = [['none', () => null], ['tries', tries_of], ['high tries', high_tries_of]];
  let code = 0;
  let first = null;
  for (const [name, tries_for] of parts) {
    const check = realm_check(ref, out, tries_for);
    const line = await run_module('realm-2 (tries: ' + name + ')', seeds, check);
    if (line) first = first || name;
    code = code || line;
  }
  if (code === 0) console.log(`realm-2: ${seeds.length} of ${seeds.length} seeds equal`);
  parts_line('realm-2', parts.map(([name]) => name));
  process.exit(code);
}

await main();
