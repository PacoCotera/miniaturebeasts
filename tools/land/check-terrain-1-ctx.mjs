// The terrain checker's context parts (rewrite-land-terrain-1): the cell arrays and the noise fields of contextOf(seed), chunk, stairsInfo, trailsOf, portOff, portTiles and coastEdges, each of the
// reference beside the port's by bits.
import { RW, RH, NR } from '../../src/land/realm-k.mjs';
import { CW, CH, WTW, WTH } from '../../src/land/levels-k.mjs';
import { CELL_TILES } from '../../src/land/levels-k.mjs';
import { simplex_at } from '../../src/land/simplex.mjs';
import { land_chunk } from '../../src/land/ctx-fields.mjs';
import { land_stair_wayup, land_coast_edges } from '../../src/land/ctx-ways.mjs';
import { land_edge_idx, land_port_off, land_port_tiles } from '../../src/land/ctx-trails.mjs';
import { sampler, diff_typed, fail, first_diff } from './check-terrain-1-util.mjs';

const ARRAYS = ['forestC', 'wetC', 'rockC', 'lvC', 'landC', 'fordC', 'wideC', 'nearC', 'wetL'];
const NOISES = ['nF', 'nW', 'nR', 'nS', 'nP', 'nE', 'nD', 'nC', 'nM', 'nG'];
const NOISE_SAMPLES = 10000;
const CHUNK_CELLS = 60;
const STAIR_WORDS = ['south', 'north', 'east-west'];

export function check_arrays(S, C) {
  for (const k of ARRAYS) {
    const d = diff_typed(S[k], C[k], 'ctx.' + k);
    if (d) return d;
  }
  return S.anyNear === (C.any_near === 1) ? null : fail('ctx.anyNear');
}

// Each noise field of the context at 10,000 tile positions.
export function check_noise(S, C, seed) {
  const pick = sampler(seed * 7 + 1);
  for (const k of NOISES) {
    for (let i = 0; i < NOISE_SAMPLES; i++) {
      const gx = pick(WTW);
      const gy = pick(WTH);
      if (!Object.is(S[k](gx, gy), simplex_at(C[k], gx, gy))) return fail('noise.' + k, gx * WTH + gy);
    }
  }
  return null;
}

// 60 cells: the first 20 cells beside wide water, the rest seeded over the realm.
function chunk_cells(S, seed) {
  const pick = sampler(seed * 13 + 5);
  const cells = [];
  for (let c = 0; c < NR && cells.length < 20; c += 1 + pick(40)) if (S.nearC[c]) cells.push(c);
  while (cells.length < CHUNK_CELLS) cells.push(pick(NR));
  return cells;
}

export function check_chunks(ref, S, C, seed) {
  for (const c of chunk_cells(S, seed)) {
    const X = c % RW;
    const Y = (c / RW) | 0;
    const r = ref.place.chunk(S, X, Y);
    const base = land_chunk(C, X, Y);
    for (const k of ['forest', 'rock', 'wet', 'scrub', 'push']) {
      const d = diff_typed(r[k], C['ck_' + k].subarray(base, base + CELL_TILES), `chunk.${k} cell ${c}`);
      if (d) return d;
    }
  }
  return null;
}

export function check_stairs(ref, S, C) {
  const list = ref.place.stairsOf(S);
  if (list.length !== C.st_n) return fail('stairs.count', C.st_n);
  const out = new Int32Array(2);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    const same = s.A[0] === C.st_ax[i] && s.A[1] === C.st_ay[i] && s.B[0] === C.st_bx[i] && s.B[1] === C.st_by[i] && s.south === (C.st_south[i] === 1)
      && s.upperIsA === (C.st_upper_a[i] === 1) && s.port === C.st_port[i] && s.kind === STAIR_WORDS[C.st_kind[i]];
    if (!same) return fail('stairs', i);
    const found = land_stair_wayup(C, i, out);
    const w = s.wayup;
    if (w === null ? found !== 0 : !(found === 1 && w.x === out[0] && w.y === out[1] && w.w === 2 && w.h === 1)) return fail('stairs.wayup', i);
  }
  return null;
}

// A key of the reference's edge Map (min * 100000 + max of the two cells' indices) as the port's edge index; -1 when the two are no neighbours.
function edge_of_key(key) {
  const a = Math.floor(key / 100000);
  const b = key % 100000;
  const ax = a % RW;
  const ay = (a / RW) | 0;
  const bx = b % RW;
  const by = (b / RW) | 0;
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return -1;
  return land_edge_idx(ax, ay, bx, by);
}

function check_lists(T, C) {
  if (T.list.length !== C.tr_nl) return fail('trails.lists', C.tr_nl);
  for (let i = 0; i < T.list.length; i++) {
    const cells = T.list[i].cells;
    if (cells.length !== C.tr_count[i]) return fail('trails.list.length', i);
    for (let k = 0; k < cells.length; k++) if (cells[k][1] * RW + cells[k][0] !== C.tr_cells[C.tr_start[i] + k]) return fail('trails.list', i * 10000 + k);
  }
  for (let c = 0; c < NR; c++) {
    const want = T.by.get((c % RW) * 1000 + ((c / RW) | 0)) || [];
    if (want.length !== C.tr_by_start[c + 1] - C.tr_by_start[c]) return fail('trails.by.count', c);
    for (let j = 0; j < want.length; j++) {
      const at = C.tr_by_start[c] + j;
      if (T.list.indexOf(want[j].t) !== C.tr_by_t[at] || want[j].k !== C.tr_by_k[at]) return fail('trails.by', c);
    }
  }
  return null;
}

function check_banks(T, C) {
  let nbp = 0;
  let nbk = 0;
  for (let e = 0; e < 2 * NR; e++) {
    if (C.tr_bp[e] !== -1) nbp++;
    if (C.tr_bk[e]) nbk++;
  }
  if (nbp !== T.bp.size || nbk !== T.bk.size) return fail('trails.bank.count', nbp * 1000 + nbk);
  for (const [key, off] of T.bp) if (C.tr_bp[edge_of_key(key)] !== off || edge_of_key(key) < 0) return fail('trails.bp', key);
  for (const key of T.bk) if (edge_of_key(key) < 0 || C.tr_bk[edge_of_key(key)] !== 1) return fail('trails.bk', key);
  return null;
}

// The bridge of each bank edge: the reference's bridge objects in the order they first appear are the bridges 0, 1, ...
function check_bridges(S, T, C) {
  const bridges = S.R.realm.roads ? S.R.realm.roads.bridges : [];
  if (bridges.length !== C.tr_nb || T.bb.size !== 2 * C.tr_nb) return fail('trails.bridges.count', C.tr_nb);
  const order = [];
  for (const br of T.bb.values()) if (!order.includes(br)) order.push(br);
  for (let b = 0; b < bridges.length; b++) {
    const r = bridges[b];
    if (r.ends[0] !== C.tr_br_a[b] || r.ends[1] !== C.tr_br_b[b] || r.cells.length !== C.tr_br_n[b]) return fail('trails.bridge', b);
    for (let k = 0; k < r.cells.length; k++) if (r.cells[k] !== C.tr_br_cells[b * 2 + k]) return fail('trails.bridge.cells', b);
  }
  for (const [key, br] of T.bb) {
    const e = edge_of_key(key);
    const b = order.indexOf(br);
    const a = br.banks[0][0][1] * RW + br.banks[0][0][0];
    const s = br.banks[0][1][1] * RW + br.banks[0][1][0];
    const end = key === Math.min(a, s) * 100000 + Math.max(a, s) ? 0 : 1;
    if (e < 0 || C.tr_bb_br[e] !== b || C.tr_bb_end[e] !== end) return fail('trails.bb', key);
  }
  return null;
}

export function check_trails(ref, S, C) {
  const T = ref.place.trailsOf(S);
  return first_diff([() => check_lists(T, C), () => check_banks(T, C), () => check_bridges(S, T, C)]);
}

// portOff and portTiles on every edge of the realm, from both sides, with the slide 0 and 3.
export function check_ports(ref, S, C) {
  const out = new Int32Array(4);
  for (let c = 0; c < NR; c++) {
    const x = c % RW;
    const y = (c / RW) | 0;
    const nb = [[x + 1, y], [x, y + 1]];
    for (const [qx, qy] of nb) {
      if (qx >= RW || qy >= RH) continue;
      for (const [p, q] of [[[x, y], [qx, qy]], [[qx, qy], [x, y]]]) {
        if (ref.place.portOff(S, p, q) !== land_port_off(C, p[0], p[1], q[0], q[1])) return fail('portOff', c);
        for (const slide of [0, 3]) {
          const want = ref.place.portTiles(S, p, q, slide);
          land_port_tiles(C, p[0], p[1], q[0], q[1], slide, out);
          if (want[0][0] !== out[0] || want[0][1] !== out[1] || want[1][0] !== out[2] || want[1][1] !== out[3]) return fail('portTiles', c * 10 + slide);
        }
      }
    }
  }
  return null;
}

// coastEdges at five tiles of every cell and along the four sides of the realm, a stripe 30 tiles in.
export function check_coast(ref, S, C) {
  const out = new Int32Array(3);
  const at = (gx, gy) => {
    const want = ref.place.coastEdges(S, gx, gy);
    land_coast_edges(C, gx, gy, out);
    return want[0] === out[0] && want[1] === out[1] && want[2] === out[2];
  };
  for (let c = 0; c < NR; c++) {
    const x0 = (c % RW) * CW;
    const y0 = ((c / RW) | 0) * CH;
    for (const [dx, dy] of [[0, 0], [CW - 1, 0], [0, CH - 1], [CW - 1, CH - 1], [12, 14]]) if (!at(x0 + dx, y0 + dy)) return fail('coastEdges', c);
  }
  for (let t = 0; t < WTH; t++) if (!at(30, t) || !at(WTW - 31, t)) return fail('coastEdges.side', t);
  for (let t = 0; t < WTW; t++) if (!at(t, 30) || !at(t, WTH - 31)) return fail('coastEdges.side', t);
  return null;
}
