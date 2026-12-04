// Counts the set pieces of every baked place of the 48 seeds (all fits): the most any place holds, by kind and together.
// usage: node tools/count-pieces.mjs <baked/land/<version>/seeds dir>
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const most = { b: 0, s: 0, k: 0, u: 0, q: 0, all: 0, nonbush: 0, strikes: 0, other: 0 };
const total = { k: 0, u: 0, q: 0, places: 0 };
const kinds = {};
let ch_max = 0;
let age_max = 0;
function one(feats, strikes) {
  const counts = {};
  for (const feat of feats) { counts[feat.kind] = (counts[feat.kind] || 0) + 1; kinds[feat.kind] = 1;
    if (feat.kind === 'k') ch_max = Math.max(ch_max, feat.ch); }
  for (const strike of strikes) age_max = Math.max(age_max, strike.age);
  for (const k of ['b', 's', 'k', 'u']) most[k] = Math.max(most[k], counts[k] || 0);
  most.strikes = Math.max(most.strikes, strikes.length);
  most.all = Math.max(most.all, feats.length + strikes.length);
  const nb = (counts.s || 0) + (counts.k || 0) + (counts.u || 0) + strikes.length;
  most.nonbush = Math.max(most.nonbush, nb);
}
for (const seed of fs.readdirSync(root)) {
  const dir = path.join(root, seed, 'places');
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    const grid = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).grid;
    total.places += 1;
    one(grid.feats || [], grid.strikes || []);
    for (const x of grid.feats || []) if (x.kind === 'k' || x.kind === 'u') total[x.kind] += 1;
    total.q += (grid.strikes || []).length;
    if (grid.fits) for (const fit of grid.fits.list) one(fit.feats, fit.strikes);
  }
}
console.log(JSON.stringify({ most, total, kinds: Object.keys(kinds), ch_max, age_max }));
