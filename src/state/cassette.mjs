// The cassettes of the realm the game is played on and where each is. The set (who owns each cassette and the words of its looks) is made
// from the realm's seed by the platform (platform/cassettes.mjs) every time a game is opened and handed in with cassette_set; it is not
// saved, since the seed makes it again. What the game keeps is where each cassette is (state, and for one on the ground its place and
// tile), saved as cas_* of store/save/record-map.mjs (format 44). A cassette is the set's k-th: the number is its name.
import { CASSETTE_MAX, CASSETTE_LOOKS_MAX, CAS_WAITS, CAS_GROUND, CAS_CARRIED, CAS_NONE } from '../data/cassette.mjs';

export function cassette_new() {
  return {
    // writer: cassette_set. How many the set holds (0 until the platform has made it), each one's owner (a wild Loika's id) and the words of
    // its looks, as lines the card says (the game's words for each look).
    n: 0,
    owner: new Int16Array(CASSETTE_MAX).fill(-1),
    look_n: new Uint8Array(CASSETTE_MAX),
    look_words: Array.from({ length: CASSETTE_MAX * CASSETTE_LOOKS_MAX }, () => ''),
    // writer: cassette_put, cassette_take, restore. Saved.
    state: new Uint8Array(CASSETTE_MAX),                    // CAS_WAITS, CAS_GROUND or CAS_CARRIED
    cell: new Int16Array(CASSETTE_MAX).fill(-1),            // the realm cell of the place one on the ground lies in
    x: new Uint8Array(CASSETTE_MAX),                        // its tile
    y: new Uint8Array(CASSETTE_MAX),
    // writer: cassette_card_set. The cassette whose card is open (✓ looked at it), CAS_NONE for none. Not saved.
    card: CAS_NONE,
  };
}

// The set the platform made: rows [{ owner, looks: [word, ...] }] in the set's order, at most CASSETTE_MAX, each at most CASSETTE_LOOKS_MAX
// looks. Where each one is stays as the record had it.
export function cassette_set(cas, rows) {
  cas.n = Math.min(rows.length, CASSETTE_MAX);
  cas.owner.fill(-1);
  cas.look_n.fill(0);
  for (let k = 0; k < cas.n; k++) {
    cas.owner[k] = rows[k].owner;
    cas.look_n[k] = Math.min(rows[k].looks.length, CASSETTE_LOOKS_MAX);
    for (let i = 0; i < cas.look_n[k]; i++) cas.look_words[k * CASSETTE_LOOKS_MAX + i] = rows[k].looks[i];
  }
}

// Cassette `k` lies on tile (x, y) of the place at realm cell `cell`.
export function cassette_put(cas, k, cell, x, y) {
  cas.state[k] = CAS_GROUND;
  cas.cell[k] = cell;
  cas.x[k] = x;
  cas.y[k] = y;
}

// Cassette `k` is taken into the satchel: it lies nowhere now.
export function cassette_take(cas, k) {
  cas.state[k] = CAS_CARRIED;
  cas.cell[k] = -1;
  cas.x[k] = 0;
  cas.y[k] = 0;
}

export function cassette_card_set(cas, k) {
  cas.card = k;
}

// The cassette of the set on tile (x, y) of the place at `cell`, lying on the ground, or CAS_NONE.
export function cassette_at(cas, cell, x, y) {
  for (let k = 0; k < cas.n; k++) {
    if (cas.state[k] === CAS_GROUND && cas.cell[k] === cell && cas.x[k] === x && cas.y[k] === y) return k;
  }
  return CAS_NONE;
}

// How many are in the satchel.
export function cassette_carried(cas) {
  let count = 0;
  for (let k = 0; k < cas.n; k++) if (cas.state[k] === CAS_CARRIED) count += 1;
  return count;
}

// Is the cassette of the set's number `k` made yet and waiting for its owner's habits?
export function cassette_waits(cas, k) {
  return k < cas.n && cas.state[k] === CAS_WAITS ? 1 : 0;
}

// The set's number of the `n`-th cassette in the satchel (in the set's order), or CAS_NONE.
export function cassette_nth(cas, n) {
  let seen = 0;
  for (let k = 0; k < cas.n; k++) {
    if (cas.state[k] !== CAS_CARRIED) continue;
    if (seen === n) return k;
    seen += 1;
  }
  return CAS_NONE;
}
