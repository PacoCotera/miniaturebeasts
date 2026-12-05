// The counting reader of row 26 (docs/maintainability.md 7.5): src/store/pack.mjs with the four calls a loader takes an entry through
// wrapped, so that each entry a loader asks for is noted. tools/pack-reads-hook.mjs points the imports of `./pack.mjs` inside
// src/store/ here; no loader is edited. Entries are noted by the pack's family number and the entry's number.
import * as real from '../src/store/pack.mjs';

export * from '../src/store/pack.mjs';

// family number -> the set of entry numbers some loader asked for
export const reads = new Map();

function noted(pack, id) {
  if (!reads.has(pack.family)) reads.set(pack.family, new Set());
  reads.get(pack.family).add(id);
}

export function pack_pic(pack, id, out) { noted(pack, id); return real.pack_pic(pack, id, out); }
export function pack_table(pack, id) { noted(pack, id); return real.pack_table(pack, id); }
export function pack_pic_of(pack, id, width, height) { noted(pack, id); return real.pack_pic_of(pack, id, width, height); }
export function pack_table_of(pack, id, count) { noted(pack, id); return real.pack_table_of(pack, id, count); }
