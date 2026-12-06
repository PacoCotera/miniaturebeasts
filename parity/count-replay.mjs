// Counts what a step 4 replay exercised: its messages by kind and the check labels, so a replay that never met a refusal or a list is known to be thin.
// usage: node parity/count-replay.mjs <replay.json> [more]
import { readFileSync } from 'node:fs';

for (const path of process.argv.slice(2)) {
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  const msgs = new Map();
  const labels = new Map();
  for (const s of doc.steps) {
    const m = s.msg.replace(/\d+/g, 'N');
    msgs.set(m, (msgs.get(m) || 0) + 1);
    labels.set(s.ok, (labels.get(s.ok) || 0) + 1);
  }
  console.log(path);
  console.log('  messages', JSON.stringify([...msgs].sort((a, b) => b[1] - a[1])));
  console.log('  labels', JSON.stringify([...labels].sort((a, b) => b[1] - a[1])));
}
