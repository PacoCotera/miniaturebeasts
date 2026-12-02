// The reader of the baked light tables (baked/light.json, parity/bake-light.mjs): the tables the day's parts draw the world through, as byte tables over the 256 palette numbers.
// The bytes come in from the caller; a bad file comes back as an error code, not a throw.
export const LIGHT_OK = 0;
export const LIGHT_ERR_FORMAT = 1;
export const LIGHT_ERR_SIZE = 2;

const TABLES = ['night', 'dusk', 'dusk_lit', 'lit_near', 'dark', 'dark2', 'storm', 'fog'];

// { err, tables }: tables.night, .dusk, .dusk_lit, .lit_near, .dark, .dark2 are Uint8Array(256); tables.dark_rgb is core colour 0 (the night beyond the lamp).
export function light_load(rec) {
  const out = { err: LIGHT_OK, tables: null };
  if (!rec || rec.format !== 1) { out.err = LIGHT_ERR_FORMAT; return out; }
  const tables = { dark_rgb: rec.dark_rgb };
  for (let i = 0; i < TABLES.length; i++) {
    const list = rec[TABLES[i]];
    if (!list || list.length !== 256) { out.err = LIGHT_ERR_SIZE; return out; }
    tables[TABLES[i]] = Uint8Array.from(list);
  }
  out.tables = tables;
  return out;
}
