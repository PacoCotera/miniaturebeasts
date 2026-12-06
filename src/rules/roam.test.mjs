// Unit tests of rules/roam.mjs: the creatures' roam in the world turn. The expected answers are the reference's regionTurn (:4040-4050) written out the plain way on the same stream (a draw as a share of one).
// Run: node --test src/rules/roam.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { roam_turn } from './roam.mjs';
import { news_new } from './turn-news.mjs';
import { dice_stream_new, dice_stream_next } from './dice.mjs';
import { roster_new } from '../state/roster.mjs';
import { MAP_W, MAP_H, MAP_CELLS } from '../data/expedition.mjs';
import { SP_HAB } from '../data/species.mjs';

const DX = [0, 0, -1, 1];
const DY = [-1, 1, 0, 0];

// A realm of open meadow, with a lake (cells 6 .. 8 of row 2) and one shut edge.
function realm_make() {
  const realm = { land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), edge: new Uint8Array(2 * MAP_CELLS), gate: 21 };
  for (let c = 2 * MAP_W + 6; c <= 2 * MAP_W + 8; c++) { realm.land[c] = 4; realm.pass[c] = 0; }
  for (let c = 0; c < MAP_CELLS; c += 5) realm.land[c] = 3;   // some wood, for the habitat's pull
  realm.edge[2 * 40] = 1;                                      // the east side of cell 40 is a cliff
  return realm;
}

// The same turn as the reference writes it: chance(p) is `draw / 2^32 < p`, pick is floor(draw * n / 2^32).
function reference(cells, cv, sp, realm, seed) {
  const st = dice_stream_new(seed);
  const f = () => dice_stream_next(st) / 4294967296;
  const pick = (n) => Math.floor(f() * n);
  for (let i = 0; i < cells.length; i++) {
    if (cv[i]) { if (f() < 0.12) cv[i] = 0; continue; }
    if (sp[i] === 1 && cells[i] === realm.gate) { if (f() < 0.3) cv[i] = 1; continue; }
    if (!(f() < 0.45)) continue;
    const a = cells[i];
    const opts = [];
    for (let d = 0; d < 4; d++) {
      const x = (a % MAP_W) + DX[d];
      const y = ((a / MAP_W) | 0) + DY[d];
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
      const b = y * MAP_W + x;
      const k = d === 3 ? realm.edge[2 * a] : d === 2 ? realm.edge[2 * (a - 1)] : d === 1 ? realm.edge[2 * a + 1] : realm.edge[2 * (a - MAP_W) + 1];
      if (realm.pass[b] && (k === 0 || k === 2) && realm.land[b] !== 4 && realm.island[b] === realm.island[a]) opts.push(b);
    }
    const good = opts.filter((b) => (SP_HAB[sp[i]] >> realm.land[b]) & 1);
    const to = good.length && f() < 0.8 ? good[pick(good.length)] : opts.length ? opts[pick(opts.length)] : -1;
    if (to >= 0) cells[i] = to;
  }
}

function roster_make(n) {
  const r = roster_new();
  r.count = n;
  for (let i = 0; i < n; i++) {
    r.id[i] = i + 1;
    r.sp[i] = i % 4 === 0 ? 1 : i % 20;
    r.cell[i] = (i * 7 + 21 * (i % 3 === 0 ? 1 : 0)) % MAP_CELLS;
    r.cv[i] = i % 11 === 0 ? 1 : 0;
  }
  return r;
}

test('the roam is the reference\'s turn, creature by creature, for many streams', () => {
  const realm = realm_make();
  for (let seed = 1; seed <= 300; seed++) {
    const r = roster_make(120);
    const cells = Array.from(r.cell.slice(0, r.count));
    const cv = Array.from(r.cv.slice(0, r.count));
    const sp = Array.from(r.sp.slice(0, r.count));
    reference(cells, cv, sp, realm, seed * 7919);
    roam_turn(r, realm, dice_stream_new(seed * 7919), news_new());
    assert.deepEqual(Array.from(r.cell.slice(0, r.count)), cells, 'cells, stream ' + seed);
    assert.deepEqual(Array.from(r.cv.slice(0, r.count)), cv, 'caves, stream ' + seed);
  }
});

test('a creature steps only to ground beside it: never water, never across a shut edge, never off the map', () => {
  const realm = realm_make();
  for (let seed = 1; seed <= 200; seed++) {
    const r = roster_make(80);
    const before = Array.from(r.cell.slice(0, r.count));
    roam_turn(r, realm, dice_stream_new(seed), news_new());
    for (let i = 0; i < r.count; i++) {
      if (r.cell[i] === before[i]) continue;
      const dx = Math.abs((r.cell[i] % MAP_W) - (before[i] % MAP_W));
      const dy = Math.abs(((r.cell[i] / MAP_W) | 0) - ((before[i] / MAP_W) | 0));
      assert.equal(dx + dy, 1);
      assert.notEqual(realm.land[r.cell[i]], 4);
      assert.ok(!(before[i] === 40 && r.cell[i] === 41), 'across the cliff edge');
    }
  }
});

test('a creature with no way to step makes no draw after its 0.45: the next creature gets the next draw', () => {
  const realm = realm_make();
  realm.edge.fill(1);   // every edge shut
  const r = roster_make(2);
  r.cv.fill(0);
  r.sp.fill(0);
  r.cell[0] = 100;
  r.cell[1] = 101;
  const a = dice_stream_new(5);
  roam_turn(r, realm, a, news_new());
  const b = dice_stream_new(5);
  dice_stream_next(b);
  dice_stream_next(b);
  assert.equal(a[0], b[0]);
});
