// The reader of the light's pack (baked/pack/light.pack, parity/bake-light.mjs): the tables the day's parts draw the world through,
// as byte tables over the 256 palette numbers, and the veil's cover table. The bytes come in from the caller; a bad file comes back
// as a code (store/pack.mjs), not a throw.
import { LIGHT_TABLE_NAMES, LIGHT_ENTRY_VEIL_COVER, LIGHT_ENTRIES } from '../data/day.mjs';
import { LIGHT_STEPS, steps_set } from '../data/light-steps.mjs';
import { PACK_LIGHT } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// Art's signed steps of 2026-12-23 for the storm by day, a flat list of (number, the number it takes):
// the tufts and the bushes, the deep sea's five numbers, then the pale meadow's three.
const STORM_DAY_STEPS = [
  133, 193, 131, 193, 225, 193, 110, 165, 192, 171, 206, 60, 222, 182, 122, 188, 112, 152, 108, 151, 134, 210, 144, 223,
  227, 182, 217, 171, 240, 193,
];

// The Hills heather's bloom (palette number 64, no other picture draws it) in rain by day and at dusk: the palette's dull plums, numbers
// 212 and 197 (assets/walk/palette.json, range 'heather'), for the slate the storm table and the brown the dusk table gave it. The dark
// table, which shows the bloom out of sight, sends each as it sent the number before.
const HEATHER_BLOOM = 64;
const HEATHER_BLOOM_RAIN = 212;
const HEATHER_BLOOM_DUSK = 197;
const OLIVE_FOR_DUSK_PLUM = 195; // 8f884a, for the numbers that gave 197 (948d4d, olive)
const OLIVE_FOR_RAIN_PLUM = 204; // 9d9451, for the numbers that gave 212

// Numbers 197 and 212 were taken by the heather's plums, but other tables already sent colours to them: those go to the olives 195 and
// 204 (almost the same colour, nearly the same dark answer), so only the bloom reaches the plums.
function olives_back(tables) {
  for (const name of LIGHT_TABLE_NAMES) {
    const table = tables[name];
    for (let colour = 0; colour < 256; colour++) {
      if (table[colour] === HEATHER_BLOOM_DUSK) table[colour] = OLIVE_FOR_DUSK_PLUM;
      else if (table[colour] === HEATHER_BLOOM_RAIN) table[colour] = OLIVE_FOR_RAIN_PLUM;
    }
  }
}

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
  steps_set(tables.storm, STORM_DAY_STEPS);
  // and the water's and the leaf ground's on the afternoon's, the dusk's and the night's
  for (const part of Object.keys(LIGHT_STEPS)) steps_set(tables[part], LIGHT_STEPS[part]);
  olives_back(tables);
  tables.dark[HEATHER_BLOOM_RAIN] = tables.dark[tables.storm[HEATHER_BLOOM]];
  tables.dark[HEATHER_BLOOM_DUSK] = tables.dark[tables.dusk[HEATHER_BLOOM]];
  tables.storm[HEATHER_BLOOM] = HEATHER_BLOOM_RAIN;
  tables.dusk[HEATHER_BLOOM] = HEATHER_BLOOM_DUSK;
  out.tables = tables;
  out.veil_cover = pack_table(pack, LIGHT_ENTRY_VEIL_COVER);
  return out;
}
