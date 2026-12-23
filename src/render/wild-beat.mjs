// The idle beat of a wild one and the jiggle of her shake (the page's clock): which beat she is at, and which side she jiggles to.
import { WILD_BOB_MS, WILD_BOB_RATE, WILD_BOB_ID, WILD_JIGGLE_RATE } from '../data/effects.mjs';

// The count of the idle beats: each wild one has her own, moved on by her id. The bob is its low bit, the Loika's four frames its low two.
export function wild_beats(id, now) {
  return Math.floor(((now % WILD_BOB_MS) * WILD_BOB_RATE + id * WILD_BOB_ID) / WILD_BOB_MS);
}

// The jiggle's side, -1 or 1.
export function wild_jiggle(now) {
  return Math.floor((now * WILD_JIGGLE_RATE) / 1000) % 2 === 1 ? 1 : -1;
}
