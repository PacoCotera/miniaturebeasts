// Converts old saves and prints counts and field names only, never a value of a save (the owner's saves are private).
// usage: node tools/convert-saves.mjs [--short] <file...>     --short: one line a save, then the largest counts and the
// dropped fields met (with how many saves held each)
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';

const NOW = Date.UTC(2026, 11, 1);
const args = process.argv.slice(2);
const short = args[0] === '--short';
const files = short ? args.slice(1) : args;
const COUNTS = ['cr_count', 'tile_count', 'bare_count', 'lc_count', 'fr_count', 'mibi_count', 'found_count', 'known_count', 'met_count',
  'reach_count', 'carried_count'];
const max = {}, met = new Map(), errs = {};
let ok = 0;
for (const file of files) {
  const out = save_convert(JSON.parse(readFileSync(file, 'utf8')), NOW);
  errs[out.err] = (errs[out.err] || 0) + 1;
  if (!out.record) { console.log('--- ' + file.split('/').slice(-2).join('/') + '  err ' + out.err); continue; }
  ok++;
  const record = out.record;
  for (const k of COUNTS) max[k] = Math.max(max[k] || 0, record[k]);
  for (const drop of out.dropped) { const entry = met.get(drop.field)
    || { saves: 0, step: drop.step, listed: drop.listed }; entry.saves++; met.set(drop.field, entry); }
  if (!short) {
    console.log('--- ' + file.split('/').slice(-2).join('/') + '  err ' + out.err);
    console.log('record: ' + COUNTS.map((k) => k + ' ' + record[k]).join(', ') + ', explored '
      + record.walked.reduce((sum, value) => sum + value, 0) + ', afoot ' + record.afoot + ', carry ' + record.exp_carry);
    for (const drop of out.dropped) console.log('  dropped ' + drop.field + '  x' + drop.count + '  step ' + drop.step
      + (drop.listed ? '' : '  NOT LISTED'));
  }
}
if (short) {
  console.log('saves ' + files.length + ', converted ' + ok + ', results by code ' + JSON.stringify(errs));
  console.log('largest counts: ' + COUNTS.map((k) => k + ' ' + max[k]).join(', '));
  const by = {};
  for (const [field, entry] of met) { (by[entry.step] = by[entry.step] || []).push(field + ' (' + entry.saves + ')' + (entry.listed ? ''
    : ' NOT LISTED')); }
  for (const step of Object.keys(by).sort((left, right) => left - right)) console.log('step ' + step + ': ' + by[step].length + ' fields');
}
