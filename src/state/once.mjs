// The once-flags the player has spent, in the order they were spent (the reference's S.found): a one-time line said, a sign shown,
// a hint given, a tile of the Probe met. The game holds them as g.once. A flag is a code of data/once.mjs, never a string; the order
// is kept because the Probe's tile page lists what was met in that order. Each flag is spent once and never given back, so the list
// cannot outgrow the codes there are; only a load starts it over (once_clear).
import { FOUND_MAX } from '../data/save-limits.mjs';

export function once_new() {
  return {
    count: 0,                               // writer: once_spend, once_clear. How many flags are spent.
    code: new Uint8Array(FOUND_MAX),    // writer: once_spend, once_clear. Their codes, the first spent first.
  };
}

// Spends a flag; does nothing when it is spent already. Returns 1 when this spent it.
export function once_spend(once, code) {
  if (once_has(once, code) !== 0) return 0;
  once.code[once.count] = code;
  once.count += 1;
  return 1;
}

export function once_clear(once) {
  once.count = 0;
  once.code.fill(0);
}

export function once_has(once, code) {
  for (let i = 0; i < once.count; i++) if (once.code[i] === code) return 1;
  return 0;
}

// The code of the i-th flag spent.
export function once_at(once, i) {
  return once.code[i];
}
