// Lists the fields the converter left out of one or more old saves (field name, how many values, the plan step that takes it): names and counts only, summed over the saves.
// usage: node parity/dropped-12.mjs <list file: one save path per line>
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/store/save/convert.mjs';

const paths = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l);
const sum = {};
for (const path of paths) {
  const c = save_convert(JSON.parse(readFileSync(path, 'utf8')), Date.UTC(2026, 11, 1));
  for (const d of c.dropped || []) {
    const k = d.field + ' | step ' + d.step + ' | ' + d.why;
    const e = sum[k] || (sum[k] = { saves: 0, values: 0 });
    e.saves += 1; e.values += d.count;
  }
}
for (const [k, v] of Object.entries(sum).sort((a, b) => b[1].saves - a[1].saves)) console.log(`${v.saves} saves, ${v.values} values: ${k}`.slice(0, 230));
