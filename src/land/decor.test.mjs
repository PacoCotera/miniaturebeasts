import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor, make_land, make_rules } from '../../tools/rigs/decor-fixture.mjs';
import * as decor from './decor.mjs';
import { props_list } from './decor-out.mjs';

test('the record carries the seed, the land, the rules, the field and every cache', () => {
  const D = make_decor(11);
  assert.equal(D.seed, 11);
  for (const k of ['L', 'R', 'nG', 'scField', 'cls', 'hollow', 'seeds', 'groves', 'shrubs', 'ground', 'sc', 'pwork', 'sites',
      'banks']) assert.ok(D[k], k);
  assert.equal(D.seeds.length, 5);
  assert.equal(D.nG.octaves, D.R.gv.octaves);
  assert.equal(D.scField.freq, 1 / D.R.md.noiseScale);
});

test('what the reference\'s other modules call is here as a function of the record', () => {
  for (const n of ['props_in', 'decals_in', 'reeds_in', 'reed_clumps_in', 'hollow_site_of', 'hollow_reach', 'hollow_sites_in',
      'hollow_slots', 'footprint', 'is_lip', 'flags', 'plain', 'stands', 'grass_tile', 'member_of', 'shore_corner']) {
    assert.equal(typeof decor['decor_' + n], 'function', n);
  }
  assert.equal(typeof decor.decor_free, 'function');
  assert.equal(typeof decor.land_decor_make, 'function');
});

test('two decors of one seed answer alike; another seed answers otherwise; the land is not changed', () => {
  const R = make_rules(), a = make_decor(7, R), b = make_decor(7, R), c = make_decor(9, R), P = props_list(4096), Q = props_list(4096),
      S = props_list(4096), before = Uint8Array.from(a.L.rec.t);
  decor.decor_props_in(a, 0, 0, 63, 63, P);
  decor.decor_props_in(b, 0, 0, 63, 63, Q);
  decor.decor_props_in(c, 0, 0, 63, 63, S);
  assert.equal(P.n, Q.n);
  assert.deepEqual(P.x.slice(0, P.n), Q.x.slice(0, Q.n));
  assert.deepEqual(P.kind.slice(0, P.n), Q.kind.slice(0, Q.n));
  assert.ok(P.n !== S.n || !P.x.slice(0, P.n).every((v, i) => v === S.x[i]));
  assert.deepEqual(a.L.rec.t, before);
});

test('free is a tile a family may stand on and no earlier family holds', () => {
  const D = make_decor();
  let free = 0;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      for (let fi = 0; fi < 5; fi++) {
        if (decor.decor_free(D, fi, x, y)) {
          free++;
          assert.ok(decor.decor_stands(D, fi, x, y, true));
        }
      }
    }
  }
  assert.ok(free > 200);
  assert.equal(decor.ways_new().x.length, 64);
  assert.ok(make_land(make_rules()).nslots === 2);
});
