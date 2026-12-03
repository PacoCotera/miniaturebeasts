// Counts what the size controls limit (docs/rewrite-plan-2.md and rewrite-ways.md, control 4): lines over 140 characters, files over 500 lines, functions over 60 lines.
// Complexity is a text count of branches (if, for, while, case, &&, ||, ?) in a function, 10 at most. Generated files (src/lvgl/dist, src/lvgl/gen) and tests are not read.
// Parameters: a function with more than 5 declared parameters counts (arrows and methods too; tools/check-sizes-params.mjs reads them), printed by layer (land, render, state, rules, ui, main, others), the total gated.
// Names: every parameter and local (const, let, var, for and catch bindings) named with ONE letter counts once per binding (tools/check-sizes-names.mjs reads them), because one-letter names are not human maintainable
// (owner, 12-03). Five names pass: x and y (a tile's coordinates) and i, j, k (a loop counter); the check cannot tell a counter from another use of those letters, so they pass everywhere. `_` alone passes (an unused slot).
// The total is gated; printed by layer (land, rules, state, render, ui, store, others) split into parameters and locals, and the ten names most used.
// The ratchet: tools/sizes-floor.json keeps six numbers (lines over 140, functions over 5 parameters, one-letter names, functions over complexity 10, functions over 60 lines, files over 500 lines) and, for the last three, the offenders by file and
// function name. The check fails when a number is above its kept one or an offender is not on the list (a new one fails even when another was fixed). Only the new ones are printed, then one line of totals.
// A job that needs a raise says why in its report; the lead decides. --write-floor lowers the numbers and shortens the lists, never raises.
// usage: node tools/check-sizes.mjs [folder under src] [--all] [--write-floor]     --all: every offender; exit code 1 when the ratchet fails
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { params_over } from './check-sizes-params.mjs';
import { require_rebased } from './rebased-tree.mjs';
import { one_letter_names } from './check-sizes-names.mjs';

const PARAMS_MAX = 5;
const LINE_MAX = 140;
const FILE_MAX = 500;
const FUNC_MAX = 60;
const COMPLEXITY_MAX = 10;
const root = new URL('../src/', import.meta.url).pathname;
const floor_file = new URL('./sizes-floor.json', import.meta.url).pathname;
const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith('--'));
const only = folder ? folder.replace(/\/?$/, '/') : '';

function files(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen')) continue;
      files(path + '/', out);
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) out.push(path);
  }
  return out;
}

// Each top-level function: [name, first line, last line, complexity].
function functions(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(?:export )?(?:async )?function ([A-Za-z0-9_]+)/.exec(lines[i]);
    if (!m) continue;
    let j = i;
    while (j < lines.length && lines[j] !== '}') j++;
    let c = 1;
    for (let k = i; k <= j; k++) c += (lines[k].replace(/\/\/.*$/, '').match(/\bif\b|\bfor\b|\bwhile\b|\bcase\b|&&|\|\||\?[^.?]/g) || []).length;
    out.push([m[1], i + 1, j + 1, c]);
  }
  return out;
}

// The layer a file counts under for the parameters row: its folder under src when that is a layer, main for the main*.mjs files, others for the rest.
const LAYERS = ['land', 'render', 'state', 'rules', 'ui'];
function layer_of(rel) {
  const top = rel.split('/')[0];
  if (LAYERS.includes(top)) return top;
  return /^main[^/]*\.mjs$/.test(rel) ? 'main' : 'others';
}

// The layer a file counts under for the names row: its folder under src when that is one of these, others for the rest.
const NAME_LAYERS = ['land', 'rules', 'state', 'render', 'ui', 'store', 'others'];
function name_layer_of(rel) {
  const top = rel.split('/')[0];
  return NAME_LAYERS.includes(top) ? top : 'others';
}

// What is held now: the long-line count, and the offender lists (key "file function" or "file").
const held = { long_lines: 0, params: new Map(), names: { parameter: new Map(), local: new Map(), used: new Map() }, complexity: new Map(), long_functions: new Map(), long_files: new Map() };
for (const path of files(root + only, [])) {
  const lines = readFileSync(path, 'utf8').split('\n');
  const rel = path.slice(root.length);
  if (lines.length > FILE_MAX) held.long_files.set(rel, lines.length + ' lines');
  for (const l of lines) if (l.length > LINE_MAX) held.long_lines++;
  const layer = layer_of(rel);
  const text = lines.join('\n');
  held.params.set(layer, (held.params.get(layer) || 0) + params_over(text, PARAMS_MAX).length);
  const name_layer = name_layer_of(rel);
  for (const b of one_letter_names(text)) {
    held.names[b.kind].set(name_layer, (held.names[b.kind].get(name_layer) || 0) + 1);
    held.names.used.set(b.name, (held.names.used.get(b.name) || 0) + 1);
  }
  for (const f of functions(lines)) {
    const len = f[2] - f[1] + 1;
    if (len > FUNC_MAX) held.long_functions.set(rel + ' ' + f[0], len + ' lines, line ' + f[1]);
    if (f[3] > COMPLEXITY_MAX) held.complexity.set(rel + ' ' + f[0], 'complexity ' + f[3] + ', line ' + f[1]);
  }
}

const LISTS = [['complexity', 'functions over complexity ' + COMPLEXITY_MAX], ['long_functions', 'functions over ' + FUNC_MAX + ' lines'], ['long_files', 'files over ' + FILE_MAX + ' lines']];
const floor = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;
const params_total = [...held.params.values()].reduce((a, b) => a + b, 0);
const params_layers = [...LAYERS, 'main', 'others'].map((l) => l + ' ' + (held.params.get(l) || 0)).join(', ');
const sum = (map) => [...map.values()].reduce((a, b) => a + b, 0);
const names_total = sum(held.names.parameter) + sum(held.names.local);
const names_layers = NAME_LAYERS.map((l) => l + ' ' + ((held.names.parameter.get(l) || 0) + (held.names.local.get(l) || 0))).join(', ');
const names_split = 'parameters ' + sum(held.names.parameter) + ' (' + NAME_LAYERS.map((l) => l + ' ' + (held.names.parameter.get(l) || 0)).join(', ') + '), locals ' + sum(held.names.local) + ' (' + NAME_LAYERS.map((l) => l + ' ' + (held.names.local.get(l) || 0)).join(', ') + ')';
const names_used = [...held.names.used].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 10).map(([n, c]) => n + ' ' + c).join(', ');

if (args.includes('--write-floor')) {
  if (only !== '') { console.log('--write-floor reads all of src/, not a folder'); process.exit(1); }
  require_rebased(floor_file);
  const next = { long_lines: held.long_lines, params_over_5: params_total, one_letter_names: names_total };
  for (const [k] of LISTS) next[k] = { count: held[k].size, offenders: [...held[k].keys()].sort() };
  if (floor) {
    const raised = [];
    if (next.long_lines > floor.long_lines) raised.push('lines over ' + LINE_MAX + ': ' + floor.long_lines + ' -> ' + next.long_lines);
    if (floor.params_over_5 !== undefined && next.params_over_5 > floor.params_over_5) raised.push('params over ' + PARAMS_MAX + ': ' + floor.params_over_5 + ' -> ' + next.params_over_5);
    if (floor.one_letter_names !== undefined && next.one_letter_names > floor.one_letter_names) raised.push('one-letter names: ' + floor.one_letter_names + ' -> ' + next.one_letter_names);
    for (const [k, label] of LISTS) {
      if (next[k].count > floor[k].count) raised.push(label + ': ' + floor[k].count + ' -> ' + next[k].count);
      for (const o of next[k].offenders) if (!floor[k].offenders.includes(o)) raised.push('new offender: ' + o);
    }
    if (raised.length > 0) {
      console.log('REFUSED: the floor never rises; say why in the report and the lead decides:');
      for (const r of raised) console.log('  ' + r);
      process.exit(1);
    }
  }
  writeFileSync(floor_file, JSON.stringify(next, null, 1) + '\n');
  console.log('floor written: ' + floor_file);
  process.exit(0);
}

if (floor === null) { console.log('no tools/sizes-floor.json yet (node tools/check-sizes.mjs --write-floor)'); process.exit(1); }

let bad = 0;
const totals = ['lines over ' + LINE_MAX + ': ' + held.long_lines + ' (floor ' + floor.long_lines + ')'];
if (held.long_lines > floor.long_lines) { bad = 1; console.log('RATCHET: lines over ' + LINE_MAX + ' rose from ' + floor.long_lines + ' to ' + held.long_lines + ' (a new one is above the floor; shorten it)'); }
const params_floor = floor.params_over_5 ?? 0;
totals.push('functions over ' + PARAMS_MAX + ' parameters: ' + params_total + ' (floor ' + params_floor + '; ' + params_layers + ')');
if (params_total > params_floor) { bad = 1; console.log('RATCHET: functions over ' + PARAMS_MAX + ' parameters rose from ' + params_floor + ' to ' + params_total + ' (' + params_layers + '; take fewer parameters)'); }
const names_floor = floor.one_letter_names ?? 0;
totals.push('one-letter names: ' + names_total + ' (floor ' + names_floor + '; ' + names_layers + ')');
if (names_total > names_floor) { bad = 1; console.log('RATCHET: one-letter names rose from ' + names_floor + ' to ' + names_total + ' (' + names_layers + '; name it in words)'); }
if (args.includes('--all')) { console.log('  one-letter names: ' + names_split); console.log('  most used: ' + names_used); }
for (const [k, label] of LISTS) {
  const on_list = new Set(floor[k].offenders);
  const fresh = [...held[k].keys()].filter((o) => !on_list.has(o));
  for (const o of fresh) { bad = 1; console.log('NEW ' + label + ': ' + o + ' (' + held[k].get(o) + ')'); }
  if (held[k].size > floor[k].count) { bad = 1; console.log('RATCHET: ' + label + ' rose from ' + floor[k].count + ' to ' + held[k].size); }
  if (args.includes('--all')) for (const [o, why] of held[k]) console.log('  ' + label + ': ' + o + ' (' + why + ')');
  totals.push(label + ': ' + held[k].size + ' (floor ' + floor[k].count + ')');
}
console.log('sizes: ' + totals.join('; ') + (bad === 0 ? ' -> ok' : ' -> FAILED'));
if (bad === 0 && (held.long_lines < floor.long_lines || params_total < params_floor || names_total < names_floor || LISTS.some(([k]) => held[k].size < floor[k].count))) console.log('lower the floor with --write-floor in the same commit');
process.exit(bad);
