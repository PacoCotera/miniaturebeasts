// Read-only queries on the end of an expedition for the screens (a screen never calls a rule): may End be pressed here, what it would do with the hold, and the tally "Brought home" and how it counts up.
// The reference's canSend, sealBranch, tallyTotals and tallyShown (commit f901589), in whole numbers. rules/end.mjs re-exports them and does the ending.
import { PHASE_MAP, PHASE_PLACE, MAP_CELLS } from '../data/expedition.mjs';
import { BAY } from '../data/cargo.mjs';
import { END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, END_BREAK, TALLY_N, TALLY_FROM, TALLY_TO } from '../data/end.mjs';
import { strike_dark } from './read-strike.mjs';
import { NO_LOIKA } from '../data/night.mjs';

// The expedition may be ended where it was set out from (the reference's ex.pos === ex.start): on the reach view at the start, or in the start's own place.
export function end_can_send(g) {
  return (g.phase === PHASE_MAP || g.phase === PHASE_PLACE) && g.cell === g.start_cell ? 1 : 0;
}

// The places he has been in on this expedition (the reference's ex.entered, made new at each set-out: reachLine :1624, rep.places :3913).
export function end_places(g) {
  let n = 0;
  for (let i = 0; i < MAP_CELLS; i++) n += g.place[i].exp_in;
  return n;
}

export function end_hold_empty(h) {
  return h.mat[0] === 0 && h.mat[1] === 0 && h.mat[2] === 0 && h.pod_n === 0 && h.sample_n === 0 ? 1 : 0;
}

// The place in the case of the sleeper's pod (the reference's isNightPod: a Loika's pod that slept through the night), or -1.
export function end_sleeper(h) {
  for (let i = 0; i < h.pod_n; i++) if (h.pod_loika[i] !== NO_LOIKA) return i;
  return -1;
}

// What End does with the hold (the reference's sealBranch). Nothing has been dug yet (the burrows are a later step's), so only a walk into a place counts as exploring.
export function end_branch(g) {
  if (strike_dark(g.strike) !== 0) return END_BREAK;   // a dark Probe's End is the break (:3887), whatever it explored
  if (end_places(g) === 0) return END_NOTHING;
  if (end_hold_empty(g.hold)) return END_EMPTY;
  if (g.bay.n >= BAY) return END_FULL;
  return end_sleeper(g.hold) >= 0 ? END_NIGHT : END_SEAL;
}

// The tally draws only where End seals a crate.
export function end_seals(g) {
  const b = end_branch(g);
  return b === END_NIGHT || b === END_SEAL ? 1 : 0;
}

// What the tally brings home: the pods in the case, the samples in the satchel, and the pages the walk wrote in the Log. out: TALLY_N numbers.
export function end_tally(g, out) {
  out[0] = g.hold.pod_n;
  out[1] = g.hold.sample_n;
  out[2] = g.pages;
}

// What each count shows e milliseconds into the tally: a stretch counts 0 to N evenly, one step more than N values so the last lands at its end. out: TALLY_N numbers.
export function end_tally_shown(tot, e, out) {
  for (let i = 0; i < TALLY_N; i++) {
    const a = TALLY_FROM[i];
    const b = TALLY_TO[i];
    if (e >= b) out[i] = tot[i];
    else if (e <= a) out[i] = 0;
    else {
      const n = Math.floor(((e - a) * (tot[i] + 1)) / (b - a));
      out[i] = n < tot[i] ? n : tot[i];
    }
  }
}
