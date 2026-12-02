// For a NO_PLATE or ONE_PLATE set: every press where a field that carries the dark Probe's words (message, bottom line, check label) differs, and the reference's words there contain a dark word (dark, fell, pods, lost, flag, Probe)
// or the Probe was dark there. Prints each such press; with none, the dark words are equal wherever they appear.
// usage: node parity/sum-dark-words-12.mjs <folder>
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const DARK = /dark|fell|pods|lost|flag|Probe/i;
let shown = 0, presses = 0, darkSteps = 0;
for (const f of readdirSync(dir).filter((n) => n.endsWith('.line')).sort()) {
  const label = f.replace('.line', '');
  const l = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const rec = JSON.parse(readFileSync(join(dir, label + '.json'), 'utf8'));
  darkSteps += rec.steps.filter((s) => s.sk && s.sk.dark === 1).length;
  for (const field of ['message', 'bottom line', 'check label']) {
    const v = l.fields[field];
    if (!v) continue;
    presses += v.n - v.ok;
    for (const m of v.first) {
      const dark = rec.steps[m.press - 1] && rec.steps[m.press - 1].sk && rec.steps[m.press - 1].sk.dark === 1;
      if (String(m.reference).match(DARK) && (dark || String(m.reference).match(/dark|fell|pods lie|Probe is/i))) { shown += 1; console.log(label, field, m.press, JSON.stringify(m.reference), '|', JSON.stringify(m.rewrite)); }
    }
  }
}
console.log(`${darkSteps} dark presses recorded; ${presses} word differences in all (of which ${shown} shown here carry dark words; only the first few of each field are listed by the checker)`);
