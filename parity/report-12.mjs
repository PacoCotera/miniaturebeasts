// Sums the full-loop pass's result lines (parity/run-one-12.sh wrote them under .scratch/parity12/) into the numbers of the report: replays matching out of the total, the presses that match, each field's
// matches, and the differences grouped (the words as pairs, the state fields by the press numbers). Prints counts, field names and the game's words, never a value of a save.
// usage: node parity/report-12.mjs <family prefix, e.g. bug> [more prefixes]
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const DIR = new URL('../.scratch/parity12/', import.meta.url).pathname;
const WORDS = ['check label', 'bottom line', 'message'];
for (const prefix of process.argv.slice(2)) {
  const names = readdirSync(DIR).filter((f) => f.startsWith(prefix) && f.endsWith('.line')).sort();
  const not_run = readdirSync(DIR).filter((f) => f.startsWith(prefix) && f.endsWith('.err')).length - names.length;
  let presses = 0, state_ok_replays = 0, all_ok_replays = 0, ran = 0, errors = 0;
  let state_ok_presses = 0, all_ok_presses = 0;
  const totals = {};
  const pairs = {};
  const per = [];
  for (const f of names) {
    const text = readFileSync(DIR + f, 'utf8').trim();
    if (!text) { errors += 1; continue; }
    const d = JSON.parse(text);
    if (d.error) { errors += 1; per.push(`${f.replace('.line', '')}: ${d.error}`); continue; }
    ran += 1;
    presses += d.presses + 1;
    state_ok_presses += d.presses + 1 - d.state_wrong_presses;
    all_ok_presses += d.presses + 1 - d.wrong_presses;
    if (d.state_wrong_presses === 0) state_ok_replays += 1;
    if (d.wrong_presses === 0) all_ok_replays += 1;
    const bad = Object.entries(d.fields).filter(([, v]) => v.ok !== v.n).map(([k, v]) => `${k} ${v.n - v.ok}`).join(', ');
    per.push(`${f.replace('.line', '')}: ${d.presses} presses, state wrong on ${d.state_wrong_presses}, anything wrong on ${d.wrong_presses}${bad ? ' [' + bad + ']' : ''}`);
    for (const [k, v] of Object.entries(d.fields)) {
      const t = totals[k] || (totals[k] = { n: 0, ok: 0, replays: 0, replays_ok: 0 });
      t.n += v.n; t.ok += v.ok; t.replays += 1; if (v.ok === v.n) t.replays_ok += 1;
      if (WORDS.includes(k)) for (const [p, c] of Object.entries(v.pairs || {})) pairs[k + ' | ' + p] = (pairs[k + ' | ' + p] || 0) + c;
    }
  }
  console.log(`## ${prefix}: ${names.length} result lines, ${ran} replays ran${errors ? ', ' + errors + ' did not (error line)' : ''}${not_run > 0 ? ', ' + not_run + ' not run (no recording)' : ''}`);
  console.log(`replays with every press equal on the game's state: ${state_ok_replays} of ${ran}; equal on state and words: ${all_ok_replays} of ${ran}`);
  console.log(`presses (start included): ${presses}; equal on state ${state_ok_presses}; equal on state and words ${all_ok_presses}`);
  for (const [k, t] of Object.entries(totals)) console.log(`  ${k}: ${t.ok} of ${t.n} compared; whole replays equal ${t.replays_ok} of ${t.replays}`);
  const top = Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 25);
  console.log('  top word pairs (reference => rewrite):');
  for (const [k, c] of top) console.log(`    ${c}x ${k}`.slice(0, 260));
  console.log('  per replay:');
  for (const l of per) console.log('    ' + l);
}
