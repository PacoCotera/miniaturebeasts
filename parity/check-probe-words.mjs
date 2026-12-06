// Step 11a: every word of the Probe screen and of her page is found in the reference's own text (index.html and its words and tuning tables), so none is retyped wrong.
// usage: node parity/check-probe-words.mjs <reference tree>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as probe from '../src/data/probe-words.mjs';
import * as her from '../src/data/her-words.mjs';

const root = join(process.argv[2], 'prototypes/exploration');
const text = ['index.html', 'src/data/words.mjs', 'src/data/tuning.mjs', 'src/data/field-lines.mjs'].map((f) => readFileSync(join(root, f), 'utf8')).join('\n');
let bad = 0;
let n = 0;
for (const mod of [probe, her]) {
  for (const [name, value] of Object.entries(mod)) {
    for (const s of Array.isArray(value) ? value : [value]) {
      if (typeof s !== 'string' || s.length === 0) continue;
      n += 1;
      // a word is written in single quotes in the source; a one-letter or number-only piece (a joiner) is found as part of a longer string
      if (!text.includes(s)) { console.log('NOT IN THE REFERENCE: ' + name + ' = ' + JSON.stringify(s)); bad += 1; }
    }
  }
}
console.log(n + ' words checked, ' + bad + ' missing');
process.exit(bad === 0 ? 0 : 1);
