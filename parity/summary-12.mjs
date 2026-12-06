// Counts over the result lines of one family: how many replays differ already at the start (press 0), in which fields; how many stand on fewer places than their save needs; the left-out checks by label.
// usage: node parity/summary-12.mjs <family prefix>
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../.scratch/parity12/', import.meta.url).pathname;
const prefix = process.argv[2];
const start_fields = {};
const first = {};
let n = 0, at_start = 0, capped = 0, needed_max = 0;
const left = {};
for (const f of readdirSync(DIR).filter((x) => x.startsWith(prefix) && x.endsWith('.line'))) {
  const text = readFileSync(DIR + f, 'utf8').trim();
  if (!text) continue;
  const d = JSON.parse(text);
  if (d.error) continue;
  n += 1;
  if (d.places_needed > d.places_held) capped += 1;
  needed_max = Math.max(needed_max, d.places_needed);
  let any = false;
  for (const [k, v] of Object.entries(d.fields)) if (!['check label', 'bottom line', 'message'].includes(k) && v.presses.includes(0)) { start_fields[k] = (start_fields[k] || 0) + 1; any = true; }
  if (any) at_start += 1;
  const bucket = d.first_state_press < 0 ? 'none' : d.first_state_press === 0 ? 'at the start' : d.first_state_press <= 25 ? 'press 1-25' : d.first_state_press <= 75 ? 'press 26-75' : 'press 76-150';
  first[bucket] = (first[bucket] || 0) + 1;
  for (const [k, c] of Object.entries(d.left_out_checks || {})) left[k] = (left[k] || 0) + c;
}
console.log(`${prefix}: ${n} replays; differing already at the start: ${at_start} (${JSON.stringify(start_fields)}); first state difference: ${JSON.stringify(first)}; saves needing more places than the game holds: ${capped} (largest need ${needed_max})`);
console.log('✓ presses left out because the reference label is an act not built (label: count): ' + JSON.stringify(left));
