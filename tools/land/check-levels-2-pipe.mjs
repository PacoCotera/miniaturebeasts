// The levels-2 checker's pipeline stage: the reference's levelCell is run for some cells with the tap of
// tools/land/check-levels-2-ref.mjs on
// landPipeline; for every tapped call (the arguments windowLevelsMake made, and the flag of a window made with no banks) the reference's
// own
// landPipeline is run again on copies in the same state, and the port's pipeline on the same inputs; the raster, the sites and the closed
// parts the last round found are compared.
import { PK_MAX } from '../../src/land/levels-window-k.mjs';
import { pipe_run } from '../../src/land/levels-window-pipe.mjs';
import { perturbed } from './check-levels-1-adapt.mjs';

const STRESS_CALLS = 40;
const FLIPS = [25, 80, 300, 1000];

function sites_diff(want, I) {
  if (want.length !== I.n[0]) return 'sites count ' + want.length + ' ' + I.n[0];
  for (let k = 0; k < want.length; k++) {
    if (want[k].x !== I.x[k] || want[k].y !== I.y[k] || !!want[k].real !== !!I.real[k] ||
        !!want[k].bank !== !!I.bank[k]) return 'site ' + k;
  }
  return null;
}

function pockets_diff(want, P) {
  if (want.length !== P.n[0]) return 'pockets count ' + want.length + ' ' + P.n[0];
  for (let k = 0; k < want.length; k++) {
    const a = k;
    if (k >= PK_MAX || want[k].n !== P.size[a] || want[k].raised !== !!P.raised[a] || want[k].x0 !== P.x0[a] || want[k].y0 !== P.y0[a]
      || want[k].x1 !== P.x1[a] || want[k].y1 !== P.y1[a]) return 'pocket ' + k;
  }
  return null;
}

// One tapped call: the answer of both, null when equal.
function pipe_compare(R, o, args, base, stats) {
  const [L, X, Y, , noRaise, wblock, edge, W, H, gx0, gy0, , skip] = args;
  const info = { sites: [], filled: [], pockets: [], pocketStairs: [], dbg: false };
  const want = R.landPipeline(L, X, Y, base.slice(), noRaise, wblock, edge, W, H, gx0, gy0, info);
  const w = o.V.win[skip ? 1 : 0];
  w.X = X;
  w.Y = Y;
  w.gx0 = gx0;
  w.gy0 = gy0;
  w.skip = skip ? 1 : 0;
  w.base.set(base);
  w.noRaise.set(noRaise);
  w.wblock.set(wblock);
  w.edge.set(edge);
  w.info.n[0] = 0;
  w.pk.n[0] = 0;
  pipe_run(o.V, w);
  for (let i = 0; i < W * H; i++) {
    if (want[i] !== w.r[i]) return 'raster tile ' + i + ' of window (' + X + ',' + Y + ')' + (skip ? ' no banks' : '');
  }
  stats.filled += info.filled.length;
  stats.necks += (info.necks || []).length;
  stats.pstairs += info.pocketStairs.length;
  stats.islets += (info.islets || []).length;
  stats.deferred += (info.deferred || []).length;
  const s = sites_diff(info.sites, w.info);
  const p = pockets_diff(info.pkr, w.pk);
  return s || p ? (s || p) + ' of window (' + X + ',' + Y + ')' : null;
}

export function stage_pipeline(ref, o, cells, stats) {
  let bad = null;
  let busy = false;
  globalThis.LAND_TAP = (name, ...args) => {
    if (busy || bad || name !== 'landPipeline') return;
    // a window with banks asks the banks first: the windows made with none that the verdicts ask are tapped too
    if (!args[12]) ref.levels.banksIn(args[0], args[1], args[2]);
    if (bad) return;
    busy = true;
    try {
      bad = pipe_compare(ref.levels, o, args, args[3], stats);
      // the first calls are also run on copies of the raster with a few tiles flipped, so the pocket rules the land's own rasters rarely
      // reach (necks, fills, stairs, runs) are met: each copy is one more comparison of the same kind
      for (let f = 0; f < FLIPS.length && !bad && stats.pipe < STRESS_CALLS; f++) {
        bad = pipe_compare(ref.levels, o, args, perturbed(args[3], FLIPS[f], stats.pipe * 2 + f), stats);
        stats.stress++;
      }
      stats.pipe++;
      if (args[12]) stats.pipeSkip++;
    } finally {
      busy = false;
    }
  };
  try {
    for (const [X, Y] of cells) ref.levels.levelCell(o.want, X, Y);
  } finally {
    globalThis.LAND_TAP = undefined;
  }
  return bad;
}
