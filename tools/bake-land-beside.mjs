// Which land lies beyond each side of the Meadows, for each seed of the set (src/data/land-beside.mjs).
// Read from the realm's own atlas (land/biome.mjs land_slot_biomes: the 5 x 5 slots, the Meadows the centre) and from the baked folders
// (tools/land-slot.mjs land_dir): the slot beside the centre on a side holds a land of the atlas; it is baked when its folder holds a
// manifest. A side is 0 when no slot lies there, LAND_UNBAKED when a land lies there that is not baked, else LAND_BAKED + the slot's
// number in the atlas (across + 5 * down).
// usage: node tools/bake-land-beside.mjs [land root]     writes src/data/land-beside.mjs (LAND_BESIDE, LAND_BESIDE_KIND);
//   src/data/land-beside.test.mjs reads its compute
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { LAND_NONE, LAND_UNBAKED, LAND_BAKED, LANDK_MEADOWS, LANDK_CLIFFS, LANDK_HILLS, LANDK_TALLWOOD } from '../src/data/map.mjs';
import { ATLAS, BIOME_FELLS, BIOME_DOWNS, BIOME_TALLWOOD, land_slot_biomes } from '../src/land/biome.mjs';
import { HOME_SLOT, land_dir, region_index } from './land-slot.mjs';

// N, S, W, E (data/place-file.mjs PLACE_SIDE_*): the slot step each takes from the Meadows
export const SIDE_STEP = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const root = fileURLToPath(new URL('..', import.meta.url));

// The four sides of one seed. `base` is the folder that holds land/<version>/seeds/.
export function land_beside_of(base, seed) {
  return SIDE_STEP.map(([dx, dy]) => {
    const slot = [HOME_SLOT[0] + dx, HOME_SLOT[1] + dy];
    if (slot.some((at) => at < 0 || at >= ATLAS)) return LAND_NONE;
    return existsSync(land_dir(base, seed, slot) + '/manifest.bin') ? LAND_BAKED + region_index(slot) : LAND_UNBAKED;
  });
}

export const land_beside_all = (base) => SET_SEEDS.map((seed) => land_beside_of(base, seed));

// The kind (data/map.mjs LANDK_) of the baked land beside each side of one seed's Meadows, else LANDK_MEADOWS (no land baked there).
export function land_kind_beside_of(base, seed) {
  const biomes = new Int8Array(ATLAS * ATLAS);
  land_slot_biomes(seed, biomes);
  const kind_of = new Map([[BIOME_FELLS, LANDK_CLIFFS], [BIOME_DOWNS, LANDK_HILLS], [BIOME_TALLWOOD, LANDK_TALLWOOD]]);
  const kind = (side) => (side >= LAND_BAKED ? kind_of.get(biomes[side - LAND_BAKED]) : undefined) ?? LANDK_MEADOWS;
  return land_beside_of(base, seed).map(kind);
}

export const land_kind_beside_all = (base) => SET_SEEDS.map((seed) => land_kind_beside_of(base, seed));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = land_beside_all(process.argv[2] || root + 'baked');
  const rows = all.map((sides) => '  ' + sides.join(', ') + ',');
  const out = [
    '// Which land lies beyond each side of the Meadows: for each seed of SET_SEEDS, in its order, four numbers for the sides N, S, W, E.',
    '// 0 no land (the map\'s edge is the realm\'s), 1 a land that is not baked yet, else 2 + the land\'s slot in the realm\'s atlas',
    '// (across + 5 * down). Written by tools/bake-land-beside.mjs from the realm\'s atlas and the baked folders; never edited by hand.',
    'export const LAND_BESIDE = [',
    ...rows,
    '];',
    '// The kind of each baked land (data/map.mjs LANDK_CLIFFS, LANDK_HILLS, LANDK_TALLWOOD), in the same order; 0 where no land is baked.',
    'export const LAND_BESIDE_KIND = [',
    ...land_kind_beside_all(process.argv[2] || root + 'baked').map((sides) => '  ' + sides.join(', ') + ','),
    '];',
    ''
  ];
  writeFileSync(root + 'src/data/land-beside.mjs', out.join('\n'));
  const count = [0, 0, 0];
  for (const sides of all) for (const side of sides) count[Math.min(side, LAND_BAKED)]++;
  console.log('sides: none ' + count[0] + ', not baked ' + count[1] + ', baked ' + count[2] + ' (of ' + all.length * 4 + ')');
}
