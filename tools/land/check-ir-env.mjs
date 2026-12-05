// The environment of the IR checker (rewrite-land-ir-1-3): the reference opened from LAND_REF
// (as it stands: no export or tap line is needed),
// and the port's records of the whole chain made once a worker: the context and the decor (hold-1's environment), the hold's record
// (hold-2's), the sea record, the IR record, and the rules the bake and the layout read.
//   open_ir_env()          the worker's world: R (the reference), E (the port's records), O (the IR record), rules (rules_read), lay (the
//                          layout's rules)
//   env_ir_seed(W, seed)   makes the seed's context, land record and decor for the port
import { readFileSync } from 'node:fs';
import { openReference } from './ref.mjs';
import { rules_read } from './rules-read.mjs';
import { json, env_seed } from './check-hold-1-env.mjs';
import { env_hold_2 } from './check-hold-2-env.mjs';
import { land_sea_new } from '../../src/land/sea.mjs';
import { land_ir_new } from '../../src/land/ir.mjs';
import { land_layout_rules } from '../../src/land/layout.mjs';

const BAKED = new URL('../../baked/', import.meta.url);

// ref false: the port alone (a memory run does not open the reference, which would count in the process).
export async function open_ir_env(ref = true) {
  const reference = ref ? await openReference() : null;
  const env = env_hold_2();
  const tone = json('map-rules.json').tone;
  const tiles = JSON.parse(readFileSync(new URL('../../assets/tiles/tileset.json', import.meta.url), 'utf8'));
  const baked = JSON.parse(readFileSync(new URL('land-rules/terrain-baked.json', BAKED), 'utf8'));
  return {
    R: reference, E: env, O: land_ir_new(env.D, env.S, land_sea_new(), { decor: env.R, tone, terrains: json('terrain.json') }), rules
      : rules_read(),
    lay: land_layout_rules(tiles.sprites, baked.terrains),
  };
}

export function env_ir_seed(env, seed) {
  env_seed(env.E, seed);
}
