// The map's answers on the small land of render/map-fixture.test.mjs: told land that is not seen is the survey's block through the veil
// table and then the dark table, never the veil alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { answer_new, answer_bind, answer_survey } from './mapanswer.mjs';
import { land_make, SURVEY_BASE, veil, fade, dark } from './map-fixture.test.mjs';
import { MAPFILE_SURVEY_N } from '../data/mapfile.mjs';

const answer = answer_new();
answer_bind(answer, { map: land_make(), set: { veil, dark, fade }, realm: { col_ink: 1, col_night: 2 } });

test('a told tile not seen takes its survey colour through the veil and then the dark table', () => {
  const colours = new Set();
  for (let y = 0; y < 60; y++) for (let x = 0; x < 48; x++) colours.add(answer_survey(answer, x, y));
  assert.ok(colours.size > 1, 'a place holds more than one block');
  for (const colour of colours) {
    const block = [...Array(MAPFILE_SURVEY_N).keys()].find((b) => dark[veil[SURVEY_BASE + b]] === colour);
    assert.notEqual(block, undefined, 'colour ' + colour + ' is a block seen through both tables');
    assert.notEqual(colour, veil[SURVEY_BASE + block], 'not the veil alone');
  }
});
