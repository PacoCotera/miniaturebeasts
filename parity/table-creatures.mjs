// Prints, for each replay of a directory rerun-all-12.sh wrote, how many presses differ on the creatures of the place and in which creature column (kind, tile, facing, state), and the total.

// usage: node parity/table-creatures.mjs <dir>
import { readdirSync, readFileSync } from 'node:fs';
import { CREATURE_COLUMNS } from './creatures-set.mjs';

const [dir] = process.argv.slice(2);
const labels = readdirSync(dir).filter((f) => f.endsWith('.line')).map((f) => f.replace('.line', '')).sort();
const columns = Object.keys(CREATURE_COLUMNS);
const counts = {};
let total = 0, presses = 0, replays_off = 0;
console.log(['replay'.padEnd(9), 'presses'.padStart(7), 'differ'.padStart(7), ...columns.map((c) => c.replace('creature ', '').padStart(7))].join(' '));
for (const label of labels) {
  const d = JSON.parse(readFileSync(dir + '/' + label + '.line', 'utf8'));
  if (d.error) { console.log(label.padEnd(9) + ' ' + d.error); continue; }
  const n = d.creature_wrong_presses;
  counts[label] = n;
  total += n;
  presses += d.presses + 1;
  if (n > 0) replays_off += 1;
  console.log([label.padEnd(9), String(d.presses + 1).padStart(7), String(n).padStart(7), ...columns.map((c) => String(d.fields[c].n - d.fields[c].ok).padStart(7))].join(' '));
}
console.log('replays ' + labels.length + ', with a differing creature set: ' + replays_off + ', presses ' + presses + ', differing ' + total);
