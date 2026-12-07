// The component balance row of the gate (docs/maintainability.md the balance of the layers), the one of SIG's six measures
// the other rows did not hold. Components are the layers of src/ (the folder of a file; files directly in src/ are `main`).
// SIG's two readings: the number of components (6 to 12 is the model's own range) and how evenly the code is spread (the Gini figure
// of the layers' code lines; at most 0.71 is the page's 4-star line).
// The ratchet: the layer count may not rise and the Gini figure may not rise; --write-floor lowers tools/balance-floor.json
// to what is held and never raises it. The floor is also refused from a tree not on top of origin/main (rebased-tree.mjs).
// usage: node tools/check-balance.mjs [--write-floor]     exit code 1 when the ratchet fails
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SRC_ROOT } from './src-parse.mjs';
import { graph_of } from './check-structure.mjs';
import { require_rebased } from './rebased-tree.mjs';

const GINI_LINE = 0.71;                // SIG's 4-star line for the balance of components (docs/maintainability.md)
const floor_file = new URL('./balance-floor.json', import.meta.url).pathname;
const layer_of = (rel) => (rel.includes('/') ? rel.split('/')[0] : 'main');

// Code lines per layer of the files under `root`.
export function layer_lines(root = SRC_ROOT) {
  const lines = {};
  for (const [rel, { code }] of graph_of(root).files) lines[layer_of(rel)] = (lines[layer_of(rel)] ?? 0) + code;
  return lines;
}

// Gini figure of a list of sizes: 0 is all equal, near 1 is all in one. Mean absolute difference over twice the mean.
export function gini_of(sizes) {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  if (total === 0) return 0;
  let differences = 0;
  for (const size of sizes) for (const other of sizes) differences += Math.abs(size - other);
  return differences / (2 * sizes.length * total);
}

const two = (value) => Math.round(value * 100) / 100;

export function held_now(root = SRC_ROOT) {
  const lines = layer_lines(root);
  return { layers: Object.keys(lines).length, gini: two(gini_of(Object.values(lines))) };
}

// What rose against the floor, as sentences; empty when the ratchet holds.
export function rose(held, floor) {
  const found = [];
  if (held.layers > floor.layers) found.push('RATCHET: layers ' + floor.layers + ' -> ' + held.layers);
  if (held.gini > floor.gini) found.push('RATCHET: Gini figure of the layers ' + floor.gini + ' -> ' + held.gini);
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const held = held_now();
  const floor = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;
  if (process.argv.includes('--write-floor')) {
    require_rebased(floor_file);
    const next = floor === null ? held : { layers: Math.min(held.layers, floor.layers), gini: Math.min(held.gini, floor.gini) };
    writeFileSync(floor_file, JSON.stringify(next, null, 1) + '\n');
    console.log('floor written: ' + floor_file);
    process.exit(0);
  }
  if (floor === null) { console.log('no tools/balance-floor.json yet (node tools/check-balance.mjs --write-floor)'); process.exit(1); }
  const problems = rose(held, floor);
  const verdict = problems.length === 0 ? 'ok' : 'FAILED';
  console.log('balance: ' + held.layers + ' layers (floor ' + floor.layers + '; SIG range 6 to 12), Gini figure ' + held.gini
    + ' (floor ' + floor.gini + '; 4-star line ' + GINI_LINE + ') -> ' + verdict);
  for (const problem of problems) console.log(problem);
  const lower = held.layers < floor.layers || held.gini < floor.gini;
  if (problems.length === 0 && lower) console.log('tighten the floor with --write-floor in the same commit');
  process.exit(problems.length === 0 ? 0 : 1);
}
