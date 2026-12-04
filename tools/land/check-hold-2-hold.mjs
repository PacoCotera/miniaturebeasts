// The hold part of the hold-2 checker (rewrite-land-hold-2-3): land_hold (src/land/hold.mjs) against the reference's holdOf
// (gen7/hold.mjs:87), every key of the record whole and its lists in order, for the cells the checker picked and, to meet the soft
// ground, a few cells of wade crossings (water) and scree edges. A cell is held at the kind versions 3 and 1, each time twice:
//   - on the reference's own input: the record irOf (place.mjs:1210) hands
//     holdOf, tapped by a line at the head of holdOf (check-hold-2-taps.mjs):
//     the reference's terrain, props, reed banks and way ups laid in (the
//     plans, content and landmarks are the port's, which hold-1 proved);
//   - on the port's own input: its land cell, its decor's props and reed banks, all the way.
import { land_hold } from '../../src/land/hold.mjs';
import { land_cell } from '../../src/land/cell.mjs';
import { decor_props_in, decor_reeds_in } from '../../src/land/decor.mjs';
import { props_list, banks_list } from '../../src/land/decor-out.mjs';
import { FAM_WORDS } from '../../src/land/decor-k.mjs';
import { MW, MH, ATLAS } from '../../src/land/realm-k.mjs';
import { PROP_CAP, REED_CAP } from '../../src/land/hold-k.mjs';
import { diff_record } from './ref.mjs';
import { fail, sampler } from './check-terrain-1-util.mjs';
import { port_hold_record } from './check-hold-2-rec.mjs';

const VERSIONS = [3, 1];
const EXTRA = 40;
const WAYS_CAP = 16;

function rect_list(cap) {
  return { n: 0, x: new Int32Array(cap), y: new Int32Array(cap), w: new Int32Array(cap), h: new Int32Array(cap) };
}

function input_new() {
  return { X: 0, Y: 0, v: 0, x0: 0, y0: 0, w: 0, h: 0, terrain: null, way: rect_list(WAYS_CAP), props: props_list(PROP_CAP),
    reeds: rect_list(REED_CAP), banks: banks_list(REED_CAP) };
}

// The reference's record irOf gave holdOf for the cell, by the tap.
function tap_input(ref, seed, slot_x, slot_y) {
  let got = null;
  globalThis.LAND_TAP = (name, input) => {
    if (name === 'holdOf') got = input;
  };
  ref.place.cellIR(seed, slot_x, slot_y, 3);
  globalThis.LAND_TAP = undefined;
  return got;
}

function rects_in(lists, list) {
  lists.n = list.length;
  list.forEach((rect, i) => {
    lists.x[i] = rect.x;
    lists.y[i] = rect.y;
    lists.w[i] = rect.w;
    lists.h[i] = rect.h;
  });
}

// The input from the reference's record: its terrain, props (their words as codes), reed banks and way ups.
function ref_input(env, input, tapped) {
  input.X = tapped.X;
  input.Y = tapped.Y;
  input.v = tapped.v;
  input.x0 = tapped.x0;
  input.y0 = tapped.y0;
  input.w = tapped.w;
  input.h = tapped.h;
  input.terrain = tapped.terrain;
  rects_in(input.way, tapped.wayups);
  rects_in(input.reeds, tapped.reedbanks);
  input.props.n = tapped.props.length;
  tapped.props.forEach((prop, i) => {
    input.props.kind[i] = env.R.words.indexOf(prop.kind);
    input.props.x[i] = prop.tx;
    input.props.y[i] = prop.ty;
    input.props.fam[i] = FAM_WORDS.indexOf(prop.fam);
  });
}

// The input from the port: the cell's terrain (copied: the record is valid until the next land_cell), its way ups in the area's own
// tiles, and the decor's props and reed banks of the window.
function port_input(env, input, slot_x, slot_y, version) {
  const cell = land_cell(env.C, slot_x, slot_y);
  input.X = slot_x;
  input.Y = slot_y;
  input.v = version;
  input.x0 = cell.x0;
  input.y0 = cell.y0;
  input.w = cell.w;
  input.h = cell.h;
  input.terrain = cell.terrain.slice();
  input.way.n = cell.wayups.n;
  for (let i = 0; i < cell.wayups.n; i++) {
    input.way.x[i] = cell.wayups.x[i] - cell.x0;
    input.way.y[i] = cell.wayups.y[i] - cell.y0;
    input.way.w[i] = cell.wayups.w[i];
    input.way.h[i] = cell.wayups.h[i];
  }
  decor_props_in(env.D, cell.x0 - 2, cell.y0, cell.x0 + cell.w + 1, cell.y0 + cell.h + 2, input.props);
  decor_reeds_in(env.D, cell.x0, cell.y0, cell.x0 + cell.w, cell.y0 + cell.h, input.banks);
  const SS = env.D.R.re.stretch;
  input.reeds.n = input.banks.n;
  for (let i = 0; i < input.banks.n; i++) {
    input.reeds.x[i] = SS * input.banks.bx[i] - cell.x0;
    input.reeds.y[i] = SS * input.banks.by[i] - cell.y0;
    input.reeds.w[i] = 3;
    input.reeds.h[i] = 3;
  }
}

function hold_diff(env, ref, want, what) {
  if (env.S.over > 0) return fail(`hold of ${what}: a list was full`, env.S.over);
  const difference = diff_record(want, port_hold_record(env, ref));
  return difference ? fail(`hold of ${what}: ${difference.key}`, difference.index) : null;
}

function cell_diff(env, ref, seed, slot_x, slot_y, input) {
  const tapped = tap_input(ref, seed, slot_x, slot_y);
  for (const version of VERSIONS) {
    tapped.v = version;
    const want = ref.hold.holdOf(tapped);
    ref_input(env, input, tapped);
    land_hold(input, env.S);
    const x = hold_diff(env, ref, want, `${slot_x},${slot_y} version ${version} on the reference's input`);
    if (x) return x;
    port_input(env, input, slot_x, slot_y, version);
    land_hold(input, env.S);
    const y = hold_diff(env, ref, want, `${slot_x},${slot_y} version ${version} on the port's input`);
    if (y) return y;
  }
  return null;
}

// The cells of the wade crossings (water) and of both sides of the scree edges of the 25 regions, EXTRA of them by a seeded pick.
function soft_cells(ref, seed, taken) {
  const found = [];
  const regions = ref.region.realm7(seed).regions;
  for (let region_index = 0; region_index < ATLAS * ATLAS; region_index++) {
    const region = regions[region_index];
    const soft = ref.world.softGround(region, seed);
    const at = (cell) => [region.slot[0] * MW + (cell % MW), region.slot[1] * MH + ((cell / MW) | 0)];
    for (let cell = 0; cell < MW * MH; cell++) if (soft.wade[cell] === 1) found.push(at(cell));
    for (let edge = 0; edge < 2 * MW * MH; edge++) {
      if (soft.scree[edge] !== 1) continue;
      const from_cell = edge >> 1;
      found.push(at(from_cell), at(edge % 2 === 0 ? from_cell + 1 : from_cell + MW));
    }
  }
  const fresh = found.filter(([slot_x, slot_y]) => !taken.some(([x, y]) => x === slot_x && y === slot_y));
  const pick = sampler(seed * 17 + 3);
  const out = [];
  for (let i = 0; i < EXTRA && fresh.length > 0; i++) out.push(fresh.splice(pick(fresh.length), 1)[0]);
  return out;
}

export function check_hold(env, ref, seed, cells) {
  const input = input_new();
  for (const [slot_x, slot_y] of [...cells, ...soft_cells(ref, seed, cells)]) {
    const difference = cell_diff(env, ref, seed, slot_x, slot_y, input);
    if (difference) return difference;
  }
  env.notes.push(`hold: seed ${seed} ${cells.length} cells and the soft ground's`);
  return null;
}
