// Unit tests of the small step an idle wild creature takes while he walks (rules/stir.mjs): it never comes nearer to him by the larger
// difference, stays within one tile of the tile it keeps, and does nothing while he waits or when it is not idle. Run: node --test src/rules/stir.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stir_step } from './stir.mjs';
import { notice_world_new } from './notice.mjs';
import { scene, wild } from './wild-scene.test.mjs';
import { ST_IDLE, ST_ALERT, TILE_KEY } from '../data/creatures.mjs';

const UNTUVA = 2;

// A scene with one idle Untuva 6 tiles to his right, and what the action was: a creeping step or a wait.
function far(walking) {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp: UNTUVA, x: s.g.x + 6, y: s.g.y });
  const w = notice_world_new();
  w.moved = walking;
  w.walking = 0;   // a creeping step carries less than the window is wide, a walking one carries as far as it
  w.waiting = 1 - walking;
  return { ...s, i, w };
}

function turns(s, count, state = ST_IDLE) {
  s.pl.cr_st[s.i] = state;
  const from = s.pl.cr_y[s.i] * TILE_KEY + s.pl.cr_x[s.i];
  let moved = 0;
  for (let acts = 0; acts < count; acts++) {
    s.g.acts = acts;
    const before = s.pl.cr_y[s.i] * TILE_KEY + s.pl.cr_x[s.i];
    stir_step(s.g, s.lv, s.i, before, s.w);
    moved += s.pl.cr_y[s.i] * TILE_KEY + s.pl.cr_x[s.i] === before ? 0 : 1;
  }
  return { from, moved };
}

test('while he creeps it takes one small step, never nearer to him and never beyond one tile of where it was', () => {
  const s = far(1);
  const { moved } = turns(s, 300);
  assert.equal(moved, 1, 'one step across his line; from there each way is nearer to him or past its anchor');
  assert.equal(s.pl.cr_x[s.i], s.g.x + 6, 'across his line, not toward or away');
  assert.equal(Math.abs(s.pl.cr_y[s.i] - s.g.y), 1);
});

test('while he waits it stands, and a creature that is not idle does not stir', () => {
  const waited = far(0);
  assert.equal(turns(waited, 300).moved, 0);
  const alert = far(1);
  assert.equal(turns(alert, 300, ST_ALERT).moved, 0);
});
