// How the owner's saves fit what the page holds: counts and yes/no only, never a value of a save.
// usage: node tools/save-fit.mjs <save file...>      (a file whose name matches --find lc=<n>,tiles=<n> is only listed when it has those counts)
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';

const seeds = [];
for (const f of process.argv.slice(2)) {
  const out = save_convert(JSON.parse(readFileSync(f, 'utf8')), Date.UTC(2026, 11, 1));
  if (!out.record) { console.log(f.split('/').slice(-2).join('/') + ' err ' + out.err); continue; }
  const r = out.record;
  if (!seeds.includes(r.seed)) seeds.push(r.seed);
  const need = new Set([r.exp_cell]);
  for (let c = 0; c < r.into.length; c++) if (r.into[c]) need.add(c);
  const into = need.size;
  for (let i = 0; i < r.reach_count; i++) need.add(r.reach[i]);
  console.log(f.split('/').slice(-2).join('/') + ': seed no ' + seeds.indexOf(r.seed) + ', afoot ' + r.afoot + ', places in and here ' + into + ', with reach ' + need.size + ', reach ' + r.reach_count + ', entered ' + r.pl_exp_in.reduce((a, b) => a + b, 0)
    + ', rows places ' + r.tile_count + ', tokens ' + r.lc_count + ', carry ' + r.exp_carry + ', bare ' + r.bare_count + ', turn ' + r.turn + ', spent ' + r.day_spent);
}
