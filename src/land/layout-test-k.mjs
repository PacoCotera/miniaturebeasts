// The layout tests' fixtures: a small hand-made world (a 26 x 30 baked place of grass, a tile set of three sprites, three terrains). A
// table of test data: it has no test of its own.
import { land_layout_rules } from './layout.mjs';

export const SPRITES = [
  { kind: 'bush', footprint: [0, 0], canopy: -1, anchor48: [24, 40], w48: 48, h48: 48 },
  { kind: 'tree-oak', footprint: [0, 0], canopy: 1, anchor48: [24, 40], w48: 48, h48: 48 },
  { kind: 'tall-grass', footprint: [], canopy: -1, anchor48: [24, 40], w48: 48, h48: 48 },
];
export const TERRAINS = [{ value: 0, id: 'grass', T: 'GRASS' }, { value: 1, id: 'water', T: 'WATER' }, { value: 2, id: 'cliff', T: 'CLIFF' }];
export const RULES = land_layout_rules(SPRITES, TERRAINS);
export const PW = 26;

export function mk_place(over = {}) {
  return { id: 'g7-1-1', w: PW, h: 30, terrain: new Uint8Array(PW * 30), blockMask: new Uint8Array(98), rimSteps: new Uint8Array(PW * 30), props: [], canopy: [], decals: [], ...over };
}

export function mk_ir(over = {}) {
  return { origin: { x: 0, y: 0 }, seed: 1, names: ['meadow'], openings: [{ side: 'N', from: 10, to: 15 }], spawns: [], finds: [], landmarks: [], ground: null,
    soft: { wade: [], scree: [] }, pieces: [], shelter: [], strikes: [], signs: [], traces: [], stamps: [], ...over };
}

export function mk_o(over = {}) {
  return { key: '5', cell: 5, land: 0, spawns: [], gate: -1, deep: -1, seed: 1, shut: 0, ...over };
}

// the baked place's tile of the cell's (x, y)
export const at = (x, y) => (y + 1) * PW + x + 1;
// a prop standing on the cell's tile (x, y)
export const prop = (kind, x, y) => ({ kind: SPRITES.findIndex((s) => s.kind === kind), x: (x + 1) * 48 + 10, y: (y + 1) * 48 + 10 });
// a find the IR holds, on the cell's tile (x, y)
export const find = (x, y, what) => ({ x: x + 1, y: y + 1, kinds: [what], chance: 1, what });
