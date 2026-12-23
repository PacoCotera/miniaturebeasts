// The reader of the light's pack (baked/pack/light.pack, parity/bake-light.mjs): the tables the day's parts draw the world through,
// as byte tables over the 256 palette numbers, and the veil's cover table. The bytes come in from the caller; a bad file comes back
// as a code (store/pack.mjs), not a throw.
import { LIGHT_TABLE_NAMES, LIGHT_ENTRY_VEIL_COVER, LIGHT_ENTRIES } from '../data/day.mjs';
import { PACK_LIGHT } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// Art's signed steps of 2026-12-23 for the storm by day, a flat list of (number, the number it takes):
// the tufts and the bushes, then the deep sea's five numbers.
const STORM_DAY_STEPS = [
  133, 193, 131, 193, 225, 193, 110, 165, 192, 171, 206, 60, 222, 182, 122, 188, 112, 152, 108, 151, 134, 210, 144, 223,
];

// bytes: the file. Returns { err, tables, veil_cover }: tables.lit_near, .dark, .storm, .fog, .dawn, .morning, .afternoon, .dusk, .night
// and .crown (the night's trees) are 256 numbers each; veil_cover the bytes render/veil.mjs veil_cover_load takes (it checks their size).
export function light_load(bytes) {
  const out = { err: PACK_OK, tables: null, veil_cover: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_LIGHT, LIGHT_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const tables = {};
  for (let i = 0; i < LIGHT_TABLE_NAMES.length; i++) tables[LIGHT_TABLE_NAMES[i]] = pack_table_of(pack, i, 256);
  if (Object.values(tables).includes(null)) { out.err = PACK_ERR_PICTURE; return out; }
  // the storm by day takes art's steps (data/weather.mjs), set on the table as read: the same numbers each time
  for (let i = 0; i < STORM_DAY_STEPS.length; i += 2) tables.storm[STORM_DAY_STEPS[i]] = STORM_DAY_STEPS[i + 1];
  out.tables = tables;
  out.veil_cover = pack_table(pack, LIGHT_ENTRY_VEIL_COVER);
  return out;
}
