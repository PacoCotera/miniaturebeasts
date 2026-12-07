// What check-sizes.mjs counts in one folder (src/ or tools/): the long lines, files and functions, the parameter and complexity
// offenders, the one-letter names, fields and exports per layer, and the comment rows (tools/check-sizes-comments.mjs). It reads and
// counts; the floors and the printing are in tools/check-sizes.mjs.
// A LAYER is the folder under src/ a file sits in (land, rules, data, convert...), `main` for the files at the root of src/, and `tools`
// for a file of tools/: the one-letter rows are kept per layer so that a layer at 0 stays there while another is still being renamed.
import { readFileSync } from 'node:fs';
import { params_over } from './check-sizes-params.mjs';
import { one_letter_names } from './check-sizes-names.mjs';
import { one_letter_fields, one_letter_exports } from './check-sizes-fields.mjs';
import { stale_letters, wrap_stumps, history_words, HISTORY_KEYS } from './check-sizes-comments.mjs';
import { parse_text, FOLDER_ROOTS, source_files } from './src-parse.mjs';
import { is_one_layer, shown_prefix } from './folder-floor.mjs';

export const PARAMS_MAX = 5;
export const LINE_MAX = 140;
export const FILE_MAX = 500;
export const FUNC_MAX = 60;
export const COMPLEXITY_MAX = 10;

// The rows kept per layer, and the layers whose count is printed and not gated: convert and platform read the old save's and the
// browser's own field names, which are not ours to choose.
export const LAYERED = [['one_letter_names', 'one-letter parameters and locals'], ['one_letter_fields', 'one-letter fields'],
  ['one_letter_exports', 'one-letter exports']];
export const NOT_GATED = new Set(['convert', 'platform']);
const NOT_GATED_ROWS = new Set(['one_letter_fields', 'one_letter_exports']);
export const is_gated = (key, layer) => !(NOT_GATED_ROWS.has(key) && NOT_GATED.has(layer));

// The rows of comments, each a list of `file:line`; the keys are the floor's keys.
export const ROT = [['comment_stale_names', 'comments naming a one-letter name their function does not bind'],
  ['comment_wrap_stumps', 'wrap stumps (a comment of five words or fewer cut off the one above)'],
  ['history_not_yet', 'history: "not yet" beside job, step, port, later, landed or queue'],
  ['history_step_tags', 'history: step tags'], ['history_job_names', 'history: job names'],
  ['history_kept_for', 'history: "kept for"'], ['history_later_step', 'history: "a later step or job"']];

const BRANCH = /\bif\b|\bfor\b|\bwhile\b|\bcase\b|&&|\|\||\?[^.?]/g;
const branches = (line) => (line.replace(/\/\/.*$/, '').match(BRANCH) || []).length;

// The last line of the top-level function that starts at line index `first`: a function on one line ends where it starts.
function function_end(lines, first) {
  if (/\}$/.test(lines[first])) return first;
  let last = first;
  while (last < lines.length - 1 && lines[last] !== '}') last++;
  return last;
}

// Each top-level function: [name, first line, last line, complexity].
export function functions(lines) {
  const out = [];
  lines.forEach((line, first) => {
    const match = /^(?:export )?(?:async )?function ([A-Za-z0-9_]+)/.exec(line);
    if (!match) return;
    const last = function_end(lines, first);
    const complexity = 1 + lines.slice(first, last + 1).reduce((sum, text) => sum + branches(text), 0);
    out.push([match[1], first + 1, last + 1, complexity]);
  });
  return out;
}

// The layer a file of src/ counts under for the parameters row: its folder under src when that is a layer, main for the main*.mjs
// files, others for the rest. A file of tools/ is the layer tools.
const PARAM_LAYERS = ['land', 'render', 'state', 'rules', 'ui'];
export const PARAM_LAYER_LIST = [...PARAM_LAYERS, 'main', 'others'];
function params_layer_of(folder, rel) {
  if (is_one_layer(folder)) return folder;
  const top = rel.split('/')[0];
  if (PARAM_LAYERS.includes(top)) return top;
  return /^main[^/]*\.mjs$/.test(rel) ? 'main' : 'others';
}

export function layer_of(folder, rel) {
  if (is_one_layer(folder)) return folder;
  return rel.includes('/') ? rel.split('/')[0] : 'main';
}

const add = (map, key, count) => map.set(key, (map.get(key) || 0) + count);
const bump = (map, key) => add(map, key, 1);

function new_held() {
  return { long_lines: 0, params: new Map(), kinds: { parameter: 0, local: 0 }, used: new Map(),
    layered: Object.fromEntries(LAYERED.map(([key]) => [key, new Map()])),
    rot: Object.fromEntries(ROT.map(([key]) => [key, []])),
    complexity: new Map(), long_functions: new Map(), long_files: new Map() };
}

function count_sizes(held, rel, lines) {
  if (lines.length > FILE_MAX) held.long_files.set(rel, lines.length + ' lines');
  for (const line of lines) if (line.length > LINE_MAX) held.long_lines++;
  for (const unit of functions(lines)) {
    const len = unit[2] - unit[1] + 1;
    if (len > FUNC_MAX) held.long_functions.set(rel + ' ' + unit[0], len + ' lines, line ' + unit[1]);
    if (unit[3] > COMPLEXITY_MAX) held.complexity.set(rel + ' ' + unit[0], 'complexity ' + unit[3] + ', line ' + unit[1]);
  }
}

function count_letters(held, layer, text) {
  for (const [key] of LAYERED) add(held.layered[key], layer, 0);   // a layer with none is written at 0: it is a hard 0
  for (const binding of one_letter_names(text)) {
    bump(held.layered.one_letter_names, layer);
    held.kinds[binding.kind]++;
    bump(held.used, binding.name);
  }
  add(held.layered.one_letter_fields, layer, one_letter_fields(text).length);
  add(held.layered.one_letter_exports, layer, one_letter_exports(text).length);
}

function count_comments(held, place, parsed) {
  const at = (line) => place + ':' + line;
  held.rot.comment_stale_names.push(...stale_letters(parsed).map(at));
  held.rot.comment_wrap_stumps.push(...wrap_stumps(parsed).map(at));
  const words = history_words(parsed);
  for (const key of HISTORY_KEYS) held.rot[key].push(...words[key].map(at));
}

// What one folder holds now. A folder under src can be read alone (`only`, ending in /); tools/ is then left out.
export function read_folder(folder, only) {
  const held = new_held();
  const root = FOLDER_ROOTS[folder];
  if (is_one_layer(folder) && only !== '') return held;
  for (const path of source_files(root + (folder === 'src' ? only : ''))) {
    const text = readFileSync(path, 'utf8');
    const rel = path.slice(root.length);
    count_sizes(held, rel, text.split('\n'));
    const parsed = parse_text(text);
    const layer = layer_of(folder, rel);
    const params_layer = params_layer_of(folder, rel);
    add(held.params, params_layer, params_over(text, PARAMS_MAX).length);
    count_letters(held, layer, text);
    count_comments(held, (is_one_layer(folder) ? shown_prefix(folder) : 'src/') + rel, parsed);
  }
  return held;
}
