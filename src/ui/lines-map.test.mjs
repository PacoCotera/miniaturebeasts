// The words of the start map's bottom line. Run: node --test src/ui/lines-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAP_NONE, GAP_IN, GAP_BEHIND } from '../data/weather.mjs';
import { PHASE_START, PHASE_MAP } from '../data/expedition.mjs';
import { AHEAD_NONE, AHEAD_LAND, AHEAD_FOG } from '../data/map.mjs';
import { status_new } from '../rules/status.mjs';
import { lines_map_storm } from './lines-map.mjs';
import { lines_middle } from './lines.mjs';

test('the storm words are the reference START_TEXT', () => {
  assert.equal(lines_map_storm(GAP_NONE), '');
  assert.equal(lines_map_storm(GAP_IN), 'in the storm');
  assert.equal(lines_map_storm(GAP_BEHIND), 'storm moving away');
  assert.equal(lines_map_storm(1), 'storm here in 1 action');
  assert.equal(lines_map_storm(20), 'storm here in 20 actions');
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

test('the start map\'s middle: the place and the storm, the storm alone, the place; the place alone on the reach view', () => {
  const st = status_new();
  st.phase = PHASE_START;
  st.storm = 20;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow · storm here in 20 actions', 'storm here in 20 actions', 'meadow']);
  st.storm = GAP_NONE;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow']);
  st.phase = PHASE_MAP;
  st.storm = 20;
  assert.deepEqual(lines_middle(st, 'meadow'), ['meadow']);
});
