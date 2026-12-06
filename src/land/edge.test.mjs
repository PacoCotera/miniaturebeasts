import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cell_cheb, cell_dist, step_cell, edge_index, passable_in, can_step_in, flood_from, edge_work_new, soft_value,
  soft_ground, bank_edges, side_kind, stair_pos,
  EDGE_CLIFF, EDGE_RAMP, SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT, BANK_NONE, BANK_ALL, BANK_SET, SK_MAPEND, SK_OPEN,
  SK_STAIR, SK_CLIFF, SK_SCREE, SK_BANK, SK_WADE, SK_WATER, L_CLIFF,
} from './edge.mjs';
import { hand_region, MW } from './region-fixture.test.mjs';

test('distances and the cell a step reaches', () => {
  assert.equal(cell_dist(0, 2 * MW + 3), 5);
  assert.equal(cell_cheb(0, 2 * MW + 3), 3);
  assert.equal(step_cell(0, SIDE_UP), -1);
  assert.equal(step_cell(0, SIDE_LEFT), -1);
  assert.equal(step_cell(0, SIDE_RIGHT), 1);
  assert.equal(step_cell(15, SIDE_RIGHT), -1);
  assert.equal(step_cell(0, SIDE_DOWN), MW);
});

test('edge indices: 2c east, 2c + 1 south, from either cell', () => {
  assert.equal(edge_index(5, SIDE_RIGHT), 10);
  assert.equal(edge_index(5, SIDE_LEFT), 8);
  assert.equal(edge_index(5, SIDE_DOWN), 11);
  assert.equal(edge_index(5 + MW, SIDE_UP), 11);
});

test('passable: water only on a ford (or a wade when sure), never a cliff cell', () => {
  const G = hand_region();
  assert.equal(passable_in(G, 12, false), false);
  assert.equal(passable_in(G, 5 * MW + 12, false), true);
  G.wade = new Uint8Array(320);
  G.wade[12] = 1;
  assert.equal(passable_in(G, 12, false), false);
  assert.equal(passable_in(G, 12, true), true);
  G.land[3] = L_CLIFF;
  assert.equal(passable_in(G, 3, true), false);
});

test('canStepIn: open and ramp edges pass, cliffs only with a sure scree or a dug bank', () => {
  const G = hand_region();
  const c = 9 * MW + 3;
  G.edge[edge_index(c, SIDE_DOWN)] = EDGE_CLIFF;
  assert.equal(can_step_in(G, c, SIDE_DOWN, 0, BANK_NONE), false);
  G.edge[edge_index(c, SIDE_DOWN)] = EDGE_RAMP;
  assert.equal(can_step_in(G, c, SIDE_DOWN, 0, BANK_NONE), true);
  G.edge[edge_index(c, SIDE_DOWN)] = EDGE_CLIFF;
  G.scree = new Uint8Array(640);
  G.scree[edge_index(c, SIDE_DOWN)] = 1;
  assert.equal(can_step_in(G, c, SIDE_DOWN, 1, BANK_NONE), true);
  assert.equal(can_step_in(G, c, SIDE_DOWN, 0, BANK_NONE), false);
  G.scree = null;
  G.bank = new Uint8Array(640);
  G.bank[edge_index(c, SIDE_DOWN)] = 1;
  assert.equal(can_step_in(G, c, SIDE_DOWN, 0, BANK_ALL), true);
  assert.equal(can_step_in(G, c, SIDE_DOWN, 0, BANK_SET), false);
  G.bank_set = new Uint8Array(640);
  G.bank_set[edge_index(c, SIDE_DOWN)] = 1;
  assert.equal(can_step_in(G, c, SIDE_DOWN, 0, BANK_SET), true);
  assert.equal(can_step_in(G, 5 * MW + 11, SIDE_RIGHT, 0, BANK_NONE), true);
  assert.equal(can_step_in(G, 11 + MW * 2, SIDE_RIGHT, 0, BANK_NONE), false);
});

test('floodFrom walks the open edges and stops at the river but for its fords', () => {
  const G = hand_region();
  const W = edge_work_new();
  assert.ok(flood_from(G, 0, W.dist, W.q) > 100);
  assert.equal(W.dist[11], 11);
  assert.equal(W.dist[5 * MW + 12], 5 + 12);
  assert.equal(W.dist[5 * MW + 13], 5 + 13);
  assert.equal(W.dist[12], -1);
});

test('softValue: a shortcut of six steps or more, or a pocket cut off from the walkable part', () => {
  const G = hand_region();
  const W = edge_work_new();
  G.comp.fill(1);
  assert.equal(soft_value(G, 0, MW, W), 0);
  assert.equal(W.kind, 1);
  assert.equal(soft_value(G, 5 * MW + 3, 5 * MW + 13, W), 1);
  assert.equal(W.v, 10);
  G.island[0] = 1;
  assert.equal(soft_value(G, 0, 1, W), 0);
});

test('soft ground: wades only in water between dry cells, scree on rock cliffs, counts capped; bankEdges is empty for generator 7', () => {
  const G = hand_region();
  G.comp.fill(1);
  for (let c = 0; c < 320; c++) {
    if (((c / MW) | 0) === 9 && c % MW < 12) G.edge[2 * c + 1] = EDGE_CLIFF;
    if (c % MW === 11) G.land[c] = 2;
  }
  const W = edge_work_new();
  const wade = new Uint8Array(320);
  const scree = new Uint8Array(640);
  soft_ground(G, 5, 0, W, wade, scree);
  assert.ok(wade.reduce((a, b) => a + b, 0) <= 2);
  assert.ok(scree.reduce((a, b) => a + b, 0) <= 2);
  const again = new Uint8Array(640);
  soft_ground(G, 5, 0, W, new Uint8Array(320), again);
  assert.deepEqual(again, scree);
  const bank = new Uint8Array(640).fill(1);
  bank_edges(G, 5, W, bank);
  assert.equal(bank.reduce((a, b) => a + b, 0), 0);
  G.gen = 6;
  bank_edges(G, 5, W, bank);
  assert.ok(bank.reduce((a, b) => a + b, 0) <= 5);
});

test('sideKind names what a side is: the map end, open, stair, cliff, scree, bank, wade or water', () => {
  const G = hand_region();
  const c = 9 * MW + 3;
  assert.equal(side_kind(G, 0, SIDE_UP), SK_MAPEND);
  assert.equal(side_kind(G, c, SIDE_RIGHT), SK_OPEN);
  G.edge[edge_index(c, SIDE_DOWN)] = EDGE_RAMP;
  assert.equal(side_kind(G, c, SIDE_DOWN), SK_STAIR);
  G.edge[edge_index(c, SIDE_DOWN)] = EDGE_CLIFF;
  assert.equal(side_kind(G, c, SIDE_DOWN), SK_CLIFF);
  G.scree = new Uint8Array(640);
  G.scree[edge_index(c, SIDE_DOWN)] = 1;
  assert.equal(side_kind(G, c, SIDE_DOWN), SK_SCREE);
  G.scree = null;
  G.bank = new Uint8Array(640);
  G.bank[edge_index(c, SIDE_DOWN)] = 1;
  assert.equal(side_kind(G, c, SIDE_DOWN), SK_BANK);
  assert.equal(side_kind(G, 2 * MW + 11, SIDE_RIGHT), SK_WATER);
  G.wade = new Uint8Array(320);
  G.wade[2 * MW + 12] = 1;
  assert.equal(side_kind(G, 2 * MW + 11, SIDE_RIGHT), SK_WADE);
});

test('stairPos: the middle of the side, four either way', () => {
  for (let i = 0; i < 40; i++) {
    const p = stair_pos(9, i, 28);
    assert.ok(p >= 9 && p <= 17);
    assert.equal(p, stair_pos(9, i, 28));
  }
});
