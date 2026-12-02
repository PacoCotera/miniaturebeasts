// Lists, for each replay of a folder of result lines, the presses where the check label differs in a pair that holds the given word. Counts and press numbers only.
// usage: node parity/labels-where-12.mjs <dir> <part of a word>
import { readdirSync, readFileSync } from 'node:fs';

const [dir, part] = process.argv.slice(2);
for (const f of readdirSync(dir).filter((x) => x.endsWith('.line'))) {
  const t = readFileSync(dir + '/' + f, 'utf8').trim();
  if (!t) continue;
  const d = JSON.parse(t);
  const c = d.fields && d.fields['check label'];
  if (!c) continue;
  for (const [k, v] of Object.entries(c.pairs)) {
    if (k.includes(part)) console.log(f, k, JSON.stringify(v).slice(0, 60), 'first', JSON.stringify(c.first).slice(0, 80));
  }
}
