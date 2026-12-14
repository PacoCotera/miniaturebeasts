import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { station_sound_room_of } from './station-sound.mjs';

const PACK = new URL('../../baked/sound/station/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', PACK), 'utf8'));
const ROOMS = ['vivarium', 'lab', 'cargo', 'library'];

test('the pack names a file that is there for every entry, with its recordings, author and licence, and says it is a placeholder', () => {
  assert.ok(manifest.cross_s > 0);
  for (const entry of manifest.entries) {
    assert.ok(existsSync(new URL(entry.file, PACK)), entry.file);
    assert.ok(ROOMS.includes(entry.room), entry.file);
    assert.ok(entry.role === 'bed' || entry.role === 'single', entry.file);
    assert.equal(typeof entry.gain_db, 'number');
    assert.equal(entry.placeholder, true);
    assert.ok(entry.sources.length > 0);
    for (const source of entry.sources) assert.ok(source.id && source.author && source.licence && source.url, entry.file);
    if (entry.role === 'single') assert.ok(entry.gap_min_s > 0 && entry.gap_max_s >= entry.gap_min_s, entry.file);
  }
});

test('each of the four rooms has a bed, and no file is listed twice', () => {
  for (const room of ROOMS) assert.ok(manifest.entries.some((entry) => entry.room === room && entry.role === 'bed'), room);
  const files = manifest.entries.map((entry) => entry.file);
  assert.equal(new Set(files).size, files.length);
});

test('the Station screens are mapped to their room; Home, Settings and Idle are no room', () => {
  assert.equal(station_sound_room_of('habitat'), 'vivarium');
  assert.equal(station_sound_room_of('vivarium'), 'vivarium');
  assert.equal(station_sound_room_of('incubator'), 'lab');
  assert.equal(station_sound_room_of('pods'), 'lab');
  assert.equal(station_sound_room_of('cargo'), 'cargo');
  assert.equal(station_sound_room_of('library'), 'library');
  for (const none of ['home', 'settings', 'idle', '']) assert.equal(station_sound_room_of(none), '');
});
