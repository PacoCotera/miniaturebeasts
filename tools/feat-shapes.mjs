// Prints one example of each shape of set piece and strike mark in the baked land folder given as the argument.
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const seen = new Set();
for (const seed of fs.readdirSync(root).slice(0, 6)) {
  const dir = path.join(root, seed, 'places');
  for (const f of fs.readdirSync(dir)) {
    const g = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).grid;
    for (const x of (g.feats || []).concat(g.strikes || [])) {
      const k = (x.kind || 'strike') + ':' + Object.keys(x).sort().join(',') + (x.hollow ? ':hollow' : '') + (x.full ? ':full' : '');
      if (!seen.has(k)) { seen.add(k); console.log(JSON.stringify(x)); }
    }
  }
}
