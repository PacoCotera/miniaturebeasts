// Prints the SHAPE of old saves, never a value: for each path (arrays folded to []), the types seen, how
// many saves hold it and the largest array length.
// usage: node tools/save-shape.mjs <depth> <file...>   (depth: how deep to list; 2 = top level and one below)
import { readFileSync } from 'node:fs';

const depth = +process.argv[2];
const files = process.argv.slice(3);
const paths = new Map();

function note(path, value, file) {
  let entry = paths.get(path);
  if (!entry) { entry = { types: new Set(), files: new Set(), max: 0 }; paths.set(path, entry); }
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  entry.types.add(type); entry.files.add(file);
  if (type === 'array') entry.max = Math.max(entry.max, value.length);
  if (type === 'object') entry.max = Math.max(entry.max, Object.keys(value).length);
}

function walk(value, path, level, file) {
  if (Array.isArray(value)) {
    for (const x of value) { note(path + '[]', x, file); if (level > 1) walk(x, path + '[]', level - 1, file); }
  } else if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) {
      const child_path = path ? path + '.' + k : k;
      note(child_path, value[k], file);
      if (level > 1) walk(value[k], child_path, level - 1, file);
    }
  }
}

for (const file of files) walk(JSON.parse(readFileSync(file, 'utf8')), '', depth, file);
const rows = [...paths.entries()].sort((left, right) => left[0].localeCompare(right[0]));
for (const [path, entry] of rows) console.log(path + '  ' + [...entry.types].join('|') + '  in ' + entry.files.size + '/' + files.length
  + (entry.max ? '  max ' + entry.max : ''));
