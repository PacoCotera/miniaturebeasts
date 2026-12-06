import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { graph_of, cycles_of, fan_in_of } from './check-structure.mjs';

// A folder of made files: { 'a.mjs': 'text', 'sub/b.mjs': 'text' }; returns its path ending in /.
function made(files) {
  const root = mkdtempSync(join(tmpdir(), 'structure-')) + '/';
  for (const [name, text] of Object.entries(files)) {
    if (name.includes('/')) mkdirSync(join(root, name.split('/').slice(0, -1).join('/')), { recursive: true });
    writeFileSync(root + name, text);
  }
  return root;
}

function rings_of(files) {
  const root = made(files);
  try { return cycles_of(graph_of(root).edges); } finally { rmSync(root, { recursive: true }); }
}

test('a ring of three files is found once, with its three files', () => {
  const rings = rings_of({
    'a.mjs': "import { b } from './b.mjs';\nexport const a = 1;\n",
    'b.mjs': "import { c } from './c.mjs';\nexport const b = 1;\n",
    'c.mjs': "import { a } from './a.mjs';\nexport const c = 1;\n",
  });
  assert.deepEqual(rings, [['a.mjs', 'b.mjs', 'c.mjs']]);
});

test('a re-export closes a ring', () => {
  const rings = rings_of({
    'a.mjs': "export { b } from './b.mjs';\n",
    'b.mjs': "import { a } from './a.mjs';\nexport const b = 1;\n",
  });
  assert.deepEqual(rings, [['a.mjs', 'b.mjs']]);
});

test('a test file\'s import is not an edge, and a chain is not a ring', () => {
  const root = made({
    'a.mjs': "import { b } from './b.mjs';\n",
    'b.mjs': 'export const b = 1;\n',
    'b.test.mjs': "import { a } from './a.mjs';\n",
  });
  try {
    const g = graph_of(root);
    assert.deepEqual(cycles_of(g.edges), []);
    assert.equal(g.files.has('b.test.mjs'), false);
  } finally { rmSync(root, { recursive: true }); }
});

test('an import written over several lines is one edge, and fan-in counts different files', () => {
  const root = made({
    'a.mjs': "import {\n  x,\n  y,\n} from './d.mjs';\nimport { z } from './d.mjs';\n",
    'b.mjs': "import { x } from './d.mjs';\n",
    'd.mjs': 'export const x = 1;\n',
  });
  try {
    const fan = fan_in_of(graph_of(root).edges);
    assert.equal(fan.get('d.mjs'), 2);
    assert.equal(fan.get('a.mjs'), 0);
  } finally { rmSync(root, { recursive: true }); }
});
