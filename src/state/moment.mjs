// What the wild creatures did this expedition (the reference's ex.momented and ex.stats.sheds): the acts each did, by its id, and the
// pods their moments dropped. Kept in g.moment, as the roster and the once-flags are; the save keeps the acts
// by moment_pack and moment_unpack, not the pods.
import { MOMENT_ID_N, REALM_ID_N, VISITOR_ID_BASE } from '../data/night.mjs';

export function moment_new() {
  return {
    // writer: moment_mark, moment_clear. The acts each did (MOMENT_ACT_* bits), by moment_slot of its id.
    acts: new Uint8Array(MOMENT_ID_N),
    sheds: 0,                       // writer: moment_count_shed, moment_clear. The pods the moments dropped.
  };
}

// The place of a creature's acts: its realm id, or for one that came in from the next cell the place after the realm's ids that its realm
// id (the id less VISITOR_ID_BASE) has. A visitor's acts are its own, as the reference keys them by the visitor's id.
function moment_slot(id) {
  return id >= VISITOR_ID_BASE ? REALM_ID_N + id - VISITOR_ID_BASE : id;
}

// The acts the creature of this id did.
export function moment_acts_of(moment, id) {
  return moment.acts[moment_slot(id)];
}

// The creature of this id did the act.
export function moment_mark(moment, id, act) {
  moment.acts[moment_slot(id)] |= act;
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

// The acts, two bits an id and four ids to a byte, written into `packed` (the save's list, MOMENT_ACTS_BYTES long).
export function moment_pack(moment, packed) {
  packed.fill(0);
  for (let slot = 0; slot < MOMENT_ID_N; slot++) packed[slot >> 2] |= moment.acts[slot] << ((slot & 3) * 2);
}

// The acts as moment_pack wrote them.
export function moment_unpack(moment, packed) {
  for (let slot = 0; slot < MOMENT_ID_N; slot++) moment.acts[slot] = (packed[slot >> 2] >> ((slot & 3) * 2)) & 3;
}
