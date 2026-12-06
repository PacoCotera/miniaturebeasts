// The codes are one file, each family one dense list from 0: no two codes of a family are equal, none is skipped, and the COUNT line is the next number.
// Run: node --test src/data/codes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as codes from './codes.mjs';

const FAMILIES = ['ACT', 'EV', 'CHECK', 'MSG'];

function family_of(family) {
  const names = Object.keys(codes).filter((n) => n.startsWith(family + '_') && n !== family + '_COUNT');
  return names.map((n) => ({ name: n, value: codes[n] }));
}

for (const family of FAMILIES) {
  test('the ' + family + '_ codes are 0 up with no gap and no two equal', () => {
    const list = family_of(family);
    assert.ok(list.length > 0, 'no ' + family + '_ codes found: the test reads nothing');
    const values = list.map((c) => c.value).sort((a, b) => a - b);
    assert.deepEqual(values, list.map((_, i) => i));
    assert.equal(codes[family + '_COUNT'], list.length);
  });
}

test('no other file of data/ defines a code of the four families', () => {
  const here = new URL('./', import.meta.url);
  const clashes = [];
  for (const file of readdirSync(here).filter((f) => f.endsWith('.mjs') && f !== 'codes.mjs' && !f.endsWith('.test.mjs'))) {
    const text = readFileSync(new URL(file, here), 'utf8');
    for (const m of text.matchAll(/^export const ((?:ACT|EV|CHECK|MSG)_[A-Z0-9_]+) =/gm)) clashes.push(m[1] + ' (' + file + ')');
  }
  assert.deepEqual(clashes, []);
});
