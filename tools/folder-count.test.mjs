// check-sizes and check-maint count src/, tools/ and station/ as three folders and gate the sum. Each test makes a small tree (src/, tools/, station/, bin/ with
// copies of the checks and their floors, vendor/acorn/) in a temp folder and runs the checks there,
// because a check reads the folders next to itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { moved_key, fresh_offenders, total, counts_text } from './folder-floor.mjs';

const here = new URL('.', import.meta.url).pathname;
const CHECKS = ['check-sizes.mjs', 'check-sizes-read.mjs', 'check-sizes-params.mjs', 'check-sizes-names.mjs',
  'check-sizes-fields.mjs', 'check-sizes-comments.mjs', 'check-maint.mjs', 'folder-floor.mjs',
  'src-parse.mjs', 'rebased-tree.mjs', 'short-words.mjs'];

// The made file: one line over 140 characters and a function of 70 lines with two branches (over 60 lines, over 30 code lines,
// complexity 3). LETTER adds a one-letter name.
const MADE = [
  "const long_text = '" + 'a'.repeat(150) + "';",
  'const limit = 1;',
  'export function long_fn(input) {',
  '  let count = 0;',
  ...Array.from({ length: 64 }, () => '  count += input;'),
  '  if (count > limit) count += 1;',
  '  if (count > long_text.length) count += 2;',
  '  return count;',
  '}',
  '',
].join('\n');

// A tree with the checks in bin/ (so they do not count themselves), an empty src/ and `files` ({
// "src/x.mjs": text }) written into it. Returns its path.
function made_tree(files) {
  const root = mkdtempSync(join(tmpdir(), 'folder-count-'));
  mkdirSync(join(root, 'src'));
  mkdirSync(join(root, 'tools'));
  mkdirSync(join(root, 'station'));
  mkdirSync(join(root, 'bin'));
  cpSync(join(here, '..', 'vendor', 'acorn'), join(root, 'vendor', 'acorn'), { recursive: true });
  for (const name of CHECKS) cpSync(join(here, name), join(root, 'bin', name));
  cpSync(join(here, '..', 'docs', 'names.md'), join(root, 'docs', 'names.md'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

function run(root, check) {
  const done = spawnSync('node', [join(root, 'bin', check)], { encoding: 'utf8' });
  return { code: done.status, out: done.stdout + done.stderr };
}

const LETTER = MADE + 'const q = 1;\n';
const sizes_floor = (src, tools, station = sizes_none) => JSON.stringify({ src, tools, station });
const list = (offenders) => ({ count: offenders.length, offenders });
const ROWS = { params_over_5: 0, comment_stale_names: 0, comment_wrap_stumps: 0, history_not_yet: 0, history_step_tags: 0,
  history_job_names: 0, history_kept_for: 0, history_later_step: 0 };
const letters = (names) => ({ one_letter_names: names, one_letter_fields: {}, one_letter_exports: {} });
// The floor of a folder holding what MADE holds (one long line), or nothing; `names` is its one-letter names by layer.
const sizes_held = (offenders, names = {}) => ({ ...ROWS, long_lines: 1, ...letters(names), complexity: list([]),
  long_functions: list(offenders), long_files: list([]) });
const sizes_none = { ...ROWS, long_lines: 0, ...letters({}), complexity: list([]), long_functions: list([]), long_files: list([]) };
const maint_held = (offenders) => ({ long_units: list(offenders), cognitive: list([]), scores: {} });
const maint_none = { long_units: list([]), cognitive: { count: 0, offenders: {} }, scores: {} };
const maint_floor = (src, tools, station = maint_none) => JSON.stringify({ src, tools, station });

test('a file of tools/ with a long line, a name and a 70-line function is counted in the tools folder', () => {
  const root = made_tree({ 'tools/made.mjs': LETTER, 'bin/sizes-floor.json': sizes_floor(sizes_none, sizes_none) });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 1);
    assert.match(out, /lines over 140 rose from 0 to 1 \(src 0, tools 1, station 0, sum 1;/);
    assert.match(out, /one-letter parameters and locals in layer tools rose from 0 to 1/);
    assert.match(out, /NEW functions over 60 lines: tools\/made\.mjs long_fn/);
  } finally { rmSync(root, { recursive: true }); }
});

test('moving a file from src/ to tools/ leaves the sum, so the sizes check holds', () => {
  const root = made_tree({ 'src/made.mjs': MADE, 'bin/sizes-floor.json': sizes_floor(sizes_held(['made.mjs long_fn']), sizes_none) });
  try {
    assert.equal(run(root, 'check-sizes.mjs').code, 0);
    renameSync(join(root, 'src', 'made.mjs'), join(root, 'tools', 'made.mjs'));
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 0, out);
    assert.match(out, /lines over 140: src 0, tools 1, station 0, sum 1 /);
    assert.match(out, /functions over 60 lines: src 0, tools 1, station 0, sum 1 /);
    assert.match(out, /lower the floor/);
  } finally { rmSync(root, { recursive: true }); }
});

test('a new long function in tools/ is not excused by an unrelated fix in src/', () => {
  const root = made_tree({ 'tools/made.mjs': MADE, 'bin/sizes-floor.json': sizes_floor(sizes_held(['old.mjs old_fn']), sizes_none) });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 1);
    assert.match(out, /NEW functions over 60 lines: tools\/made\.mjs long_fn/);
  } finally { rmSync(root, { recursive: true }); }
});

test('a folder with no floor entry yet makes the check ask for --write-floor', () => {
  const root = made_tree({ 'bin/sizes-floor.json': JSON.stringify({ src: sizes_none }) });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 1);
    assert.match(out, /no entry for every folder/);
  } finally { rmSync(root, { recursive: true }); }
});

test('a made tools/ function over 30 code lines is a new maintainability offender in the tools folder', () => {
  const root = made_tree({ 'tools/made.mjs': MADE, 'bin/maint-floor.json': maint_floor(maint_none, maint_none) });
  try {
    const { code, out } = run(root, 'check-maint.mjs');
    assert.equal(code, 1);
    assert.match(out, /NEW unit over 30 code lines: tools\/made\.mjs long_fn/);
    assert.match(out, /units over 30 code lines: 0 -> 1 \(src 0, tools 1, station 0, sum 1;/);
  } finally { rmSync(root, { recursive: true }); }
});

test('moving a unit from src/ to tools/ leaves the maintainability sum', () => {
  const root = made_tree({ 'src/made.mjs': MADE, 'bin/maint-floor.json': maint_floor(maint_held(['made.mjs long_fn']), maint_none) });
  try {
    assert.equal(run(root, 'check-maint.mjs').code, 0);
    renameSync(join(root, 'src', 'made.mjs'), join(root, 'tools', 'made.mjs'));
    const { code, out } = run(root, 'check-maint.mjs');
    assert.equal(code, 0, out);
    assert.match(out, /units over 30 code lines: src 0, tools 1, station 0, sum 1 listed \(floors src 1, tools 0, station 0, sum 1\)/);
  } finally { rmSync(root, { recursive: true }); }
});

// The names, fields and exports rows are kept per layer: land's count dropping does not pay for one in rules.
const ONE_LOCAL = 'export function lookup(width) {\n  const q = width;\n  return q;\n}\n';
const NONE_LEFT = 'export function lookup(width) {\n  return width;\n}\n';
const per_layer = (names) => sizes_floor({ ...sizes_none, ...letters(names) }, sizes_none);

test('a made one-letter local in a rules file fails while land is under its own floor', () => {
  const root = made_tree({ 'src/land/made.mjs': ONE_LOCAL,
    'src/rules/made.mjs': ONE_LOCAL, 'bin/sizes-floor.json': per_layer({ land: 2 }),
  });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 1, out);
    assert.match(out, /one-letter parameters and locals in layer rules rose from 0 to 1/);
    assert.doesNotMatch(out, /in layer land/);
  } finally { rmSync(root, { recursive: true }); }
});

test('green control: each layer at or under its floor passes, and lowering is asked for', () => {
  const root = made_tree({ 'src/land/made.mjs': ONE_LOCAL,
    'src/rules/made.mjs': NONE_LEFT, 'bin/sizes-floor.json': per_layer({ land: 2 }),
  });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 0, out);
    assert.match(out, /one-letter parameters and locals by layer: land 1/);
    assert.match(out, /lower the floor/);
  } finally { rmSync(root, { recursive: true }); }
});

test('a one-letter field in a literal and a one-letter export are counted per layer; convert is printed and not gated', () => {
  const field = 'export const note = { a: 1, bb: 2 };\n';
  const root = made_tree({ 'src/rules/made.mjs': field, 'src/convert/made.mjs': field, 'bin/sizes-floor.json': per_layer({}) });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 1, out);
    assert.match(out, /one-letter fields in layer rules rose from 0 to 1/);
    assert.doesNotMatch(out, /in layer convert/);
    assert.match(out, /not gated: convert 1/);
  } finally { rmSync(root, { recursive: true }); }
});

test('a floor row the file does not have yet is refused by the check and made by --write-floor', () => {
  const root = made_tree({ 'bin/sizes-floor.json': JSON.stringify({ src: { long_lines: 0 }, tools: { long_lines: 0 } }) });
  try {
    const { code, out } = run(root, 'check-sizes.mjs');
    assert.equal(code, 1);
    assert.match(out, /row yet/);
  } finally { rmSync(root, { recursive: true }); }
});

test('moved_key drops the folders of a path and keeps the function', () => {
  assert.equal(moved_key('rules/walk.mjs walk_press'), 'walk.mjs walk_press');
  assert.equal(moved_key('land/check-join.mjs'), 'check-join.mjs');
});

test('fresh_offenders excuses a name that left the other folder and not one that is still there', () => {
  const held = { src: new Map(), tools: new Map([['x/made.mjs f', 1]]), station: new Map() };
  assert.deepEqual(fresh_offenders(held, { src: ['made.mjs f'], tools: [], station: [] }), { src: [], tools: [], station: [] });
  const both = { src: new Map([['made.mjs f', 1]]), tools: new Map([['x/made.mjs f', 1]]), station: new Map() };
  assert.deepEqual(fresh_offenders(both, { src: ['made.mjs f'], tools: [], station: [] }), { src: [], tools: ['x/made.mjs f'], station: [] });
});

test('total and counts_text add the folders', () => {
  assert.equal(total({ src: 3, tools: 5, station: 2 }), 10);
  assert.equal(counts_text({ src: 3, tools: 5, station: 2 }), 'src 3, tools 5, station 2, sum 10');
});
