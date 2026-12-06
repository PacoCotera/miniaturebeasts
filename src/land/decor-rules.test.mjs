import test from 'node:test';
import assert from 'node:assert/strict';
import { make_rules } from '../../tools/rigs/decor-fixture.mjs';
import { K_FIXED, K_HOLLOW, FAM_N } from './decor-k.mjs';

test('the biomes keep the order of the rules and the families their tables', () => {
  const R = make_rules();
  assert.equal(R.biomeWords[0], 'mixed');
  assert.equal(R.mixed, 0);
  assert.equal(R.biomeN, R.biomeWords.length);
  const woods = R.biomeWords.indexOf('woods');
  assert.equal(R.woods[woods], 1);
  assert.equal(R.has[woods * FAM_N], 1);
  assert.equal(R.B[woods * FAM_N], 6);
  assert.equal(R.keep[woods * FAM_N], 4);
  assert.equal(R.dense[woods], 1);
  assert.equal(R.dense[0], 0);
});

test('the words begin with the fixed kinds and every rank is the alphabet\'s', () => {
  const R = make_rules();
  assert.deepEqual(R.words.slice(0, K_FIXED.length), K_FIXED);
  assert.equal(new Set(R.words).size, R.words.length);
  const byRank = R.words.map((w, c) => [R.rank[c], w]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  for (let i = 1; i < byRank.length; i++) assert.ok(byRank[i - 1] < byRank[i]);
  assert.equal(R.words[R.rockBase], 'boulder-a');
  assert.equal(R.words[R.rockBase + 1], 'boulder-a-m');
  assert.ok(R.words[R.scBase[0]].startsWith('sc-flowers-1'));
  assert.equal(R.words[R.reedBase], 'reed-shore-1');
});

test('the sprite tables hold the set\'s sizes and feet by code', () => {
  const R = make_rules();
  assert.equal(R.props.has[K_HOLLOW], 1);
  assert.ok(R.props.w[K_HOLLOW] > 0 && R.props.h[K_HOLLOW] > 0);
  assert.equal(R.props.w[0], 134);
  assert.equal(R.props.ax[0], 67);
  assert.equal(R.props.ay[0], 24);
  assert.equal(R.decals.has[R.words.indexOf('lily-pad')], 1);
});

test('the shares of the shore looks add up in order and the extents are read by family', () => {
  const R = make_rules();
  assert.equal(R.lookUpTo.length, R.re.looksN);
  assert.equal(R.lookUpTo[R.re.looksN - 1], 1);
  assert.ok(R.lookUpTo[0] < R.lookUpTo[1]);
  assert.equal(R.ext.length, FAM_N * 4);
  assert.ok(R.ext.some((v) => v > 0));
  assert.equal(R.faceRows, 3);
  assert.equal(R.shapeN, 3);
  assert.equal(R.gN[0] + R.gN[1] + R.gN[2] + R.gN[3], R.eRate.length);
});
