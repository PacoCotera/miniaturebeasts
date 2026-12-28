// Unit tests of the midday stop by a buried pod (rules/pod-stop.mjs): one Untuva of the place takes it, and she leaves him a tile to dig from.
// Run: node --test src/rules/pod-stop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_EAT } from '../data/creatures.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_MIDDAY } from '../data/day.mjs';
import { night_sleep_set } from '../state/night.mjs';
import { podw_put, podw_set_buried } from '../state/hold.mjs';
import { cheb } from './cheb.mjs';

const POD_X = 14;
const POD_Y = 8;

// A 24 x 11 place with a buried pod at (14, 8), a bush at (9, 5) and `walls` more bushes; Untuvas of the ids `ids` stand in the open, the
// midday part of day has come and each one's trundle is made already.
function pod_scene(ids, walls) {
  const p = place_hand(24, 11);
  place_hand_piece(p, 0, FEAT_BUSH, 1, 9, 5);
  walls.forEach(([x, y], k) => place_hand_piece(p, 0, FEAT_BUSH, 2 + k, x, y));
  const s = scene_of(p);
  s.g.roster.count = ids.length;
  ids.forEach((id, k) => { s.g.roster.id[k] = id; night_sleep_set(s.g.night, id, 7); });
  podw_put(s.pl.pod, POD_X, POD_Y, 0, 0);
  podw_set_buried(s.pl.pod, 0, 1, 1);
  s.g.spent = PART_FROM[PART_MIDDAY] + 60;
  return { ...s, who: ids.map((id, k) => wild(s, { id, sp: 2, x: 6, y: 3 + 2 * k })) };
}

function tick(s, times) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

test('of several Untuvas in the place only one takes the pod stop, the lower id of equals; the others keep their bush', () => {
  const s = pod_scene([40, 41, 42], []);
  const met = s.who.map(() => -1);   // how far from the pod each stood when she first ate
  for (let k = 0; k < 200; k++) {
    tick(s, 1);
    s.who.forEach((i, n) => { if (met[n] < 0 && s.pl.cr_st[i] === ST_EAT) met[n] = cheb(s.pl.cr_x[i], s.pl.cr_y[i], POD_X, POD_Y); });
  }
  assert.equal(met[0], 1, 'the first Untuva ate beside the pod');
  assert.ok(met[1] > 1 && met[2] > 1, 'the others ate away from it, at their bush');
});

test('she stands so that a tile beside the pod stays free for him: with only one free, she keeps off it', () => {
  const s = pod_scene([40], [[POD_X - 1, POD_Y], [POD_X + 1, POD_Y], [POD_X, POD_Y - 1]]);
  tick(s, 200);
  const i = s.who[0];
  assert.equal(s.pl.cr_st[i], ST_EAT);
  assert.equal(cheb(s.pl.cr_x[i], s.pl.cr_y[i], POD_X, POD_Y), 1);
  assert.ok(!(s.pl.cr_x[i] === POD_X && s.pl.cr_y[i] === POD_Y + 1), 'the one free tile straight below the pod is his');
});
