// Which tab a tap on the screen lands on (internal issue 207: the log's tabs would not switch). Run: node --test src/ui/case-tabs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tab_at, FACE_LOG, FACE_CASE, FACE_RIDING } from './case-tabs.mjs';

const TAB_ROW_Y = 50;

test('a tap inside each tab names its face, in the order Log, Case, Riding', () => {
  const faces = [];
  for (let x = 0; x < 450; x++) {
    const face = tab_at(x, TAB_ROW_Y);
    if (face >= 0 && faces[faces.length - 1] !== face) faces.push(face);
  }
  assert.deepEqual(faces, [FACE_LOG, FACE_CASE, FACE_RIDING]);
});

test('a tap left of the first tab, in the gaps, past the last tab or off the tab row names no face', () => {
  assert.equal(tab_at(2, TAB_ROW_Y), -1);
  assert.equal(tab_at(440, TAB_ROW_Y), -1);
  assert.equal(tab_at(40, 10), -1);
  assert.equal(tab_at(40, 90), -1);
});
