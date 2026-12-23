// Unit tests of where a bolted Loika goes (rules/bolt.mjs) and of her walk there (rules/creatures.mjs): the next haunt her routine keeps,
// the stand of it as her target while she is gone, and the bolt ending by the far count with her keeping her tile that action.
// A Loika (row 0, not late: ROUTINE_EARLY) with her four haunts on four sites of an open place 24 x 20.
// Run: node --test src/rules/bolt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { creatures_rt_part } from './night.mjs';
import { bolt_next_site } from './bolt.mjs';
import { ease_gone_step } from './ease.mjs';
import { scene, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_BED, TILE_KEY, GO_BOLT, RT_MORNING, RT_MIDDAY, RT_NIGHT } from '../data/creatures.mjs';
import { GONE_REST } from '../data/ease.mjs';
import { game_here, game_light_spend } from '../state/game.mjs';
import { game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { game_cr_bolt } from '../state/creature-routine.mjs';

const WATER_AT = [4, 3];
const GRASS_AT = [12, 3];
const THIRD_AT = [20, 3];
const BED_AT = [12, 16];

// A Loika at (12, 3) on her grass haunt, the four haunts on sites 0 to 3 (water, grass, third, bed), the clock at `spent`.
function bolted(spent) {
  const play = scene(24, 20);
  game_light_spend(play.g, spent);
  const sites = play.lv.cw.sites;
  [WATER_AT, GRASS_AT, THIRD_AT, BED_AT].forEach((at, site) => {
    sites.x[site] = at[0];
    sites.y[site] = at[1];
  });
  sites.count = 4;
  const i = wild(play, { id: 40, sp: 0, x: 12, y: 3, wary: 50, drive: 60 });
  [SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_BED].forEach((slot) => game_cr_haunts(play.g, i, slot, slot));
  return { ...play, i, sites };
}

function wait(play) {
  creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
}

test('her next haunt is the one her routine keeps at the next part of day that is not where she is now', () => {
  const play = bolted(60);
  assert.equal(bolt_next_site(play.g, play.sites, play.i, RT_MORNING), SLOT_THIRD, 'grass in the morning, the third at midday');
  assert.equal(bolt_next_site(play.g, play.sites, play.i, RT_MIDDAY), SLOT_GRASS, 'the third at midday, grass in the afternoon');
  assert.equal(bolt_next_site(play.g, play.sites, play.i, RT_NIGHT), SLOT_WATER, 'her bed at night, the water at dawn');
});

test('when every part keeps one tile her next haunt is another of her four, else the same one', () => {
  const play = bolted(60);
  [WATER_AT, GRASS_AT, THIRD_AT, BED_AT].forEach((at, site) => {
    play.sites.x[site] = 12;
    play.sites.y[site] = 3;
  });
  play.sites.x[SLOT_BED] = 5;
  assert.equal(bolt_next_site(play.g, play.sites, play.i, RT_MORNING), SLOT_BED);
  play.sites.x[SLOT_BED] = 12;
  assert.equal(bolt_next_site(play.g, play.sites, play.i, RT_MORNING), SLOT_GRASS);
});

test('a bolted Loika walks her pace toward the target her bolt made, not her routine\'s', () => {
  const play = bolted(60);
  const place = game_here(play.g);
  game_cr_bolt(play.g, play.i, creatures_rt_part(play.g.spent, 0));
  game_cr_go(play.g, play.i, GO_BOLT, BED_AT[1] * TILE_KEY + BED_AT[0]);
  place.cr_ease[play.i] = 3;
  wait(play);
  assert.deepEqual([place.cr_x[play.i], place.cr_y[play.i]], [12, 5]);
  wait(play);
  assert.equal(place.cr_y[play.i], 7);
});

test('a bolt that the count of far actions ends keeps her tile in that action', () => {
  const play = bolted(60);
  const place = game_here(play.g);
  game_cr_bolt(play.g, play.i, creatures_rt_part(play.g.spent, 0));
  game_cr_go(play.g, play.i, GO_BOLT, BED_AT[1] * TILE_KEY + BED_AT[0]);
  place.cr_gone_rest[play.i] = GONE_REST - 1;
  play.g.x = 12;
  play.g.y = 14;
  assert.equal(ease_gone_step(play.g, play.i, 0), 1);
  assert.equal(place.cr_gone[play.i], 0);
  assert.equal(place.cr_go_part[play.i], -1, 'her routine makes its own target');
});
