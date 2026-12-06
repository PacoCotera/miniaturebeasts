// The pin's Station for the tests that run its own rules (step 9c2, 9g): the reference's `station/src/state.mjs` loaded from the unpacked
// pin (parity/ref-unpack.sh) with its species frames, or null when the pin is
// not unpacked; a store that remembers every key it was asked for; and the Station's own turn on the stored
// document. Test support only, never loaded by the page.
// Where the pin is: the folder named by the environment variable MB_PIN (it holds station/ and species/), else .scratch/refx/prototypes
// of the tree (tools/worktree-ready.sh links it).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HERE = new URL('../../.scratch/refx/prototypes/station/src/state.mjs', import.meta.url).pathname;
const PIN = process.env.MB_PIN ? process.env.MB_PIN + '/station/src/state.mjs' : HERE;
export const pin = existsSync(PIN) ? await import(PIN) : null;
if (pin) {   // the species frames, as the Station's own tests load them (the page fetches them)
  const root = dirname(dirname(dirname(PIN)));
  const dir = join(root, 'species/frames/language');
  const genome = await import(join(root, 'station/src/genome.mjs'));
  genome.setFrames(readdirSync(dir).filter((name) => name.startsWith('species-')).map((name) => JSON.parse(readFileSync(join(dir, name),
    'utf8'))));
}
export const PIN_SKIP = { skip: pin ? false : 'the pin is not unpacked (parity/ref-unpack.sh): the Station\'s own rules are not here' };
export const NOW = 1790000000000;

// A store that remembers every key it was asked for. It has no remove: an adapter that deleted a key would have nothing to call.
export function store_new(start) {
  const map = new Map(Object.entries(start || {}));
  const asked = [];
  return { map, asked, getItem(k) { asked.push(k); return map.has(k) ? map.get(k) : null; },
    setItem(k, value) { asked.push(k); map.set(k, String(value)); } };
}

// The Station's own part of the save, as the pin makes and keeps it: read the stored document, run `fn(st, sv)` on its part (fresh at the
// first read, as `adopt` does), write it back with the Companion's fields as stored.
export function station_acts(store, key, fn) {
  const sv = JSON.parse(store.getItem(key));
  if (!sv.st || sv.st.wid !== sv.wid) sv.st = pin.freshSt(sv.wid, sv.turn || 0, NOW);
  sv.st = pin.normalize(pin.migrate(sv.st, NOW, sv), NOW);
  const result = fn(sv.st, sv);
  store.setItem(key, JSON.stringify(sv));
  return result;
}
