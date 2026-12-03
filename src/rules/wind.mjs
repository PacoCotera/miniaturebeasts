// The wind of a land (the reference's logic/ease.mjs windOf): steady through a part of the day, it may turn at the next one. A tiny hash of
// its own (not the dice of rules/dice.mjs), so the land is untouched: FNV-1a over the decimal digits of each number and the letters of each
// word, a mix after every part, then two folds. The reference divides the hash by 2^32 and compares; here the same tests are made on the
// whole number (a share of 4 is its top two bits, a share of 3 is its triple over 2^32, 0.35 is under WIND_TURN_UNDER), so each line has a
// C twin. Directions: 0 north, 1 east, 2 south, 3 west.
import {
  WIND_START, WIND_PRIME, WIND_PART_MIX, WIND_FOLD_MUL, WIND_TURN_UNDER, WIND_TAG, WIND_TAG_TURN, WIND_TAG_TO
} from '../data/wind.mjs';

// One part of the hash: the characters of a word (codes), then the part's mix.
function wind_word(h, word) {
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word[i], WIND_PRIME) >>> 0;
  return Math.imul(h ^ WIND_PART_MIX, WIND_PRIME) >>> 0;
}

// One part of the hash: the decimal digits of a whole number, most significant first, then the part's mix.
function wind_number(h, n) {
  let place = 1;
  while (place * 10 <= n) place *= 10;
  for (; place >= 1; place = Math.floor(place / 10)) h = Math.imul(h ^ (48 + (Math.floor(n / place) % 10)), WIND_PRIME) >>> 0;
  return Math.imul(h ^ WIND_PART_MIX, WIND_PRIME) >>> 0;
}

// The hash of (seed, word, cell) or, from step 1, of (seed, word, cell, step): a whole number of 32 bits.
function wind_hash(seed, word, cell, step) {
  let h = wind_number(WIND_START, seed);
  h = wind_word(h, word);
  h = wind_number(h, cell);
  if (step > 0) h = wind_number(h, step);
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, WIND_FOLD_MUL) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

// The wind of the land of realm cell `cell` in part of day `part` (day.mjs PART_*): the first heading from the seed, then at each part
// reached a turn with a share of 0.35, to one of the other three.
export function wind_at(seed, cell, part) {
  let w = wind_hash(seed, WIND_TAG, cell, 0) >>> 30;
  for (let i = 1; i <= part; i++) {
    if (wind_hash(seed, WIND_TAG_TURN, cell, i) >= WIND_TURN_UNDER) continue;
    const to = Math.floor(wind_hash(seed, WIND_TAG_TO, cell, i) * 3 / 4294967296);
    w = (w + 1 + to) % 4;
  }
  return w;
}
