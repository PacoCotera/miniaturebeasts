// The shared fixture of the IR's tests: the port's own environment for seed 1 (made once for the tests of a file: about a second), the IR
// record of it, and a land cell and a sea cell of the home region to make the IR of.
import { env_hold_2 } from '../../tools/land/check-hold-2-env.mjs';
import { env_seed, json } from '../../tools/land/check-hold-1-env.mjs';
import { land_sea_new, land_is_sea_cell } from './sea.mjs';
import { land_ir_new, land_ir } from './ir.mjs';
import { MW, MH } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';

const HOME_X = 2 * MW;
const HOME_Y = 2 * MH;
let made = null;

function find_cells(E) {
  const sea = land_sea_new();
  const cells = { land: null, sea: null, water: null };
  const G = E.C.W.regions[12];
  for (let c = 0; c < MW * MH; c++) {
    const X = HOME_X + (c % MW);
    const Y = HOME_Y + Math.floor(c / MW);
    const isSea = land_is_sea_cell(E.C, sea, X, Y) === 1;
    const isLand = G.land[c] !== L_WATER && G.island[c] === 0;
    if (isSea && cells.sea === null) cells.sea = [X, Y];
    if (!isSea && isLand && cells.land === null) cells.land = [X, Y];
    if (!isSea && !isLand && cells.water === null) cells.water = [X, Y];
  }
  return cells;
}

// The environment of seed 1 with the IR record E.O, and a land cell, a sea cell and a water cell that is no sea of the home region in
// E.land, E.sea and E.water (null when the seed has none).
export function env() {
  if (made !== null) return made;
  const E = env_hold_2();
  env_seed(E, 1);
  E.O = land_ir_new(E.D, E.S, land_sea_new(), { decor: E.R, tone: json('map-rules.json').tone, terrains: json('terrain.json') });
  const cells = find_cells(E);
  E.land = cells.land;
  E.sea = cells.sea;
  E.water = cells.water;
  made = E;
  return E;
}

// The IR of the cell (X, Y) at kind version 3, into E.O, which it answers.
export function made_ir(X, Y) {
  const E = env();
  return land_ir(E.C, X, Y, 3, E.O);
}
