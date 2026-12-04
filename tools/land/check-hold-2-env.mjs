// The environment of the hold-2 checker (rewrite-land-hold-2-3): the reference's modules opened from LAND_REF (hold-1's, and the life's),
// and the port's records of the hold made once a worker on top of hold-1's
// environment (context, land record, decor, landmarks, plan rules).
//   open_hold_2_ref()    the reference's place, hold, landmarks, places, region, world and regions modules; the private copy needs the
//                        lines of check-hold-2-taps.mjs (the tap at holdOf and the exports of lifeOf, startsOf, hostOf)
//   env_hold_2()         hold-1's environment with E.content, E.LF, E.S (the hold's record) and E.life (one region's creatures)
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';
import { open_hold_ref, env_make } from './check-hold-1-env.mjs';
import { land_content_new } from '../../src/land/content.mjs';
import { land_life_new, land_lifes_new } from '../../src/land/life.mjs';
import { land_hold_new } from '../../src/land/hold.mjs';

export async function open_hold_2_ref() {
  const ref = await open_hold_ref();
  const logic = (file) => import(pathToFileURL(ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/logic/' + file).href);
  ref.world = await logic('world.mjs');
  ref.regions = await logic('regions.mjs');
  if (typeof ref.hold.lifeOf !== 'function' || typeof ref.hold.hostOf !== 'function') {
    throw new Error('LAND_REF has no export line in gen7/hold.mjs (node tools/land/check-hold-2-taps.mjs, ' + ref_root() + ')');
  }
  return ref;
}

export function env_hold_2() {
  const env = env_make();
  env.content = land_content_new(env.R, env.C.pl.ST);
  env.LF = land_lifes_new();
  env.S = land_hold_new(env.C, env.D, env.LM, env.LF, env.content);
  env.life = land_life_new();
  return env;
}
