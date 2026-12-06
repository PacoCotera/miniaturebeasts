// The land pipeline of a window (gen7/levels.mjs:1167-1282, landPipeline), cut at the reference's comments, one stage a function:
//   sites      the stair sites held straight before the passes: the realm's own (each by the cell edge it stands on), a piece's way up on
//   its
//              own south face, and the part's one earth bank (a site that stays blocked: no way)
//   locks      the held tiles (1 raised, 2 low) and the way-up tiles of the sites, pocket stairs added so far included
//   cleanup    the raster's cleanup with the held tiles
//   rounds     the pockets, up to 3 rounds: walkable parts the window closes in that no way up reaches (levels-window-pocket)
//   shape      the gaps, what the held sites and the pockets leave, the bumps
// up to 3 attempts: a pocket stair is added to the sites and the whole is made again; the last attempt adds none.
//   pipe_run(V, w)   the first raster w.base cut into w.r; w.info gets the sites (world tiles: x = gx0 + lx + 2, y = gy0 + ly; real, bank),
//                    w.pk the closed parts the last round found
import { raster_flatten_bumps } from './levels-raster-bumps.mjs';
import { raster_cleanup, raster_reclean_near } from './levels-raster-clean.mjs';
import { raster_fix_gaps } from './levels-raster-gaps.mjs';
import { raster_fix_left } from './levels-raster-left.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { raster_walk_parts, raster_components } from './levels-raster-walk.mjs';
import { SITE_W, SITE_UP, SITES_MAX, PK_MAX, PW_MAX, BANKS_MAX } from './levels-window-k.mjs';
import { site_of } from './levels-sites.mjs';
import { piece_ways } from './levels-sites-piece.mjs';
import { land_banks_in } from './levels-banks.mjs';
import { pocket_one } from './levels-window-pocket.mjs';

const F_REAL = 1;
const F_PIECE = 2;
const F_BANK = 4;

// A site at (lx, ly) in window tiles lies whole inside the window's inner ring: it joins the sites.
function site_push(V, w, lx, ly, flag) {
  const foot = raster_foot_room(V.rule.faceRows);
  if (lx < 1 || lx + SITE_W >= w.W || ly - SITE_UP < 1 || ly + foot >= w.H - 1) return;
  if (w.s_n >= SITES_MAX) {
    V.over++;
    return;
  }
  w.s_lx[w.s_n] = lx;
  w.s_ly[w.s_n] = ly;
  w.s_flag[w.s_n] = flag;
  w.s_n++;
}

function sites_stairs(V, w) {
  const WR = V.rule.window;
  for (let i = 0; i < V.st_n; i++) {
    if (V.st_x[i] < w.X - WR - 2 || V.st_x[i] > w.X + WR + 2 || V.st_y[i] < w.Y - WR - 1 || V.st_y[i] > w.Y + WR) continue;
    site_of(V, i);
    site_push(V, w, V.st_x0[i] - w.gx0, V.st_lip[i] - w.gy0, F_REAL);
  }
}

function sites_pieces(V, w) {
  const WR = V.rule.window;
  for (let cy = w.Y - WR; cy <= w.Y + WR; cy++) {
    for (let cx = w.X - WR; cx <= w.X + WR; cx++) {
      const s = piece_ways(V, cx, cy);
      for (let k = 0; k < V.pw_n[s]; k++) {
        site_push(V, w, V.pw_x0[s * PW_MAX + k] - w.gx0, V.pw_lip[s * PW_MAX + k] - w.gy0, F_REAL | F_PIECE);
      }
    }
  }
}

function sites_banks(V, w) {
  const s = land_banks_in(V, w.X, w.Y);
  for (let k = 0; k < V.bk_n[s]; k++) {
    site_push(V, w, V.bk_x0[s * BANKS_MAX + k] - w.gx0, V.bk_lip[s * BANKS_MAX + k] - w.gy0, F_REAL | F_BANK);
  }
}

function pipe_sites(V, w) {
  w.s_n = 0;
  sites_stairs(V, w);
  sites_pieces(V, w);
  if (V.rule.banks !== 0 && w.skip !== 1) sites_banks(V, w);
  w.s_n0 = w.s_n;
}

// The held tiles of all the sites (the low rows win where two sites meet) and the way-up tiles (a bank is no way).
function pipe_locks(V, w) {
  const foot = raster_foot_room(V.rule.faceRows);
  const W = w.W;
  w.lk.fill(0, 0, W * w.H);
  w.way.fill(0, 0, W * w.H);
  for (let k = 0; k < w.s_n; k++) {
    for (let x = w.s_lx[k]; x < w.s_lx[k] + SITE_W; x++) {
      for (let y = w.s_ly[k] - SITE_UP; y <= w.s_ly[k]; y++) if (!w.noRaise[y * W + x]) w.lk[y * W + x] = 1;
    }
  }
  for (let k = 0; k < w.s_n; k++) {
    for (let x = w.s_lx[k]; x < w.s_lx[k] + SITE_W; x++) for (let y = w.s_ly[k] + 1; y <= w.s_ly[k] + foot; y++) w.lk[y * W + x] = 2;
  }
  for (let k = 0; k < w.s_n; k++) {
    if (w.s_flag[k] & F_BANK) continue;
    w.way[w.s_ly[k] * W + w.s_lx[k] + 2] = 1;
    w.way[w.s_ly[k] * W + w.s_lx[k] + 3] = 1;
  }
}

// The closed parts of the round: the walkable parts that touch neither the window's edge nor a way up, in w.shut; and
// their boxes (world tiles) in w.pk.
function pipe_shut(V, w) {
  const C = V.C;
  raster_walk_parts(w.wk, w.r, w.W, w.H, w.way, w.wblock);
  raster_components(C, w.wk, w.W, w.H, w.edge, w.way);
  let n = 0;
  for (let id = 0; id < C.count; id++) if (!C.open[id] && !C.way[id]) w.shut[n++] = id;
  const P = w.pk;
  P.n[0] = Math.min(n, PK_MAX);
  if (n > PK_MAX) V.over++;
  for (let k = 0; k < P.n[0]; k++) pipe_pocket(V, w, w.shut[k], k);
  return n;
}

function pipe_pocket(V, w, id, k) {
  const C = V.C;
  const P = w.pk;
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1;
  let y1 = -1;
  for (let t = 0; t < C.n[id]; t++) {
    const i = C.tiles[C.start[id] + t];
    const x = i % w.W;
    const y = (i / w.W) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  P.size[k] = C.n[id];
  P.raised[k] = w.r[C.tiles[C.start[id]]] === 1 ? 1 : 0;
  P.x0[k] = x0 + w.gx0;
  P.y0[k] = y0 + w.gy0;
  P.x1[k] = x1 + w.gx0;
  P.y1[k] = y1 + w.gy0;
}

// The pocket rounds of one attempt; returns 1 when a pocket stair was added (the attempt is made again).
function pipe_rounds(V, w, attempt) {
  const n = w.W * w.H;
  w.again = 0;
  w.attempt = attempt;
  for (let round = 0; round < 3; round++) {
    w.snap.set(w.r.subarray(0, n));
    const shut = pipe_shut(V, w);
    if (!shut) break;
    w.changed = 0;
    for (let k = 0; k < shut; k++) pocket_one(V, w, w.shut[k]);
    if (w.again || !w.changed) break;
    raster_reclean_near(V.S, w.tmp, w.r, w.snap, w.W, w.H, V.rule, w.lk);
    w.r.set(w.tmp.subarray(0, n));
  }
  return w.again;
}

function pipe_shape(V, w) {
  raster_fix_gaps(V.S, w.r, w.W, w.H, V.rule, w.lk, w.noRaise);
  raster_fix_left(V.S, w.r, w.W, w.H, V.rule, w.lk, w.noRaise);
  raster_flatten_bumps(V.S, w.r, w.W, w.H, V.rule, w.lk, w.noRaise, w.gx0, w.gy0);
}

// The window's sites for the caller: the stairs' and pieces' and banks', then the pocket stairs, in world tiles.
function pipe_info(V, w) {
  const I = w.info;
  I.n[0] = w.s_n;
  for (let k = 0; k < w.s_n; k++) {
    I.x[k] = w.gx0 + w.s_lx[k] + 2;
    I.y[k] = w.gy0 + w.s_ly[k];
    I.real[k] = w.s_flag[k] & F_REAL ? 1 : 0;
    I.bank[k] = w.s_flag[k] & F_BANK ? 1 : 0;
  }
}

export function pipe_run(V, w) {
  pipe_sites(V, w);
  for (let attempt = 0; attempt < 3; attempt++) {
    pipe_locks(V, w);
    raster_cleanup(V.S, w.r, w.base, w.W, w.H, V.rule, w.lk);
    if (!pipe_rounds(V, w, attempt)) {
      pipe_shape(V, w);
      break;
    }
  }
  pipe_info(V, w);
}
