// The lines of the hold-2 checker, laid into the private copy of the reference at LAND_REF (docs/land-maker-port.md, rule 7; job
// rewrite-land-hold-2-3). usage: LAND_REF=<private copy> node tools/land/check-hold-2-taps.mjs     (idempotent: a copy that has them is
// left as it is) gen7/hold.mjs gets two edits and nothing else of the reference is changed:
//   a tap at the head of holdOf: if (globalThis.LAND_TAP) globalThis.LAND_TAP('holdOf',
//     a); it hands over the record irOf (place.mjs:1210) gives
//   the hold, which the checker then runs through the reference's holdOf and the port's land_hold
//   export { lifeOf, startsOf, hostOf };   (the page does not export them)
import { readFileSync, writeFileSync } from 'node:fs';
import { ref_root } from './ref.mjs';

const HEAD = 'export function holdOf(a) {';
const TAP = " if (globalThis.LAND_TAP) globalThis.LAND_TAP('holdOf', a);";
const EXPORTS = 'export { lifeOf, startsOf, hostOf };';

export function apply_hold_2_taps(file) {
  let src = readFileSync(file, 'utf8');
  if (src.includes("LAND_TAP('holdOf'") && src.includes(EXPORTS)) return false;
  if (src.indexOf(HEAD) < 0) throw new Error('the reference has no ' + HEAD);
  src = src.replace(HEAD, () => HEAD + TAP).replace(/\n*$/, '\n') + EXPORTS + '\n';
  writeFileSync(file, src);
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('check-hold-2-taps.mjs')) {
  const file = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/hold.mjs';
  console.log(apply_hold_2_taps(file) ? 'tap lines laid into ' + file : 'tap lines already in ' + file);
}
