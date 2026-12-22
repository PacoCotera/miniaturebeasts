// A pod's id spelled the way the reference spells it, into a fixed buffer of character codes (the first n of buf), so the genome seed's
// hash needs no string made per call and the Station's old save gets the same text. The three numbers are the pod's (state/hold.mjs): ida
// and idb as the kind says, which is the table below. Plain code with no state, so it has a C twin.
import { IDK_SLAB, IDK_NIGHT, IDK_MEAL } from './hold.mjs';
import { LAND_MEADOWS } from './save-limits.mjs';

const LETTER = [0x73, 0x6e, 0x70, 0x62, 0x72, 0x6d];   // s n p b r m, by IDK_*
const COLON = 0x3a;

// The digits of a whole number into buf from n; returns the new length (the pod's id here, a slab's key and feature in rules/pods.mjs).
export function pod_id_digits(buf, n, v) {
  let digits = 1;
  for (let t = v; t >= 10; t = Math.floor(t / 10)) digits += 1;
  let rest = v;
  for (let d = digits - 1; d >= 0; d--) {
    buf[n + d] = 0x30 + (rest % 10);
    rest = Math.floor(rest / 10);
  }
  return n + digits;
}

// Spells the id of kind idk with numbers ida and idb into buf; returns its length.
//   IDK_SLAB       s:<ida>:s<idb>   ida is the place's cell, idb the slab's feature number (the baked place's `s<idb>`)
//   IDK_NIGHT      n<ida>           ida is her id
//   IDK_MEAL       m<ida>:<idb>   ida is her id, idb the expedition
//   IDK_GROUND, IDK_LAID, IDK_RETURNED   p, b or r then <idb>   idb is the realm's count
// A pod of a land other than the Meadows has the land's atlas slot and a colon before all of it (7:n12): the same creature id or the same place
// and slab in two lands is not the same id. The Meadows keep the spelling they always had, so no pod of a running realm changes.
export function pod_id_spell(idk, ida, idb, buf, atlas = LAND_MEADOWS) {
  let n = 0;
  if (atlas !== LAND_MEADOWS) {
    n = pod_id_digits(buf, n, atlas);
    buf[n++] = COLON;
  }
  buf[n++] = LETTER[idk];
  if (idk === IDK_SLAB) {
    buf[n++] = COLON;
    n = pod_id_digits(buf, n, ida);
    buf[n++] = COLON;
    buf[n++] = LETTER[IDK_SLAB];
    return pod_id_digits(buf, n, idb);
  }
  if (idk === IDK_NIGHT) return pod_id_digits(buf, n, ida);
  if (idk === IDK_MEAL) {
    n = pod_id_digits(buf, n, ida);
    buf[n++] = COLON;
    return pod_id_digits(buf, n, idb);
  }
  return pod_id_digits(buf, n, idb);
}

// The same spelling as text, for the adapter of the old save and for tests.
export function pod_id_text(idk, ida, idb, atlas = LAND_MEADOWS) {
  const buf = new Uint8Array(16);
  const n = pod_id_spell(idk, ida, idb, buf, atlas);
  let s = '';
  for (let i = 0; i < n; i++) s += String.fromCharCode(buf[i]);
  return s;
}
