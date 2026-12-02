// The realm's checker (docs/land-maker-port.md, rule 7; job rewrite-land-realm-1): the reference's slotBiome / slotBiomes, rawRealm, heightAt and fieldsAt beside the port's, every array by its bits.
//   node tools/land/check-realm-1.mjs [--all] [--part biome|raw|fields]    3 seeds by default, the 48 with --all
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). Nothing is added to it for this checker.
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, diff_doubles, diff_ints } from './ref.mjs';
import { land_slot_biome, land_slot_biomes, BIOME_WORDS } from '../../src/land/biome.mjs';

const VERSIONS = [1, 2, 3];
const ATLAS = 5;

async function open_ref() {
  const P = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  const regions = await import(pathToFileURL(P + 'logic/regions.mjs').href);
  const world = await import(pathToFileURL(P + 'gen7/world.mjs').href);
  return { regions, world };
}

function biome_check(ref) {
  return (seed) => {
    for (const v of VERSIONS) {
      for (let ay = 0; ay < ATLAS; ay++) {
        for (let ax = 0; ax < ATLAS; ax++) {
          const want = ref.regions.slotBiome(seed, ax, ay, v), got = BIOME_WORDS[land_slot_biome(seed, ax, ay, v)];
          if (want !== got) return { key: `slotBiome v${v} (${ax},${ay}) ${got} want ${want}`, index: ay * ATLAS + ax };
        }
      }
    }
    const all = ref.world.slotBiomes(seed), out = new Int8Array(25);
    land_slot_biomes(seed, out);
    for (let s = 0; s < 25; s++) if (BIOME_WORDS[out[s]] !== all[s]) return { key: 'slotBiomes', index: s };
    return null;
  };
}

const PARTS = {};
export function register_part(name, make) {
  PARTS[name] = make;
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const pi = args.indexOf('--part');
  const only = pi >= 0 ? args[pi + 1] : null;
  const ref = await open_ref();
  const seeds = seeds_of(all);
  let code = 0;
  const parts = { biome: biome_check, ...PARTS };
  for (const name of Object.keys(parts)) {
    if (only && only !== name) continue;
    code |= await run_module('realm-1 ' + name, seeds, parts[name](ref));
  }
  process.exit(code);
}

export { diff_doubles, diff_ints };
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
