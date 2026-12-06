// The shared fixture of the hold's tests: the port's own environment for seed 1 (made once for the tests of a file: about a second),
// and the hold of a cell on the port's own input (its land cell, the decor's props and reed banks of the window).
import { land_cell } from './cell.mjs';
import { decor_props_in, decor_reeds_in } from './decor.mjs';
import { props_list, banks_list } from './decor-out.mjs';
import { land_content_new } from './content.mjs';
import { land_lifes_new } from './life.mjs';
import { land_hold_new, land_hold } from './hold.mjs';
import { PROP_CAP, REED_CAP } from './hold-k.mjs';
import { env_make, env_seed, pick_cells } from '../../tools/land/check-hold-1-env.mjs';

const WAYS_CAP = 16;
let made = null;

function rect_list(cap) {
  return { n: 0, x: new Int32Array(cap), y: new Int32Array(cap), w: new Int32Array(cap), h: new Int32Array(cap) };
}

// The environment of seed 1 with the hold's record E.S, and the cells the checkers pick for it in E.cells.
export function env() {
  if (made !== null) return made;
  const E = env_make();
  env_seed(E, 1);
  E.content = land_content_new(E.R, E.C.pl.ST);
  E.LF = land_lifes_new();
  E.S = land_hold_new(E.C, E.D, E.LM, E.LF, E.content);
  E.cells = pick_cells(E, 1);
  E.input = { X: 0, Y: 0, v: 3, x0: 0, y0: 0, w: 0, h: 0, terrain: null, way: rect_list(WAYS_CAP), props: props_list(PROP_CAP),
    reeds: rect_list(REED_CAP) };
  E.banks = banks_list(REED_CAP);
  made = E;
  return E;
}

function input_of(E, X, Y, v) {
  const I = E.input;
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
  decor_reeds_in(E.D, c.x0, c.y0, c.x0 + c.w, c.y0 + c.h, E.banks);
  const SS = E.D.R.re.stretch;
  I.reeds.n = E.banks.n;
  for (let i = 0; i < E.banks.n; i++) {
    I.reeds.x[i] = SS * E.banks.bx[i] - c.x0;
    I.reeds.y[i] = SS * E.banks.by[i] - c.y0;
    I.reeds.w[i] = 3;
    I.reeds.h[i] = 3;
  }
  return I;
}

// The hold of the cell (X, Y) at kind version v, into E.S, which it answers.
export function held(X, Y, v) {
  const E = env();
  land_hold(input_of(E, X, Y, v), E.S);
  return E.S;
}
