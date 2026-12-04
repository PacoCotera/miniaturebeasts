// What the wild creatures did this expedition (the reference's ex.momented and ex.stats.sheds): the acts each did, by its id, and the
// pods their moments dropped. Run-time like the notes: the save has no field for them, so a save made mid-expedition loses them. Kept in
// g.moment, as the roster and the once-flags are.
import { ID_MAX } from '../data/night.mjs';

export function moment_new() {
  return {
    acts: new Uint8Array(ID_MAX),   // writer: moment_mark, moment_clear. By creature id, the acts it did (MOMENT_ACT_* bits).
    sheds: 0,                       // writer: moment_count_shed, moment_clear. The pods the moments dropped.
  };
}

// The creature of this id did the act.
export function moment_mark(moment, id, act) {
  moment.acts[id] |= act;
}

// A moment dropped a pod.
export function moment_count_shed(moment) {
  moment.sheds += 1;
}

// A set-out starts the expedition's acts and sheds over.
export function moment_clear(moment) {
  moment.acts.fill(0);
  moment.sheds = 0;
}
