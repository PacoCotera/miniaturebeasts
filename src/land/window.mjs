// A cell's settled window: the record every stage of it works on (reference gen7/place.mjs lines 595-1051: windowOf, one function of 460
// lines on a window of 7 x 9 cells; docs/land-maker-port.md, job 13). The reference keeps this state in the closure of that function;
// here it is one record, made once by land_window_new(face_rows) and reused for every cell: no stage makes an array.
// It is the terrain stage's win = { t, raised, mask, W, H, gx0, gy0 } (streams-draw.mjs) with fields added. Every array is a byte (or
// a single, where the reference has Float32Array) a tile of the window, N = 168 x 252 of them, in rows of W; a window tile (x, y) is the
// world tile (gx0 + x, gy0 + y).
//   t         the terrain (TV_* codes), changed in place by every stage
//   raised    1 on raised land (the levels' tiles above the lowest); mask  1 on the water a stream drew (the reference's streamMask)
//   hold      1 on the water of a stream within PORT_HOLD tiles of a place edge: no pass shaves it
//   forest, rock, wet, scrub, push   the cells' tile fields (Float32, as the reference stores them); shore  the recipe's shore width a tile
//   recipe    the terrain after the coast, low or not: what a raised tile's top takes
//   top       the ground on top of each raised tile, 0 for grass and where nothing is raised (tops.mjs, the last stage)
//   ground    the terrain before any trail was laid: the port of a trail is the same from every window
//   lane      1 on every tile a trail's brush has laid: the trail is their union and nothing else is path
//   pathtop   1 on the raised tiles a trail runs over (the tile stays cliff; the tops make it the path's top)
//   topfree   1 on the raised tiles with raised land all round, the 6 x 6 box of a brush; wutile  1 on a tile of a way up
//   gate, gaps   (K.gate, K.gaps) 1 on a tile a gate, a causeway or a gap cut; 1 on a tile of a thicket gap
//   wayups, banks   { n, x, y, w, h }  the ways up and the earth banks that touch the window, in world tiles
// falls           { n, x, y, w, h, held, run }  the streams' falls: the pair's left column and lip row (world tiles), 1 where the run is
// shorter than 6
//   runs            the stretches of a stream drawn in the window: run k is the piece runs.p[k] and its tiles (window indices)
//                   runs.tiles[runs.start[k] .. + runs.len[k])
//   K         the gates' record (gates.mjs); K.t is t; K.w is the passes' scratch land_work_make(W, H)
//   over      the lists' cells that a call needed and the record had not (every one counts: a nonzero is a failure of the sizes)
// The stages, in order (each file one or two of the reference's stage marks): window-ground, window-shore, window-raised, window-streams,
// window-trails, window-settle, window-ways; land_window (window-make.mjs) calls them.
import { land_work_make } from './passes-work.mjs';
import { land_gates_new } from './gates.mjs';
import { land_route_new } from './streams-route.mjs';
import { land_wayups_new } from './levels-cell.mjs';
import { GROUND_KEYS } from './ground.mjs';
import { TV_GRASS } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { HX, HY } from './gates-k.mjs';
import { WIN_W, WIN_H, WIN_N, WAYUP_CAP, FALLS_CAP, BANKS_CAP, RUNS_CAP, RUN_TILES_CAP, RUNON_CANDS, TIPS_CAP } from './window-k.mjs';

export const ROUTE_CAP = 3 * CW * 3 * CH;   // the largest grid a trail or a spur is routed on
const TR_CAP = 16;                          // the neighbours, anchors and stems of one cell
const UNDO_CAP = 24;                        // the tiles a run-on brush changes: its 4 and the 16 round it
const EXT_CELLS = 4;                        // the tiles of one column of the run to a ford, and the sideways step's

function bytes() {
  return new Uint8Array(WIN_N);
}

function singles() {
  return new Float32Array(WIN_N);
}

function list_new(cap, keys) {
  const L = { n: 0 };
  for (const k of keys) L[k] = new Int32Array(cap);
  return L;
}

function fields_make(win) {
  win.forest = singles();
  win.rock = singles();
  win.wet = singles();
  win.scrub = singles();
  win.push = singles();
  win.shore = singles();
}

function masks_make(win) {
  win.raised = bytes();
  win.mask = bytes();
  win.hold = bytes();
  win.recipe = bytes();
  win.top = bytes();
  win.ground = bytes();
  win.lane = bytes();
  win.pathtop = bytes();
  win.topfree = bytes();
  win.wutile = bytes();
  win.sea = bytes();
  win.bank = bytes();
  win.dist = new Int8Array(WIN_N);
  win.list = new Int32Array(WIN_N);
  win.list2 = new Int32Array(WIN_N);
  win.pend = bytes();
}

// The trails' and the settling's scratch: the masks (BL_* of window-trails.mjs, and the raised cells' own), the rough ground, the prefix
// sums of the raised land,
// the lines laid in a cell, the swim islands, the terrain before a round, and the small lists of a corner.
function trail_make(win) {
  const masks = () => [bytes(), bytes(), bytes(), bytes(), bytes()];
  win.bl = masks();
  win.tbl = masks();
  win.rough = bytes();
  win.ps = new Int32Array((WIN_W + 1) * (WIN_H + 1));
  win.laid = new Uint8Array(CW * CH);
  win.island = bytes();
  win.before = bytes();
  win.idx = new Int32Array(4);
  win.vals = new Uint8Array(4);
  win.cand = new Uint8Array(4);
  win.free = new Uint8Array(4);
  win.pt = new Int32Array(4);
  win.dir = new Float64Array(3);
  win.band = bytes();
  win.nearford = bytes();
  win.ring = new Int32Array(8);
  win.tips = list_new(TIPS_CAP, ['x', 'y', 'dx', 'dy']);
  win.trail_t = bytes();
  win.mouth = bytes();   // 1 on a tile the path was laid on to a mouth (window-mouths.mjs): drawn ground only
  win.dry = bytes();   // 1 on a ford tile no road crosses (window-mouths.mjs land_win_dry): drawn as sand, as the reference draws it
  win.ro = { count: 0, dist: new Int32Array(RUNON_CANDS), x: new Int32Array(RUNON_CANDS), y: new Int32Array(RUNON_CANDS), sx: 0, sy: 0,
    cx: 0, cy: 0, un: 0, uk: new Int32Array(UNDO_CAP), uv: new Uint8Array(UNDO_CAP) };
  win.ext = { nf: 0, ford: new Int32Array(WIN_N), comp: new Int32Array(WIN_N), ncomp: 0, done: bytes(), cells: new Int32Array(EXT_CELLS),
    mine: new Int32Array(EXT_CELLS), water: new Uint8Array(4), laid: 0, ran: 0, edge: 0, jogged: 0, near_step: 0, horiz: false,
    sgn: 0, span: 0, lat_max: 0, main_max: 0, main_p: 0, lat_p: 0, ford_lat: 0, width: 0, l0: 0 };
  win.td = { guard: false, side: new Int32Array(4), ord: new Uint8Array(4), cnt: new Uint8Array(4) };
  win.lab = new Int32Array(WIN_N);
  win.prev = new Int32Array(WIN_N);
  win.cs = new Int32Array(CW * CH);
  win.bad = new Uint8Array(CW * CH);
  win.t0 = bytes();
  win.l0 = bytes();
  win.spm = [new Uint8Array(ROUTE_CAP), new Uint8Array(ROUTE_CAP), new Uint8Array(ROUTE_CAP)];
  win.sp = { fcx: 0, fcy: 0, fx: 0, fy: 0, w: 2, ox: 0, oy: 0, bw: 0, bh: 0, to: 0, m: win.spm[0] };
  win.tr = {
    win, C: null, top: 0, tready: 0, bk: win.bl, rbl: win.bl[0], rclear: false, rtier: 0, rto: 0, nwu: 0,
    cx: 0, cy: 0, ox: 0, oy: 0, lc: 0, lo: 0, nx: 0, ny: 0, px: 0, py: 0, tx: 0, ty: 0, ptop: 0, len: 0, base: 0,
    bx: 0, by: 0, qx: 0, qy: 0, bs: 0, bm: 0, bscore: 0, dx: 0, dy: 0, bx0: 0, by0: 0, bw: 0, bh: 0, nstem: 0,
    nbx: new Int32Array(TR_CAP), nby: new Int32Array(TR_CAP), ax: new Int32Array(TR_CAP), ay: new Int32Array(TR_CAP),
    atop: new Uint8Array(TR_CAP), sx: new Int32Array(TR_CAP), sy: new Int32Array(TR_CAP),
  };
}

function lists_make(win) {
  win.wayups = list_new(WAYUP_CAP, ['x', 'y', 'w', 'h']);
  win.banks = list_new(BANKS_CAP, ['x', 'y', 'w', 'h']);
  win.falls = list_new(FALLS_CAP, ['x', 'y', 'w', 'h', 'held', 'run']);
  win.runs = list_new(RUNS_CAP, ['p', 'start', 'len']);
  win.runs.ntiles = 0;
  win.runs.tiles = new Int32Array(RUN_TILES_CAP);
}

export function land_window_new(face_rows) {
  const w = land_work_make(WIN_W, WIN_H);
  const K = land_gates_new(w, face_rows);
  const win = {
    t: bytes(), W: WIN_W, H: WIN_H, gx0: 0, gy0: 0, K, over: 0,
    rec: new Float64Array(GROUND_KEYS), edges: new Int32Array(3), sv: new Float64Array(1),
    foot: new Int32Array(2), site: new Float64Array(7), wu: new Int32Array(2), sites: land_wayups_new(),
    rt: land_route_new(ROUTE_CAP),
  };
  K.t = win.t;
  fields_make(win);
  masks_make(win);
  trail_make(win);
  lists_make(win);
  return win;
}

// The window of the cell (X, Y): its corner in world tiles and the terrain all grass, the state every stage starts from.
export function land_win_origin(win, X, Y) {
  win.gx0 = (X - HX) * CW;
  win.gy0 = (Y - HY) * CH;
  win.K.gx0 = win.gx0;
  win.K.gy0 = win.gy0;
  win.t.fill(TV_GRASS);
}
