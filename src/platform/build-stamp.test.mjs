// The build line at the page's foot (platform/build-stamp.mjs): the reference's form, the time always Mexico City's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stamp_show } from './build-stamp.mjs';

// Shows the line for what the page's build.json answers (a record, or a refusal) and returns the text written.
async function line_for(answer) {
  globalThis.document = { baseURI: 'https://example.test/rewrite/' };
  globalThis.fetch = async () => {
    if (answer === null) throw new Error('offline');
    return { ok: answer !== false, json: async () => answer };
  };
  const el = { textContent: '' };
  await stamp_show(el);
  return el.textContent;
}

test('a build record gives its short commit and its time in Mexico City, whatever the viewer\'s zone', async () => {
  assert.equal(await line_for({ short: 'abc1234', built: '2026-12-04T06:30:00Z' }), 'build abc1234 · 2026-12-04 00:30 Mexico City');
});

test('the rewrite\'s record reads commit and builtAt, and a named build leads with its name', async () => {
  const record = { commit: '0123456789abcdef', builtAt: '2026-07-01T18:05:00Z', name: 'rewrite' };
  assert.equal(await line_for(record), 'rewrite · build 0123456 · 2026-07-01 12:05 Mexico City');
});

test('a record without a time shows the commit alone, and no record at all shows "build local"', async () => {
  assert.equal(await line_for({ short: 'abc1234' }), 'build abc1234');
  assert.equal(await line_for({ short: 'abc1234', built: 'not a date' }), 'build abc1234');
  assert.equal(await line_for({}), 'build local');
  assert.equal(await line_for(false), 'build local');
  assert.equal(await line_for(null), 'build local');
});
