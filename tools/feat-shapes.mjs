// Prints one example of each shape of set piece and strike mark in the baked land folder given as the argument.
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const seen = new Set();
for (const seed of fs.readdirSync(root).slice(0, 6)) {
  const dir = path.join(root, seed, 'places');
  for (const file of fs.readdirSync(dir)) {
    const grid = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).grid;
    for (const x of (grid.feats || []).concat(grid.strikes || [])) {
      const k = (x.kind || 'strike') + ':' + Object.keys(x).sort().join(',') + (x.hollow ? ':hollow' : '') + (x.full ? ':full' : '');
      if (!seen.has(k)) { seen.add(k); console.log(JSON.stringify(x)); }
    }
  }
}
