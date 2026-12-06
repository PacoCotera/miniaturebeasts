// The once-flag codes (data/once.mjs, written by parity/bake-once.mjs): every key a save's `found` can hold has one code, no code twice, the `met:` codes are the tiles', and the tool finds the file current.
// Run: node --test src/data/once.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ONCE_N, ONCE_FRUIT, ONCE_TEACH_EATS, ONCE_MET, ONCE_KEY, ONCE_TILE } from './once.mjs';
import { TILE_COUNT, TILE_ID, TILE_FRUIT, TILE_PRESS, TILE_FOGBANK, TILE_GATE, TILE_HOLLOW, TILE_FLAG } from './probe-tiles.mjs';
import { FOUND_MAX } from './save-limits.mjs';

const PACK = process.env.MB_SAVES || '/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves';
const REF = new URL('../../.scratch/refx', import.meta.url).pathname;

test('the codes are 1 up, each key has one, and they fit the record\'s list', () => {
  assert.equal(ONCE_KEY.length, ONCE_N + 1);
  assert.equal(ONCE_KEY[0], '');
  assert.equal(new Set(ONCE_KEY).size, ONCE_KEY.length);
  assert.ok(ONCE_N <= FOUND_MAX && ONCE_N <= 255);
});

test('the named codes are their keys; a `met:` code is the base plus the tile\'s number', () => {
  assert.equal(ONCE_KEY[ONCE_FRUIT], 'fruithelp');
  assert.equal(ONCE_KEY[ONCE_TEACH_EATS], 'teach:eats');
  assert.equal(ONCE_MET + TILE_COUNT - 1, ONCE_N);
  for (let t = 0; t < TILE_COUNT; t++) assert.equal(ONCE_KEY[ONCE_MET + t], 'met:' + TILE_ID[t]);
});

test('a code opens the tile its key opens in the reference: the sign\'s, its `also`, the map sign\'s and the `met:` one', () => {
  assert.equal(ONCE_TILE.length, ONCE_N + 1);
  assert.equal(ONCE_TILE[0], -1);
  for (let t = 0; t < TILE_COUNT; t++) assert.equal(ONCE_TILE[ONCE_MET + t], t);
  const tile_of = (key) => ONCE_TILE[ONCE_KEY.indexOf(key)];
  assert.equal(tile_of('fruithelp'), TILE_FRUIT);
  assert.equal(tile_of('putdown'), TILE_FRUIT);
  assert.equal(tile_of('press'), TILE_PRESS);
  assert.equal(tile_of('hudfog'), TILE_FOGBANK);
  assert.equal(tile_of('sign:deep'), TILE_GATE);
  assert.equal(tile_of('sign:kw'), TILE_HOLLOW);
  assert.equal(tile_of('mapintro'), TILE_FLAG);
});

test('a key that opens no tile has none: a teaching line, a hint, an approach line', () => {
  for (const key of ['teach:eats', 'teach:nightpod', 'callmap', 'pinoff', 'rider', 'wedged']) assert.equal(ONCE_TILE[ONCE_KEY.indexOf(key)], -1, key);
});

test('every key in the found of every save of the pack has a code', { skip: !existsSync(PACK) && 'the save pack is not at ' + PACK }, () => {
  const files = [PACK + '/owner-178-180/178.save', PACK + '/owner-178-180/180.save'];
  for (const d of readdirSync(PACK + '/bug-reports').sort()) files.push(PACK + '/bug-reports/' + d + '/replay.save');
  let missing = 0;
  for (const f of files) {
    const found = JSON.parse(readFileSync(f, 'utf8')).found || [];
    assert.equal(new Set(found).size, found.length, 'a key twice in one found list');
    for (const k of found) if (!ONCE_KEY.includes(k)) missing++;
  }
  console.log('once codes: ' + files.length + ' saves read, ' + missing + ' keys without a code');
  assert.equal(missing, 0);
});

test('the bake tool finds the file current', { skip: !existsSync(REF) && 'the reference tree is not at ' + REF }, () => {
  const tool = new URL('../../parity/bake-once.mjs', import.meta.url).pathname;
  const file = new URL('./once.mjs', import.meta.url).pathname;
  const run = spawnSync('node', [tool, '--check', REF, file], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
});
