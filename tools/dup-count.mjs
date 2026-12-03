// Counts duplicated lines: a line is duplicated when it sits in a run of at least MIN consecutive non-trivial lines (trimmed, over 3 characters) that occurs again elsewhere (another place or file).
// dup_count(dir) is what tools/check-structure.mjs reads: { lines, blocks, pairs } with each pair as "file:line = file:line".
// usage: node tools/dup-count.mjs <dir> [min=6]   prints "<lines> duplicated lines in <blocks> blocks" and, with --list, each pair.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function walk(d, out) {
  for (const f of readdirSync(d)) {
    if (f === 'node_modules' || f === 'out' || f === 'baked' || f.startsWith('.')) continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) out.push(p);
  }
  return out;
}

const keep = (l) => l.text.length > 3;

export function dup_count(dir, min = 6) {
  const lines = [];   // { file, no, text }
  for (const f of walk(dir, [])) {
    readFileSync(f, 'utf8').split('\n').forEach((t, i) => lines.push({ file: f, no: i + 1, text: t.trim() }));
    lines.push({ file: f, no: 0, text: '\u0000' + f });   // a break between files
  }
  const seen = new Map();
  const dup = new Set();
  const pairs = [];
  for (let i = 0; i + min <= lines.length; i++) {
    let ok = true;
    for (let k = 0; k < min; k++) if (!keep(lines[i + k]) || lines[i + k].no === 0) { ok = false; break; }
    if (!ok) continue;
    const key = lines.slice(i, i + min).map((l) => l.text).join('\n');
    if (!seen.has(key)) { seen.set(key, i); continue; }
    const j = seen.get(key);
    if (j === i) continue;
    pairs.push(`${lines[j].file}:${lines[j].no} = ${lines[i].file}:${lines[i].no}`);
    for (let k = 0; k < min; k++) { dup.add(j + k); dup.add(i + k); }
  }
  return { lines: dup.size, blocks: pairs.length, pairs };
}

function main() {
  const dir = process.argv[2];
  const min = Number(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 6);
  const found = dup_count(dir, min);
  if (process.argv.includes('--list')) for (const p of found.pairs) console.log(p);
  console.log(`${found.lines} duplicated lines (${found.blocks} window matches, min run ${min}) in ${dir}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
