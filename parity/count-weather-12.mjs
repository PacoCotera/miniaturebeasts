// Counts, over the saves of the full-loop pass (the bug, loop and owner lists under .scratch/), how many hold a live band, a live bank, marked cells, the trip's flag and an anchor once converted, and what of the
// weather the converter left out. Counts only: no value of a save is printed or written.
// usage: node parity/count-weather-12.mjs
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';

const lists = ['bugsaves', 'loopsaves', 'owner-saves'];
const t = { saves: 0, band: 0, bank: 0, both: 0, marks: 0, trip: 0, had: 0, anchor: 0, on_foot: 0, left_out: 0, err: 0 };
for (const name of lists) {
  const files = readFileSync(new URL(`../.scratch/${name}.txt`, import.meta.url), 'utf8').split('\n').filter((l) => l.length > 0);
  for (const f of files) {
    const c = save_convert(JSON.parse(readFileSync(f, 'utf8')), Date.UTC(2026, 11, 1));
    if (c.err !== 0) { t.err += 1; continue; }
    const r = c.record;
    t.saves += 1;
    if (r.wx_band_on) t.band += 1;
    if (r.wx_bank_on) t.bank += 1;
    if (r.wx_band_on && r.wx_bank_on) t.both += 1;
    if (r.wx_marks.some((m) => m)) t.marks += 1;
    if (r.wx_trip) t.trip += 1;
    if (r.wx_had) t.had += 1;
    if (r.wx_anchor >= 0) t.anchor += 1;
    if (r.exp_on) t.on_foot += 1;
    if (c.dropped.some((d) => /^(exp\.(storm|fog)|exp\.stormCells|day\.pend\.storm)/.test(d.field))) t.left_out += 1;
  }
}
console.log(JSON.stringify(t));
