// The cassettes of the realm the game is played on and where each is. The set (who owns each cassette and the words of its looks) is made
// from the realm's seed by the platform (platform/cassettes.mjs) every time a game is opened and handed in with cassette_set; it is not
// saved, since the seed makes it again. What the game keeps is where each cassette is (state, and for one on the ground its place and
// tile), saved as cas_* of store/save/record-map.mjs (format 44). A cassette is the set's k-th: the number is its name.
import {
  CASSETTE_MAX, CASSETTE_LOOKS_MAX, CASSETTE_WAITS, CASSETTE_GROUND, CASSETTE_CARRIED, CASSETTE_HOME, CASSETTE_NONE,
} from '../data/cassette.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { WORD_GROUND } from '../data/hold-words.mjs';

export function cassette_new() {
  return {
    // writer: cassette_set. How many the set holds (0 until the platform has made it), each one's owner
    // (a wild Loika's id) and the words of its looks, as lines the card says (the game's words for each look).
    count: 0,
    owner: new Int16Array(CASSETTE_MAX).fill(-1),
    look_n: new Uint8Array(CASSETTE_MAX),
    look_words: Array.from({ length: CASSETTE_MAX * CASSETTE_LOOKS_MAX }, () => ''),
    // each one as the Station made it (its genes), for the dock to hand over; null until set
    made: Array.from({ length: CASSETTE_MAX }, () => null),
    // the set's one rare cassette (a Loika's, past big) is 1, every other 0; made again with the set, not saved
    rare: new Uint8Array(CASSETTE_MAX),
    // writer: cassette_put, cassette_take, restore. Saved.
    state: new Uint8Array(CASSETTE_MAX),                    // CASSETTE_WAITS, _GROUND, _CARRIED or _HOME
    cell: new Int16Array(CASSETTE_MAX).fill(-1),            // the realm cell of the place one on the ground lies in
    x: new Uint8Array(CASSETTE_MAX),                        // its tile
    y: new Uint8Array(CASSETTE_MAX),
    // writer: cassette_card_set. The cassette whose card is open (✓ looked at it), CASSETTE_NONE for none. Not saved.
    card: CASSETTE_NONE,
  };
}

// The set the platform made: rows [{ owner, looks: [word, ...] }] in the set's order, at most CASSETTE_MAX, each at most CASSETTE_LOOKS_MAX
// looks. Where each one is stays as the record had it.
export function cassette_set(cassettes, rows) {
  cassettes.count = Math.min(rows.length, CASSETTE_MAX);
  cassettes.owner.fill(-1);
  cassettes.look_n.fill(0);
  cassettes.rare.fill(0);
  for (let k = 0; k < cassettes.count; k++) {
    cassettes.owner[k] = rows[k].owner;
    cassettes.made[k] = rows[k].made === undefined ? null : rows[k].made;
    cassettes.rare[k] = rows[k].rare === true ? 1 : 0;
    cassettes.look_n[k] = Math.min(rows[k].looks.length, CASSETTE_LOOKS_MAX);
    for (let i = 0; i < cassettes.look_n[k]; i++) cassettes.look_words[k * CASSETTE_LOOKS_MAX + i] = rows[k].looks[i];
  }
}

// Cassette `k` lies on tile (x, y) of the place at realm cell `cell`.
export function cassette_put(cassettes, k, cell, x, y) {
  cassettes.state[k] = CASSETTE_GROUND;
  cassettes.cell[k] = cell;
  cassettes.x[k] = x;
  cassettes.y[k] = y;
}

// Every cassette in the satchel went to the Station at a dock: it leaves the satchel and is the Station's to keep.
export function cassette_home(cassettes) {
  for (let k = 0; k < cassettes.count; k++) if (cassettes.state[k] === CASSETTE_CARRIED) cassettes.state[k] = CASSETTE_HOME;
}

// Cassette `k` is taken into the satchel: it lies on no tile now. Its
// cell stays: it is where it was found, which the dock hands the Station.
export function cassette_take(cassettes, k) {
  cassettes.state[k] = CASSETTE_CARRIED;
  cassettes.x[k] = 0;
  cassettes.y[k] = 0;
}

export function cassette_card_set(cassettes, k) {
  cassettes.card = k;
}

// The cassette of the set on tile (x, y) of the place at `cell`, lying on the ground, or CASSETTE_NONE.
export function cassette_at(cassettes, cell, x, y) {
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] === CASSETTE_GROUND && cassettes.cell[k] === cell && cassettes.x[k] === x && cassettes.y[k] === y) return k;
  }
  return CASSETTE_NONE;
}

// How many are in the satchel.
export function cassette_carried(cassettes) {
  let count = 0;
  for (let k = 0; k < cassettes.count; k++) if (cassettes.state[k] === CASSETTE_CARRIED) count += 1;
  return count;
}

// Is the cassette of the set's number `k` made yet and waiting for its owner's habits?
export function cassette_waits(cassettes, k) {
  return k < cassettes.count && cassettes.state[k] === CASSETTE_WAITS ? 1 : 0;
}

// The set's number of the `place`-th cassette in the satchel (in the set's order), or CASSETTE_NONE.
export function cassette_nth(cassettes, place) {
  let seen = 0;
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] !== CASSETTE_CARRIED) continue;
    if (seen === place) return k;
    seen += 1;
  }
  return CASSETTE_NONE;
}

// The cassettes the Companion hands the Station at a dock, as the rows of the shared save's `cassettes` (platform/station-old.mjs): every
// one in the satchel and every one already home, each with whose bed it was (the id and the name), what it carries (the words and the
// Station's own genes) and the realm's seed. Written again at every dock: the Station keeps each once (state.mjs keepCassettes).
function dock_row(cassettes, no, names, seed, land) {
  const owner = cassettes.owner[no],
    code = land && cassettes.cell[no] >= 0 ? land[cassettes.cell[no]] : -1,
    ground = code >= 0 && code <= 3 ? WORD_GROUND[code] : undefined,
    words = [];
  for (let i = 0; i < cassettes.look_n[no]; i++) words.push(cassettes.look_words[no * CASSETTE_LOOKS_MAX + i]);
  // the lands' codes 0..3 are meadow, pond, rock, wood; a ford or a cliff names no place
  const name = loika_name(names, owner);
  return { no, seed, owner, name, words, ...(ground ? { place: ground } : {}), cassette: cassettes.made[no] };
}

// `land`: the realm's land codes by cell (world.realm.land), to say where each was found.
export function cassette_dock_rows(cassettes, names, seed, land = null) {
  const rows = [];
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] !== CASSETTE_CARRIED && cassettes.state[k] !== CASSETTE_HOME) continue;
    rows.push(dock_row(cassettes, k, names, seed, land));
  }
  return rows;
}
