import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findings_of, counts_of, against_floor } from './check-leftovers.mjs';

// A made tree is an object of repo-relative path to text; `rows` lists "row file:line name" for the findings.
const found_in = (files) => findings_of(new Map(Object.entries(files)));
const rows = (files) => found_in(files).map((f) => f.row + ' ' + f.file + ':' + f.line + ' ' + f.name);
const only = (list, row) => list.filter((entry) => entry.startsWith(row));

// The green control: every row clean. main calls what it imports; a tool reads main.
const clean = {
  'src/main.mjs': "import { used } from './land/a.mjs';\nexport function start() { return used(); }\n",
  'src/land/a.mjs': 'export function used() { return 1; }\n',
  'tools/use-start.mjs': "import { start } from '../src/main.mjs';\nstart();\n",
};
const used_only = 'export function used() { return 1; }\n';

test('a clean tree has no finding', () => {
  assert.deepEqual(rows(clean), []);
});

test('rows 1 and 2: a made re-export-only file is found, with its lines', () => {
  const found = rows({
    ...clean,
    'src/land/index.mjs': "export { used } from './a.mjs';\nexport * from './b.mjs';\n",
    'src/land/b.mjs': 'export const B = 1;\n',
  });
  assert.ok(found.includes('reexport_only_files src/land/index.mjs:1 src/land/index.mjs'));
  assert.ok(found.includes('reexport_lines src/land/index.mjs:1 used'));
  assert.ok(found.includes('reexport_lines src/land/index.mjs:2 * from ./b.mjs'));
});

test('row 2: exporting an imported name is a re-export line; a file that does more is not re-export-only', () => {
  const found = rows({
    ...clean,
    'src/land/c.mjs': "import { used } from './a.mjs';\nexport { used };\nexport function more() { return used(); }\n",
  });
  assert.ok(found.includes('reexport_lines src/land/c.mjs:2 used'));
  assert.deepEqual(only(found, 'reexport_only_files'), []);
});

test('row 3: a made uncalled function is found; its own body does not call it', () => {
  const lonely = 'export function lonely(n) { return n ? lonely(n - 1) : 0; }\n';
  assert.deepEqual(rows({ ...clean, 'src/land/a.mjs': used_only + lonely }), ['uncalled_functions src/land/a.mjs:2 lonely']);
});

test('row 3: a function only a test calls is found', () => {
  const found = rows({
    ...clean,
    'src/land/a.mjs': used_only + 'export function tested() { return 2; }\n',
    'src/land/a.test.mjs': "import { tested } from './a.mjs';\ntested();\n",
  });
  assert.deepEqual(found, ['uncalled_functions src/land/a.mjs:2 tested']);
});

test('row 3: a tool or parity file, a call through a re-export and a namespace call count as callers', () => {
  const found = rows({
    ...clean,
    'src/land/a.mjs': used_only + 'export function by_tool() { return 2; }\nexport function by_space() { return 3; }\n',
    'src/land/index.mjs': "export { by_tool } from './a.mjs';\n",
    'tools/bake.mjs': "import { by_tool } from '../src/land/index.mjs';\nby_tool();\n",
    'parity/run.mjs': "import * as a from '../src/land/a.mjs';\na.by_space();\n",
  });
  assert.deepEqual(only(found, 'uncalled_functions'), []);
});

test('row 3: a parameter of the same name does not call the function', () => {
  const found = rows({
    ...clean,
    'src/land/a.mjs': used_only + 'function shadowed() { return 2; }\nexport function other(shadowed) { return shadowed; }\n',
  });
  assert.ok(found.includes('uncalled_functions src/land/a.mjs:2 shadowed'));
});

test('row 4: a made file only a test imports is found', () => {
  const found = rows({
    ...clean,
    'src/land/rig.mjs': 'export const RIG = 1;\n',
    'src/land/a.test.mjs': "import { RIG } from './rig.mjs';\nRIG;\n",
  });
  assert.deepEqual(found, ['test_only_files src/land/rig.mjs:1 src/land/rig.mjs']);
});

test('row 4: a file a game file loads by import() is imported', () => {
  const found = rows({
    ...clean,
    'src/rig.mjs': 'export const RIG = 1;\n',
    'src/main.mjs': "export async function start() { return import('./rig.mjs'); }\n",
    'src/rig.test.mjs': "import { RIG } from './rig.mjs';\nRIG;\n",
  });
  assert.deepEqual(only(found, 'test_only_files'), []);
});

test('row 5: /tmp/ in a comment and a node: import are found', () => {
  const found = rows({
    ...clean,
    'src/data/words.mjs': "// the card at /tmp/card.md\nimport { readFileSync } from 'node:fs';\nexport const W = readFileSync;\n",
  });
  assert.ok(found.includes('dev_paths src/data/words.mjs:1 /tmp/'));
  assert.ok(found.includes('node_imports src/data/words.mjs:2 node:fs'));
});

test('row 5: .scratch/ with the slash counts, a field named scratch does not', () => {
  const path = (text) => only(rows({ ...clean, 'src/data/s.mjs': text }), 'dev_paths');
  assert.deepEqual(path("export const S = '.scratch/x';\n"), ['dev_paths src/data/s.mjs:1 .scratch/']);
  assert.deepEqual(path('export const S = lv.cw.scratch;\n'), []);
});

test('counts are per row and layer; the floor compares each', () => {
  const counts = counts_of(found_in({
    ...clean,
    'src/land/a.mjs': used_only + 'export function one() {}\n',
    'src/rules/r.mjs': 'export function two() {}\n',
  }));
  assert.deepEqual(counts.uncalled_functions, { land: 1, rules: 1 });
  const { over, under } = against_floor(counts, { uncalled_functions: { land: 2, rules: 0 } });
  assert.deepEqual(over, ['uncalled_functions rules: 1 (floor 0)']);
  assert.deepEqual(under, ['uncalled_functions land: 1 (floor 2)']);
});
