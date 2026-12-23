// What a wild creature of any kind holds beyond its place, tile, state and routine (format 21; a record of format 20 reads them at their
// start values: a Loika's bold is the realm's list's, the rest is none). pl_* are the places' creatures', by the place's cell * CR_MAX and
// the creature's place in its list; lc_* are the same for an old save's creature list. record.mjs spreads it into save_new. What each one
// is: bold, her boldness in whole hundredths (the reference's `b`); ready, 1 when she is ready to shed a pod; go, 1 when her alert ends in
// hiding or flight; fl, the tiles of flight she has left (-1 none); fid, the id of the fruit she goes for (0 none); wet, 1 while she is
// wet; visit_id and visit_until, the creature that comes to her haunt for the calm window (-1 none) and the light it may arrive by; visitor
// (format 24), the creature she drew for the calm window, on her side;
// edge_in, 1 for one that came in over the place's edge. Format 53, what a place keeps of who has settled: pl_cr_calm, a creature's quiet
// count in four bits (two to a byte, in the order of pl_cr_*); pl_taken, a place's settle moments had on this expedition, one bit a kind
// number; moment_acts, the acts each creature did on this expedition (state/moment.mjs moment_pack). A record of format 52 reads them at
// their start values: nothing settled yet.
import { CR_MAX, NO_FLIGHT, NO_VISITOR } from '../../data/creatures.mjs';
import { MAP_CELLS, LIVE_CR_MAX } from '../../data/save-limits.mjs';
import { MOMENT_ACTS_BYTES } from '../../data/night.mjs';

export function others_rec_new() {
  const size = MAP_CELLS * CR_MAX;
  return {
    pl_cr_bold: new Uint8Array(size),
    pl_cr_ready: new Uint8Array(size),
    pl_cr_go: new Uint8Array(size),
    pl_cr_fl: new Int8Array(size).fill(NO_FLIGHT),
    pl_cr_fid: new Int16Array(size),
    pl_cr_wet: new Uint8Array(size),
    pl_cr_visitor: new Int32Array(size).fill(NO_VISITOR),   // format 24: the creature she drew for the calm window
    pl_cr_visit_id: new Int32Array(size).fill(NO_VISITOR),
    pl_cr_visit_until: new Int16Array(size),
    pl_cr_edge_in: new Uint8Array(size),
    pl_cr_calm: new Uint8Array(size / 2),
    pl_taken: new Uint32Array(MAP_CELLS),
    moment_acts: new Uint8Array(MOMENT_ACTS_BYTES),
    lc_bold: new Uint8Array(LIVE_CR_MAX),
    lc_ready: new Uint8Array(LIVE_CR_MAX),
    lc_go: new Uint8Array(LIVE_CR_MAX),
    lc_fl: new Int8Array(LIVE_CR_MAX).fill(NO_FLIGHT),
    lc_fid: new Int16Array(LIVE_CR_MAX),
    lc_wet: new Uint8Array(LIVE_CR_MAX),
    lc_visitor: new Int32Array(LIVE_CR_MAX).fill(NO_VISITOR),
    lc_visit_id: new Int32Array(LIVE_CR_MAX).fill(NO_VISITOR),
    lc_visit_until: new Int16Array(LIVE_CR_MAX),
    lc_edge_in: new Uint8Array(LIVE_CR_MAX),
  };
}
