// Unit tests of the haunt hint (rules/hint.mjs). Run: node --test src/rules/hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { hint_code } from './hint.mjs';
import { game_new, game_set_cell, game_light_spend } from '../state/game.mjs';
import { sites_new } from '../state/sites.mjs';
import { SLOT_N, SLOT_WATER, NO_SITE, SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND } from '../data/creatures.mjs';
import { HINT_NONE, HINT_REED, HINT_SWEEP, HINT_GROVE, HINT_OUTCROP, HINT_BED } from '../data/diet.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { night_fed_add } from '../state/night.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

// A place of six sites, one of each kind; her haunts: water the reed, grass the sweep, the third the
// grove, her bed the outcrop. An early one (wary 0, drive 60).
function scene(spent) {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_light_spend(g, spent);
  const i = game_cr_add(g, cr_spec({ id: 8, x: 5, y: 5, drive: 60 }));
  const sites = sites_new();
  sites.count = 6;
  sites.kind.set([SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND]);
  const hs = [0, 2, 3, 4];
  for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, hs[s]);
  return { g, lv: { cw: { sites } }, i };
}

test('the hint is the word of the haunt she keeps at this part of day', () => {
  let s = scene(0);                          // dawn: her water, the reed
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_REED);
  s = scene(180);                            // morning: her grass, the sweep
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_SWEEP);
  s = scene(630);                            // midday: the third, the grove
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_GROVE);
  s = scene(1080);                           // afternoon: the grass again
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_SWEEP);
});

test('at the dusk\'s last light at her bed the hint says her bed; before it and at night, the bed\'s own kind of site', () => {
  let s = scene(1530);
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_OUTCROP);
  s = scene(1620);
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_BED);
  s = scene(1680);                            // night: the reference's routine part is night, not dusk2
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_OUTCROP);
});

test('a Loika he fed keeps her bed in the afternoon, so the hint names her bed\'s site, not her old haunt', () => {
  const s = scene(1080);
  night_fed_add(s.g.night, 8);
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_OUTCROP);
});

test('a site of plain land, no haunt kept, or no place gives no hint', () => {
  let s = scene(0);
  game_cr_haunts(s.g, s.i, SLOT_WATER, 5);
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_NONE);
  game_cr_haunts(s.g, s.i, SLOT_WATER, NO_SITE);
  assert.equal(hint_code(s.g, s.lv, s.i), HINT_NONE);
  s = scene(0);
  assert.equal(hint_code(s.g, { cw: null }, s.i), HINT_NONE);
});
