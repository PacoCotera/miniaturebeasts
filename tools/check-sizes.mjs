// Counts what the size controls limit (docs/rewrite-plan-2.md and rewrite-ways.md, control 4): lines over 140 characters,
// files over 500 lines, functions over 60 lines.
// Complexity is a text count of branches (if, for, while, case, &&, ||, ?) in a function, 10 at most. Generated files (src/lvgl/dist,
// src/lvgl/gen) and tests are not read; the vendored parser under vendor/ is not ours and is not read.
// Parameters: a function with more than 5 declared parameters counts (arrows and methods too; tools/check-sizes-params.mjs reads them),
// printed by layer (land, render, state, rules, ui, main, others; the layers are of src/), the total gated.
// Names: every parameter and local (const, let, var, for and catch bindings) named with ONE letter counts once per binding
// (tools/check-sizes-names.mjs reads them), because one-letter names are not human maintainable
// (owner, 12-03). Five names pass: x and y (a tile's coordinates) and i, j, k (a loop counter); the check cannot tell a counter from
// another use of those letters, so they pass everywhere. `_` alone passes (an unused slot).
// The names are printed by layer (land, rules, state, render, ui, store, others, tools) split into
// parameters and locals, and the ten names most used.
// TWO FOLDERS: src/ and tools/ are both counted (tools/ is code a maintainer reads too; lead, 12-03), each folder with its own floor in
// tools/sizes-floor.json ({ src: {...}, tools: {...} }), and the output gives each folder's count and the SUM.
// A file moved between the folders lowers one count and raises the other by the same, so the ratchet is on the sum, which is the two
// floors added (tools/folder-floor.mjs); an offender that only changed folder is not a new one.
// The ratchet: each folder's floor keeps six numbers (lines over 140, functions over 5 parameters, one-letter names, functions over
// complexity 10, functions over 60 lines, files over 500 lines) and, for the last three, the offenders by file and
// function name. The check fails when a sum is above its kept one or an offender is not on the list (a new one fails even when another was
// fixed). Only the new ones are printed, then one line of totals.
// A job that needs a raise says why in its report; the lead decides. --write-floor lowers the numbers and shortens the lists, never raises
// (the sum rule above). The one place it creates a floor is a folder the file has no entry for yet:
// that folder's entry is written from today's counts (tools/ on 12-03); every later write only lowers.
// usage: node tools/check-sizes.mjs [folder under src] [--all] [--write-floor]     --all: every offender; exit code 1 when the ratchet
// fails; a folder under src reads that folder of src/ only
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { params_over } from './check-sizes-params.mjs';
import { require_rebased } from './rebased-tree.mjs';
import { one_letter_names } from './check-sizes-names.mjs';
import { FOLDER_ROOTS, source_files } from './src-parse.mjs';
import { FOLDERS, total, counts_text, fresh_offenders } from './folder-floor.mjs';

const PARAMS_MAX = 5;
const LINE_MAX = 140;
const FILE_MAX = 500;
const FUNC_MAX = 60;
const COMPLEXITY_MAX = 10;
const floor_file = new URL('./sizes-floor.json', import.meta.url).pathname;
const args = process.argv.slice(2);
const folder_arg = args.find((argument) => !argument.startsWith('--'));
const only = folder_arg ? folder_arg.replace(/\/?$/, '/') : '';

// Each top-level function: [name, first line, last line, complexity].
function functions(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^(?:export )?(?:async )?function ([A-Za-z0-9_]+)/.exec(lines[i]);
    if (!match) continue;
    let j = i;
    const one_line = /\}$/.test(lines[i]);   // a function written on one line ends where it starts
    while (!one_line && j < lines.length - 1 && lines[j] !== '}') j++;
    let complexity = 1;
    for (let k = i; k <= j; k++) complexity += (lines[k].replace(/\/\/.*$/, '').match(/\bif\b|\bfor\b|\bwhile\b|\bcase\b|&&|\|\||\?[^.?]/g)
      || []).length;
    out.push([match[1], i + 1, j + 1, complexity]);
  }
  return out;
}

// The layer a file of src/ counts under for the parameters row: its folder under src when that is a layer, main for the main*.mjs files,
// others for the rest. A file of tools/ is the layer tools.
const LAYERS = ['land', 'render', 'state', 'rules', 'ui'];
const PARAM_LAYERS = [...LAYERS, 'main', 'others'];
function layer_of(folder, rel) {
  if (folder === 'tools') return 'tools';
  const top = rel.split('/')[0];
  if (LAYERS.includes(top)) return top;
  return /^main[^/]*\.mjs$/.test(rel) ? 'main' : 'others';
}

// The layer a file counts under for the names row: its folder under src when that is one of these,
// others for the rest; tools for a file of tools/.
const NAME_LAYERS = ['land', 'rules', 'state', 'render', 'ui', 'store', 'others', 'tools'];
function name_layer_of(folder, rel) {
  if (folder === 'tools') return 'tools';
  const top = rel.split('/')[0];
  return NAME_LAYERS.includes(top) ? top : 'others';
}

const values_sum = (map) => [...map.values()].reduce((sum, value) => sum + value, 0);
const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);

// What one folder holds now: the long-line count, and the offender lists (key "file function" or "file", the file relative to the folder).
function read_folder(folder) {
  const held = { long_lines: 0, params: new Map(), names: { parameter: new Map(), local: new Map(), used: new Map() },
    complexity: new Map(), long_functions: new Map(), long_files: new Map() };
  const root = FOLDER_ROOTS[folder];
  if (folder === 'tools' && only !== '') return held;
  for (const path of source_files(root + (folder === 'src' ? only : ''))) {
    const lines = readFileSync(path, 'utf8').split('\n');
    const rel = path.slice(root.length);
    if (lines.length > FILE_MAX) held.long_files.set(rel, lines.length + ' lines');
    for (const line of lines) if (line.length > LINE_MAX) held.long_lines++;
    const text = lines.join('\n');
    const layer = layer_of(folder, rel);
    held.params.set(layer, (held.params.get(layer) || 0) + params_over(text, PARAMS_MAX).length);
    for (const binding of one_letter_names(text)) {
      bump(held.names[binding.kind], name_layer_of(folder, rel));
      bump(held.names.used, binding.name);
    }
    for (const unit of functions(lines)) {
      const len = unit[2] - unit[1] + 1;
      if (len > FUNC_MAX) held.long_functions.set(rel + ' ' + unit[0], len + ' lines, line ' + unit[1]);
      if (unit[3] > COMPLEXITY_MAX) held.complexity.set(rel + ' ' + unit[0], 'complexity ' + unit[3] + ', line ' + unit[1]);
    }
  }
  return held;
}

const held = {};
for (const folder of FOLDERS) held[folder] = read_folder(folder);

const NUMBERS = [['long_lines', 'lines over ' + LINE_MAX], ['params_over_5', 'functions over ' + PARAMS_MAX + ' parameters'],
  ['one_letter_names', 'one-letter names']];
const LISTS = [['complexity', 'functions over complexity ' + COMPLEXITY_MAX], ['long_functions', 'functions over ' + FUNC_MAX + ' lines'],
  ['long_files', 'files over ' + FILE_MAX + ' lines']];
const names_total = (folder_held) => values_sum(folder_held.names.parameter) + values_sum(folder_held.names.local);
const number_of = (folder_held, key) => (
  key === 'long_lines' ? folder_held.long_lines : key === 'params_over_5' ? values_sum(folder_held.params) : names_total(folder_held));

// The floor to write from what is held: per folder the numbers and the lists.
function floor_of(folder_held) {
  const next = {};
  for (const [key] of NUMBERS) next[key] = number_of(folder_held, key);
  for (const [key] of LISTS) next[key] = { count: folder_held[key].size, offenders: [...folder_held[key].keys()].sort() };
  return next;
}

// What the held counts would raise above a floor, as sentences: a sum above the two floors added, or an offender that is not on its
// folder's list and did not just move from the other folder's.
function raised_by(floor) {
  const out = [];
  for (const [key, label] of NUMBERS) {
    const now = Object.fromEntries(FOLDERS.map((folder) => [folder, number_of(held[folder], key)]));
    const kept = Object.fromEntries(FOLDERS.map((folder) => [folder, floor[folder][key]]));
    if (total(now) > total(kept)) out.push('RATCHET: ' + label + ' rose from ' + total(kept) + ' to ' + total(now) + ' (' + counts_text(now)
      + '; floors ' + counts_text(kept) + ')');
  }
  for (const [key, label] of LISTS) {
    const now = Object.fromEntries(FOLDERS.map((folder) => [folder, held[folder][key].size]));
    const kept = Object.fromEntries(FOLDERS.map((folder) => [folder, floor[folder][key].count]));
    if (total(now) > total(kept)) out.push('RATCHET: ' + label + ' rose from ' + total(kept) + ' to ' + total(now) + ' (' + counts_text(now)
      + '; floors ' + counts_text(kept) + ')');
    const fresh = fresh_offenders(Object.fromEntries(FOLDERS.map((folder) => [folder, held[folder][key]])),
      Object.fromEntries(FOLDERS.map((folder) => [folder, floor[folder][key].offenders])));
    for (const folder of FOLDERS) for (const offender of fresh[folder])
      out.push('NEW ' + label + ': ' + (folder === 'tools' ? 'tools/' : '') + offender + ' (' + held[folder][key].get(offender) + ')');
  }
  return out;
}

const floor_text = existsSync(floor_file) ? readFileSync(floor_file, 'utf8') : null;
const floor = floor_text === null ? null : JSON.parse(floor_text);

if (args.includes('--write-floor')) {
  if (only !== '') { console.log('--write-floor reads all of src/, not a folder'); process.exit(1); }
  require_rebased(floor_file);
  const next = {};
  for (const folder of FOLDERS) next[folder] = floor_of(held[folder]);
  // A folder with no entry yet gets today's counts: the one place a floor is created, so it cannot be raised by it.
  const kept = Object.fromEntries(FOLDERS.map((folder) => [folder, floor?.[folder] ?? next[folder]]));
  const raised = raised_by(kept);
  if (raised.length > 0) {
    console.log('REFUSED: the floor never rises; say why in the report and the lead decides:');
    for (const refusal of raised) console.log('  ' + refusal);
    process.exit(1);
  }
  writeFileSync(floor_file, JSON.stringify(next, null, 1) + '\n');
  console.log('floor written: ' + floor_file);
  process.exit(0);
}

if (floor === null || FOLDERS.some((folder) => !floor[folder])) { console.log('tools/sizes-floor.json has no entry for every folder ('
  + FOLDERS.join(', ') + ') yet (node tools/check-sizes.mjs --write-floor)'); process.exit(1); }

const problems = raised_by(floor);
for (const problem of problems) console.log(problem);
const bad = problems.length > 0 ? 1 : 0;

const src_layers = PARAM_LAYERS.map((layer) => layer + ' ' + (held.src.params.get(layer) || 0)).join(', ');
const name_layers = NAME_LAYERS.map((layer) => layer + ' '
  + ((held.src.names.parameter.get(layer) || 0) + (held.src.names.local.get(layer) || 0) + (held.tools.names.parameter.get(layer) || 0)
  + (held.tools.names.local.get(layer) || 0))).join(', ');
const totals = [];
for (const [key, label] of NUMBERS) {
  const now = Object.fromEntries(FOLDERS.map((folder) => [folder, number_of(held[folder], key)]));
  const kept = Object.fromEntries(FOLDERS.map((folder) => [folder, floor[folder][key]]));
  const layers = key === 'params_over_5' ? '; by layer ' + src_layers : key === 'one_letter_names' ? '; by layer ' + name_layers : '';
  totals.push(label + ': ' + counts_text(now) + ' (floors ' + counts_text(kept) + layers + ')');
}
for (const [key, label] of LISTS) {
  const now = Object.fromEntries(FOLDERS.map((folder) => [folder, held[folder][key].size]));
  const kept = Object.fromEntries(FOLDERS.map((folder) => [folder, floor[folder][key].count]));
  totals.push(label + ': ' + counts_text(now) + ' (floors ' + counts_text(kept) + ')');
}
if (args.includes('--all')) {
  for (const folder of FOLDERS) {
    const names_split = ['parameter', 'local'].map((kind) => kind + 's ' + values_sum(held[folder].names[kind])).join(', ');
    const used = [...held[folder].names.used].sort((left, right) => right[1] - left[1] || (left[0] < right[0] ? -1 : 1)).slice(0,
      10).map(([name, count]) => name + ' ' + count).join(', ');
    console.log('  ' + folder + ' one-letter names: ' + names_split);
    console.log('  ' + folder + ' most used: ' + used);
    for (const [key, label] of LISTS) for (const [offender, why] of held[folder][key])
      console.log('  ' + label + ': ' + (folder === 'tools' ? 'tools/' : '') + offender + ' (' + why + ')');
  }
}
console.log('sizes: ' + totals.join('; ') + (bad === 0 ? ' -> ok' : ' -> FAILED'));
const lower = FOLDERS.some((folder) => NUMBERS.some(([key]) => number_of(held[folder], key) < floor[folder][key])
  || LISTS.some(([key]) => held[folder][key].size < floor[folder][key].count));
if (bad === 0 && lower) console.log('lower the floor with --write-floor in the same commit');
process.exit(bad);
