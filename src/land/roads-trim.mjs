// A trail never ends in open ground with nothing there (owner bug 161; the reference's trimEnds in gen7/roads.mjs, commits #831 and #832
// after the pin f901589). A dead end (a spur's, a branch's, a hub the tree stops at) is cut back to the last cell, however far from its
// tip, that shows something: a pond or a stream, a ford, the water's edge, a cliff foot, a stand of trees, a bridge, or a destination
// that is not the land's open ground. An arm that meets a fork first with nothing on it is dropped; a lone path with nothing on it at
// either end is left as it is.
import { DK_REACH, SP_OPEN, SP_POND, SP_BEND, SP_COVE, SP_CLIFF, SP_TREE } from './roads-k.mjs';
import { graph_build, graph_other } from './roads-graph.mjs';
import { list_begin, list_push, list_end } from './roads-lists.mjs';
import { push_dest, mark_dest } from './roads-dest.mjs';
import { reach_add } from './roads-holes.mjs';
import { tspot, cov_add } from './roads-spots.mjs';

const KEEP_STAYS = -2;   // the arm is neither cut nor dropped
const KEEP_DROPPED = -1;   // the arm runs to a fork with nothing on it
// 1 for the spots of the land that show something: a pond, a stream bend, a cove, a cliff foot, a tree on a rise
const SPOT_SHOWS = new Uint8Array(8);
for (const spot of [SP_POND, SP_BEND, SP_COVE, SP_CLIFF, SP_TREE]) SPOT_SHOWS[spot] = 1;

// Whether the cell shows something: a destination there that is not open ground, a ford, the water's side, a bridge or a spot of the land.
function shows(roads, cell) {
  const dest = roads.dest_at[cell];
  if (dest >= 0 && !(roads.d_kind[dest] === DK_REACH && roads.d_spot[dest] === SP_OPEN)) return true;
  if (roads.ford[cell] || roads.side[cell] || roads.baxis[cell]) return true;
  tspot(roads, cell);
  return SPOT_SHOWS[roads.tsp_spot] === 1;
}

// Walks from the dead end tip along its arm into roads.tr_arm (roads.tr_n cells). Answers the cell the arm is cut back to, or KEEP_DROPPED
// when it runs to a fork, or KEEP_STAYS when nothing on it shows.
function walk_arm(roads, graph, tip) {
  let prev = -1;
  let at = tip;
  roads.tr_n = 0;
  for (let step = 0; ; step++) {
    if (step && graph.deg[at] >= 3) return KEEP_DROPPED;
    if (shows(roads, at)) return at;
    roads.tr_arm[roads.tr_n++] = at;
    const next = graph_other(graph, at, prev);
    if (next < 0) return KEEP_STAYS;
    prev = at;
    at = next;
  }
}

// The cell the arm is cut back to becomes a destination of the land's own spot there, unless it has one or the spot is open ground.
function add_kept_dest(roads, keep) {
  if (roads.dest_at[keep] >= 0) return;
  tspot(roads, keep);
  if (roads.tsp_kind === DK_REACH) return;
  const dest = push_dest(roads, roads.tsp_kind, keep, roads.tsp_fk, roads.tsp_fn, roads.tsp_heart);
  if (dest < 0) return;
  roads.d_spot[dest] = roads.tsp_spot;
  roads.d_along[dest] = 1;
  roads.dest_at[keep] = dest;
  mark_dest(roads, keep);
  cov_add(roads, keep);
  roads.one[0] = keep;
  reach_add(roads, roads.one, 1);
}

// The cells of list i that are not gone, written back as lists of their own: a list a gone cell cuts becomes the runs of two or more
// cells on either side of it.
function list_runs(roads, i) {
  let run = 0;
  for (let j = 0; j <= roads.tr_count[i]; j++) {
    const cell = j < roads.tr_count[i] ? roads.tr_cells[roads.tr_start[i] + j] : -1;
    if (cell >= 0 && !roads.tr_gone[cell]) {
      if (run === 0) list_begin(roads);
      list_push(roads, cell);
      run++;
    } else {
      if (run >= 2) list_end(roads, roads.tr_kind[i]);
      else if (run === 1) roads.ncells = roads.lb;
      run = 0;
    }
  }
}

// Every list again without the cells that are gone.
function drop_gone(roads) {
  const count = roads.nlists;
  roads.tr_cells.set(roads.ls_cells.subarray(0, roads.ncells));
  roads.tr_start.set(roads.ls_start.subarray(0, count));
  roads.tr_count.set(roads.ls_count.subarray(0, count));
  roads.tr_kind.set(roads.ls_kind.subarray(0, count));
  roads.nlists = 0;
  roads.ncells = 0;
  for (let i = 0; i < count; i++) list_runs(roads, i);
}

// Cuts the arm of the dead end tip: its cells are marked gone and counted in roads.stats; answers 1 when it had cells to cut.
function tip_trim(roads, graph, tip) {
  const keep = walk_arm(roads, graph, tip);
  if (keep === KEEP_STAYS) {
    roads.stats.endsLeft++;
    return 0;
  }
  if (keep >= 0 && roads.tr_n === 0) return 0;
  for (let i = 0; i < roads.tr_n; i++) roads.tr_gone[roads.tr_arm[i]] = 1;
  if (keep < 0) {
    roads.stats.endsDropped++;
  } else {
    roads.stats.endsCut++;
    add_kept_dest(roads, keep);
  }
  return roads.tr_n > 0 ? 1 : 0;
}

// Cuts every dead end of the network back to what shows. roads.stats keeps what was cut, dropped and left (all the calls together).
export function trim_ends(roads) {
  roads.dest_at.fill(-1);
  for (let dest = 0; dest < roads.nd; dest++) roads.dest_at[roads.d_c[dest]] = dest;
  const graph = graph_build(roads.g, roads.rw, roads.nlists, roads.ls_start, roads.ls_count, roads.ls_cells);
  roads.tr_gone.fill(0);
  let any = 0;
  for (let tip = 0; tip < roads.nr; tip++) if (graph.deg[tip] === 1 && tip_trim(roads, graph, tip)) any = 1;
  if (any) drop_gone(roads);
}
