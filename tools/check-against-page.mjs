// Compares a baked place file with the layout the reference's own page lays for the same seed and cell (its test harness, a fresh game on that seed).
//   node tools/check-against-page.mjs --ref <reference tree> --place baked/places/g7-45-41.json
// Prints one line a key of the grid: same or DIFF. The exit code is 1 if any differs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { canon } from './canon.mjs';

function args(argv) {
  const a = { ref: '', place: '' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--ref') a.ref = argv[++i];
    else if (argv[i] === '--place') a.place = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!a.ref || !a.place) throw new Error('--ref and --place are needed');
  return a;
}

const plain = (x) => JSON.parse(JSON.stringify(x, (k, y) => (typeof y === 'function' ? undefined : ArrayBuffer.isView(y) ? Array.from(y) : y)));

async function main() {
  const a = args(process.argv.slice(2));
  const file = JSON.parse(readFileSync(a.place, 'utf8'));
  const harness = await import(pathToFileURL(a.ref.replace(/\/$/, '') + '/prototypes/exploration/tests/page-harness.mjs').href);
  const page = harness.makePage({ console: 'silent' });
  page.run(`newWorld(${file.seed});`);
  const lay = plain(JSON.parse(page.run(`JSON.stringify(layout('${file.cell}'), (k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v))`)));
  // The page turns each baked strike into a stone among the set pieces when it lays the place (kind 'q', born = minus the strike's age): state made at play time, not baked.
  const fromStrikes = (lay.feats || []).filter((f) => f.kind === 'q');
  const strikesMatch = canon(fromStrikes.map((f) => ({ id: f.id, x: f.x, y: f.y, age: -f.born }))) === canon(file.grid.strikes.map((s) => ({ id: s.id, x: s.x, y: s.y, age: s.age })));
  console.log((strikesMatch ? 'same  ' : 'DIFF  ') + 'the page\'s strike stones against the baked strikes');
  lay.feats = (lay.feats || []).filter((f) => f.kind !== 'q');
  let bad = strikesMatch ? 0 : 1;
  for (const k of Object.keys(file.grid)) {
    const same = canon(file.grid[k]) === canon(lay[k]);
    if (!same) bad++;
    console.log((same ? 'same  ' : 'DIFF  ') + k);
  }
  console.log(`${file.id} (seed ${file.seed}, cell ${file.cell}): ${bad} of ${Object.keys(file.grid).length} grid keys differ from the reference page's layout`);
  if (bad) process.exit(1);
}

main();
