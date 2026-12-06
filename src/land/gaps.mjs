// The thicket gaps (reference gen7/place.mjs lines 477-592: cutThicketGaps; docs/land-maker-port.md, job 5b).
// Thicket never closes a way (place-walk-1): after the ground has settled, a walkable part of a window that thicket alone cuts off from
// the land beyond it (no water or cliff in the way) gets a gap 2 tiles wide through the thinnest stretch of thicket, to the nearest other
// part that is not itself such a pocket. A part is judged only where every window that shows one of the cells it touches shows all of it
// with its gap's reach (its box and GAP_MAX + 3 tiles round it lie within one cell round each cell it touches, two cells up and down:
// the window is 7 x 9 cells), as the land rule's pockets are, so a cell is the same from every neighbour's window. The gap runs through
// thicket tiles only (a cliff, water, deep water and the coast band are never cut) and is marked as a gate tile, which the settling
// passes keep.
// The parts are in gaps-parts.mjs, one part's gap in gaps-path.mjs (with gaps-heap.mjs), the notches and lone tiles in gaps-settle.mjs.
// The reference's diagnostic count of the lone tiles by cause (`loneCauses`, read by the tools only) is not kept.
import { land_parts_arrays, land_parts_make, land_parts_order, parts_pocket } from './gaps-parts.mjs';
import { land_path_arrays, land_cut_gap } from './gaps-path.mjs';
import { land_settle_arrays, land_settle_gaps } from './gaps-settle.mjs';

export function land_gaps_arrays(K, face_rows) {
  land_parts_arrays(K, face_rows);
  land_path_arrays(K);
  land_settle_arrays(K);
}

// The gaps of the window set by land_gates_window; wayups is a record { n, x, y, w, h } of arrays (world tiles). The gap tiles are
// marked in K.gate and in K.gaps. Returns the number of gaps cut.
export function land_cut_gaps(C, K, wayups) {
  land_parts_make(K, wayups);
  land_parts_order(K);
  let cuts = 0;
  for (let i = 0; i < K.ncomps; i++) {
    if (parts_pocket(K, K.c_order[i])) cuts += land_cut_gap(C, K, K.c_order[i]);
  }
  land_settle_gaps(K);
  return cuts;
}
