import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { hollow_site_of, hollow_reach, hollow_sites_in, hollow_slots, hollow_near, clearing, slot_find } from './decor-hollow.mjs';
import { sites_list, slots_list } from './decor.mjs';

test('the Woods slot has a site on a clearing inside its margin; the Mixed slot and a stranger have none', () => {
  const D = make_decor(), s = { x: 0, y: 0, ax: 0, ay: 0 };
  assert.equal(hollow_site_of(D, 0, 0, s), 1);
  assert.ok(s.x >= 8 && s.x <= 23 && s.y >= 8 && s.y <= 55);
  assert.ok(clearing(D, s.x, s.y));
  assert.equal(hollow_site_of(D, 1, 0, s), 0);
  assert.equal(hollow_site_of(D, 5, 5, s), 0);
});

test('a site is a function of the seed: asked again, or by another decor of the seed, it is the same', () => {
  const a = make_decor(7), b = make_decor(7), c = { x: 0, y: 0, ax: 0, ay: 0 }, d = { x: 0, y: 0, ax: 0, ay: 0 };
  hollow_site_of(a, 0, 0, c);
  hollow_site_of(a, 0, 0, d);
  assert.deepEqual(c, d);
  hollow_site_of(b, 0, 0, d);
  assert.deepEqual(c, d);
});

test('the reach holds the site; the slots and the sites of a box are in the atlas\'s order', () => {
  const D = make_decor(), r = { x0: 0, y0: 0, x1: 0, y1: 0 }, s = { x: 0, y: 0, ax: 0, ay: 0 };
  assert.equal(hollow_reach(D, 0, 0, r), 1);
  hollow_site_of(D, 0, 0, s);
  assert.ok(s.x >= r.x0 && s.x <= r.x1 && s.y >= r.y0 && s.y <= r.y1);
  assert.equal(hollow_reach(D, 1, 0, r), 0);
  const sl = slots_list(), list = sites_list();
  hollow_slots(D, sl);
  assert.equal(sl.n, 1);
  assert.equal(sl.ax[0], 0);
  hollow_sites_in(D, 0, 0, 63, 63, list);
  assert.equal(list.n, 1);
  assert.equal(list.x[0], s.x);
  hollow_sites_in(D, 40, 0, 63, 63, list);
  assert.equal(list.n, 0);
  assert.equal(slot_find(D.L, 1, 0), 1);
  assert.equal(slot_find(D.L, 9, 9), -1);
});

test('the keep-off boxes: wider for a tree than for the rest', () => {
  const D = make_decor(), s = { x: 0, y: 0, ax: 0, ay: 0 };
  hollow_site_of(D, 0, 0, s);
  assert.ok(hollow_near(D, s.x, s.y, true) && hollow_near(D, s.x + 5, s.y, true));
  assert.ok(!hollow_near(D, s.x + 6, s.y, true));
  assert.ok(hollow_near(D, s.x + 4, s.y, false) && !hollow_near(D, s.x + 5, s.y, false));
  assert.ok(!hollow_near(D, s.x + 20, s.y + 20, true));
});
