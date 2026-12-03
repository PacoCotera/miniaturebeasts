// The structure row of the gate (docs/maintainability.md, section 2 rows 9, 10 and 11): import cycles, files many others read, duplicated lines.
// The graph is the game's own files (tests left out, as check-imports leaves them out); an import and a re-export are both an edge, read by check-imports' own reading.
//   CYCLES: files that import each other in a ring fail, each ring printed once with its files. The floor is zero and is kept nowhere.
//   FAN-IN: the number of different files that import a file. Files read by more than 50 are named in tools/structure-floor.json; a new name fails.
//   The score floor: each layer of 20 units or more, and data, is scored 1 to 5 on the share of its code lines in files read by more than 10, 20 and 50 files (check-maint's scoring);
//   the floor keeps the scores and, where one is 1, the worst ratio to the line; the gate fails when a score falls or that ratio rises.
//   DUPLICATION: tools/dup-count.mjs is the counter; the floor keeps duplicated_lines; above it fails and the new pairs are printed.
// --write-floor lowers the floor (fewer names, higher scores, a lower ratio at 1, fewer duplicated lines) and never raises it; a refusal says what rose.
// The percentages are SIG's 4-star lines for module coupling (check-maint LINE, v18.2 section 3.5); they move only the score, not the gate.
// usage: node tools/check-structure.mjs [--write-floor]     exit code 1 when the ratchet fails
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SRC_ROOT, source_files, parse_text, units_of } from './src-parse.mjs';
import { imports_of } from './check-imports.mjs';
import { dup_count } from './dup-count.mjs';
import { require_rebased } from './rebased-tree.mjs';
import { score_of, one, LINE as LINE_SIG } from './check-maint.mjs';

const FAN_MAX = 50;
const CUTS = [10, 20, 50];             // a file is read by more than each of these
const LINE = LINE_SIG.coupling;       // % of a layer's code lines allowed in files read by more than each cut (check-maint LINE.coupling)
const MIN_UNITS = 20;                  // a layer of fewer units is not scored, except data: tables have no functions and are the layer the row is for
const floor_file = new URL('./structure-floor.json', import.meta.url).pathname;
const layer_of = (rel) => (rel.includes('/') ? rel.split('/')[0] : 'main');

// The graph of the files under `root` (ending in /): { files: rel -> { code, units }, edges: rel -> Set of rel }.
export function graph_of(root) {
  const files = new Map();
  const edges = new Map();
  const paths = source_files(root);
  for (const path of paths) {
    const parsed = parse_text(readFileSync(path, 'utf8'));
    const rel = relative(root, path);
    files.set(rel, { code: parsed.code.reduce((a, c) => a + c, 0), units: units_of(parsed).length });
  }
  for (const path of paths) {
    const rel = relative(root, path);
    const to = new Set();
    for (const { spec } of imports_of(readFileSync(path, 'utf8'))) {
      const target = relative(root, resolve(dirname(path), spec));
      if (files.has(target)) to.add(target);
    }
    edges.set(rel, to);
  }
  return { files, edges };
}

// The rings: each set of files that reach each other (Tarjan's strongly connected sets), a file importing itself included; sorted, each once.
export function cycles_of(edges) {
  const index = new Map();
  const low = new Map();
  const on = new Set();
  const stack = [];
  const rings = [];
  function visit(v) {
    index.set(v, index.size);
    low.set(v, index.get(v));
    stack.push(v);
    on.add(v);
    for (const w of edges.get(v)) {
      if (!index.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))); } else if (on.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
    }
    if (low.get(v) !== index.get(v)) return;
    const ring = [];
    let w;
    do { w = stack.pop(); on.delete(w); ring.push(w); } while (w !== v);
    if (ring.length > 1 || edges.get(v).has(v)) rings.push(ring.sort());
  }
  for (const v of [...edges.keys()].sort()) if (!index.has(v)) visit(v);
  return rings.sort((a, b) => a[0].localeCompare(b[0]));
}

// The number of different files that import each file: rel -> count.
export function fan_in_of(edges) {
  const fan = new Map([...edges.keys()].map((f) => [f, 0]));
  for (const [from, to] of edges) for (const t of to) if (t !== from) fan.set(t, fan.get(t) + 1);
  return fan;
}

// The score of each layer on fan-in: { size of code, share past each cut, score, worst ratio }, for layers of MIN_UNITS units or more and data.
export function fan_scores(files, fan) {
  const layers = {};
  for (const layer of [...new Set([...files.keys()].map(layer_of))].sort()) {
    const mine = [...files].filter(([rel]) => layer_of(rel) === layer);
    if (layer !== 'data' && mine.reduce((a, [, f]) => a + f.units, 0) < MIN_UNITS) continue;
    const total = mine.reduce((a, [, f]) => a + f.code, 0) || 1;
    const shares = CUTS.map((cut) => one(100 * mine.filter(([rel]) => fan.get(rel) > cut).reduce((a, [, f]) => a + f.code, 0) / total));
    const s = score_of(shares, LINE);
    layers[layer] = { score: s.score, worst: s.worst, shares };
  }
  return layers;
}

// What is held now at `root`: rings, the files over FAN_MAX, the scores and the duplicated lines.
export function held_now(root, dup_dir) {
  const { files, edges } = graph_of(root);
  const fan = fan_in_of(edges);
  const over = [...fan].filter(([, n]) => n > FAN_MAX).sort((a, b) => b[1] - a[1]);
  return { files, edges, fan, rings: cycles_of(edges), over, layers: fan_scores(files, fan), dup: dup_count(dup_dir) };
}

function floor_of(held) {
  const scores = {};
  for (const [layer, s] of Object.entries(held.layers)) {
    scores[layer] = { fan_in: s.score };
    if (s.score === 1) scores[layer].worst_fan_in = s.worst;
  }
  return { fan_in_over_50: held.over.map(([rel]) => rel).sort(), scores, duplicated_lines: held.dup.lines };
}

// What the floor would have to loosen to take what is held, as sentences: [] when it only tightens.
function loosened(held, floor) {
  const out = [];
  for (const [rel, n] of held.over) if (!floor.fan_in_over_50.includes(rel)) out.push('new file read by more than ' + FAN_MAX + ' files: ' + rel + ' (' + n + ')');
  for (const [layer, s] of Object.entries(held.layers)) {
    const kept = floor.scores[layer];
    if (!kept) continue;
    if (s.score < kept.fan_in) out.push(layer + ' fan-in score fell from ' + kept.fan_in + ' to ' + s.score);
    else if (s.score === 1 && kept.fan_in === 1 && kept.worst_fan_in !== undefined && s.worst > kept.worst_fan_in) out.push(layer + ' fan-in is 1 and its worst ratio rose from ' + kept.worst_fan_in + ' to ' + s.worst + ' times the line');
  }
  if (held.dup.lines > floor.duplicated_lines) out.push('duplicated lines: ' + floor.duplicated_lines + ' -> ' + held.dup.lines);
  return out;
}

function main() {
  const write = process.argv.includes('--write-floor');
  const held = held_now(SRC_ROOT, SRC_ROOT);
  const floor = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;

  if (write) {
    require_rebased(floor_file);
    const rose = floor ? loosened(held, floor) : [];
    if (rose.length > 0) {
      console.log('REFUSED: the floor never loosens; say why in the report and the lead decides:');
      for (const r of rose) console.log('  ' + r);
      process.exit(1);
    }
    if (held.rings.length > 0) { console.log('REFUSED: import cycles are not a floor, remove them first'); process.exit(1); }
    writeFileSync(floor_file, JSON.stringify(floor_of(held), null, 1) + '\n');
    console.log('floor written: ' + floor_file);
    process.exit(0);
  }
  if (floor === null) { console.log('no tools/structure-floor.json yet (node tools/check-structure.mjs --write-floor)'); process.exit(1); }

  const bad = loosened(held, floor);
  for (const ring of held.rings) console.log('CYCLE: ' + ring.join(' <-> '));
  for (const text of bad) console.log('RATCHET: ' + text);
  if (held.dup.lines > floor.duplicated_lines) for (const pair of held.dup.pairs) console.log('  duplicate: ' + pair.split(SRC_ROOT).join(''));
  const scores = Object.entries(held.layers).map(([layer, s]) => layer + ' ' + s.score).join(', ');
  const failed = held.rings.length > 0 || bad.length > 0;
  console.log('structure: cycles ' + held.rings.length + '; files read by more than ' + FAN_MAX + ': ' + held.over.length + ' (floor ' + floor.fan_in_over_50.length + '); fan-in scores ' + scores + '; duplicated lines ' + held.dup.lines + ' (floor ' + floor.duplicated_lines + ') -> ' + (failed ? 'FAILED' : 'ok'));
  const lower = held.dup.lines < floor.duplicated_lines || held.over.length < floor.fan_in_over_50.length
    || Object.entries(held.layers).some(([layer, s]) => floor.scores[layer] && s.score > floor.scores[layer].fan_in);
  if (!failed && lower) console.log('tighten the floor with --write-floor in the same commit');
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
