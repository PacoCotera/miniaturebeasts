import test from 'node:test';
import assert from 'node:assert/strict';
import { rules_read } from '../../tools/land/rules-read.mjs';
import { terrainLayers, EMPTY, FILL_CODE, ALT_CODE, KIND_STRIDE } from './dualgrid.mjs';
import { cliff_at, cliff_info, rim_steps, gullies, apply_open_edges, cliff_pieces, cliff_decals } from './cliff.mjs';
import { RIM_UP, RIM_DOWN, RIM_LEFT, RIM_RIGHT } from './cliff.mjs';
import { land_of } from './relief.mjs';

const rules = rules_read();
const W = 14, H = 14, GRASS = rules.grass, CLIFF = rules.cliffV;

// Grass with one raised block: x 4..8, y 2..4 (its lip row is y 4, a south run of five cells).
function window_ir(extra) {
  const terrain = new Uint8Array(W * H).fill(GRASS);
  for (let y = 2; y <= 4; y++) for (let x = 4; x <= 8; x++) terrain[y * W + x] = CLIFF;
  return { id: 'g7-1-1', w: W, h: H, terrain, ...extra };
}

test('cliff_at reads the level terrain, clamped at its edge', () => {
  const ir = window_ir();
  assert.equal(cliff_at(ir, CLIFF, 5, 3), true);
  assert.equal(cliff_at(ir, CLIFF, 5, 5), false);
  assert.equal(cliff_at(ir, CLIFF, -9, -9), false);
});

test('cliff_info: the ring, the face and the cells a way up U flanks block; the top and the foot walk', () => {
  const info = cliff_info(window_ir(), rules);
  const at = (x, y) => y * W + x;
  assert.equal(info.ring[at(6, 2)], 1);
  assert.equal(info.ring[at(6, 3)], 0);
  assert.equal(info.block[at(6, 2)], 1);   // the lip row blocks (here also ring)
  assert.equal(info.block[at(6, 6)], 1);   // the face
  assert.equal(info.block[at(6, 3)], 0);   // the top walks
  assert.equal(info.block[at(6, 8)], 0);   // the foot row walks
  const u = cliff_info(window_ir({ wayups: [{ x: 6, y: 6, w: 1, h: 1, u: 1 }] }), rules);
  assert.equal(u.wayup[at(6, 6)], 1);
  assert.equal(u.block[at(5, 4)], 1);   // the column beside it blocks on the rows L - 2, L - 1 and L + 2
  assert.equal(u.block[at(7, 8)], 1);
  const none = cliff_info(window_ir(), { ...rules, cliffV: -1 });
  assert.equal(none.block.every((v) => v === 0) && none.ring.every((v) => v === 0), true);
});

test('rim steps: each side of a lone raised cell refuses the step across it, both ways', () => {
  const terrain = new Uint8Array(W * H).fill(GRASS);
  terrain[5 * W + 5] = CLIFF;
  const ir = { id: 'p', w: W, h: H, terrain };
  const out = rim_steps(ir, cliff_info(ir, rules));
  assert.equal(out[5 * W + 5], RIM_UP | RIM_DOWN | RIM_LEFT | RIM_RIGHT);
  assert.equal(out[4 * W + 5], RIM_DOWN);   // the cell above may not step down
  assert.equal(out[6 * W + 5], RIM_UP);
  assert.equal(out[5 * W + 4], RIM_RIGHT);
  assert.equal(out[5 * W + 6], RIM_LEFT);
  assert.equal(out[0], 0);
});

test('rim steps: a way up\'s cells are no rim', () => {
  const terrain = new Uint8Array(W * H).fill(GRASS);
  terrain[5 * W + 5] = CLIFF;
  const ir = { id: 'p', w: W, h: H, terrain, wayups: [{ x: 5, y: 6, w: 1, h: 1 }] };
  const out = rim_steps(ir, cliff_info(ir, rules));
  assert.equal(out[5 * W + 5] & RIM_DOWN, 0);
  assert.equal(out[6 * W + 5], 0);
  assert.equal(out[5 * W + 5] & RIM_UP, RIM_UP);
});

test('a gully: a column of cliff, one low row, cliff again', () => {
  const terrain = new Uint8Array(W * H).fill(GRASS);
  for (const y of [2, 4]) terrain[y * W + 3] = CLIFF;
  const g = gullies({ id: 'p', w: W, h: H, terrain }, rules);
  assert.equal(g.n, 1);
  assert.deepEqual([g.xy[0], g.xy[1]], [3, 3]);
  assert.equal(gullies(window_ir(), rules).n, 0);
  assert.equal(gullies(window_ir(), { ...rules, cliffV: -1 }).n, 0);
});

test('a south face has both caps, three plain columns between, and a shade under each', () => {
  const ir = window_ir(), A = land_of(ir, CLIFF, rules.P, false), K = rules.pk;
  const items = cliff_pieces(ir, A, rules);
  const faces = items.filter((p) => p.cls === 0), shades = items.filter((p) => p.cls === -1);
  assert.equal(faces.length, 5);
  assert.equal(shades.length, 5);
  const row = faces.slice().sort((a, b) => a.x - b.x);
  assert.equal(row[0].kind, K.capW);
  assert.equal(row[4].kind, K.capE);
  for (const f of row.slice(1, 4)) assert.equal(K.face.includes(f.kind), true);
  assert.equal(shades.filter((p) => p.kind === K.shadowW).length, 1);
  assert.equal(shades.filter((p) => p.kind === K.shadowE).length, 1);
  assert.equal(shades.filter((p) => p.kind === K.shadow).length, 3);
  assert.equal(row[0].y, (4 + 1) * 48);   // the face's top is the row under the lip
  assert.equal(shades[0].y, (4 + 4) * 48);
  assert.equal(row.every((p) => p.line === 7), true);
});

test('the same world cell picks the same face column in any place', () => {
  const a = window_ir({ origin: { x: 100, y: 200 }, seed: 5 }), b = window_ir({ origin: { x: 100, y: 200 }, seed: 5 });
  assert.deepEqual(cliff_pieces(a, land_of(a, CLIFF, rules.P, false), rules), cliff_pieces(b, land_of(b, CLIFF, rules.P, false), rules));
});

test('a way up cuts the face: its cell has no piece and the cut is no run end; a U adds its canvas', () => {
  const ir = window_ir({ wayups: [{ x: 6, y: 4, w: 1, h: 1, u: 1 }] }), K = rules.pk;
  const items = cliff_pieces(ir, land_of(ir, CLIFF, rules.P, false), rules);
  const faces = items.filter((p) => p.cls === 0).sort((a, b) => a.x - b.x);
  assert.equal(faces.length, 4);
  assert.equal(faces.filter((p) => p.kind === K.capW || p.kind === K.capE).length, 2);
  assert.equal(items.filter((p) => p.kind === K.wayU).length, 1);
  assert.equal(items.find((p) => p.kind === K.wayU).cls, 4);
});

test('decals come in draw order: by foot line, class, x; the ones outside the picture go', () => {
  const ir = window_ir(), A = land_of(ir, CLIFF, rules.P, false);
  const d = cliff_decals(ir, A, rules);
  assert.equal(d.length, 10);
  const K = rules.pk;   // one foot line: the five shades first (class -1, west to east), then the five faces
  assert.deepEqual(d.slice(0, 5).map((p) => p.kind), [K.shadowW, K.shadow, K.shadow, K.shadow, K.shadowE]);
  assert.equal(d[5].kind, K.capW);
  assert.equal(d[9].kind, K.capE);
  assert.deepEqual(d.map((p) => p.x).slice(0, 5), [4, 5, 6, 7, 8].map((x) => x * 48));
  const high = window_ir({ w: 14, h: 6 });
  assert.equal(cliff_decals(high, land_of(high, CLIFF, rules.P, false), rules).length < 10, true);   // the shade at row 8 is off a six-row place
});

// A 6 x 6 window of scrub (edges have variants) among grass.
function scrub_dg(ir) {
  return terrainLayers({ id: ir.id, w: ir.w, h: ir.h, terrain: ir.terrain, origin: ir.origin, tone: ir.tone, top: ir.top }, rules);
}

test('variants: an edge tile of a layer with a variant list takes a variant row or keeps its code', () => {
  const SCRUB = 10, terrain = new Uint8Array(12 * 12).fill(GRASS);
  for (let y = 3; y < 9; y++) for (let x = 3; x < 9; x++) terrain[y * 12 + x] = SCRUB;
  const ir = { id: 'v', w: 12, h: 12, terrain }, dg = scrub_dg(ir), before = Array.from(dg.layers.find((l) => l.terrain === SCRUB).tiles);
  assert.equal(dg.errors, 0);
  apply_open_edges(dg, ir, rules);
  const after = dg.layers.find((l) => l.terrain === SCRUB).tiles, rows = [30, 31, 32];
  let alt = 0;
  for (let i = 0; i < after.length; i++) {
    if (after[i] === before[i]) continue;
    alt++;
    assert.equal(after[i] >= ALT_CODE && after[i] < FILL_CODE, true);
    assert.equal(rows.includes((after[i] - ALT_CODE) >> 4), true);
    assert.equal((after[i] - ALT_CODE) & 15, before[i] % KIND_STRIDE);   // the corner mask stays
  }
  assert.equal(alt > 0, true);
});

test('the raised top has no tone patch on a tile of four cliff cells', () => {
  const ir = window_ir({ tone: new Uint8Array(W * H) });
  for (let x = 5; x <= 7; x++) ir.tone[3 * W + x] = 1;   // the tone of a tile must lie wholly on one ground: only the top's inner row carries it here
  const dg = scrub_dg(ir);
  assert.equal(dg.errors, 0);
  const tone = dg.layers[dg.layers.length - 1], w1 = W + 1;
  assert.equal(tone.tiles[3 * w1 + 5] !== EMPTY, true);   // all four cells of dual tile (5, 3) are cliff
  assert.equal(Array.from(tone.tiles).filter((c) => c !== EMPTY).length > 0, true);
  apply_open_edges(dg, ir, rules);
  assert.equal(tone.tiles[3 * w1 + 5], EMPTY);
  assert.equal(Array.from(tone.tiles).every((c) => c === EMPTY), true);
});

test('a tone corner on a tile that is not wholly one ground is a fault', () => {
  const ir = window_ir({ tone: new Uint8Array(W * H) });
  ir.tone[2 * W + 4] = 1;   // the cliff's corner cell: its tiles take grass and cliff corners
  const dg = scrub_dg(ir);
  assert.equal(dg.errors, 1);
  assert.equal(dg.code, 4);
});

test('the litter top: a raised fill over litter ground draws the litter family in a layer before the tone layer', () => {
  const LIT = rules.litterV, r2 = { ...rules, litter: { on: 1, over: 50, fill: 51 } };
  const top = new Uint8Array(W * H);
  for (let y = 2; y <= 4; y++) for (let x = 4; x <= 8; x++) top[y * W + x] = LIT;
  const ir = window_ir({ top });
  const dg = scrub_dg(ir), n = dg.layers.length;
  apply_open_edges(dg, ir, r2);
  assert.equal(dg.layers.length, n + 1);
  const lit = dg.layers[dg.layers.findIndex((l) => l.tone) - 1];   // the litter top's layer comes last before the tone layer
  assert.equal(lit.terrain, LIT);
  assert.equal(dg.layers.filter((l) => l.terrain === LIT).length, 2);   // the ground layer of the litter under the cliff, and the top's
  const fill = lit.tiles[3 * (W + 1) + 5];   // a tile of four raised cells, all litter: the litter fill, one of three
  assert.equal(fill >= ALT_CODE + 16 * 51 + 1 && fill <= ALT_CODE + 16 * 51 + 3, true);
  const none = scrub_dg(window_ir({ top: new Uint8Array(W * H) }));
  apply_open_edges(none, window_ir({ top: new Uint8Array(W * H) }), r2);
  assert.equal(none.layers.some((l) => l.terrain === LIT), false);
  const off = scrub_dg(ir);
  apply_open_edges(off, ir, rules);
  assert.equal(off.layers.filter((l) => l.terrain === LIT).length, 1);   // the 48 seeds' set has no litter top: only the ground layer
});
