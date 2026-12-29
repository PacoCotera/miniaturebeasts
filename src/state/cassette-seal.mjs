// The cassettes a crate carries: an End seals the satchel's cassettes into the crate it makes (state/bay.mjs bay_seal).
import { CASSETTE_CARRIED, CASSETTE_SEALED } from '../data/cassette.mjs';

// An End seals the satchel's cassettes into the crate: each leaves the satchel (state sealed) and its number goes into `into`,
// in the set's order. Returns how many.
export function cassette_seal(cassettes, into) {
  let count = 0;
  for (let k = 0; k < cassettes.count && count < into.length; k++) {
    if (cassettes.state[k] !== CASSETTE_CARRIED) continue;
    cassettes.state[k] = CASSETTE_SEALED;
    into[count] = k;
    count += 1;
  }
  return count;
}
