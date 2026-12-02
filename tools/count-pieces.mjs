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
  const c = {};
  for (const f of feats) { c[f.kind] = (c[f.kind] || 0) + 1; kinds[f.kind] = 1; if (f.kind === 'k') ch_max = Math.max(ch_max, f.ch); }
  for (const s of strikes) age_max = Math.max(age_max, s.age);
  for (const k of ['b', 's', 'k', 'u']) most[k] = Math.max(most[k], c[k] || 0);
  most.strikes = Math.max(most.strikes, strikes.length);
  most.all = Math.max(most.all, feats.length + strikes.length);
  const nb = (c.s || 0) + (c.k || 0) + (c.u || 0) + strikes.length;
  most.nonbush = Math.max(most.nonbush, nb);
}
for (const seed of fs.readdirSync(root)) {
  const dir = path.join(root, seed, 'places');
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    const g = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).grid;
    total.places += 1;
    one(g.feats || [], g.strikes || []);
    for (const x of g.feats || []) if (x.kind === 'k' || x.kind === 'u') total[x.kind] += 1;
    total.q += (g.strikes || []).length;
    if (g.fits) for (const fit of g.fits.list) one(fit.feats, fit.strikes);
  }
}
console.log(JSON.stringify({ most, total, kinds: Object.keys(kinds), ch_max, age_max }));
