// The lines of the terrain-3 checker, laid into the private copy of the reference at LAND_REF (docs/land-maker-port.md, rule 7; job
// rewrite-land-terrain-3-3).
// usage: LAND_REF=<private copy> node tools/land/check-terrain-3-taps.mjs     (idempotent: a copy that has them is left as it is)
// gen7/place.mjs gets the stage taps of check-terrain-2-taps.mjs (the window's marks), and two lines of its own:
//   export { landOf };    (the page does not export it; the decor's checker adds the same line)
//   a tap at the head of topsOf: if (globalThis.LAND_TAP) globalThis.LAND_TAP('mark', 'topsOf', { t, recipe, pathTop }); it hands over the
//   arguments of the tops, which the stage clock's marks do not carry (the recipe and the path tops as they stand when the tops run)
// Nothing else of the reference is changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { ref_root } from './ref.mjs';
import { apply_taps } from './check-terrain-2-taps.mjs';

const TOPS_HEAD = 'function topsOf(t, recipe, W, H, pathTop = null) {';
const TOPS_TAP = "  if (globalThis.LAND_TAP) globalThis.LAND_TAP('mark', 'topsOf', { t, recipe, pathTop });";
const EXPORT_LAND = 'export { landOf };';

export function apply_terrain_3_taps(file) {
  const laid = apply_taps(file);
  let src = readFileSync(file, 'utf8');
  const tapped = src.includes("'topsOf'");
  const exported = src.includes(EXPORT_LAND);
  if (tapped && exported) return laid;
  if (!tapped) {
    if (src.indexOf(TOPS_HEAD) < 0) throw new Error('the reference has no ' + TOPS_HEAD);
    src = src.replace(TOPS_HEAD, () => TOPS_HEAD + '\n' + TOPS_TAP);
  }
  if (!exported) src = src.replace(/\n*$/, '\n') + EXPORT_LAND + '\n';
  writeFileSync(file, src);
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('check-terrain-3-taps.mjs')) {
  const file = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/place.mjs';
  console.log(apply_terrain_3_taps(file) ? 'tap lines laid into ' + file : 'tap lines already in ' + file);
}
