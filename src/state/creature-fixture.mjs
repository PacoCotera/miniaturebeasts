// A creature spec for a test: the fields named, the rest at creature_spec_new()'s start values.
import { creature_spec_new } from './creature.mjs';

export function cr_spec(fields) {
  return Object.assign(creature_spec_new(), fields);
}
