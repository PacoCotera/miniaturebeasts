// A trail never ends in open ground with nothing there (owner bug 161; the reference's trimEnds, gen7/roads.mjs, with the commits #831 and
// #832 after the pin f901589): a dead end (a spur's, a branch's, a hub
// the tree stops at) is cut back to the last cell, however far from its tip, that shows something: a pond or a stream, a ford, the water's
// edge, a cliff foot, a stand of trees, a bridge, or a
// destination that is not the land's open ground. An arm that meets a fork first with nothing on it is dropped; a lone path with nothing on
// it at either end stays.
import { DK_REACH, SP_OPEN, SP_POND, SP_BEND, SP_COVE, SP_CLIFF, SP_TREE } from './roads-k.mjs';
import { graph_build, graph_other } from './roads-graph.mjs';
import { list_begin, list_push, list_end } from './roads-lists.mjs';
import { push_dest, mark_dest } from './roads-dest.mjs';
import { reach_add } from './roads-holes.mjs';
import { tspot, cov_add } from './roads-spots.mjs';

const KEEP_STAYS = -2;   // the arm is neither cut nor dropped
const KEEP_DROPPED = -1;   // the arm runs to a fork with nothing on it

// Whether the cell shows something: a destination there that is not open ground, a ford, the water's side, a bridge, or a spot the land names.
function shows(R, c) {
  const d = R.dest_at[c];
  if (d >= 0 && !(R.d_kind[d] === DK_REACH && R.d_spot[d] === SP_OPEN)) return true;
  if (R.ford[c] || R.side[c] || R.baxis[c]) return true;
  tspot(R, c);
  const s = R.tsp_spot;
  return s === SP_POND || s === SP_BEND || s === SP_COVE || s === SP_CLIFF || s === SP_TREE;
}

// Walks from the dead end tip along its arm into R.tr_arm (R.tr_n cells); answers the cell the arm is cut back to, KEEP_DROPPED or KEEP_STAYS.
function walk_arm(R, g, tip) {
  let prev = -1;
  let v = tip;
  R.tr_n = 0;
  for (let n = 0; ; n++) {
    if (n && g.deg[v] >= 3) return KEEP_DROPPED;
    if (shows(R, v)) return v;
    R.tr_arm[R.tr_n++] = v;
    const nx = graph_other(g, v, prev);
    if (nx < 0) return KEEP_STAYS;
    prev = v;
    v = nx;
  }
}

// The cell the arm is cut back to becomes a destination of the land's own spot there when it has none (a spot that is the land's open ground
// is none).
function add_kept_dest(R, keep) {
  if (R.dest_at[keep] >= 0) return;
  tspot(R, keep);
  if (R.tsp_kind === DK_REACH) return;
  const d = push_dest(R, R.tsp_kind, keep, R.tsp_fk, R.tsp_fn, R.tsp_heart);
  if (d < 0) return;
  R.d_spot[d] = R.tsp_spot;
  R.d_along[d] = 1;
  R.dest_at[keep] = d;
  mark_dest(R, keep);
  cov_add(R, keep);
  R.one[0] = keep;
  reach_add(R, R.one, 1);
}

// Every list again without the cells that are gone: a list a gone cell cuts becomes the runs of two or more cells on either side.
function drop_gone(R) {
  const n = R.nlists;
  R.tr_cells.set(R.ls_cells.subarray(0, R.ncells));
  R.tr_start.set(R.ls_start.subarray(0, n));
  R.tr_count.set(R.ls_count.subarray(0, n));
  R.tr_kind.set(R.ls_kind.subarray(0, n));
  R.nlists = 0;
  R.ncells = 0;
  for (let i = 0; i < n; i++) {
    let run = 0;
    for (let j = 0; j <= R.tr_count[i]; j++) {
      const c = j < R.tr_count[i] ? R.tr_cells[R.tr_start[i] + j] : -1;
      if (c >= 0 && !R.tr_gone[c]) {
        if (run === 0) list_begin(R);
        list_push(R, c);
        run++;
        continue;
      }
      if (run >= 2) list_end(R, R.tr_kind[i]);
      else if (run === 1) R.ncells = R.lb;
      run = 0;
    }
  }
}

// Cuts every dead end of the network back to what shows. R.stats keeps what was cut, dropped and left (all the calls together).
export function trim_ends(R) {
  R.dest_at.fill(-1);
  for (let d = 0; d < R.nd; d++) R.dest_at[R.d_c[d]] = d;
  const g = graph_build(R.g, R.rw, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
  R.tr_gone.fill(0);
  let cut = 0;
  let dropped = 0;
  let left = 0;
  let any = 0;
  for (let tip = 0; tip < R.nr; tip++) {
    if (g.deg[tip] !== 1) continue;
    const keep = walk_arm(R, g, tip);
    if (keep === KEEP_STAYS) left++;
    if (keep === KEEP_STAYS || (keep >= 0 && R.tr_n === 0)) continue;
    for (let i = 0; i < R.tr_n; i++) R.tr_gone[R.tr_arm[i]] = 1;
    if (R.tr_n > 0) any = 1;
    if (keep < 0) {
      dropped++;
      continue;
    }
    cut++;
    add_kept_dest(R, keep);
  }
  if (any) drop_gone(R);
  R.stats.endsCut += cut;
  R.stats.endsDropped += dropped;
  R.stats.endsLeft += left;
}
