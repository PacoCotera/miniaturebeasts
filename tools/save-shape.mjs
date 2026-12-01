// Prints the SHAPE of old saves, never a value: for each path (arrays folded to []), the types seen, how many saves hold it and the largest array length.
// usage: node tools/save-shape.mjs <depth> <file...>   (depth: how deep to list; 2 = top level and one below)
import { readFileSync } from 'node:fs';

const depth = +process.argv[2];
const files = process.argv.slice(3);
const paths = new Map();

function note(path, v, file) {
  let e = paths.get(path);
  if (!e) { e = { types: new Set(), files: new Set(), max: 0 }; paths.set(path, e); }
  const t = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  e.types.add(t); e.files.add(file);
  if (t === 'array') e.max = Math.max(e.max, v.length);
  if (t === 'object') e.max = Math.max(e.max, Object.keys(v).length);
}

function walk(v, path, d, file) {
  if (Array.isArray(v)) {
    for (const x of v) { note(path + '[]', x, file); if (d > 1) walk(x, path + '[]', d - 1, file); }
  } else if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) {
      const p = path ? path + '.' + k : k;
      note(p, v[k], file);
      if (d > 1) walk(v[k], p, d - 1, file);
    }
  }
}

for (const f of files) walk(JSON.parse(readFileSync(f, 'utf8')), '', depth, f);
const rows = [...paths.entries()].sort((a, b) => a[0].localeCompare(b[0]));
for (const [p, e] of rows) console.log(p + '  ' + [...e.types].join('|') + '  in ' + e.files.size + '/' + files.length + (e.max ? '  max ' + e.max : ''));
