// Which land of a seed's realm a bake tool works on, and where the land is kept (docs/land-maker-port.md, "Lands other than the Meadows").
// A land is named by its slot [across, down] in the realm's 5 x 5 grid; the Meadows are the centre [2,2]. The centre is kept in the
//   seed's own folder,
//   baked/land/<version>/seeds/<seed>/
// any other land inside it:
//   baked/land/<version>/seeds/<seed>/lands/<across>-<down>/
// Every bake tool takes its targets from land_targets() and its folder from land_dir(): the slot is read and the folder made in this
//   one place.
//   <seed>               the seed's Meadows         <seed>:<across>,<down>   one land of the seed
//   --slot <across>,<down>   the slot for every seed named (or for every seed of the set when none is named)
//   --ring1 <biome word>     every land of that biome beside the centre, for every seed named (or of the set)
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { ATLAS } from '../src/land/realm-k.mjs';
import { land_slot_biomes, BIOME_WORDS } from '../src/land/biome.mjs';

export const HOME_SLOT = [2, 2];   // the Meadows' slot (logic/regions.mjs CENTER); the first world of a seed lives there
const RING1 = [[2, 1], [3, 2], [2, 3], [1, 2]];   // north, east, south, west of the centre

export const is_home = (slot) => slot[0] === HOME_SLOT[0] && slot[1] === HOME_SLOT[1];
// How a log line names a land other than the Meadows (nothing for the Meadows).
export const land_word = (slot) => (is_home(slot) ? '' : ' land ' + slot.join('-'));
export const region_index = (slot) => slot[1] * ATLAS + slot[0];

// The folder of a land under the land root (baked/ or MB_LAND_ROOT): the seed's own for the centre, lands/<a>-<d>/ in it for another.
export function land_dir(root, seed, slot = HOME_SLOT) {
  const seed_dir = join(root, 'land', SET_LAND_VERSION, 'seeds', String(seed));
  return is_home(slot) ? seed_dir : join(seed_dir, 'lands', slot[0] + '-' + slot[1]);
}

export function slot_of(text) {
  const parts = text.split(',').map(Number);
  const inside = (value) => Number.isInteger(value) && value >= 0 && value < ATLAS;
  if (parts.length !== 2 || !parts.every(inside)) throw new Error('not a slot: ' + text);
  return parts;
}

// The biome word of the land at a slot of the seed's realm.
export function slot_biome_word(seed, slot) {
  const biomes = new Int8Array(ATLAS * ATLAS);
  land_slot_biomes(seed, biomes);
  return BIOME_WORDS[biomes[region_index(slot)]];
}

// The slots beside the centre of a seed's realm whose biome is `word`.
export function ring1_slots(seed, word) {
  return RING1.filter((slot) => slot_biome_word(seed, slot) === word);
}

// The seeds and slots of an argument list: { slot, ring1, words } with the words the seeds are named by (<seed> or <seed>:<across>,<down>).
function land_args(argv) {
  const out = { slot: HOME_SLOT, ring1: '', words: [] };
  for (let at = 0; at < argv.length; at++) {
    if (argv[at] === '--slot') out.slot = slot_of(argv[++at]);
    else if (argv[at] === '--ring1') out.ring1 = argv[++at];
    else if (!argv[at].startsWith('--')) out.words.push(argv[at]);
  }
  if (out.words.length === 0) out.words = SET_SEEDS.map(String);
  return out;
}

// The targets { seed, slot } an argument list names.
export function land_targets(argv) {
  const { slot, ring1, words } = land_args(argv);
  const targets = [];
  for (const word of words) {
    const [seed, at] = word.split(':').map((part, index) => (index === 0 ? Number(part) : part));
    if (ring1) for (const found of ring1_slots(seed, ring1)) targets.push({ seed, slot: found });
    else targets.push({ seed, slot: at === undefined ? slot : slot_of(at) });
  }
  return { targets };
}

// As a tool: `node tools/land-slot.mjs --ring1 <biome>` lists the lands, one line each: <seed> <across>,<down> (tools/bake-all.sh)
if (process.argv[1] === new URL(import.meta.url).pathname) {
  for (const { seed, slot } of land_targets(process.argv.slice(2)).targets) console.log(seed + ' ' + slot.join(','));
}
