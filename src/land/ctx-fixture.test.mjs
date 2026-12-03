// The shared fixture of the context's tests: the context of one real seed, made once for the tests of a file (a context is 0.3 s of the
// realm).
import { readFileSync } from 'node:fs';
import { land_ctx_new, land_ctx } from './ctx.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, RULES), 'utf8'));

export const SEED = 1;
let made = null;

export function ctx_new() {
  return land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
}

// The context of SEED: made at the first call, the same record after.
export function fixture() {
  if (made === null) made = land_ctx(SEED, ctx_new());
  return made;
}
