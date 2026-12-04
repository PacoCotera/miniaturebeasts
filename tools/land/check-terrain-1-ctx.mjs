// The terrain checker's context parts (rewrite-land-terrain-1): the cell arrays and the noise fields of contextOf(seed), chunk,
// stairsInfo, trailsOf, portOff, portTiles and coastEdges, each of the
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

export function check_arrays(ref_ctx, ctx) {
  for (const k of ARRAYS) {
    const difference = diff_typed(ref_ctx[k], ctx[k], 'ctx.' + k);
    if (difference) return difference;
  }
  return ref_ctx.anyNear === (ctx.any_near === 1) ? null : fail('ctx.anyNear');
}

// Each noise field of the context at 10,000 tile positions.
export function check_noise(ref_ctx, ctx, seed) {
  const pick = sampler(seed * 7 + 1);
  for (const k of NOISES) {
    for (let i = 0; i < NOISE_SAMPLES; i++) {
      const gx = pick(WTW);
      const gy = pick(WTH);
      if (!Object.is(ref_ctx[k](gx, gy), simplex_at(ctx[k], gx, gy))) return fail('noise.' + k, gx * WTH + gy);
    }
  }
  return null;
}

// 60 cells: the first 20 cells beside wide water, the rest seeded over the realm.
function chunk_cells(ref_ctx, seed) {
  const pick = sampler(seed * 13 + 5);
  const cells = [];
  for (let cell = 0; cell < NR && cells.length < 20; cell += 1 + pick(40)) if (ref_ctx.nearC[cell]) cells.push(cell);
  while (cells.length < CHUNK_CELLS) cells.push(pick(NR));
  return cells;
}

export function check_chunks(ref, ref_ctx, ctx, seed) {
  for (const cell of chunk_cells(ref_ctx, seed)) {
    const slot_x = cell % RW;
    const slot_y = (cell / RW) | 0;
    const chunk = ref.place.chunk(ref_ctx, slot_x, slot_y);
    const base = land_chunk(ctx, slot_x, slot_y);
    for (const k of ['forest', 'rock', 'wet', 'scrub', 'push']) {
      const difference = diff_typed(chunk[k], ctx['ck_' + k].subarray(base, base + CELL_TILES), `chunk.${k} cell ${cell}`);
      if (difference) return difference;
    }
  }
  return null;
}

export function check_stairs(ref, ref_ctx, ctx) {
  const list = ref.place.stairsOf(ref_ctx);
  if (list.length !== ctx.st_n) return fail('stairs.count', ctx.st_n);
  const out = new Int32Array(2);
  for (let i = 0; i < list.length; i++) {
    const stair = list[i];
    const same = stair.A[0] === ctx.st_ax[i] && stair.A[1] === ctx.st_ay[i] && stair.B[0] === ctx.st_bx[i] && stair.B[1] === ctx.st_by[i]
      && stair.south === (ctx.st_south[i] === 1)
      && stair.upperIsA === (ctx.st_upper_a[i] === 1) && stair.port === ctx.st_port[i] && stair.kind === STAIR_WORDS[ctx.st_kind[i]];
    if (!same) return fail('stairs', i);
    const found = land_stair_wayup(ctx, i, out);
    const wayup = stair.wayup;
    if (wayup === null ? found !== 0 : !(found === 1 && wayup.x === out[0] && wayup.y === out[1] && wayup.w === 2 && wayup.h === 1))
      return fail('stairs.wayup', i);
  }
  return null;
}

// A key of the reference's edge Map (min * 100000 + max of the two cells' indices) as the port's
// edge index; -1 when the two are no neighbours.
function edge_of_key(key) {
  const first = Math.floor(key / 100000);
  const second = key % 100000;
  const ax = first % RW;
  const ay = (first / RW) | 0;
  const bx = second % RW;
  const by = (second / RW) | 0;
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return -1;
  return land_edge_idx(ax, ay, bx, by);
}

function check_lists(trails, ctx) {
  if (trails.list.length !== ctx.tr_nl) return fail('trails.lists', ctx.tr_nl);
  for (let i = 0; i < trails.list.length; i++) {
    const cells = trails.list[i].cells;
    if (cells.length !== ctx.tr_count[i]) return fail('trails.list.length', i);
    for (let k = 0; k < cells.length; k++) if (cells[k][1] * RW + cells[k][0] !== ctx.tr_cells[ctx.tr_start[i] + k])
      return fail('trails.list', i * 10000 + k);
  }
  for (let cell = 0; cell < NR; cell++) {
    const want = trails.by.get((cell % RW) * 1000 + ((cell / RW) | 0)) || [];
    if (want.length !== ctx.tr_by_start[cell + 1] - ctx.tr_by_start[cell]) return fail('trails.by.count', cell);
    for (let j = 0; j < want.length; j++) {
      const at = ctx.tr_by_start[cell] + j;
      if (trails.list.indexOf(want[j].t) !== ctx.tr_by_t[at] || want[j].k !== ctx.tr_by_k[at]) return fail('trails.by', cell);
    }
  }
  return null;
}

function check_banks(trails, ctx) {
  let nbp = 0;
  let nbk = 0;
  for (let edge = 0; edge < 2 * NR; edge++) {
    if (ctx.tr_bp[edge] !== -1) nbp++;
    if (ctx.tr_bk[edge]) nbk++;
  }
  if (nbp !== trails.bp.size || nbk !== trails.bk.size) return fail('trails.bank.count', nbp * 1000 + nbk);
  for (const [key, off] of trails.bp) if (ctx.tr_bp[edge_of_key(key)] !== off || edge_of_key(key) < 0) return fail('trails.bp', key);
  for (const key of trails.bk) if (edge_of_key(key) < 0 || ctx.tr_bk[edge_of_key(key)] !== 1) return fail('trails.bk', key);
  return null;
}

// The bridge of each bank edge: the reference's bridge objects in the order they first appear are the bridges 0, 1, ...
function check_bridges(ref_ctx, trails, ctx) {
  const bridges = ref_ctx.R.realm.roads ? ref_ctx.R.realm.roads.bridges : [];
  if (bridges.length !== ctx.tr_nb || trails.bb.size !== 2 * ctx.tr_nb) return fail('trails.bridges.count', ctx.tr_nb);
  const order = [];
  for (const br of trails.bb.values()) if (!order.includes(br)) order.push(br);
  for (let bridge_index = 0; bridge_index < bridges.length; bridge_index++) {
    const bridge = bridges[bridge_index];
    if (bridge.ends[0] !== ctx.tr_br_a[bridge_index] || bridge.ends[1] !== ctx.tr_br_b[bridge_index]
      || bridge.cells.length !== ctx.tr_br_n[bridge_index]) return fail('trails.bridge', bridge_index);
    for (let k = 0; k < bridge.cells.length; k++) if (bridge.cells[k] !== ctx.tr_br_cells[bridge_index * 2
      + k]) return fail('trails.bridge.cells', bridge_index);
  }
  for (const [key, br] of trails.bb) {
    const edge = edge_of_key(key);
    const bridge_index = order.indexOf(br);
    const from_cell = br.banks[0][0][1] * RW + br.banks[0][0][0];
    const to_cell = br.banks[0][1][1] * RW + br.banks[0][1][0];
    const end = key === Math.min(from_cell, to_cell) * 100000 + Math.max(from_cell, to_cell) ? 0 : 1;
    if (edge < 0 || ctx.tr_bb_br[edge] !== bridge_index || ctx.tr_bb_end[edge] !== end) return fail('trails.bb', key);
  }
  return null;
}

export function check_trails(ref, ref_ctx, ctx) {
  const trails = ref.place.trailsOf(ref_ctx);
  return first_diff([() => check_lists(trails, ctx), () => check_banks(trails, ctx), () => check_bridges(ref_ctx, trails, ctx)]);
}

// portOff and portTiles on every edge of the realm, from both sides, with the slide 0 and 3.
export function check_ports(ref, ref_ctx, ctx) {
  const out = new Int32Array(4);
  for (let cell = 0; cell < NR; cell++) {
    const x = cell % RW;
    const y = (cell / RW) | 0;
    const nb = [[x + 1, y], [x, y + 1]];
    for (const [qx, qy] of nb) {
      if (qx >= RW || qy >= RH) continue;
      for (const [near, far] of [[[x, y], [qx, qy]], [[qx, qy], [x, y]]]) {
        if (ref.place.portOff(ref_ctx, near, far) !== land_port_off(ctx, near[0], near[1], far[0], far[1])) return fail('portOff', cell);
        for (const slide of [0, 3]) {
          const want = ref.place.portTiles(ref_ctx, near, far, slide);
          land_port_tiles(ctx, near[0], near[1], far[0], far[1], slide, out);
          if (want[0][0] !== out[0] || want[0][1] !== out[1] || want[1][0] !== out[2] || want[1][1] !== out[3])
            return fail('portTiles', cell * 10 + slide);
        }
      }
    }
  }
  return null;
}

// coastEdges at five tiles of every cell and along the four sides of the realm, a stripe 30 tiles in.
export function check_coast(ref, ref_ctx, ctx) {
  const out = new Int32Array(3);
  const at = (gx, gy) => {
    const want = ref.place.coastEdges(ref_ctx, gx, gy);
    land_coast_edges(ctx, gx, gy, out);
    return want[0] === out[0] && want[1] === out[1] && want[2] === out[2];
  };
  for (let cell = 0; cell < NR; cell++) {
    const x0 = (cell % RW) * CW;
    const y0 = ((cell / RW) | 0) * CH;
    for (const [dx, dy] of [[0, 0], [CW - 1, 0], [0, CH - 1], [CW - 1, CH - 1], [12, 14]]) if (!at(x0 + dx, y0 + dy))
      return fail('coastEdges', cell);
  }
  for (let along = 0; along < WTH; along++) if (!at(30, along) || !at(WTW - 31, along)) return fail('coastEdges.side', along);
  for (let along = 0; along < WTW; along++) if (!at(along, 30) || !at(along, WTH - 31)) return fail('coastEdges.side', along);
  return null;
}
