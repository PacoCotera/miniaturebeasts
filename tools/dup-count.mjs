// Counts duplicated lines: a line is duplicated when it sits in a run of at least MIN consecutive non-trivial lines (trimmed, over 3 characters) that occurs again elsewhere (another place or file).
// usage: node tools/dup-count.mjs <dir> [min=6]   prints "<lines> duplicated lines in <blocks> blocks" and, with --list, each pair.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const MIN = Number(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 6);
const list = process.argv.includes('--list');

function walk(d, out) {
  for (const f of readdirSync(d)) {
    if (f === 'node_modules' || f === 'out' || f === 'baked' || f.startsWith('.')) continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) out.push(p);
  }
  return out;
}

const files = walk(dir, []);
const lines = [];   // { file, no, text }
for (const f of files) {
  const src = readFileSync(f, 'utf8').split('\n');
  src.forEach((t, i) => lines.push({ file: f, no: i + 1, text: t.trim() }));
  lines.push({ file: f, no: 0, text: '\u0000' + f });   // a break between files
}
const keep = (l) => l.text.length > 3;
const seen = new Map();
const dup = new Set();
let blocks = 0;
for (let i = 0; i + MIN <= lines.length; i++) {
  let ok = true;
  for (let k = 0; k < MIN; k++) if (!keep(lines[i + k]) || lines[i + k].no === 0) { ok = false; break; }
  if (!ok) continue;
  const key = lines.slice(i, i + MIN).map((l) => l.text).join('\n');
  if (seen.has(key)) {
    const j = seen.get(key);
    if (j !== i) {
      blocks++;
      if (list) console.log(`${lines[j].file}:${lines[j].no} = ${lines[i].file}:${lines[i].no}`);
      for (let k = 0; k < MIN; k++) { dup.add(j + k); dup.add(i + k); }
    }
  } else seen.set(key, i);
}
console.log(`${dup.size} duplicated lines (${blocks} window matches, min run ${MIN}) in ${dir}`);
