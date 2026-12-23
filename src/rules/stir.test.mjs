// Unit tests of the small step an idle wild creature takes while he walks (rules/stir.mjs): it never comes nearer to him by the larger
// difference, stays within one tile of the tile it keeps, and does nothing while he waits or when it is not idle. Run: node --test src/rules/stir.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stir_step } from './stir.mjs';
import { wild_curled } from './wild-curled.mjs';
import { game_light_spend } from '../state/game.mjs';
import { notice_world_new } from './notice.mjs';
import { scene, wild } from './wild-scene.test.mjs';
import { ST_IDLE, ST_ALERT, TILE_KEY, STIR_KEPT } from '../data/creatures.mjs';

const UNTUVA = 2;

// A scene with one idle Untuva 6 tiles to his right, and what the action was: a creeping step or a wait.
function far(walking, sp = UNTUVA) {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp, x: s.g.x + 6, y: s.g.y });
  const w = notice_world_new();
  w.moved = walking;
  w.walking = 0;   // a creeping step carries less than the window is wide, a walking one carries as far as it
  w.waiting = 1 - walking;
  return { ...s, i, w };
}

function turns(s, count, state = ST_IDLE, anchor = STIR_KEPT) {
  s.pl.cr_st[s.i] = state;
  const from = s.pl.cr_y[s.i] * TILE_KEY + s.pl.cr_x[s.i];
  let moved = 0;
  for (let acts = 0; acts < count; acts++) {
    s.g.acts = acts;
    const before = s.pl.cr_y[s.i] * TILE_KEY + s.pl.cr_x[s.i];
    stir_step(s.g, s.lv, s.i, s.w, anchor);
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

const LOIKA = 0;

// The tile the scene's Loika stands on, as her routine would keep it.
function her_tile(s) {
  return s.pl.cr_y[s.i] * TILE_KEY + s.pl.cr_x[s.i];
}

test('a Loika at ease takes one small step off the tile her routine keeps, and no more than one tile from it', () => {
  const s = far(1, LOIKA);
  const anchor = her_tile(s);
  const { moved } = turns(s, 300, ST_IDLE, anchor);
  assert.equal(moved, 1, 'one step across his line; from there each way is nearer to him or past her anchor');
  assert.equal(Math.abs(s.pl.cr_y[s.i] - s.g.y), 1);
});

test('a Loika who has heard him, or whose stay counts, holds her tile, and so does one beyond one tile of her anchor', () => {
  const heard = far(1, LOIKA);
  heard.pl.cr_ease[heard.i] = 1;
  assert.equal(turns(heard, 300, ST_IDLE, her_tile(heard)).moved, 0);
  const stayed = far(1, LOIKA);
  stayed.pl.cr_crowd[stayed.i] = 1;
  assert.equal(turns(stayed, 300, ST_IDLE, her_tile(stayed)).moved, 0);
  const off = far(1, LOIKA);
  assert.equal(turns(off, 300, ST_IDLE, her_tile(off) + 3).moved, 0);
});

test('at night a creature drawn curled takes no small step; by day the same one does', () => {
  const day = far(1);
  assert.ok(turns(day, 300).moved > 0, 'by day she stirs');
  const night = far(1);
  game_light_spend(night.g, 580);
  assert.equal(wild_curled(night.g, night.i), 1, 'drawn curled');
  assert.equal(turns(night, 300).moved, 0, 'and still');
});
