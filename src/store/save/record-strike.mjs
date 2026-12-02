// The strikes' part of the save's record (format 12; a record of format 11 reads them at their start values: nothing waits, no hit,
// no stone struck). sk_* are the scalars of state/strike.mjs in its order; sk_ps_* are the places' warned strikes, one entry each by
// the place's cell; ss_* are the stones a warned strike has charged on this expedition, one entry each by the place's cell and the
// stone's number (state/pieces.mjs `struck`). record.mjs spreads it into save_new.
import { HIT_NEVER, PLATE_NONE, STRUCK_SAVE_MAX, PS_SAVE_MAX } from '../../data/strike.mjs';
import { MAP_CELLS } from '../../data/expedition.mjs';

export function strike_rec_new() {
  return {
    sk_stray_on: 0,
    sk_stray_at: 0,
    sk_stray_scope: 0,
    sk_stray_cell: 0,
    sk_stray_x: 0,
    sk_stray_y: 0,
    sk_ms_on: 0,
    sk_ms_cell: 0,
    sk_ms_at: 0,
    sk_ps_count: 0,
    sk_ps_cell: new Int16Array(PS_SAVE_MAX),
    sk_ps_x: new Uint8Array(PS_SAVE_MAX),
    sk_ps_y: new Uint8Array(PS_SAVE_MAX),
    sk_ps_at: new Int32Array(PS_SAVE_MAX),
    sk_ps_peak: new Uint8Array(PS_SAVE_MAX),
    sk_pass: 0,
    sk_hit_at: HIT_NEVER,
    sk_hits: 0,
    sk_lost_i: PLATE_NONE,
    sk_lost_press: 0,
    sk_dark: 0,                 // format 13: the Probe is dark
    sk_dark_pods: 0,            // what going dark cost: the pods that fell
    sk_dark_e: 0,               // and the supplies lost
    sk_dark_d: 0,
    sk_dark_s: 0,
    sk_skull: new Uint8Array(MAP_CELLS),   // one byte a cell: 1 where the pods that fell lie (a record of format 12 has none)
    ss_count: 0,
    ss_cell: new Int16Array(STRUCK_SAVE_MAX),
    ss_n: new Int32Array(STRUCK_SAVE_MAX),
  };
}
