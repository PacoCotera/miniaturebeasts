// Counts duplicated lines: a line is duplicated when it sits in a run of at least MIN consecutive non-trivial lines (trimmed, over 3
// characters) that occurs again elsewhere (another place or file).
// dup_count(dir) is what tools/check-structure.mjs reads: { lines, blocks, pairs } with each pair as "file:line = file:line".
// usage: node tools/dup-count.mjs <dir> [min=6]   prints "<lines> duplicated lines in <blocks> blocks" and, with --list, each pair.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'out' || name === 'baked' || name.startsWith('.')) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) out.push(path);
  }
  return out;
}

const keep = (line) => line.text.length > 3;

export function dup_count(dir, min = 6) {
  const lines = [];   // { file, no, text }
  for (const file of walk(dir, [])) {
    readFileSync(file, 'utf8').split('\n').forEach((text, i) => lines.push({ file: file, no: i + 1, text: text.trim() }));
    lines.push({ file: file, no: 0, text: '\u0000' + file });   // a break between files
  }
  const seen = new Map();
  const dup = new Set();
  const pairs = [];
  for (let i = 0; i + min <= lines.length; i++) {
    let ok = true;
    for (let k = 0; k < min; k++) if (!keep(lines[i + k]) || lines[i + k].no === 0) { ok = false; break; }
    if (!ok) continue;
    const key = lines.slice(i, i + min).map((line) => line.text).join('\n');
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
  if (process.argv.includes('--list')) for (const pair of found.pairs) console.log(pair);
  console.log(`${found.lines} duplicated lines (${found.blocks} window matches, min run ${min}) in ${dir}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
