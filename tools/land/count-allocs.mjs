// Counts the per-call allocations of the land maker's files: array literals, `new Array`, typed arrays, object literals returned or kept
// in a local, `.map(` / `.filter(` and arrow closures made inside a function. A function whose name ends in a setup word (_make, _new,
// _list, _init, _reset) runs once per world and is listed apart.
// usage: node tools/land/count-allocs.mjs [file ...]    (default: the files the decor-c-1 job names)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const land = join(here, '..', '..', 'src', 'land');
const FILES = ['decor-class', 'decor-out', 'decor-scatter', 'decor-decals', 'levels-banks', 'levels-cell', 'biome', 'roads-graph'];
const SETUP = /_(make|new|list|init|reset)$/;
const PATTERNS = [
  ['array literal', /(^|[=(,:?\s[])\[(?!\s*\]\s*\[)(?=[^\]]*[\],]|\s*$)/g],
  ['new Array / typed', /\bnew (Array|Int8Array|Uint8Array|Int16Array|Uint16Array|Int32Array|Uint32Array|Float32Array|Float64Array)\b/g],
  ['.map / .filter', /\.(map|filter)\(/g],
  ['arrow closure', /=>/g],
];

function strip(line) {
  return line.replace(/\/\/.*$/, '').replace(/'[^']*'|"[^"]*"/g, "''");
}

function count_file(name) {
  const lines = readFileSync(join(land, name + '.mjs'), 'utf8').split('\n');
  let fn = null, hot = 0, setup = 0;
  for (const raw of lines) {
    const found = /^(?:export )?function (\w+)\(/.exec(raw);
    if (found) fn = found[1];
    else if (/^}/.test(raw)) { fn = null; continue; }
    if (fn === null) continue;
    const line = strip(raw);
    let count = 0;
    for (const [, re] of PATTERNS) count += (line.match(re) || []).length;
    if (SETUP.test(fn)) setup += count;
    else hot += count;
  }
  return { hot, setup };
}

const names = process.argv.length > 2 ? process.argv.slice(2) : FILES;
let hotTotal = 0, setupTotal = 0;
for (const name of names) {
  const { hot, setup } = count_file(name);
  hotTotal += hot;
  setupTotal += setup;
  console.log(`${name}: per-call ${hot}, setup ${setup}`);
}
console.log(`total: per-call ${hotTotal}, setup ${setupTotal}`);
