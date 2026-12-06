// For each replay of a result directory (rerun-all-12.sh) that differs on state: the state fields that differ, each with the first press and how many presses, to name the cause. Field names and counts only.
// usage: node parity/fields-dir-12.mjs <dir> [label ...]
import { readdirSync, readFileSync } from 'node:fs';

const [dir, ...only] = process.argv.slice(2);
const WORDS = ['check label', 'bottom line', 'message'];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.line')).sort()) {
  const label = f.replace('.line', '');
  if (only.length && !only.includes(label)) continue;
  const text = readFileSync(dir + '/' + f, 'utf8').trim();
  if (!text) continue;
  const d = JSON.parse(text);
  if (d.error || d.state_wrong_presses === 0) continue;
  const parts = [];
  for (const k of Object.keys(d.fields)) {
    const v = d.fields[k];
    if (WORDS.includes(k) || v.ok === v.n) continue;
    const first = v.presses && v.presses.length ? v.presses[0] : '?';
    parts.push(`${k} ${v.n - v.ok} (from ${first})`);
  }
  console.log(`${label}: ${parts.join(', ')}`);
}
