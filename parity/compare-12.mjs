// Sets two runs of the full-loop pass side by side (rewrite-d1-pods-1): the result lines of a directory before and of a directory after a change (parity/rerun-all-12.sh wrote them). Prints the totals as
// report-12.mjs counts them (replays equal on state, presses equal on state and on state and words) for the replays named (all of them with none), then every replay that still differs after, with the
// fields that differ and how many presses, and the replays whose count of wrong presses changed. Counts and field names only: no value of a save.
// usage: node parity/compare-12.mjs <before dir> <after dir> [<label> ...]
import { readdirSync, readFileSync } from 'node:fs';

const [before, after, ...only] = process.argv.slice(2);
const labels = (only.length ? only : readdirSync(after).filter((f) => f.endsWith('.line')).map((f) => f.replace('.line', ''))).sort();
const read = (dir, label) => { try { return JSON.parse(readFileSync(dir + '/' + label + '.line', 'utf8')); } catch { return null; } };

function totals(dir) {
  const t = { replays: 0, state_whole: 0, all_whole: 0, presses: 0, state_ok: 0, all_ok: 0 };
  for (const label of labels) {
    const d = read(dir, label);
    if (!d || d.error) continue;
    t.replays += 1;
    t.presses += d.presses + 1;
    t.state_ok += d.presses + 1 - d.state_wrong_presses;
    t.all_ok += d.presses + 1 - d.wrong_presses;
    if (d.state_wrong_presses === 0) t.state_whole += 1;
    if (d.wrong_presses === 0) t.all_whole += 1;
  }
  return t;
}

const b = totals(before), a = totals(after);
const pct = (x, n) => (n ? ((100 * x) / n).toFixed(1) + '%' : '-');
console.log('replays run: before ' + b.replays + ', after ' + a.replays + (only.length ? ' (of the ' + only.length + ' named)' : ''));
console.log('replays whole on state:   before ' + b.state_whole + ' of ' + b.replays + ', after ' + a.state_whole + ' of ' + a.replays);
console.log('replays whole on state and words: before ' + b.all_whole + ', after ' + a.all_whole);
console.log('presses compared: before ' + b.presses + ', after ' + a.presses);
console.log('presses equal on state:   before ' + b.state_ok + ' (' + pct(b.state_ok, b.presses) + '), after ' + a.state_ok + ' (' + pct(a.state_ok, a.presses) + ')');
console.log('presses equal on state and words: before ' + b.all_ok + ' (' + pct(b.all_ok, b.presses) + '), after ' + a.all_ok + ' (' + pct(a.all_ok, a.presses) + ')');

const WORDS = ['check label', 'bottom line', 'message'];
const fields = {};
console.log('\nreplays still different on state after (label: wrong presses before -> after; fields wrong after):');
for (const label of labels) {
  const x = read(before, label), y = read(after, label);
  if (!y || y.error) { console.log('  ' + label + ': no result (' + (y && y.error) + ')'); continue; }
  const bad = Object.entries(y.fields).filter(([k, v]) => v.ok !== v.n && !WORDS.includes(k)).map(([k, v]) => k + ' ' + (v.n - v.ok));
  for (const [k, v] of Object.entries(y.fields)) fields[k] = fields[k] || { n: 0, okb: 0, oka: 0 }, fields[k].n += v.n, fields[k].oka += v.ok;
  if (x && !x.error) for (const [k, v] of Object.entries(x.fields)) fields[k].okb += v.ok;
  if (y.state_wrong_presses > 0) console.log('  ' + label + ': ' + (x ? x.state_wrong_presses : '?') + ' -> ' + y.state_wrong_presses + ' of ' + (y.presses + 1) + ' [' + bad.join(', ') + ']');
}
console.log('\nreplays whose wrong presses changed (state):');
for (const label of labels) {
  const x = read(before, label), y = read(after, label);
  if (x && y && !x.error && !y.error && x.state_wrong_presses !== y.state_wrong_presses) console.log('  ' + label + ': ' + x.state_wrong_presses + ' -> ' + y.state_wrong_presses);
}
console.log('\nfields (presses equal / compared), before -> after:');
for (const [k, v] of Object.entries(fields)) console.log('  ' + k + ': ' + v.okb + ' -> ' + v.oka + ' of ' + v.n);
