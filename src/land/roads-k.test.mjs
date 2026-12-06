import test from 'node:test';
import assert from 'node:assert/strict';
import { P, SIZE, LK_WORDS, LK_START, ROAD_DEST_WORDS, DK_CLIFF, ROAD_HEART_WORDS, HEART_OWN } from './roads-k.mjs';
import { ROAD_ID_WORDS, FK_BRIDGE, SPOT_WORDS, SP_COVE, WHY_WORDS, WHY_CLIFF } from './roads-k.mjs';

test('the tuning is the reference\'s, name for name', () => {
  assert.equal(P.HUBS, 3);
  assert.equal(P.BR_SPAN, 2);
  assert.equal(P.STAIR, 40);
  assert.equal(P.LOOPS, 75);
  assert.deepEqual(P.LAND, [0, 300, 4, 14, 0, 99]);
  assert.equal(P.REACH_FILL, 7);
});

test('every code has its word, and the words are written in the order of the codes', () => {
  assert.equal(LK_WORDS[LK_START], 'start');
  assert.equal(ROAD_DEST_WORDS[DK_CLIFF], 'cliff foot');
  assert.equal(ROAD_HEART_WORDS[HEART_OWN], "the land's own");
  assert.equal(ROAD_ID_WORDS[FK_BRIDGE], 'bridge');
  assert.equal(SPOT_WORDS[SP_COVE], 'cove shore');
  assert.equal(WHY_WORDS[WHY_CLIFF], 'cliff');
});

test('every list has a fixed size above the span the realm needs', () => {
  for (const k of Object.keys(SIZE)) assert.ok(SIZE[k] > 0, k);
  assert.ok(SIZE.BRIDGES >= P.BR_MAX_REALM);
  assert.ok(SIZE.LOOPS >= P.LOOPS);
});
