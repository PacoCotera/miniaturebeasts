// What the realm hands the features and the trails (gen7/region.mjs attachStairs, featureInput, roadInput, addRoads): the realm's
// stairs, the arrays of the regions' final land laid over the
// realm's cells, the two edge probes and the bridges joined to the features. All records of fixed arrays; the probes are named functions
// with their record.
import { RW, RH, NR, MW, MH, ATLAS } from './realm-k.mjs';
import { L_WATER, L_POND } from './realm-level-k.mjs';
import { num_round } from './num.mjs';
import { land_levels_new, land_levels_set, land_levels_wet } from './levels-field.mjs';
import { land_edge_rows, land_bank_rows } from './levels-probe.mjs';
import { CROSS_SOUTH, region_wc, NC } from './region-k.mjs';
import { port_offset } from './region-hash.mjs';

export const STAIRS_CAP = 1024;

export function inputs_new(rule) {
  const stairs = [];
  for (let i = 0; i < STAIRS_CAP; i++) stairs.push({ X: 0, Y: 0, port: 0 });
  return {
    rule, nstairs: 0, over: 0, stairs, L: land_levels_new(4000),
    fi: {
      RW, RH, level: new Uint8Array(NR), ford: new Uint8Array(NR), land: new Uint8Array(NR), stair: new Uint8Array(NR),
      walk: new Uint8Array(NR), comp: new Uint8Array(NR),
      coast: null, wkind: null, E: new Int32Array(NR), e0: new Int32Array(NR), acc: new Int32Array(NR), down: null, cuts: null,
    },
    ri: {
      seed: 0, rw: RW, rh: RH, mw: MW, mh: MH, walk: new Uint8Array(NR), ford: new Uint8Array(NR),
      land: new Uint8Array(NR), level: new Uint8Array(NR), comp: new Uint8Array(NR),
      e: new Int16Array(NR), stair: new Uint8Array(NR), coast: new Uint8Array(NR), F: null,
    },
    edge_rec: { L: null, land: null, level: null }, bank_rec: { L: null },
  };
}

// attachStairs: every south stair of every region, by the cell it stands on and its port. A region has at most MW * MH south stairs, so
// no bound under 25 * 320 holds for the whole realm (the 48 seeds make at most a few hundred): at STAIRS_CAP the stair is not
// listed and X.over counts it; land_realm7 answers the refusal as a code.
export function stairs_attach(X, regions, seed) {
  X.nstairs = 0;
  X.over = 0;
  for (let i = 0; i < ATLAS * ATLAS; i++) {
    const G = regions[i];
    for (let j = 0; j < G.ncross; j++) {
      if (G.cross_side[j] !== CROSS_SOUTH) continue;
      if (X.nstairs >= STAIRS_CAP) {
        X.over++;
        continue;
      }
      const st = X.stairs[X.nstairs++];
      const c = G.cross_c[j];
      st.X = G.ax * MW + (c % MW);
      st.Y = G.ay * MH + ((c / MW) | 0);
      st.port = port_offset(seed, G.ax, G.ay, 2 * c + 1);
    }
  }
}

// One cell of a region over the realm's cells: walkable when it is no coast, no island, and dry or a ford.
function lay_cell(w, G, c, arr) {
  arr.land[w] = G.land[c];
  arr.ford[w] = G.ford[c];
  arr.level[w] = G.level[c];
  arr.comp[w] = G.comp[c];
  arr.walk[w] = G.coast[c] === 0 && G.island[c] === 0 && (G.land[c] !== L_WATER || G.ford[c] === 1) ? 1 : 0;
}

function lay_stairs(G, arr) {
  for (let j = 0; j < G.ncross; j++) {
    const c = G.cross_c[j];
    if (G.cross_side[j] === CROSS_SOUTH && G.level[c] > G.level[c + MW]) arr.stair[region_wc(G.ax, G.ay, c)] = 1;
  }
}

function lay_regions(regions, arr) {
  arr.stair.fill(0);
  for (let i = 0; i < ATLAS * ATLAS; i++) {
    const G = regions[i];
    for (let c = 0; c < NC; c++) lay_cell(region_wc(G.ax, G.ay, c), G, c, arr);
    lay_stairs(G, arr);
  }
}

// featureInput(out): the realm's cells with the regions' final land, levels, fords and stairs, whole numbers (heights in thousandths).
export function feature_input(X, realm, regions) {
  const J = X.fi;
  lay_regions(regions, J);
  for (let w = 0; w < NR; w++) {
    J.E[w] = num_round(realm.E[w] * 1000);
    J.e0[w] = num_round(realm.e0[w] * 1000);
    J.acc[w] = num_round(realm.raw.acc[w]);
  }
  J.coast = realm.coast;
  J.wkind = realm.wkind;
  J.down = realm.raw.down;
  J.cuts = realm.cuts;
  return J;
}

// roadInput(out): the same arrays with the regions' coast, and the heights as the reference's Int16Array holds them.
export function road_input(X, realm, regions, F) {
  const I = X.ri;
  lay_regions(regions, I);
  for (let i = 0; i < ATLAS * ATLAS; i++) {
    const G = regions[i];
    for (let c = 0; c < NC; c++) I.coast[region_wc(G.ax, G.ay, c)] = G.coast[c];
  }
  for (let w = 0; w < NR; w++) I.e[w] = num_round(realm.E[w] * 1000);
  I.seed = realm.seed;
  I.F = F;
  return I;
}

// ---- the probes ----

const pond_at = (rec, c) => rec.land[c] === L_POND;

// edgeOk(a, b): a pond place lays more water than the field shows: twice the rows.
export function probe_edge(a, b, rec) {
  const need = pond_at(rec, a) || pond_at(rec, b) ? 10 : 6;
  return land_edge_rows(rec.L, a % RW, (a / RW) | 0, b % RW, (b / RW) | 0, need, 2, rec.level[a] !== 0 ? 1 : 0) >= need;
}

// bankOk(a, b): a bridge's two banks.
export function probe_bank(a, b, rec) {
  return land_bank_rows(rec.L, a % RW, (a / RW) | 0, b % RW, (b / RW) | 0, 7, 2) >= 7;
}

// The levels record of the final realm (levelsOf), set once its stairs are known; and the probes' records.
export function probes_make(X, realm) {
  land_levels_set(X.L, realm.seed, realm.e0, X.stairs, X.nstairs, X.rule);
  land_levels_wet(X.L, realm.land, realm.ford, realm.M);
  X.edge_rec.L = X.L;
  X.edge_rec.land = realm.land;
  X.edge_rec.level = X.ri.level;
  X.bank_rec.L = X.L;
  return { edge_fn: probe_edge, edge_rec: X.edge_rec, bank_fn: probe_bank, bank_rec: X.bank_rec };
}

// A bridge joins the features as a feature of its own: the water body it crosses, by the body of its first cell (-1 for none).
export function bridge_rivers(R, F, out) {
  for (let b = 0; b < R.nbridges; b++) out[b] = F.w.body[R.br_cells[b * 2]];
}

