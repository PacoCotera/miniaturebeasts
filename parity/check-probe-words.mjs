// Step 11a: every word of the Probe screen and of her page is found in the reference's own text (index.html and its words and tuning tables), so none is retyped wrong.
// usage: node parity/check-probe-words.mjs <reference tree>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as probe from '../src/data/probe-words.mjs';
import * as her from '../src/data/her-words.mjs';

const root = join(process.argv[2], 'prototypes/exploration');
const text = ['index.html', 'src/data/words.mjs', 'src/data/tuning.mjs', 'src/data/field-lines.mjs'].map((f) => readFileSync(join(root, f), 'utf8')).join('\n');
// Words released since the reference that the editor passed as they stand (12-26, bus 3f880f): the landmark and map-mark names and the
// habit names, samples and own samples of the habits added after the reference.
const RELEASED = new Set(['Landmarks \u00b7 ', 'Map marks', 'trundling to fruit', 'napping', 'lighting her tail tip', 'finding dew',
  'slats to the sun', 'bouncing about', 'gazing straight up', 'digging in the stones', 'digging up a bank',
  'swaying with the stems', 'airing her scales',
  'hopping down a slope', 'standing firm', 'lumbering to the next fruit', 'gold fleck', 'downy feather', 'shed scale', 'tuft of fleece',
  'tuft of coat', 'tuft of her plume',
  // the Probe's price lines (editor, bus 2aa70d3359, probe-upgrade-words-1)
  'Tier 2 \u00b7 needs ', 'Station \u00b7 Companion room \u00b7 Upgrade']);
let bad = 0;
let n = 0;
for (const mod of [probe, her]) {
  for (const [name, value] of Object.entries(mod)) {
    for (const s of Array.isArray(value) ? value : [value]) {
      if (typeof s !== 'string' || s.length === 0) continue;
      n += 1;
      // a word is written in single quotes in the source; a one-letter or number-only piece (a joiner) is found as part of a longer string
      if (!text.includes(s) && !RELEASED.has(s)) { console.log('NOT IN THE REFERENCE: ' + name + ' = ' + JSON.stringify(s)); bad += 1; }
    }
  }
}
console.log(n + ' words checked, ' + bad + ' missing');
process.exit(bad === 0 ? 0 : 1);
