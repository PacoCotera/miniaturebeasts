// Totals of the result lines in one directory (the output of parity/rerun-all-12.sh): replays equal on state, presses equal on state, and the replays that still differ with their first press.
// Counts only, never a value of a save.
// usage: node parity/total-dir-12.mjs <dir with the .line files> [label ...]      (labels: only those replays)
import { readdirSync, readFileSync } from 'node:fs';

const [dir, ...only] = process.argv.slice(2);
const names = readdirSync(dir).filter((f) => f.endsWith('.line') && (only.length === 0 || only.includes(f.replace('.line', '')))).sort();
let replays = 0, whole = 0, presses = 0, equal = 0;
const differ = [];
for (const f of names) {
  const text = readFileSync(dir + '/' + f, 'utf8').trim();
  if (!text) continue;
  const d = JSON.parse(text);
  if (d.error) continue;
  replays += 1;
  presses += d.presses + 1;
  equal += d.presses + 1 - d.state_wrong_presses;
  if (d.state_wrong_presses === 0) whole += 1;
  else differ.push(`${f.replace('.line', '')} first at press ${d.first_state_press}, ${d.state_wrong_presses} presses`);
}
console.log(`replays ${replays}, equal on state ${whole}, presses ${presses}, equal on state ${equal}`);
for (const l of differ) console.log(l);
