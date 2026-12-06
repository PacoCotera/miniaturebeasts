// Compares a baked place file with the layout the reference's own page lays for the same seed and cell
// (its test harness, a fresh game on that seed).
//   node tools/check-against-page.mjs --ref <reference tree> --place baked/places/g7-45-41.json
// Prints one line a key of the grid: same or DIFF. The exit code is 1 if any differs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { canon } from './canon.mjs';

function args(argv) {
  const options = { ref: '', place: '' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--ref') options.ref = argv[++i];
    else if (argv[i] === '--place') options.place = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!options.ref || !options.place) throw new Error('--ref and --place are needed');
  return options;
}

const plain = (x) => JSON.parse(JSON.stringify(x,
  (k, y) => (typeof y === 'function' ? undefined : ArrayBuffer.isView(y) ? Array.from(y) : y)));

async function main() {
  const options = args(process.argv.slice(2));
  const file = JSON.parse(readFileSync(options.place, 'utf8'));
  const harness = await import(pathToFileURL(options.ref.replace(/\/$/, '') + '/prototypes/exploration/tests/page-harness.mjs').href);
  const page = harness.makePage({ console: 'silent' });
  page.run(`newWorld(${file.seed});`);
  const lay = plain(JSON.parse(page.run(`JSON.stringify(layout('${file.cell}'), (k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v))`)));
  // The page turns each baked strike into a stone among the set pieces when it lays the place (kind 'q', born = minus the
  // strike's age): state made at play time, not baked.
  const fromStrikes = (lay.feats || []).filter((feat) => feat.kind === 'q');
  const strikesMatch = canon(fromStrikes.map((feat) => ({ id: feat.id, x: feat.x, y: feat.y,
    age: -feat.born }))) === canon(file.grid.strikes.map((strike) => ({ id: strike.id, x: strike.x, y: strike.y, age: strike.age })));
  console.log((strikesMatch ? 'same  ' : 'DIFF  ') + 'the page\'s strike stones against the baked strikes');
  lay.feats = (lay.feats || []).filter((feat) => feat.kind !== 'q');
  let bad = strikesMatch ? 0 : 1;
  for (const k of Object.keys(file.grid)) {
    const same = canon(file.grid[k]) === canon(lay[k]);
    if (!same) bad++;
    console.log((same ? 'same  ' : 'DIFF  ') + k);
  }
  console.log(`${file.id} (seed ${file.seed}, cell ${file.cell}): ${bad} of ${Object.keys(file.grid).length} grid keys `
    + 'differ from the reference page\'s layout');
  if (bad) process.exit(1);
}

main();
