// A trail never ends in open ground with nothing there (owner bug 161, "the roads lead nowhere, end abruptly"): every dead end of the realm's trail shows something on its own cell: a destination that is
// not the land's open ground, a ford or a bridge, a player's start (its place holds a fruit bush), water beside it, a stand of trees, a stream or a cliff foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { realm7 } from '../src/gen7/region.mjs';
import { RW, RH } from '../src/gen7/world.mjs';
import { MW, MH } from '../src/logic/world.mjs';

const SEEDS = [64, 7, 13], X = c => c % RW, Y = c => (c / RW) | 0;

test('every dead end of the trail has a feature on its own cell (seeds 64, 7, 13)', () => {
  for (const seed of SEEDS) {
    const out = realm7(seed), r = out.realm, roads = r.roads, starts = new Set(), destAt = new Map(), streams = new Set(), bridges = new Set();
    for (const G of out.regions) for (const c of G.spawns) starts.add((G.slot[1] * MH + ((c / MW) | 0)) * RW + G.slot[0] * MW + (c % MW));
    for (const d of r.destinations) destAt.set(d.c, d);
    for (const f of r.features) if (f.kind === 'stream' || f.kind === 'river') for (const c of f.cells) streams.add(c);
    for (const b of roads.bridges) for (const c of b.cells) bridges.add(c);
    const wet = c => r.land[c] === 4 || r.land[c] === 1;
    const shows = c => {
      const d = destAt.get(c); if (d && !(d.kind === 'reach' && d.spot === 'open ground')) return true;
      if (starts.has(c) || r.ford[c] || bridges.has(c) || streams.has(c) || r.land[c] === 3) return true;
      if (r.level[c] !== r.level[c + RW] || r.level[c] !== r.level[c - RW]) return true;
      return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const x = X(c) + dx, y = Y(c) + dy; return x >= 0 && y >= 0 && x < RW && y < RH && wet(y * RW + x); });
    };
    assert.ok(roads.ends.length > 100, 'seed ' + seed + ' has trail ends: ' + roads.ends.length);
    const bare = roads.ends.filter(c => !shows(c));
    assert.deepEqual(bare.map(c => X(c) + ',' + Y(c)), [], 'seed ' + seed + ': trail ends with nothing on them');
    assert.equal(roads.stats.endsLeft, 0, 'seed ' + seed + ': no bare arm was left longer than ARM_MAX');
  }
});
