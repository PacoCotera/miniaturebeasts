// The hold: what the explorer carries. Three supplies capped at CAP each, the pods in the case (HOLD_PODS on tier 1) and the satchel: SATCHEL places, each holding one kind of sample, up to STACK of them.
// As the reference's addMat (tuning.mjs CAP) and habits.mjs stacks / stackRoom. Writes only through state/hold.mjs, which also holds the read-only queries of the stacks.
import { CAP, HOLD_PODS, SATCHEL, STACK, SAMPLE_MAX } from '../data/hold.mjs';
import { hold_set_mat, hold_pod_put, hold_pod_drop, hold_sample_put, hold_stack_count, hold_stack_size } from '../state/hold.mjs';

// How much more of supply k fits.
export function hold_mat_room(g, k) {
  return CAP - g.hold.mat[k];
}

// Puts n of supply k in, as many as fit; returns how many went in.
export function hold_mat_add(g, k, n) {
  const room = hold_mat_room(g, k);
  const got = n < room ? n : room;
  if (got > 0) hold_set_mat(g.hold, k, g.hold.mat[k] + got);
  return got;
}

// A free cradle in the case.
export function hold_pod_room(g) {
  return g.hold.pod_n < HOLD_PODS ? 1 : 0;
}

// A pod joins the case after the others. The caller has checked there is room.
export function hold_pod_add(g, ground, how, day) {
  hold_pod_put(g.hold, g.hold.pod_n, ground, how, day);
}

export function hold_pod_leave(g, at) {
  hold_pod_drop(g.hold, at);
}

// Whether one more sample of this kind fits: its stack is under STACK, or there is a free place for a new kind.
export function hold_sample_room(g, item) {
  const size = hold_stack_size(g.hold, item);
  if (size > 0) return size < STACK ? 1 : 0;
  return hold_stack_count(g.hold) < SATCHEL ? 1 : 0;
}

// Puts a sample in when it fits; returns 1 when it went in.
export function hold_sample_add(g, item, from) {
  if (g.hold.sample_n >= SAMPLE_MAX || hold_sample_room(g, item) === 0) return 0;
  hold_sample_put(g.hold, item, from);
  return 1;
}
