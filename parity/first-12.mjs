// Prints, for one result line of the full-loop pass, each differing field's first presses and what each side said (the words in full; numbers and tiles as they are in the line). For finding a cause; the output is
// not for the committed report where the replay is a save of his.
// usage: node parity/first-12.mjs <label> [<field name>]
import { readFileSync } from 'node:fs';

const [label, only] = process.argv.slice(2);
const d = JSON.parse(readFileSync(new URL('../.scratch/parity12/' + label + '.line', import.meta.url).pathname, 'utf8'));
console.log(`${label}: ${d.presses} presses, first state difference at press ${d.first_state_press}, keys ${JSON.stringify(d.keys)}, left-out checks ${JSON.stringify(d.left_out_checks)}`);
for (const [k, v] of Object.entries(d.fields)) {
  if (v.ok === v.n || (only && k !== only)) continue;
  console.log(`${k}: ${v.n - v.ok} of ${v.n} differ; presses ${v.presses.slice(0, 12).join(',')}`);
  for (const f of v.first.slice(0, 3)) console.log(`   press ${f.press}: reference ${JSON.stringify(f.reference).slice(0, 160)}; rewrite ${JSON.stringify(f.rewrite).slice(0, 160)}`);
}
