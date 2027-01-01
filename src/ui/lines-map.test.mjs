// The words of the start map's bottom line. Run: node --test src/ui/lines-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAP_NONE, GAP_IN, GAP_BEHIND } from '../data/weather.mjs';
import { PHASE_START, PHASE_MAP } from '../data/expedition.mjs';
import {
  AHEAD_NONE, AHEAD_LAND, AHEAD_FOG, AHEAD_SHORE, AHEAD_HIGH_CLIFFS, AHEAD_MORE_LAND, AHEAD_FAR_LAND, SIDE_OPEN, SIDE_SCREE, SIDE_BANK,
  SIGN_BEAT, SIGN_POD, SIGN_BOLT, SIGN_TRACKS, LANDK_MEADOWS, LANDK_CLIFFS, LANDK_HILLS, LANDK_TALLWOOD,
} from '../data/map.mjs';
import { status_new } from '../rules/status.mjs';
import { lines_map_storm, lines_map_land_named } from './lines-map.mjs';
import { lines_middle, lines_sweep_need, lines_far } from './lines.mjs';

test('the storm words are the reference START_TEXT', () => {
  assert.equal(lines_map_storm(GAP_NONE), '');
  assert.equal(lines_map_storm(GAP_IN), 'in the storm');
  assert.equal(lines_map_storm(GAP_BEHIND), 'storm moving away');
  assert.equal(lines_map_storm(1), 'storm here in 1 light');
  assert.equal(lines_map_storm(20), 'storm here in 20 light');
});

test('the reach view\'s middle: where he stands, then the cell he faces, a closed side never cut away', () => {
  const st = status_new();
  st.phase = PHASE_MAP;
  st.ahead = AHEAD_LAND;
  st.ahead_land = 0;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · Ahead: meadow', 'Ahead: meadow', 'meadow']);
  st.ahead_cliff = 1;
  st.walked = 1;
  assert.deepEqual(lines_middle(st, 'meadow'), [
    'meadow · explored · Ahead: cliff · meadow', 'Ahead: cliff · meadow', 'meadow · explored · Ahead: cliff', 'Ahead: cliff', 'cliff',
    'meadow · explored',
  ]);   // the reference's list order: the closed side is the last thing cut
  st.ahead = AHEAD_FOG;
  assert.equal(lines_middle(st, 'meadow')[1], 'Ahead: cliff · fog');
  st.ahead = AHEAD_NONE;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · explored']);
});

test('the reach view says the side kind, the signs and the names, in the reference\'s order of forms', () => {
  const st = status_new();
  st.phase = PHASE_MAP;
  st.ahead = AHEAD_LAND;
  st.ahead_cliff = SIDE_SCREE;
  assert.deepEqual(lines_middle(st, 'rock'), [
    'rock · Ahead: loose scree · meadow', 'Ahead: loose scree · meadow', 'rock · Ahead: loose scree', 'Ahead: loose scree',
    'loose scree', 'rock',
  ]);
  st.ahead_cliff = SIDE_BANK;
  assert.equal(lines_middle(st, 'rock')[4], 'earth bank');
  st.ahead_cliff = SIDE_OPEN;
  st.ahead_signs = SIGN_POD | SIGN_TRACKS;
  st.here_signs = SIGN_TRACKS;
  st.ahead_name = 'Hollow Oak';
  st.here_name = 'The Weir';
  assert.deepEqual(lines_middle(st, 'rock'), [
    'The Weir · tracks · Ahead: Hollow Oak · pod found, tracks', 'The Weir · tracks · Ahead: Hollow Oak', 'The Weir · tracks',
    'The Weir · Ahead: Hollow Oak · pod found, tracks', 'Ahead: Hollow Oak · pod found, tracks', 'The Weir',
  ]);
});

test('a slow beat is said first and a charged stone last, in the reference\'s order of signs', () => {
  const st = status_new();
  st.phase = PHASE_MAP;
  st.ahead = AHEAD_LAND;
  st.ahead_signs = SIGN_BEAT | SIGN_POD | SIGN_TRACKS | SIGN_BOLT;
  st.here_signs = SIGN_BOLT;
  st.here_name = 'The Weir';
  st.ahead_name = 'Oak';
  assert.equal(lines_middle(st, 'rock')[0], 'The Weir · bolt · Ahead: Oak · slow beat, pod found, tracks, bolt');
  st.ahead_signs = SIGN_BEAT | SIGN_BOLT;
  assert.equal(lines_middle(st, 'rock')[0], 'The Weir · bolt · Ahead: Oak · slow beat, bolt');
});

test('off the land and on the border ring the line says shore, high cliffs or more land', () => {
  const st = status_new();
  st.phase = PHASE_MAP;
  st.ahead = AHEAD_SHORE;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · Ahead: shore', 'Ahead: shore', 'meadow']);
  st.ahead = AHEAD_HIGH_CLIFFS;
  assert.equal(lines_middle(st, 'meadow')[1], 'Ahead: high cliffs');
  st.ahead = AHEAD_MORE_LAND;
  assert.equal(lines_middle(st, 'meadow')[1], 'Ahead: more land');
});

test('facing out of the land, what lies ahead names the land in hand, and his own place\'s tracks never crowd it out', () => {
  const st = status_new();
  st.phase = PHASE_MAP;
  st.ahead = AHEAD_FAR_LAND;
  st.ahead_kind = LANDK_CLIFFS;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · Ahead: the Cliffs', 'Ahead: the Cliffs', 'meadow']);
  st.ahead_kind = LANDK_HILLS;
  assert.equal(lines_middle(st, 'meadow')[1], 'Ahead: the Hills');
  st.ahead_kind = LANDK_TALLWOOD;
  assert.equal(lines_middle(st, 'meadow')[1], 'Ahead: the Tallwood');
  st.ahead_kind = LANDK_MEADOWS;
  st.here_signs = SIGN_TRACKS;
  assert.deepEqual(lines_middle(st, 'meadow').slice(0, 2), ['meadow · tracks · Ahead: the Meadows', 'meadow · Ahead: the Meadows']);
  assert.ok(lines_middle(st, 'meadow').includes('Ahead: the Meadows'));
});

test('the start map\'s middle: the place and the storm, the storm alone, the place; the place alone on the reach view', () => {
  const st = status_new();
  st.phase = PHASE_START;
  st.storm = 20;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · storm here in 20 light', 'storm here in 20 light', 'meadow']);
  st.storm = GAP_NONE;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow']);
  st.phase = PHASE_MAP;
  st.storm = 20;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow']);
});

test('the first time he stands in a land, the line says he walks into it and that it is new; every later crossing, only that', () => {
  const st = status_new();
  st.msg_b = 1;
  st.msg_a = LANDK_MEADOWS;
  assert.equal(lines_map_land_named(st), 'You walk into the Meadows. It is all new ground here.');
  st.msg_a = LANDK_CLIFFS;
  assert.equal(lines_map_land_named(st), 'You walk into the Cliffs. It is all new ground here.');
  st.msg_a = LANDK_HILLS;
  assert.equal(lines_map_land_named(st), 'You walk into the Hills. It is all new ground here.');
  st.msg_a = LANDK_TALLWOOD;
  assert.equal(lines_map_land_named(st), 'You walk into the Tallwood. It is all new ground here.');
  st.msg_b = 0;
  assert.equal(lines_map_land_named(st), 'You walk into the Tallwood.');
  st.msg_a = LANDK_HILLS;
  assert.equal(lines_map_land_named(st), 'You walk into the Hills.');
  st.msg_a = LANDK_MEADOWS;
  assert.equal(lines_map_land_named(st), 'You walk into the Meadows.');
});

test('the start map foot says a start has no warm stone today, after the first expedition, beside the storm words', () => {
  const st = status_new();
  st.phase = PHASE_START;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow']);   // the first expedition: nothing added
  st.start_cold = 1;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · no warm stone here today', 'no warm stone here today', 'meadow']);
  st.storm = GAP_IN;
  assert.deepEqual(lines_middle(st, 'meadow'), [
    'meadow · in the storm · no warm stone here today', 'meadow · no warm stone here today', 'no warm stone here today',
    'meadow · in the storm', 'in the storm', 'meadow']);
});

test('the land beyond in the foot: "toward the Cliffs" on the start map, "the Cliffs north" in a border place', () => {
  const st = status_new();
  st.phase = PHASE_START;
  st.start_toward = LANDK_CLIFFS;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · toward the Cliffs', 'toward the Cliffs', 'meadow'], 'a long name gives way');
  st.start_toward = LANDK_MEADOWS;
  assert.deepEqual(lines_middle(st, 'heath'), ['heath · toward the Meadows', 'toward the Meadows', 'heath'], 'the way back: the Meadows');
  st.start_toward = LANDK_CLIFFS;
  st.storm = GAP_IN;
  assert.deepEqual(lines_middle(st, 'meadow'), [
    'meadow · toward the Cliffs · in the storm', 'meadow · in the storm', 'in the storm',
    'meadow · toward the Cliffs', 'toward the Cliffs', 'meadow']);
  const place = status_new();
  place.far_kind = LANDK_CLIFFS;
  place.far_way = 1;
  place.left = 2;
  place.near = 0;
  const forms = lines_middle(place, 'meadow');
  assert.ok(forms[0].endsWith(' · the Cliffs north'), 'with something to take: it follows the fruit');
  assert.ok(forms.indexOf('the Cliffs north') < forms.indexOf('2 to take'), 'alone, ahead of the bare count');
  place.left = 0;
  place.sweep = 1;
  place.sweep_way = 1;
  const stone = lines_middle(place, 'meadow');
  const before = stone.indexOf('the Cliffs north') < stone.indexOf('stone north');
  assert.ok(before, 'with only a stone out of sight, the land comes before its short form');
  assert.equal(lines_far(place), 'the Cliffs north');
  assert.equal(lines_sweep_need(place), 'stone north', 'the stone keeps its own room');
  place.left = 2;
  const both = lines_middle(place, 'meadow');
  assert.ok(both[0].includes('the Cliffs north') && both.indexOf('the Cliffs north') < both.indexOf('stone north'),
    'the long forms carry both; when one must go, the land stands before the stone\'s short form');
  place.far_kind = -1;
  assert.equal(lines_sweep_need(place), 'stone north');
  assert.ok(lines_middle(place, 'meadow').every((form) => !form.includes('Cliffs')), 'no border place: no word');
});
