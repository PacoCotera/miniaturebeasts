// Counts what the size controls limit (the plan and the ways page, control 4): lines over 140 characters,
// files over 500 lines, functions over 60 lines.
// Complexity is a text count of branches (if, for, while, case, &&, ||, ?) in a function, 10 at most. Generated files (src/lvgl/dist,
// src/lvgl/gen) and tests are not read; the vendored parser under vendor/ is not ours and is not read.
// Parameters: a function with more than 5 declared parameters counts (arrows and methods too; tools/check-sizes-params.mjs reads them),
// printed by layer (land, render, state, rules, ui, main, others; the layers are of src/), the total gated.
// Names, fields and exports of ONE letter are not human maintainable (owner, 12-03), and each is a row kept PER LAYER (the folder of src/
// a file sits in, main for the files at the root of src/, tools for tools/), so a layer at 0 is hard while another is still being renamed:
//  - names: every parameter and local (const, let, var, for and catch bindings; tools/check-sizes-names.mjs). x and y (a tile's
//    coordinates), i, j, k (a loop counter) and `_` (an unused slot) pass; the check cannot tell a counter from another use of them.
//  - fields: a one-letter key of an object literal, and exports: a one-letter exported name (tools/check-sizes-fields.mjs). x, y, w, h
//    and r pass in a literal that has both x and y (a point, a box, a circle). convert and platform read the old save's and the
//    browser's own field names: those two layers are printed, not gated.
// Comments (tools/check-sizes-comments.mjs): comments that name a one-letter name their function does not bind, wrap stumps, and
// history words (job ids, step tags and three phrases, beside job, step, port, later, landed or queue; the list is in the file). These are
// heuristics: floors that only go down, never a hard zero. Each is listed as file:line with --all, and when its row rose.
// TWO FOLDERS: src/ and tools/ are both counted (tools/ is code a maintainer reads too; lead, 12-03), each folder with its own floor in
// tools/sizes-floor.json ({ src: {...}, tools: {...} }), and the output gives each folder's count and the SUM.
// A file moved between the folders lowers one count and raises the other by the same, so the ratchet is on the sum, which is the two
// floors added (tools/folder-floor.mjs); an offender that only changed folder is not a new one. The per-layer rows are on each layer.
// The floor keeps per folder: the numbers (lines over 140, functions over 5 parameters, the comment rows), the per-layer counts (the
// one-letter rows) and, for functions over complexity 10, over 60 lines and files over 500 lines, the offenders by file and function
// name. The check fails when a sum or a layer is above its kept one or an offender is not on the list (a new one fails even when
// another was fixed). Only the new ones are printed, then one line of totals.
// Long-line floors (src 84, station 9962, sum 10047): room for PRs that meet, lead 12-28.
// A job that needs a raise says why in its report; the lead decides. --write-floor lowers the numbers and shortens the lists, never raises
// (the sum rule above). The one place it creates a floor is a row the file has no entry for yet: that row is written from today's counts.
// usage: node tools/check-sizes.mjs [folder under src] [--all] [--write-floor]     --all: every offender; exit code 1 when the ratchet
// fails; a folder under src reads that folder of src/ only
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { require_rebased } from './rebased-tree.mjs';
import { FOLDERS, total, counts_text, fresh_offenders, shown_prefix } from './folder-floor.mjs';
import { LINE_MAX, FILE_MAX, FUNC_MAX, COMPLEXITY_MAX, PARAMS_MAX, PARAM_LAYER_LIST, LAYERED, ROT, is_gated, read_folder }
  from './check-sizes-read.mjs';

const floor_file = new URL('./sizes-floor.json', import.meta.url).pathname;
const args = process.argv.slice(2);
const folder_arg = args.find((argument) => !argument.startsWith('--'));
const only = folder_arg ? folder_arg.replace(/\/?$/, '/') : '';

const held = {};
for (const folder of FOLDERS) held[folder] = read_folder(folder, only);

const values_sum = (map) => [...map.values()].reduce((sum, value) => sum + value, 0);
const NUMBERS = [['long_lines', 'lines over ' + LINE_MAX], ['params_over_5', 'functions over ' + PARAMS_MAX + ' parameters'], ...ROT];
const LISTS = [['complexity', 'functions over complexity ' + COMPLEXITY_MAX], ['long_functions', 'functions over ' + FUNC_MAX + ' lines'],
  ['long_files', 'files over ' + FILE_MAX + ' lines']];
const number_of = (folder_held, key) => {
  if (key === 'long_lines') return folder_held.long_lines;
  return key === 'params_over_5' ? values_sum(folder_held.params) : folder_held.rot[key].length;
};
const by_folder = (read) => Object.fromEntries(FOLDERS.map((folder) => [folder, read(folder)]));

// The gated layers of a per-layer row now, summed over the two folders (a layer belongs to one folder), as a Map.
function layers_now(key) {
  const out = new Map();
  for (const folder of FOLDERS) for (const [layer, count] of held[folder].layered[key]) if (is_gated(key, layer)) out.set(layer, count);
  return out;
}
const layers_kept = (floor, key) => new Map(FOLDERS.flatMap((folder) => Object.entries(floor[folder][key])));
const layers_text = (now, kept) => [...new Set([...now.keys(), ...kept.keys()])].sort().map((layer) => layer + ' ' + (now.get(layer) || 0)
  + (kept.has(layer) ? '' : ' (no floor)')).join(', ');

// The floor to write from what is held: per folder the numbers, the per-layer counts and the lists.
function floor_of(folder) {
  const next = {};
  for (const [key] of NUMBERS) next[key] = number_of(held[folder], key);
  for (const [key] of LAYERED) next[key] = Object.fromEntries([...held[folder].layered[key]].filter(([layer]) => is_gated(key, layer))
    .sort((left, right) => (left[0] < right[0] ? -1 : 1)));
  for (const [key] of LISTS) next[key] = { count: held[folder][key].size, offenders: [...held[folder][key].keys()].sort() };
  return next;
}

// The sentences for a sum above the two floors added, with the lines of a comment row so the new one can be found.
function raised_number(floor, key, label) {
  const now = by_folder((folder) => number_of(held[folder], key));
  const kept = by_folder((folder) => floor[folder][key]);
  if (total(now) <= total(kept)) return [];
  const lines = ROT.some(([rot]) => rot === key) ? FOLDERS.flatMap((folder) => held[folder].rot[key]) : [];
  return ['RATCHET: ' + label + ' rose from ' + total(kept) + ' to ' + total(now) + ' (' + counts_text(now)
    + '; floors ' + counts_text(kept) + ')', ...lines.map((line) => '  ' + line)];
}

// A layer of a per-layer row above its floor: a layer with no floor is at 0.
function raised_layers(floor, key, label) {
  const now = layers_now(key);
  const kept = layers_kept(floor, key);
  return [...now].filter(([layer, count]) => count > (kept.get(layer) || 0)).map(([layer, count]) => 'RATCHET: ' + label + ' in layer '
    + layer + ' rose from ' + (kept.get(layer) || 0) + ' to ' + count);
}

function raised_list(floor, key, label) {
  const out = [];
  const now = by_folder((folder) => held[folder][key].size);
  const kept = by_folder((folder) => floor[folder][key].count);
  if (total(now) > total(kept)) out.push('RATCHET: ' + label + ' rose from ' + total(kept) + ' to ' + total(now) + ' (' + counts_text(now)
    + '; floors ' + counts_text(kept) + ')');
  const fresh = fresh_offenders(by_folder((folder) => held[folder][key]), by_folder((folder) => floor[folder][key].offenders));
  for (const folder of FOLDERS) for (const offender of fresh[folder])
    out.push('NEW ' + label + ': ' + shown_prefix(folder) + offender + ' (' + held[folder][key].get(offender) + ')');
  return out;
}

// What the held counts would raise above a floor, as sentences.
function raised_by(floor) {
  return [...NUMBERS.flatMap(([key, label]) => raised_number(floor, key, label)),
    ...LAYERED.flatMap(([key, label]) => raised_layers(floor, key, label)),
    ...LISTS.flatMap(([key, label]) => raised_list(floor, key, label))];
}

// A floor row is usable when it has the shape its row now has: a row the file has not got yet, or still keeps as one number, is new.
const kept_row = (row, shape) => (typeof row === shape ? row : undefined);
const SHAPES = Object.fromEntries([...NUMBERS.map(([key]) => [key, 'number']), ...LAYERED.map(([key]) => [key, 'object']),
  ...LISTS.map(([key]) => [key, 'object'])]);
function kept_of(floor, folder, next) {
  const out = {};
  for (const key of Object.keys(next)) out[key] = kept_row(floor?.[folder]?.[key], SHAPES[key]) ?? next[key];
  return out;
}

const floor_text = existsSync(floor_file) ? readFileSync(floor_file, 'utf8') : null;
const floor = floor_text === null ? null : JSON.parse(floor_text);

if (args.includes('--write-floor')) {
  if (only !== '') { console.log('--write-floor reads all of src/, not a folder'); process.exit(1); }
  require_rebased(floor_file);
  const next = Object.fromEntries(FOLDERS.map((folder) => [folder, floor_of(folder)]));
  // A row with no entry yet gets today's counts: the one place a floor is created, so it cannot be raised by it.
  const kept = Object.fromEntries(FOLDERS.map((folder) => [folder, kept_of(floor, folder, next[folder])]));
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

const missing = floor === null ? FOLDERS : FOLDERS.filter((folder) => !floor[folder]
  || Object.keys(SHAPES).some((key) => kept_row(floor[folder][key], SHAPES[key]) === undefined));
if (missing.length > 0) {
  console.log('tools/sizes-floor.json has no entry for every folder (' + FOLDERS.join(', ')
    + ') and row yet (node tools/check-sizes.mjs --write-floor)');
  process.exit(1);
}

const problems = raised_by(floor);
for (const problem of problems) console.log(problem);
// The lines-over-140 count only reports (owner ruling 12-28, rule 16): it prints when it rises and never fails the build.
const report_only = (problem) => problem.startsWith('RATCHET: lines over ' + LINE_MAX + ' rose');
const bad = problems.some((problem) => !report_only(problem)) ? 1 : 0;

const totals = [];
for (const [key, label] of NUMBERS) {
  const now = by_folder((folder) => number_of(held[folder], key));
  const kept = by_folder((folder) => floor[folder][key]);
  const params_by_layer = PARAM_LAYER_LIST.map((layer) => layer + ' ' + (held.src.params.get(layer) || 0)).join(', ');
  const layers = key === 'params_over_5' ? '; by layer ' + params_by_layer : '';
  totals.push(label + ': ' + counts_text(now) + ' (floors ' + counts_text(kept) + layers + ')');
}
for (const [key, label] of LAYERED) {
  const now = layers_now(key);
  const kept = layers_kept(floor, key);
  const printed = [...new Set(FOLDERS.flatMap((folder) => [...held[folder].layered[key].keys()]))].filter((layer) => !is_gated(key, layer));
  totals.push(label + ' by layer: ' + layers_text(now, kept) + (printed.length > 0 ? '; not gated: ' + printed.map((layer) => layer + ' '
    + FOLDERS.reduce((sum, folder) => sum + (held[folder].layered[key].get(layer) || 0), 0)).join(', ') : ''));
}
for (const [key, label] of LISTS) {
  const now = by_folder((folder) => held[folder][key].size);
  const kept = by_folder((folder) => floor[folder][key].count);
  totals.push(label + ': ' + counts_text(now) + ' (floors ' + counts_text(kept) + ')');
}
if (args.includes('--all')) {
  for (const folder of FOLDERS) {
    const used = [...held[folder].used].sort((left, right) => right[1] - left[1] || (left[0] < right[0] ? -1 : 1)).slice(0,
      10).map(([name, count]) => name + ' ' + count).join(', ');
    console.log('  ' + folder + ' one-letter names: parameters ' + held[folder].kinds.parameter + ', locals ' + held[folder].kinds.local);
    console.log('  ' + folder + ' most used: ' + used);
    for (const [key, label] of LISTS) for (const [offender, why] of held[folder][key])
      console.log('  ' + label + ': ' + shown_prefix(folder) + offender + ' (' + why + ')');
    for (const [key, label] of ROT) for (const line of held[folder].rot[key]) console.log('  ' + label + ': ' + line);
  }
}
console.log('sizes: ' + totals.join('; ') + (bad === 0 ? ' -> ok' : ' -> FAILED'));
const lower = FOLDERS.some((folder) => NUMBERS.some(([key]) => number_of(held[folder], key) < floor[folder][key])
  || LISTS.some(([key]) => held[folder][key].size < floor[folder][key].count))
  || LAYERED.some(([key]) => [...layers_kept(floor, key)].some(([layer, count]) => (layers_now(key).get(layer) || 0) < count));
if (bad === 0 && lower) console.log('lower the floor with --write-floor in the same commit');
process.exit(bad);
