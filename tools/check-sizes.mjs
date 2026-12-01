// Counts what the size controls limit (docs/rewrite-plan-2.md and rewrite-ways.md, control 4): lines over 140 characters, files over 500 lines, functions over 60 lines.
// Complexity is a text count of branches (if, for, while, case, &&, ||, ?) in a function, 10 at most. Generated files (src/lvgl/dist, src/lvgl/gen) and tests are not read.
// usage: node tools/check-sizes.mjs [folder under src, default all]      prints the offenders and the counts; exit code 1 when there are any
import { readFileSync, readdirSync, statSync } from 'node:fs';

const LINE_MAX = 140;
const FILE_MAX = 500;
const FUNC_MAX = 60;
const COMPLEXITY_MAX = 10;
const root = new URL('../src/', import.meta.url).pathname;
const only = process.argv[2] ? process.argv[2].replace(/\/?$/, '/') : '';

function files(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen')) continue;
      files(path + '/', out);
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) out.push(path);
  }
  return out;
}

// Each top-level function: [name, first line, last line, complexity].
function functions(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(?:export )?(?:async )?function ([A-Za-z0-9_]+)/.exec(lines[i]);
    if (!m) continue;
    let j = i;
    while (j < lines.length && lines[j] !== '}') j++;
    let c = 1;
    for (let k = i; k <= j; k++) c += (lines[k].replace(/\/\/.*$/, '').match(/\bif\b|\bfor\b|\bwhile\b|\bcase\b|&&|\|\||\?[^.?]/g) || []).length;
    out.push([m[1], i + 1, j + 1, c]);
  }
  return out;
}

let bad = 0;
for (const path of files(root + only, [])) {
  const lines = readFileSync(path, 'utf8').split('\n');
  const rel = path.slice(root.length);
  if (lines.length > FILE_MAX) { console.log(rel + ': ' + lines.length + ' lines'); bad++; }
  const long = [];
  for (let i = 0; i < lines.length; i++) if (lines[i].length > LINE_MAX) long.push(i + 1);
  if (long.length > 0) { console.log(rel + ': ' + long.length + ' lines over ' + LINE_MAX + ' (first ' + long.slice(0, 5).join(', ') + ')'); bad += long.length; }
  for (const f of functions(lines)) {
    if (f[2] - f[1] + 1 > FUNC_MAX) { console.log(rel + ':' + f[1] + ' ' + f[0] + ' is ' + (f[2] - f[1] + 1) + ' lines'); bad++; }
    if (f[3] > COMPLEXITY_MAX) { console.log(rel + ':' + f[1] + ' ' + f[0] + ' has complexity ' + f[3]); bad++; }
  }
}
console.log(bad + ' over');
process.exit(bad === 0 ? 0 : 1);
