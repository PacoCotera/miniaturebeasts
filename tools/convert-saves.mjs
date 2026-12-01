// Converts old saves and prints counts and field names only, never a value of a save (the owner's saves are private).
// usage: node tools/convert-saves.mjs [--short] <file...>     --short: one line a save, then the largest counts and the dropped fields met (with how many saves held each)
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/store/save/convert.mjs';

const NOW = Date.UTC(2026, 11, 1);
const args = process.argv.slice(2);
const short = args[0] === '--short';
const files = short ? args.slice(1) : args;
const COUNTS = ['cr_count', 'tile_count', 'bare_count', 'lc_count', 'fr_count', 'mibi_count', 'found_count', 'known_count', 'met_count', 'reach_count', 'entered_count', 'carried_count'];
const max = {}, met = new Map(), errs = {};
let ok = 0;
for (const f of files) {
  const out = save_convert(JSON.parse(readFileSync(f, 'utf8')), NOW);
  errs[out.err] = (errs[out.err] || 0) + 1;
  if (!out.record) { console.log('--- ' + f.split('/').slice(-2).join('/') + '  err ' + out.err); continue; }
  ok++;
  const r = out.record;
  for (const k of COUNTS) max[k] = Math.max(max[k] || 0, r[k]);
  for (const d of out.dropped) { const e = met.get(d.field) || { saves: 0, step: d.step, listed: d.listed }; e.saves++; met.set(d.field, e); }
  if (!short) {
    console.log('--- ' + f.split('/').slice(-2).join('/') + '  err ' + out.err);
    console.log('record: ' + COUNTS.map((k) => k + ' ' + r[k]).join(', ') + ', explored ' + r.walked.reduce((a, b) => a + b, 0) + ', afoot ' + r.afoot + ', carry ' + r.exp_carry);
    for (const d of out.dropped) console.log('  dropped ' + d.field + '  x' + d.count + '  step ' + d.step + (d.listed ? '' : '  NOT LISTED'));
  }
}
if (short) {
  console.log('saves ' + files.length + ', converted ' + ok + ', results by code ' + JSON.stringify(errs));
  console.log('largest counts: ' + COUNTS.map((k) => k + ' ' + max[k]).join(', '));
  const by = {};
  for (const [field, e] of met) { (by[e.step] = by[e.step] || []).push(field + ' (' + e.saves + ')' + (e.listed ? '' : ' NOT LISTED')); }
  for (const step of Object.keys(by).sort((a, b) => a - b)) console.log('step ' + step + ': ' + by[step].length + ' fields');
}
