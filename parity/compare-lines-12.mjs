// Compares two folders of result lines of the full-loop pass (parity/rerun-all-12.sh): which replays became whole on state, which fell, and which differing check labels are left. Counts only.
// usage: node parity/compare-lines-12.mjs <before dir> <after dir>
import { readdirSync, readFileSync } from 'node:fs';

const [before, after] = process.argv.slice(2);
const load = (dir, f) => { const t = readFileSync(dir + '/' + f, 'utf8').trim(); return t ? JSON.parse(t) : null; };
const fixed = [];
const fell = [];
let more_state = 0;
let less_state = 0;
for (const f of readdirSync(after).filter((x) => x.endsWith('.line'))) {
  const a = load(after, f);
  const b = load(before, f);
  if (!a || !b || a.error || b.error) continue;
  if (b.state_wrong_presses > 0 && a.state_wrong_presses === 0) fixed.push(f.replace('.line', ''));
  if (b.state_wrong_presses === 0 && a.state_wrong_presses > 0) fell.push(f.replace('.line', ''));
  if (a.state_wrong_presses < b.state_wrong_presses) more_state += 1;
  if (a.state_wrong_presses > b.state_wrong_presses) less_state += 1;
}
console.log('whole on state now, not before:', fixed.join(' ') || 'none');
console.log('whole on state before, not now:', fell.join(' ') || 'none');
console.log('replays with fewer state-wrong presses:', more_state, ' with more:', less_state);
