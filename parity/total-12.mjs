// Sums the result lines of several families into one table: for each field the presses equal and compared, and the totals of replays and presses. Counts only.
// usage: node parity/total-12.mjs <family prefix> [more prefixes]
import { readdirSync, readFileSync } from 'node:fs';

const DIR = process.env.LINES_DIR ? process.env.LINES_DIR + '/' : new URL('../.scratch/parity12/', import.meta.url).pathname;   // LINES_DIR: the folder of the result lines (a rerun's out dir)
const fields = {};
let replays = 0, state_ok = 0, all_ok = 0, presses = 0, state_ok_presses = 0, all_ok_presses = 0;
for (const prefix of process.argv.slice(2)) {
  for (const f of readdirSync(DIR).filter((x) => x.startsWith(prefix) && x.endsWith('.line'))) {
    const text = readFileSync(DIR + f, 'utf8').trim();
    if (!text) continue;
    const d = JSON.parse(text);
    if (d.error) continue;
    replays += 1;
    if (d.state_wrong_presses === 0) state_ok += 1;
    if (d.wrong_presses === 0) all_ok += 1;
    presses += d.presses + 1;
    state_ok_presses += d.presses + 1 - d.state_wrong_presses;
    all_ok_presses += d.presses + 1 - d.wrong_presses;
    for (const [k, v] of Object.entries(d.fields)) { const t = fields[k] || (fields[k] = { n: 0, ok: 0 }); t.n += v.n; t.ok += v.ok; }
  }
}
console.log(`replays ${replays}, equal on state ${state_ok}, equal on state and words ${all_ok}; presses ${presses}, equal on state ${state_ok_presses} (${(100 * state_ok_presses / presses).toFixed(1)}%), on state and words ${all_ok_presses} (${(100 * all_ok_presses / presses).toFixed(1)}%)`);
for (const [k, t] of Object.entries(fields)) console.log(`  ${k}: ${t.ok} of ${t.n} (${(100 * t.ok / t.n).toFixed(1)}%)`);
