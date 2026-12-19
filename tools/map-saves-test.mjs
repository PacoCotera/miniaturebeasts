// What the converter keeps for the map, counted over the 114 listed real saves (.scratch/bugsaves.txt, loopsaves.txt, owner-saves.txt:
// a path a line) and compared with the old saves read independently: a last sighting's tile, a place's tracks and their turn, and the
// two trails that are not carried. The counts are the architect's (runs/rewrite-architect-16/final.md); nothing prints a value of a real
// save. Run: node --test tools/map-saves-test.mjs   (without the lists the test is skipped and says so)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';
import { SAVE_OK, MAP_CELLS } from '../src/data/save-limits.mjs';
import { ID_MAX } from '../src/data/night.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const LISTS = ['bugsaves.txt', 'loopsaves.txt', 'owner-saves.txt'].map((name) => ROOT + '.scratch/' + name);
const NOW = Date.UTC(2026, 11, 1);
const SUMS = ['sightings', 'with_tile', 'in_cave', 'id_over', 'signs', 'tracked', 'trail', 'pend'];
const MOST = ['sightings', 'in_place', 'signs', 'tracked', 'trail', 'different'];

// The sightings of an old save: how many, with a tile, in a cave, of an id past the Loikas', and the most in one place.
function sighting_counts(old) {
  const seen = Object.values(old.seenAt || {});
  const per_place = new Map();
  for (const sighting of seen) per_place.set(sighting.k, (per_place.get(sighting.k) || 0) + 1);
  return {
    sightings: seen.length,
    with_tile: seen.filter((sighting) => Number.isInteger(sighting.x) && Number.isInteger(sighting.y)).length,
    in_cave: seen.filter((sighting) => !/^[0-9]+$/.test(String(sighting.k))).length,
    id_over: Object.keys(old.seenAt || {}).filter((key) => +key >= ID_MAX).length,
    in_place: Math.max(0, ...per_place.values()),
  };
}

// The signs of an old save and the two trails: places with a sign, with tracks, the trail's length and its different places.
function sign_counts(old) {
  const signs = old.regions.flatMap((region) => Object.values((region.map && region.map.signs) || {}));
  const trail = (old.exp && old.exp.trail) || [];
  return {
    signs: signs.length,
    tracked: signs.filter((sign) => sign.tr && sign.tr.length > 0).length,
    trail: trail.length,
    different: new Set(trail).size,
    pend: ((old.day && old.day.pend && old.day.pend.trail) || []).length,
  };
}

// What the record kept: a tile for each sighting of a Loika id it has room for, tracks for each place that had them.
function kept_counts(rec) {
  let tiles = 0;
  let tracks = 0;
  for (let id = 0; id < ID_MAX; id++) tiles += rec.seen_tile[id] >= 0 ? 1 : 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) tracks += rec.pl_tracks[cell] !== 0 ? 1 : 0;
  return { tiles, tracks };
}

function read_all() {
  const files = LISTS.flatMap((list) => readFileSync(list, 'utf8').split('\n').filter((line) => line !== ''));
  const total = { files: files.length, with_sightings: 0, with_signs: 0, with_trail: 0, with_pend: 0 };
  for (const name of SUMS) total[name] = 0;
  for (const name of MOST) total['most_' + name] = 0;
  for (const file of files) {
    const old = JSON.parse(readFileSync(file, 'utf8'));
    const made = save_convert(old, NOW);
    assert.equal(made.err, SAVE_OK, file);
    const counts = { ...sighting_counts(old), ...sign_counts(old) };
    const kept = kept_counts(made.record);
    assert.equal(kept.tiles, counts.sightings - counts.id_over, file + ': a tile for each sighting');
    assert.equal(kept.tracks, counts.tracked, file + ': tracks for each place that had them');
    for (const name of SUMS) total[name] += counts[name];
    for (const name of MOST) total['most_' + name] = Math.max(total['most_' + name], counts[name]);
    for (const name of ['sightings', 'signs', 'trail', 'pend']) total['with_' + name] += counts[name] > 0 ? 1 : 0;
  }
  return total;
}

test('the listed saves: the map\'s counts are the architect\'s, and the record keeps each tile and each place\'s tracks',
  { skip: LISTS.every((list) => existsSync(list)) ? false : 'the lists of .scratch are not there' }, () => {
    const total = read_all();
    assert.equal(total.files, 114);
    assert.deepEqual([total.with_sightings, total.sightings, total.with_tile, total.in_cave, total.id_over], [89, 831, 831, 0, 0]);
    assert.deepEqual([total.most_sightings, total.most_in_place], [49, 8]);
    // the architect's "at most 98 a save" is the places with a sign of any part; with tracks, 68 is the most
    assert.deepEqual([total.with_signs, total.signs, total.tracked, total.most_signs, total.most_tracked], [112, 2763, 2222, 98, 68]);
    assert.deepEqual([total.with_trail, total.trail, total.most_trail, total.most_different, total.with_pend, total.pend],
      [94, 4009, 191, 25, 18, 113]);
    console.log('map counts over ' + total.files + ' saves: ' + JSON.stringify(total));
  });
