// The frozen saves (parity/fixtures/saves/<format>.bin, one for each format the game reads before the one in force: the bytes the code
// wrote at the commit that made the format, see README.md there) read through codec_read and migrate_up, and compared with the record the same
// state makes directly in the format in force. A change to the reader, to a writer's layout or to a migration step that breaks an old
// record's bytes fails here: every other migration test builds its old record in memory with today's code.
// Run: node --test src/store/save/frozen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { IDK_NIGHT, IDK_LAID, IDK_RETURNED, HOW_SLAB } from '../../data/hold.mjs';
import { HOW_NIGHT } from '../../data/night.mjs';
import { MSG_HAB_TELL } from '../../data/codes.mjs';
import { HAB_N, HAB_SLEEP } from '../../data/habit.mjs';
import { ONCE_KEY, ONCE_FRUIT, ONCE_MET } from '../../data/once.mjs';
import { once_met } from '../../data/once-met.mjs';
import { TILE_FRUIT } from '../../data/probe-tiles.mjs';
import { CR_MAX } from '../../data/creatures.mjs';
import { day_part } from '../../state/night.mjs';
import { FROZEN_FORMATS, frozen_read, frozen_diff } from '../../../parity/fixtures/saves/frozen.mjs';
import { CODES } from '../../../parity/fixtures/saves/state.mjs';

test('there is one frozen record for each format from the oldest read to the one before the format in force', () => {
  assert.deepEqual(FROZEN_FORMATS[0], 2);
  assert.equal(FROZEN_FORMATS.length, SAVE_FORMAT - 2);
  for (const format of FROZEN_FORMATS) {
    const doc = JSON.parse(fs.readFileSync(new URL(`../../../parity/fixtures/saves/${format}.bin`, import.meta.url), 'utf8'));
    assert.equal(doc.format, format);
  }
});

test('the codes the frozen state writes are the codes the data files hold today', () => {
  assert.deepEqual(CODES, {
    IDK_NIGHT, IDK_LAID, IDK_RETURNED, HOW_SLAB, HOW_NIGHT, MSG_HAB_TELL, HAB_N, HAB_SLEEP,
    ONCE_SHIELD: ONCE_KEY.indexOf('shield'), ONCE_BANK: ONCE_KEY.indexOf('bank'), ONCE_FRUIT, ONCE_MET_FRUIT: once_met(TILE_FRUIT),
    CR_PLACE_OLD: 12, CR_PLACE_NOW: CR_MAX,
  });
});

for (const format of FROZEN_FORMATS) {
  test(`the frozen record of format ${format} is read up to the format in force and equals the direct build`, () => {
    const { read } = frozen_read(format);
    assert.equal(read.err, SAVE_OK);
    assert.equal(read.record.format, SAVE_FORMAT);
    assert.deepEqual(frozen_diff(format), []);
  });
}

// Format 54 made the day 1800 light, from 600 (parts from 0, 50, 200, 350, 500, 550). A frozen record of an older format was in the morning
// (60 light spent on the old day): read, it is in the morning of the new day, and its light is the old count times three.
const OLD_PART_FROM = [0, 50, 200, 350, 500, 550];
for (const format of FROZEN_FORMATS.filter((one) => one < 54)) {   // a record of format 54 or later already counts the new day
  test(`the frozen record of format ${format} lands in the part of day it was in on the day of 600`, () => {
    const { read } = frozen_read(format);
    const old_part = OLD_PART_FROM.filter((from) => from <= 60).length - 1;
    assert.equal(read.record.day_spent, 180);
    assert.equal(day_part(read.record.day_spent), old_part);
  });
}

// The steps that change a record (the rest only stamp the version). A frozen record stamped one format newer skips its own step, so the
// record read must then differ from the direct build: the row can see that step.
const STEPS_THAT_CHANGE = [2, 4, 9, 12, 14, 15, 17, 19, 20, 25];

for (const format of STEPS_THAT_CHANGE) {
  test(`mutation: the step from format ${format} skipped makes the frozen record of ${format} differ from the direct build`, () => {
    const doc = JSON.parse(fs.readFileSync(new URL(`../../../parity/fixtures/saves/${format}.bin`, import.meta.url), 'utf8'));
    doc.format = format + 1;
    const read = codec_read(JSON.stringify(doc));
    const { expected } = frozen_read(format);
    const same = read.record !== null && Object.keys(expected).every((key) => String(read.record[key]) === String(expected[key]));
    assert.equal(same, false);
  });
}
