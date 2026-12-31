// The places a game wants in hand (store/land.mjs) and a place added to a set already made (store/set.mjs set_add): node --test src/store/land.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { set_files, places_cells } from '../../parity/set-files.mjs';
import { set_build, set_add, SET_OK } from './set.mjs';
import { land_need, land_of_record, land_missing } from './land.mjs';
import { save_new } from './save/record.mjs';
import { game_new } from '../state/game.mjs';
import { PHASE_START, PHASE_MAP } from '../data/expedition.mjs';
import { PLACE_AT_FORMAT } from '../data/place-file.mjs';

const files = set_files(1);
const cells = places_cells(files.places);

function empty_set() {
  return set_build({ realm: files.realm, creatures: files.creatures, places: [], blocked: files.blocked, tiles: files.tiles });
}

const has = empty_set().has;

test('a set made with no places holds none; a place added is held at its cell, once', () => {
  const set = empty_set();
  assert.equal(set.err, SET_OK);
  assert.equal(set.world.count, 0);
  assert.equal(set_add(set, files.places[0]), SET_OK);
  assert.equal(set.world.count, 1);
  const cell = cells[0];
  assert.notEqual(set.world.lv[cell], null);
  assert.equal(set.places[cell].cell, cell);
  assert.equal(set_add(set, files.places[0]), SET_OK);   // the same place again changes nothing
  assert.equal(set.world.count, 1);
});

test('bytes that are not a place are refused with no cell to name, and the set is as it was', () => {
  const set = empty_set();
  const bad = Uint8Array.from(files.places[0]);
  bad[PLACE_AT_FORMAT] = 99;
  assert.notEqual(set_add(set, bad), SET_OK);
  assert.equal(set.what, '');
  assert.equal(set.world.count, 0);
});

test('on the start map a game wants the places a first start offers, and nothing else', () => {
  const set = empty_set();
  const g = game_new();
  g.phase = PHASE_START;
  const need = land_need(g, set.world.realm, has);
  for (const c of need) assert.ok(set.world.realm.start_cell.includes(c));
  assert.ok(need.every((c) => has[c] === 1));
});

test('on a later start map a game also wants every revealed place a walk can start in', () => {
  const set = empty_set();
  const realm = set.world.realm;
  const g = game_new();
  g.phase = PHASE_START;
  let extra = -1;
  for (let c = 0; c < has.length && extra < 0; c++) if (has[c] === 1 && realm.pass[c] === 1 && realm.island[c] === 0 && !realm.start_cell.includes(c)) extra = c;
  assert.ok(extra >= 0);
  g.rev[extra] = 1;
  assert.ok(land_need(g, realm, has).includes(extra));
});

test('in a place a game wants its cell and the cells round it that the reach covers, and only those the seed has', () => {
  const set = empty_set();
  const realm = set.world.realm;
  const g = game_new();
  g.phase = PHASE_MAP;
  g.cell = 196;
  g.start_cell = 196;
  const need = land_need(g, realm, has);
  assert.ok(need.includes(196));
  assert.ok(need.every((c) => has[c] === 1 && Math.abs((c % 16) - (196 % 16)) <= 1 && Math.abs(((c / 16) | 0) - ((196 / 16) | 0)) <= 1));
  assert.equal(new Set(need).size, need.length);
  g.start_cell = 0;   // far from the start: only the cell he stands in
  assert.deepEqual(land_need(g, realm, has), has[196] === 1 ? [196] : []);
});

test('on the reach view a game wants every place in reach; an arrow only the cell and its sides', () => {
  const realm = empty_set().world.realm;
  const g = game_new();
  g.phase = PHASE_MAP;
  g.cell = 196;
  g.start_cell = 196;
  g.range = 2;
  const reach = [];
  for (let c = 0; c < has.length; c++) {
    if (has[c] === 1 && Math.abs((c % 16) - (196 % 16)) <= 2 && Math.abs(((c / 16) | 0) - ((196 / 16) | 0)) <= 2) reach.push(c);
  }
  assert.deepEqual(land_need(g, realm, has).sort((a, b) => a - b), reach);
  assert.ok(land_need(g, realm, has, 1).length < reach.length);
});

test('what is missing is what the world does not hold yet', () => {
  const set = empty_set();
  assert.deepEqual(land_missing(set.world, [195, 196, 197]), [195, 196, 197]);
  set_add(set, files.places[cells.indexOf(196)]);
  assert.deepEqual(land_missing(set.world, [195, 196, 197]), [195, 197]);
});

test('a record names the places it has been in, stands in and has pods in', () => {
  const rec = save_new();
  rec.exp_cell = 196;
  rec.exp_start = 195;
  rec.into[197] = 1;
  rec.been[211] = 1;
  rec.reach_count = 1;
  rec.reach[0] = 195;
  rec.hold_pod_cell[0] = 211;
  const cells = land_of_record(rec, has);
  for (const c of [195, 196, 197, 211]) assert.ok(cells.includes(c), 'cell ' + c);
  assert.equal(new Set(cells).size, cells.length);
  for (const c of cells) assert.ok(has[c] === 1);
});

test('a place with no stones file still has its four sides: the world reads the manifest\'s', () => {
  const set = empty_set();
  assert.equal(set.world.stones.sides, set.creatures.sides, 'the world reads the manifest\'s sides');
});
