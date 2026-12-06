// The bare bit of every tile of three seeds' places equals the page's own terrain (tools/place-bare-check.mjs reads the place files'
// `place.terrain`, never the writer). Run: node --test tools/place-bare-check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('the bare bit of all 3 x 320 places of seeds 1, 2 and 3 is the page\'s sand, path or earth', () => {
  const out = execFileSync('node', [new URL('./place-bare-check.mjs', import.meta.url).pathname, '--seeds', '1,2,3'], { encoding: 'utf8' });
  assert.match(out, /960 places, 645120 tiles, \d+ bare, 0 bits differ/);
});
