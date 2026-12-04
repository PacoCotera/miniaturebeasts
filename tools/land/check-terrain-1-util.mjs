// The helpers of the terrain checker (rewrite-land-terrain-1): the reference's modules opened from LAND_REF, a seeded
// sampler, and the comparisons of the checker's parts.
// Each comparison answers null when equal, else { key, index } as tools/land/ref.mjs does.
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';

// The reference's place, streams, ground and shore modules. LAND_REF must be a private copy (docs/land-maker-port.md, rule 7) with the
// export line at the end of gen7/place.mjs and the four tap lines of gen7/streams.mjs.
export async function open_terrain_ref() {
  const root = ref_root().replace(/\/$/, '') + GEN7;
  const load = (file) => import(pathToFileURL(root + file).href);
  const place = await load('place.mjs');
  if (typeof place.chunk !== 'function') throw new Error('LAND_REF has no export line in gen7/place.mjs (' + ref_root() + ')');
  return { place, streams: await load('streams.mjs'), ground: await load('ground.mjs'), shore: await load('shore7.mjs') };
}

// A seeded sampler: mulberry32, the next whole number below n.
export function sampler(seed) {
  let state = seed | 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  return (limit) => Math.floor(next() * limit);
}

// Two arrays of numbers by their bits (-0, NaN and a single-precision value as itself): null, or the first index.
export function diff_typed(want, got, key = '') {
  if (want.length !== got.length) return { key, index: -1 };
  for (let i = 0; i < want.length; i++) if (!Object.is(want[i], got[i])) return { key, index: i };
  return null;
}

export const fail = (key, index = -1) => ({ key, index });

// The first difference of a list of comparisons, each a function answering null or a difference.
export function first_diff(list) {
  for (const check of list) {
    const difference = check();
    if (difference) return difference;
  }
  return null;
}
