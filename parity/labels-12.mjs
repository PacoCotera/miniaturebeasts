// Adds up the pairs of differing check labels (reference word | rewrite word) over a folder of result lines of the full-loop pass, most frequent first. Counts only.
// usage: node parity/labels-12.mjs <dir> [part of a word to show only]
import { readdirSync, readFileSync } from 'node:fs';

const [dir, part] = process.argv.slice(2);
const total = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.line'))) {
  const t = readFileSync(dir + '/' + f, 'utf8').trim();
  if (!t) continue;
  const d = JSON.parse(t);
  const pairs = d.fields && d.fields['check label'] ? d.fields['check label'].pairs : {};
  for (const [k, v] of Object.entries(pairs)) total[k] = (total[k] || 0) + (typeof v === 'number' ? v : v.n || 1);
}
const rows = Object.entries(total).filter(([k]) => !part || k.includes(part)).sort((a, b) => b[1] - a[1]);
for (const [k, n] of rows.slice(0, 25)) console.log(n, k);
console.log('pairs:', rows.length, ' presses:', rows.reduce((s, r) => s + r[1], 0));
