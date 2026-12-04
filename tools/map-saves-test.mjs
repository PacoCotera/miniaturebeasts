// What the converter keeps for the map, counted over the 114 listed real saves (.scratch/bugsaves.txt, loopsaves.txt, owner-saves.txt: a
// path a line) and compared with the old saves read independently: a last sighting's tile, a place's tracks and their turn, and the two
// trails that are not carried. The counts are the architect's (runs/rewrite-architect-16/final.md). Nothing prints a value of a real save.
// Run: node --test tools/map-saves-test.mjs   (no lists, no test: it says so)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';
import { SAVE_OK, MAP_CELLS } from '../src/data/save-limits.mjs';
import { ID_MAX } from '../src/data/night.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const LISTS = ['bugsaves.txt', 'loopsaves.txt', 'owner-saves.txt'].map((name) => ROOT + '.scratch/' + name);
const have = LISTS.every((list) => existsSync(list));
const NOW = Date.UTC(2026, 11, 1);

// The old save's own numbers and what the record kept of them.
function counted(file) {
  const old = JSON.parse(readFileSync(file, 'utf8'));
  const out = convert_counts(old);
  const made = save_convert(old, NOW);
  assert.equal(made.err, SAVE_OK, file);
  return { out, rec: made.record };
}

function convert_counts(old) {
  const seen = Object.values(old.seenAt || {});
  const per_place = new Map();
  for (const sighting of seen) per_place.set(sighting.k, (per_place.get(sighting.k) || 0) + 1);
  const signs = old.regions.flatMap((region) => Object.values((region.map && region.map.signs) || {}));
  const trail = (old.exp && old.exp.trail) || [];
  const pend = (old.day && old.day.pend && old.day.pend.trail) || [];
  return {
    sightings: seen.length,
    with_tile: seen.filter((sighting) => Number.isInteger(sighting.x) && Number.isInteger(sighting.y)).length,
    in_cave: seen.filter((sighting) => !/^[0-9]+$/.test(String(sighting.k))).length,
    id_over: Object.keys(old.seenAt || {}).filter((key) => +key > 319).length,
    most_in_place: Math.max(0, ...per_place.values()),
    signs: signs.length,
    tracked: signs.filter((sign) => sign.tr && sign.tr.length > 0).length,
    trail: trail.length,
    different: new Set(trail).size,
    pend: pend.length,
  };
}

test('the listed saves: the map\'s counts are the architect\'s, and the record keeps each sighting\'s tile and each place\'s tracks', { skip: have ? false : 'the lists of .scratch are not there' }, () => {
  const files = LISTS.flatMap((list) => readFileSync(list, 'utf8').split('\n').filter((line) => line !== ''));
  const total = { files: files.length, with_sightings: 0, sightings: 0, with_tile: 0, in_cave: 0, id_over: 0, most_a_save: 0, most_in_place: 0,
    with_signs: 0, signs: 0, tracked: 0, most_tracked: 0, most_signs: 0, with_trail: 0, trail: 0, longest: 0, most_different: 0, with_pend: 0, pend: 0 };
  for (const file of files) {
    const { out, rec } = counted(file);
    total.with_sightings += out.sightings > 0 ? 1 : 0;
    total.sightings += out.sightings;
    total.with_tile += out.with_tile;
    total.in_cave += out.in_cave;
    total.id_over += out.id_over;
    total.most_a_save = Math.max(total.most_a_save, out.sightings);
    total.most_in_place = Math.max(total.most_in_place, out.most_in_place);
    total.with_signs += out.signs > 0 ? 1 : 0;
    total.signs += out.signs;
    total.tracked += out.tracked;
    total.most_tracked = Math.max(total.most_tracked, out.tracked);
    total.most_signs = Math.max(total.most_signs, out.signs);
    total.with_trail += out.trail > 0 ? 1 : 0;
    total.trail += out.trail;
    total.longest = Math.max(total.longest, out.trail);
    total.most_different = Math.max(total.most_different, out.different);
    total.with_pend += out.pend > 0 ? 1 : 0;
    total.pend += out.pend;
    let kept_tiles = 0;
    for (let id = 0; id < ID_MAX; id++) kept_tiles += rec.seen_tile[id] >= 0 ? 1 : 0;
    assert.equal(kept_tiles, out.sightings - (out.id_over > 0 ? out.id_over : 0), file + ': a tile for each sighting');
    let kept_tracks = 0;
    for (let cell = 0; cell < MAP_CELLS; cell++) kept_tracks += rec.pl_tracks[cell] !== 0 ? 1 : 0;
    assert.equal(kept_tracks, out.tracked, file + ': tracks for each place that had them');
  }
  assert.equal(total.files, 114);
  assert.deepEqual([total.with_sightings, total.sightings, total.with_tile, total.in_cave, total.id_over], [89, 831, 831, 0, 0]);
  assert.deepEqual([total.most_a_save, total.most_in_place], [49, 8]);
  // the architect's "at most 98 a save" is the signs of a save (places with a sign of any part); with tracks, 68 is the most
  assert.deepEqual([total.with_signs, total.signs, total.tracked, total.most_signs, total.most_tracked], [112, 2763, 2222, 98, 68]);
  assert.deepEqual([total.with_trail, total.trail, total.longest, total.most_different, total.with_pend, total.pend], [94, 4009, 191, 25, 18, 113]);
  console.log('map counts over ' + total.files + ' saves: ' + JSON.stringify(total));
});
