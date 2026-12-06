// How the owner's saves fit what the page holds: counts and yes/no only, never a value of a save.
// usage: node tools/save-fit.mjs <save file...>      (a file whose name matches --find
// lc=<n>,tiles=<n> is only listed when it has those counts)
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';

const seeds = [];
for (const file of process.argv.slice(2)) {
  const out = save_convert(JSON.parse(readFileSync(file, 'utf8')), Date.UTC(2026, 11, 1));
  if (!out.record) { console.log(file.split('/').slice(-2).join('/') + ' err ' + out.err); continue; }
  const record = out.record;
  if (!seeds.includes(record.seed)) seeds.push(record.seed);
  const need = new Set([record.exp_cell]);
  for (let cell = 0; cell < record.into.length; cell++) if (record.into[cell]) need.add(cell);
  const into = need.size;
  for (let i = 0; i < record.reach_count; i++) need.add(record.reach[i]);
  console.log(file.split('/').slice(-2).join('/') + ': seed no ' + seeds.indexOf(record.seed) + ', afoot ' + record.afoot
    + ', places in and here ' + into + ', with reach ' + need.size + ', reach ' + record.reach_count + ', entered '
    + record.pl_exp_in.reduce((left, right) => left + right, 0)
    + ', rows places ' + record.tile_count + ', tokens ' + record.lc_count + ', carry ' + record.exp_carry + ', bare ' + record.bare_count
      + ', turn ' + record.turn + ', spent ' + record.day_spent);
}
