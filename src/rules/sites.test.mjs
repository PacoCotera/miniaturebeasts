// Unit tests of the sites a wild Loika may keep (rules/sites.mjs): the sites a place's props and ground make, the ground walked from the ways in, the walking-distance field, the rim test and the kept set.
// The real-place case is the reference's (seed 1, cell 29: 58 sites, copied from haunts.test.mjs); the rest are made-up places that show each rule. Run: node --test src/rules/sites.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sites_no_stand, sites_of, sites_reach, sites_field, sites_rim_refuses, sites_walkable } from './sites.mjs';
import { sites_new } from '../state/sites.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { creatures_load, CREATURES_OK } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { PLACE_MAX_W, PLACE_MAX_H, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, FEAT_BUSH } from '../data/walk.mjs';
import {
  SITE_MAX, FAM_TREES, FAM_ROCKS, FAM_REEDS, SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND,
  T_STEP, T_STAIR, T_APRON, T_WADE, T_SCREE, T_BANK, T_WATER_K
} from '../data/creatures.mjs';
import { FAM_SWEEPS } from '../data/tileset.mjs';

const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));
const TILES = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
assert.equal(TILES.err, PACK_OK);
const WALK = { blocked: TILES.set.blocked };

// A place from rows: '.' meadow, '#' rock (blocks), '~' water (blocks, a water kind), 'b' a bush (a set piece; stops the pawn). Props are [family, x, y, hollow].
function make(rows, props, starts) {
  const h = rows.length;
  const w = rows[0].length;
  const p = place_hand(w, h);
  rows.forEach((r, y) => {
    for (let x = 0; x < w; x++) {
      if (r[x] === '#') p.tiles[y * w + x] = 7;
      else if (r[x] === '~') p.tiles[y * w + x] = T_WATER_K;
      else if (r[x] === 'b') place_hand_piece(p, 0, FEAT_BUSH, p.fit[0].feat_n, x, y);
    }
  });
  const lv = level_make(p, WALK.blocked);
  const n = (props || []).length;
  const cw = {
    prop_n: n, prop_x: new Uint8Array(n), prop_y: new Uint8Array(n), prop_fam: new Uint8Array(n), prop_hollow: new Uint8Array(n),
    start_n: (starts || []).length, start_x: Uint8Array.from((starts || []).map((s) => s[0])), start_y: Uint8Array.from((starts || []).map((s) => s[1])), sites: sites_new(),
  };
  (props || []).forEach(([fam, x, y, hollow], i) => { cw.prop_fam[i] = fam; cw.prop_x[i] = x; cw.prop_y[i] = y; cw.prop_hollow[i] = hollow || 0; });
  return { lv: lv, cw: cw, p: p };
}
const field = () => new Int16Array(PLACE_MAX_W * PLACE_MAX_H);
const grass = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
const list = (s) => Array.from({ length: s.count }, (_, i) => [s.kind[i], s.x[i], s.y[i], s.hollow[i]]);

// -- sites_no_stand ----------------------------------------------------------------------------------------

test('no stand: the tile kinds the partner walks over are never stood on, and no other is', () => {
  for (const t of [T_STEP, T_STAIR, T_APRON, T_WADE, T_SCREE, T_BANK]) assert.equal(sites_no_stand(t), 1);
  for (const t of [0, 1, 5, 7, 8, 13]) assert.equal(sites_no_stand(t), 0);
});

// -- sites_of ----------------------------------------------------------------------------------------------

test('sites of: an empty open place makes only spare land sites, every third tile from 2, in the order met', () => {
  const { lv, cw } = make(grass(12, 12));
  const out = sites_new();
  sites_of(cw, lv, out);
  const xs = [2, 5, 8];
  assert.deepEqual(list(out), xs.flatMap((y) => xs.map((x) => [SITE_LAND, x, y, 0])));
  assert.deepEqual(Array.from(out.id.slice(0, out.count)), Array.from({ length: 9 }, (_, i) => i));
});

test('sites of: a reed bank is one site per 4 x 4 bin, and a reed site within three tiles of another is dropped', () => {
  const { lv, cw } = make(grass(24, 24), [[FAM_REEDS, 5, 5], [FAM_REEDS, 6, 6], [FAM_REEDS, 10, 5], [FAM_REEDS, 11, 5]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  const reeds = list(out).filter((s) => s[0] === SITE_REED);
  assert.deepEqual(reeds.map((s) => [s[1], s[2]]), [[5, 5], [10, 5]], 'the bins (1,1) and (2,1); the bin\'s first prop is the site');
});

test('sites of: a reed bin whose first prop is within 3 tiles of an earlier reed site gives no second one', () => {
  const { lv, cw } = make(grass(24, 24), [[FAM_REEDS, 7, 5], [FAM_REEDS, 9, 5]]);   // bins (1,1) and (2,1): 2 tiles apart
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.equal(list(out).filter((s) => s[0] === SITE_REED).length, 1);
});

test('sites of: props on the outer ring of the place make no site', () => {
  const { lv, cw } = make(grass(12, 12), [[FAM_SWEEPS, 0, 5], [FAM_SWEEPS, 11, 5], [FAM_SWEEPS, 5, 0], [FAM_SWEEPS, 5, 11]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.equal(list(out).filter((s) => s[0] === SITE_SWEEP).length, 0);
});

test('sites of: tall grass makes a site of each bin, even a lone one', () => {
  const { lv, cw } = make(grass(16, 16), [[FAM_SWEEPS, 3, 3], [FAM_SWEEPS, 9, 9], [FAM_SWEEPS, 10, 10]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.deepEqual(list(out).filter((s) => s[0] === SITE_SWEEP).map((s) => [s[1], s[2]]), [[3, 3], [9, 9]]);
});

test('sites of: a grove needs two trees in a bin and sits at its hollow trunk when it has one; a lone hollow trunk is a grove of its own', () => {
  const { lv, cw } = make(grass(24, 24), [[FAM_TREES, 5, 5], [FAM_TREES, 6, 6, 1], [FAM_TREES, 13, 5], [FAM_TREES, 17, 17, 1]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  const groves = list(out).filter((s) => s[0] === SITE_GROVE);
  assert.deepEqual(groves, [[SITE_GROVE, 6, 6, 1], [SITE_GROVE, 17, 17, 1]], 'the pair at its hollow trunk; the lone tree (13, 5) makes none; the lone hollow trunk its own');
});

test('sites of: a grove with no hollow trunk sits at the first tree of its bin, hollow 0', () => {
  const { lv, cw } = make(grass(16, 16), [[FAM_TREES, 5, 5], [FAM_TREES, 6, 6]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.deepEqual(list(out).filter((s) => s[0] === SITE_GROVE), [[SITE_GROVE, 5, 5, 0]]);
});

test('sites of: boulders make an outcrop of each bin', () => {
  const { lv, cw } = make(grass(16, 16), [[FAM_ROCKS, 3, 3], [FAM_ROCKS, 2, 3], [FAM_ROCKS, 9, 9]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.deepEqual(list(out).filter((s) => s[0] === SITE_OUTCROP).map((s) => [s[1], s[2]]), [[3, 3], [9, 9]]);
});

test('sites of: every fifth land tile that touches water is a shore, left to right, top to bottom', () => {
  const rows = grass(16, 12);
  for (let x = 0; x < 16; x++) rows[0] = rows[0].slice(0, x) + '~' + rows[0].slice(x + 1);   // water along the top
  for (let x = 0; x < 16; x++) rows[1] = rows[1].slice(0, x) + '.' + rows[1].slice(x + 1);
  const { lv, cw } = make(rows);
  const out = sites_new();
  sites_of(cw, lv, out);
  const shores = list(out).filter((s) => s[0] === SITE_SHORE);
  assert.deepEqual(shores.map((s) => [s[1], s[2]]), [[1, 1], [6, 1], [11, 1]], 'land tiles on row 1, columns 1 to 14 touch the water above: the 1st, 6th and 11th');
});

test('sites of: a spare land site is not made where a site already lies within a tile', () => {
  const { lv, cw } = make(grass(12, 12), [[FAM_ROCKS, 5, 5]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.equal(list(out).filter((s) => s[0] === SITE_LAND && s[1] === 5 && s[2] === 5).length, 0);
  assert.equal(list(out).filter((s) => s[0] === SITE_LAND).length, 8);
});

test('sites of: the order is reeds, sweeps, groves, outcrops, shores, then land, and each site is numbered by its place in the list', () => {
  const { lv, cw } = make(grass(24, 24), [[FAM_ROCKS, 3, 3], [FAM_TREES, 9, 9], [FAM_TREES, 10, 10], [FAM_SWEEPS, 15, 15], [FAM_REEDS, 19, 4]]);
  const out = sites_new();
  sites_of(cw, lv, out);
  const kinds = list(out).map((s) => s[0]);
  assert.deepEqual(kinds.slice(0, 4), [SITE_REED, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP]);
  assert.ok(kinds.slice(4).every((k) => k === SITE_LAND));
  assert.deepEqual(Array.from(out.id.slice(0, out.count)), Array.from({ length: out.count }, (_, i) => i));
});

test('sites of: no more than SITE_MAX sites, the rest dropped', () => {
  const props = [];
  for (let y = 1; y < 63; y += 4) for (let x = 1; x < 63; x += 4) if (props.length < SITE_MAX + 40) props.push([FAM_SWEEPS, x % PLACE_MAX_W, y % PLACE_MAX_H]);
  const { lv, cw } = make(grass(PLACE_MAX_W, PLACE_MAX_H), props);
  const out = sites_new();
  sites_of(cw, lv, out);
  assert.ok(out.count <= SITE_MAX);
});

// -- sites_reach -------------------------------------------------------------------------------------------

test('reach: the ground walked four-way from the place\'s own starts over what is not solid', () => {
  const { lv, cw } = make(['.....', '.###.', '.....'], [], [[0, 0]]);
  const reached = new Uint8Array(PLACE_MAX_W * PLACE_MAX_H);
  sites_reach(cw, lv, reached);
  assert.equal(reached[0], 1);
  assert.equal(reached[1 * 5 + 1], 0, 'rock is not reached');
  assert.equal(reached[2 * 5 + 4], 1, 'round the rock');
  let n = 0;
  for (let i = 0; i < 15; i++) n += reached[i];
  assert.equal(n, 12);
});

test('reach: a set piece stops the walk, a diagonal gap does not let it through, and a start on a solid tile starts nothing', () => {
  const a = make(['..b..', '..b..', '..b..'], [], [[0, 1]]);
  const reached = new Uint8Array(PLACE_MAX_W * PLACE_MAX_H);
  sites_reach(a.cw, a.lv, reached);
  assert.equal(reached[1 * 5 + 3], 0, 'a wall of bushes');
  const b = make(['.#', '#.'], [], [[0, 0]]);
  sites_reach(b.cw, b.lv, reached);
  assert.equal(reached[1 * 2 + 1], 0, 'no diagonal step');
  const c = make(['#..', '...'], [], [[0, 0]]);
  sites_reach(c.cw, c.lv, reached);
  assert.equal(reached[1], 0, 'a start on rock reaches nothing');
});

test('reach: a start off the place is ignored, and the array is cleared first', () => {
  const { lv, cw } = make(grass(4, 4), [], [[9, 9], [1, 1]]);
  const reached = new Uint8Array(PLACE_MAX_W * PLACE_MAX_H).fill(1);
  sites_reach(cw, lv, reached);
  assert.equal(reached[1 * 4 + 1], 1);
  assert.equal(reached[4 * 4 + 0], 0, 'beyond the place: cleared');
});

// -- sites_rim_refuses, sites_field ------------------------------------------------------------------------

test('rim refuses: the rim bit of the direction a step takes from the tile left, up, down, left, right', () => {
  const { lv, p } = make(grass(5, 5));
  p.rim[2 * 5 + 2] = (1 << DIR_UP) | (1 << DIR_RIGHT);
  assert.equal(sites_rim_refuses(lv, 2, 2, 2, 1), 1);
  assert.equal(sites_rim_refuses(lv, 2, 2, 3, 2), 1);
  assert.equal(sites_rim_refuses(lv, 2, 2, 2, 3), 0, 'down: no bit');
  assert.equal(sites_rim_refuses(lv, 2, 2, 1, 2), 0, 'left: no bit');
  p.rim[2 * 5 + 2] = (1 << DIR_DOWN) | (1 << DIR_LEFT);
  assert.equal(sites_rim_refuses(lv, 2, 2, 2, 3), 1);
  assert.equal(sites_rim_refuses(lv, 2, 2, 1, 2), 1);
});

test('field: the walking distance to a tile, one a step, -1 where it cannot be walked from', () => {
  const { lv } = make(['.....', '.###.', '.....']);
  const d = field();
  sites_field(lv, 0, 0, null, d);
  assert.equal(d[0], 0);
  assert.equal(d[4], 4);
  assert.equal(d[2 * 5 + 4], 6, 'round the rock');
  assert.equal(d[1 * 5 + 2], -1, 'rock');
});

test('field: a tile off the place gives -1 everywhere, and a target on a rock still spreads from itself', () => {
  const { lv } = make(['.#.']);
  const d = field();
  sites_field(lv, 5, 0, null, d);
  assert.equal(d[0], -1);
  sites_field(lv, 1, 0, null, d);
  assert.equal(d[1], 0);
  assert.equal(d[0], 1);
  assert.equal(d[2], 1);
});

test('field: a rim line is not crossed (it is read from the tile left toward the target) and a creature\'s tile in `shut` is closed', () => {
  const { lv, p } = make(grass(5, 1));
  p.rim[2] = 1 << DIR_RIGHT;   // (2, 0) may not step right
  const d = field();
  sites_field(lv, 4, 0, null, d);
  assert.equal(d[3], 1);
  assert.equal(d[2], -1, 'the step from (2, 0) right is drawn across');
  assert.equal(d[0], -1);
  const open = make(grass(5, 1));
  const shut = new Uint8Array(5);
  shut[2] = 1;
  sites_field(open.lv, 4, 0, shut, d);
  assert.equal(d[3], 1);
  assert.equal(d[2], -1);
  assert.equal(d[1], -1);
});

test('field: tiles the partner only walks over are not walked through (a step is no way for a Loika)', () => {
  const { lv } = make(grass(5, 1));
  lv.grid.tiles[2] = T_STEP;
  const d = field();
  sites_field(lv, 4, 0, null, d);
  assert.equal(d[3], 1);
  assert.equal(d[2], -1);
  assert.equal(d[0], -1);
});

test('field: a set piece closes the walk', () => {
  const { lv } = make(['..b..']);
  const d = field();
  sites_field(lv, 0, 0, null, d);
  assert.equal(d[1], 1);
  assert.equal(d[3], -1);
});

// -- sites_walkable ----------------------------------------------------------------------------------------

test('walkable: a site stands only where the pawn comes to it; a grove behind a wall of rock is dropped, the rest of the place keeps its sites', () => {
  const rows = grass(20, 20);
  for (let y = 0; y < 20; y++) rows[y] = rows[y].slice(0, 9) + '#' + rows[y].slice(10);   // a wall across the middle
  const { lv, cw } = make(rows, [[FAM_ROCKS, 3, 6], [FAM_ROCKS, 4, 12], [FAM_ROCKS, 14, 6], [FAM_ROCKS, 15, 12]], [[2, 2]]);
  sites_walkable(cw, lv);
  const kept = list(cw.sites);
  assert.ok(kept.every((s) => s[1] < 9), 'only the west side is reached from the start');
  assert.ok(kept.some((s) => s[0] === SITE_OUTCROP));
});

test('walkable: a site needs a front spot and a side spot three to five tiles off on reached ground', () => {
  const wide = make(grass(6, 6), [[FAM_ROCKS, 2, 2]], [[2, 2]]);
  sites_walkable(wide.cw, wide.lv);
  assert.equal(wide.cw.sites.count, 1, 'in 6 x 6 there is room below (5) and to the east (5)');
  const narrow = make(grass(4, 8), [[FAM_ROCKS, 1, 1]], [[1, 1]]);
  sites_walkable(narrow.cw, narrow.lv);
  assert.equal(narrow.cw.sites.count, 0, 'in a place 4 wide neither side has a tile 3 to 5 off');
});

test('walkable: a place with one site that can be kept keeps that one', () => {
  const { lv, cw } = make(grass(20, 20), [[FAM_ROCKS, 10, 8]], [[10, 8]]);
  sites_walkable(cw, lv);
  assert.ok(cw.sites.count >= 1);
  assert.equal(cw.sites.kind[0] === SITE_OUTCROP || cw.sites.kind[0] === SITE_LAND, true);
});

test('walkable: the kept sites are all walkable from each other, and a second call gives the same list', () => {
  const rows = grass(24, 24);
  const { lv, cw } = make(rows, [[FAM_ROCKS, 4, 4], [FAM_SWEEPS, 18, 6], [FAM_TREES, 8, 16], [FAM_TREES, 9, 17, 1], [FAM_REEDS, 15, 15]], [[12, 12]]);
  sites_walkable(cw, lv);
  const first = list(cw.sites);
  assert.ok(first.length >= 3);
  const d = field();
  for (const a of first) {
    sites_field(lv, a[1], a[2], null, d);
    for (const b of first) {
      const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => d[(b[2] + dy) * 24 + b[1] + dx] >= 0);
      assert.ok(near, 'site ' + a + ' to ' + b);
    }
  }
  sites_walkable(cw, lv);
  assert.deepEqual(list(cw.sites), first);
});

test('walkable: a spare land site must walk to three fifths of the place (the field walks no step tiles; the reach walks over them)', () => {
  const { lv, cw } = make(grass(24, 24), [], [[12, 14]]);
  for (let x = 0; x < 24; x++) lv.grid.tiles[8 * 24 + x] = T_STEP;   // a row of steps: the ground north is reached, but a Loika walks no steps
  sites_walkable(cw, lv);
  const kept = list(cw.sites);
  assert.ok(kept.every((s) => s[2] > 8), 'north holds 8 of 24 rows: under three fifths, so none');
  assert.ok(kept.length > 0, 'south holds 15 of 24 rows: 62 per cent, so it keeps its sites');
});

test('walkable: the reference\'s own place (seed 1, cell 29, baked g7-45-41) keeps 58 sites, each on ground a Loika reaches, all walkable from each other', () => {
  const place = place_new();
  const viewed = place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place);
  assert.equal(viewed, PLACE_VIEW_OK);
  const made = creatures_load(place, TILES.set, manifest_record(json('../../baked/creatures.json')));
  assert.equal(made.err, CREATURES_OK);
  const lv = level_make(place, WALK.blocked);
  lv.cw = made.cw;
  sites_walkable(lv.cw, lv);
  assert.equal(lv.cw.sites.count, 58);
  const reached = new Uint8Array(PLACE_MAX_W * PLACE_MAX_H);
  sites_reach(lv.cw, lv, reached);
  const kinds = new Set(list(lv.cw.sites).map((s) => s[0]));
  assert.ok(kinds.has(SITE_REED) && kinds.size >= 3, 'a mix of kinds');
  const d = field();
  for (let s = 0; s < lv.cw.sites.count; s++) {
    const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const x = lv.cw.sites.x[s] + dx;
      const y = lv.cw.sites.y[s] + dy;
      return x >= 0 && y >= 0 && x < lv.grid.width && y < lv.grid.height && reached[y * lv.grid.width + x];
    });
    assert.ok(near, 'site ' + s);
  }
  for (let a = 0; a < lv.cw.sites.count; a++) {
    sites_field(lv, lv.cw.sites.x[a], lv.cw.sites.y[a], null, d);
    for (let b = 0; b < lv.cw.sites.count; b++) {
      const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const x = lv.cw.sites.x[b] + dx;
        const y = lv.cw.sites.y[b] + dy;
        return x >= 0 && y >= 0 && x < lv.grid.width && y < lv.grid.height && d[y * lv.grid.width + x] >= 0;
      });
      assert.ok(near, 'site ' + a + ' to ' + b);
    }
  }
});
