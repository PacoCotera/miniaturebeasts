// The tap lines of the terrain-2 checker (docs/land-maker-port.md, rule 7; job rewrite-land-terrain-2-3), laid into the private copy of
// the reference at LAND_REF.
// usage: LAND_REF=<private copy> node tools/land/check-terrain-2-taps.mjs     (idempotent: a copy that has them is left as it is)
// One tap line beside every stg(label) call of windowOf (gen7/place.mjs), and three marks the reference's stage clock does not have, so a
// stage of the port is checked alone:
// if (globalThis.LAND_TAP) globalThis.LAND_TAP('mark', '<label>', { <the arrays of the window and of the stage's outputs, live: the
// checker copies them at once> });
// the stage clock's own labels: fields, ground, pools+bays, shore, wide-water shore, majority+minFeature, coast, raised, cliff
// minFeature, streams, trails+gates, settle, fade, gaps+spurs, tops;
// the marks added: 'gates' (after openGates and its settling), 'gap rounds' (after the three rounds of cutThicketGaps), 'spurs' (after
// the way ups' spurs).
// Nothing else of the reference is changed; the export line of gen7/place.mjs (windowGaps) is the reference's own.
import { readFileSync, writeFileSync } from 'node:fs';
import { ref_root } from './ref.mjs';

const TAP = (label, payload) => `if (globalThis.LAND_TAP) globalThis.LAND_TAP('mark', '${label}', { ${payload} });`;

// [the text of the reference, the label, the payload, where: 'after' the text or 'before' it]
const EDITS = [
  ["if (stg) stg('start');", 'start', '', 'after'],
  ["if (stg) stg('fields');", 'fields', 't, forest, rock, wet, scrub, push', 'after'],
  ["if (stg) stg('ground');", 'ground', 't, shoreOf', 'after'],
  ["if (stg) stg('pools+bays');", 'pools+bays', 't, shoreOf', 'after'],
  ["if (stg) stg('shore');", 'shore', 't', 'after'],
  ["if (stg) stg('wide-water shore');", 'wide-water shore', 't', 'after'],
  ["if (stg) stg('majority+minFeature');", 'majority+minFeature', 't', 'after'],
  ["if (stg) stg('coast');", 'coast', 't', 'after'],
  ["if (stg) stg('raised');", 'raised', 't, raised, recipe', 'after'],
  ["if (stg) stg('cliff minFeature');", 'cliff minFeature', 't, raised', 'after'],
  ["snap('streams'); if (stg) stg('streams');", 'streams', 't, raised, streamMask, portHold, wayups, fallsSlots, streamRuns', 'after'],
  ["snap('trail'); if (stg) stg('trails+gates');", 'trails+gates', 't, ground, lane, pathTop, topFree', 'after'],
  ["snap('settle1'); if (stg) stg('settle');", 'settle', 't, lane', 'after'],
  ["snap('fade1'); if (stg) stg('fade');", 'fade', 't, lane', 'after'],
  ["  const gaps = new Uint8Array(W * H);", 'gates', 't, gate, lane', 'before'],
  ["  // the way up's foot (f4 fix 8): where no path reaches the foot", 'gap rounds', 't, gate, lane, gaps', 'before'],
  ["  // one more ford (F6): in the middle of every stretch", 'spurs', 't, lane, pathTop', 'before'],
  ["if (stg) stg('gaps+spurs');", 'gaps+spurs', 't, streamMask, pathTop', 'after'],
  ["const topLayer = topsOf(t, recipe, W, H, pathTop); if (stg) stg('tops');", 'tops', 't', 'after'],
];

export function apply_taps(file) {
  let src = readFileSync(file, 'utf8');
  if (src.includes("LAND_TAP('mark'")) return false;
  for (const [text, label, payload, where] of EDITS) {
    const first = src.indexOf(text);
    if (first < 0 || src.indexOf(text, first + 1) >= 0) throw new Error('the reference has not exactly one: ' + text);
    const tap = TAP(label, payload);
    src = where === 'after' ? src.replace(text, () => text + ' ' + tap) : src.replace(text, () => '  ' + tap + '\n' + text);
  }
  writeFileSync(file, src);
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('check-terrain-2-taps.mjs')) {
  const file = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/place.mjs';
  console.log(apply_taps(file) ? 'tap lines laid into ' + file : 'tap lines already in ' + file);
}
