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
function tap_input(ref, seed, X, Y) {
  let got = null;
  globalThis.LAND_TAP = (name, a) => {
    if (name === 'holdOf') got = a;
  };
  ref.place.cellIR(seed, X, Y, 3);
  globalThis.LAND_TAP = undefined;
  return got;
}

function rects_in(L, list) {
  L.n = list.length;
  list.forEach((r, i) => {
    L.x[i] = r.x;
    L.y[i] = r.y;
    L.w[i] = r.w;
    L.h[i] = r.h;
  });
}

// The input from the reference's record: its terrain, props (their words as codes), reed banks and way ups.
function ref_input(E, I, a) {
  I.X = a.X;
  I.Y = a.Y;
  I.v = a.v;
  I.x0 = a.x0;
  I.y0 = a.y0;
  I.w = a.w;
  I.h = a.h;
  I.terrain = a.terrain;
  rects_in(I.way, a.wayups);
  rects_in(I.reeds, a.reedbanks);
  I.props.n = a.props.length;
  a.props.forEach((p, i) => {
    I.props.kind[i] = E.R.words.indexOf(p.kind);
    I.props.x[i] = p.tx;
    I.props.y[i] = p.ty;
    I.props.fam[i] = FAM_WORDS.indexOf(p.fam);
  });
}

// The input from the port: the cell's terrain (copied: the record is valid until the next land_cell), its way ups in the area's own
// tiles, and the decor's props and reed banks of the window.
function port_input(E, I, X, Y, v) {
  const c = land_cell(E.C, X, Y);
  I.X = X;
  I.Y = Y;
  I.v = v;
  I.x0 = c.x0;
  I.y0 = c.y0;
  I.w = c.w;
  I.h = c.h;
  I.terrain = c.terrain.slice();
  I.way.n = c.wayups.n;
  for (let i = 0; i < c.wayups.n; i++) {
    I.way.x[i] = c.wayups.x[i] - c.x0;
    I.way.y[i] = c.wayups.y[i] - c.y0;
    I.way.w[i] = c.wayups.w[i];
    I.way.h[i] = c.wayups.h[i];
  }
  decor_props_in(E.D, c.x0 - 2, c.y0, c.x0 + c.w + 1, c.y0 + c.h + 2, I.props);
  decor_reeds_in(E.D, c.x0, c.y0, c.x0 + c.w, c.y0 + c.h, I.banks);
  const SS = E.D.R.re.stretch;
  I.reeds.n = I.banks.n;
  for (let i = 0; i < I.banks.n; i++) {
    I.reeds.x[i] = SS * I.banks.bx[i] - c.x0;
    I.reeds.y[i] = SS * I.banks.by[i] - c.y0;
    I.reeds.w[i] = 3;
    I.reeds.h[i] = 3;
  }
}

function hold_diff(E, ref, want, what) {
  if (E.S.over > 0) return fail(`hold of ${what}: a list was full`, E.S.over);
  const d = diff_record(want, port_hold_record(E, ref));
  return d ? fail(`hold of ${what}: ${d.key}`, d.index) : null;
}

function cell_diff(E, ref, seed, X, Y, I) {
  const a = tap_input(ref, seed, X, Y);
  for (const v of VERSIONS) {
    a.v = v;
    const want = ref.hold.holdOf(a);
    ref_input(E, I, a);
    land_hold(I, E.S);
    const x = hold_diff(E, ref, want, `${X},${Y} version ${v} on the reference's input`);
    if (x) return x;
    port_input(E, I, X, Y, v);
    land_hold(I, E.S);
    const y = hold_diff(E, ref, want, `${X},${Y} version ${v} on the port's input`);
    if (y) return y;
  }
  return null;
}

// The cells of the wade crossings (water) and of both sides of the scree edges of the 25 regions, EXTRA of them by a seeded pick.
function soft_cells(ref, seed, taken) {
  const found = [];
  const regions = ref.region.realm7(seed).regions;
  for (let r = 0; r < ATLAS * ATLAS; r++) {
    const G = regions[r];
    const soft = ref.world.softGround(G, seed);
    const at = (c) => [G.slot[0] * MW + (c % MW), G.slot[1] * MH + ((c / MW) | 0)];
    for (let c = 0; c < MW * MH; c++) if (soft.wade[c] === 1) found.push(at(c));
    for (let e = 0; e < 2 * MW * MH; e++) {
      if (soft.scree[e] !== 1) continue;
      const a = e >> 1;
      found.push(at(a), at(e % 2 === 0 ? a + 1 : a + MW));
    }
  }
  const fresh = found.filter(([X, Y]) => !taken.some(([x, y]) => x === X && y === Y));
  const pick = sampler(seed * 17 + 3);
  const out = [];
  for (let i = 0; i < EXTRA && fresh.length > 0; i++) out.push(fresh.splice(pick(fresh.length), 1)[0]);
  return out;
}

export function check_hold(E, ref, seed, cells) {
  const I = input_new();
  for (const [X, Y] of [...cells, ...soft_cells(ref, seed, cells)]) {
    const d = cell_diff(E, ref, seed, X, Y, I);
    if (d) return d;
  }
  E.notes.push(`hold: seed ${seed} ${cells.length} cells and the soft ground's`);
  return null;
}
