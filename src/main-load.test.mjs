import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOAD_TABLE, load_why, load_part_name, load_failure } from './main-load.mjs';
import { LOAD_OK, LOAD_ERR_FILE, LOAD_ERR_WHOLE, LOAD_ERR_NOT_BAKED, LOAD_ERR_NOT_HELD, LOAD_FILE_PARTS, LOAD_PART_PLACES, LOAD_PARTS } from './data/load.mjs';
import { BAKED_OK } from './store/baked.mjs';
import { WALKART_OK } from './store/walkart.mjs';
import { HUDART_OK } from './store/hudart.mjs';
import { HOLDART_OK } from './store/holdart.mjs';
import { PIECESART_OK } from './store/piecesart.mjs';
import { LIGHT_OK } from './store/light.mjs';
import { VEIL_OK } from './render/veil.mjs';
import { DAYSTRIP_OK } from './store/daystrip.mjs';
import { CREATUREART_OK } from './store/creatureart.mjs';
import { LOOKART_OK } from './store/lookart.mjs';
import { MAPART_OK } from './store/mapart.mjs';
import { FACEART_OK } from './store/faceart.mjs';
import { CARDART_OK } from './store/cardart.mjs';
import { FXART_OK } from './store/fxart.mjs';
import { WEATHERART_OK } from './store/weatherart.mjs';
import { PROBEART_OK, PROBEICONS_OK } from './store/probeart.mjs';
import { SET_OK } from './store/set.mjs';

test('the load table has one row for each part, in the part numbers\' order, and words for each part', () => {
  assert.equal(LOAD_TABLE.length, LOAD_FILE_PARTS);
  assert.equal(LOAD_PARTS.length, LOAD_FILE_PARTS + 1);
  assert.equal(LOAD_PART_PLACES, LOAD_FILE_PARTS);
  for (let part = 0; part < LOAD_FILE_PARTS; part++) {
    const row = LOAD_TABLE[part];
    assert.ok(row !== undefined && row.files.length > 0 && typeof row.parse === 'function', 'part ' + part);
    assert.ok(LOAD_PARTS[part].name !== '' && LOAD_PARTS[part].whole !== '', 'words of part ' + part);
  }
});

test('every reader answers 0 when its file is whole, which is the one LOAD_OK the table compares with', () => {
  for (const ok of [BAKED_OK, WALKART_OK, HUDART_OK, HOLDART_OK, PIECESART_OK, LIGHT_OK, VEIL_OK, DAYSTRIP_OK, CREATUREART_OK, LOOKART_OK, MAPART_OK, FACEART_OK, CARDART_OK, FXART_OK,
    WEATHERART_OK, PROBEART_OK, PROBEICONS_OK, SET_OK]) assert.equal(ok, LOAD_OK);
});

test('a failure says its part and why in words', () => {
  const file = load_failure(LOAD_ERR_FILE, 2, 0, 'Failed to fetch walk-art.json (404)');
  assert.equal(load_part_name(file), 'walk art');
  assert.equal(load_why(file), 'Failed to fetch walk-art.json (404)');
  const whole = load_failure(LOAD_ERR_WHOLE, 15, 3, LOAD_PARTS[15].whole);
  assert.equal(load_why(whole), 'the cards are not whole (code 3)');
  assert.match(load_why(load_failure(LOAD_ERR_NOT_BAKED, LOAD_PART_PLACES, 0, '')), /not baked/);
  assert.match(load_why(load_failure(LOAD_ERR_NOT_HELD, LOAD_PART_PLACES, 0, '')), /does not hold/);
});
