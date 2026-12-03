// The reader of the baked light tables (baked/light.json, parity/bake-light.mjs): the tables the day's parts draw the world through, as byte tables over the 256 palette numbers.
// The bytes come in from the caller; a bad file comes back as an error code, not a throw.
import { LIGHT_TABLE_NAMES, LIGHT_ENTRY_VEIL_COVER, LIGHT_ENTRIES } from '../data/day.mjs';
import { PACK_LIGHT } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

export const LIGHT_OK = 0;
const LIGHT_ERR_FORMAT = 1;
const LIGHT_ERR_SIZE = 2;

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

// The same from the pack (baked/pack/light.pack): bytes is the file. Returns { err, tables, veil_cover }: tables as light_load makes them
// (without dark_rgb, which nothing reads), veil_cover the bytes render/veil.mjs veil_cover_load takes.
export function light_from_pack(bytes) {
  const out = { err: PACK_OK, tables: null, veil_cover: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_LIGHT, LIGHT_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const tables = {};
  for (let i = 0; i < LIGHT_TABLE_NAMES.length; i++) tables[LIGHT_TABLE_NAMES[i]] = pack_table_of(pack, i, 256);
  if (Object.values(tables).includes(null)) { out.err = PACK_ERR_PICTURE; return out; }
  out.tables = tables;
  out.veil_cover = pack_table(pack, LIGHT_ENTRY_VEIL_COVER);   // its size is veil_cover_load's to check
  return out;
}
