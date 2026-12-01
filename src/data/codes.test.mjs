// No two codes of a family are equal: the message codes (MSG_), the event codes (EV_), the check-label codes (CHECK_) and the action codes (ACT_), across every file of data/.
// Each step picked its own range by hand and two messages met on 60 (review 1, item 1); this reads the files' own exports, so a new code is covered with no line added here.
// Run: node --test src/data/codes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

const FAMILIES = ['MSG_', 'EV_', 'CHECK_', 'ACT_'];
const here = new URL('./', import.meta.url);

async function codes_of(family) {
  const seen = new Map();   // value -> 'NAME (file)'
  const clashes = [];
  for (const file of readdirSync(here).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')).sort()) {
    const mod = await import(new URL(file, here));
    for (const name of Object.keys(mod)) {
      if (!name.startsWith(family) || typeof mod[name] !== 'number') continue;
      const value = mod[name];
      const mine = name + ' (' + file + ')';
      if (seen.has(value)) clashes.push(value + ': ' + seen.get(value) + ' and ' + mine);
      else seen.set(value, mine);
    }
  }
  return { count: seen.size, clashes };
}

for (const family of FAMILIES) {
  test('no two ' + family + ' codes are equal', async () => {
    const found = await codes_of(family);
    assert.ok(found.count > 0, 'no ' + family + ' codes found: the test reads nothing');
    assert.deepEqual(found.clashes, []);
  });
}
