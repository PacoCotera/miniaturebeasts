// The cassettes of the realm the game is played on and where each is. The set (the words of each one's looks and its kind) is made from the
// realm's seed by the platform (platform/cassettes.mjs) every time a game is opened and handed in with cassette_set; it is not saved, since
// the seed makes it again. What the game keeps is where each cassette is (state, its owner, and for one on the ground its land, place and
// tile), saved as cassette_* of store/save/record-map.mjs (format 60). A cassette is the set's k-th: the number is its name, and its
// kind's block of CASSETTE_BLOCK numbers (data/cassette.mjs) says its kind.
import {
  CASSETTE_MAX, CASSETTE_LOOKS_MAX, CASSETTE_WAITS, CASSETTE_GROUND, CASSETTE_CARRIED, CASSETTE_HOME, CASSETTE_SEALED, CASSETTE_NONE, CASSETTE_BLOCK,
} from '../data/cassette.mjs';
import { CASSETTE_BLOCK_SP, CASSETTE_NO_OWNER, CASSETTE_SPOT_STONE } from '../data/cassette-kinds.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { WORD_GROUND } from '../data/hold-words.mjs';

export function cassette_new() {
  return {
    // writer: cassette_set. One past the number of the last cassette made (0 until the platform has made the set), and the words of each
    // one's looks as lines the card says (the game's words for each look). A number with nothing made has look_n 0 and is skipped.
    count: 0,
    look_n: new Uint8Array(CASSETTE_MAX),
    look_words: Array.from({ length: CASSETTE_MAX * CASSETTE_LOOKS_MAX }, () => ''),
    // each one as the Station made it (its genes), for the dock to hand over; null until set
    made: Array.from({ length: CASSETTE_MAX }, () => null),
    // the set's one rare cassette of each kind is 1, every other 0; made again with the set, not saved
    rare: new Uint8Array(CASSETTE_MAX),
    // writer: cassette_put, cassette_take, cassette_home, restore. Saved.
    state: new Uint8Array(CASSETTE_MAX),                    // CASSETTE_WAITS, _GROUND, _CARRIED or _HOME
    owner: new Int16Array(CASSETTE_MAX).fill(CASSETTE_NO_OWNER),   // the wild one it lies by (set when it comes to lie), else -1
    land: new Uint8Array(CASSETTE_MAX).fill(LAND_MEADOWS),  // the land (its slot) of the place it lies in
    // by whom: bits 0-5 her name's place in her kind's table (names are per land, so it travels with the cassette; the kind is the block's),
    // bits 6-7 the spot (CASSETTE_SPOT_PLACE, _STOPS or _STONE)
    by: new Uint8Array(CASSETTE_MAX),
    cell: new Int16Array(CASSETTE_MAX).fill(-1),            // the realm cell of the place one on the ground lies in
    x: new Uint8Array(CASSETTE_MAX),                        // its tile
    y: new Uint8Array(CASSETTE_MAX),
    // writer: cassette_card_set. The cassette whose card is open (✓ looked at it), CASSETTE_NONE for none. Not saved.
    card: CASSETTE_NONE,
    // writer: cassette_visit_set. The realm cell of the place where a cassette came to lie on this visit, -1 for none. Not saved.
    visit: -1,
  };
}

// Is the set's number `k` made (the platform made a cassette for it)?
export function cassette_made(cassettes, k) {
  return k >= 0 && k < cassettes.count && cassettes.look_n[k] > 0 ? 1 : 0;
}

// The Companion's number of the kind of cassette `k`.
export function cassette_sp(k) {
  return CASSETTE_BLOCK_SP[Math.floor(k / CASSETTE_BLOCK)];
}

// The set the platform made: rows [{ no, rare, made, looks: [word, ...] }], each at most CASSETTE_LOOKS_MAX looks. Where each one is, and
// whose, stays as the record had it.
export function cassette_set(cassettes, rows) {
  cassettes.count = 0;
  cassettes.look_n.fill(0);
  cassettes.rare.fill(0);
  cassettes.made.fill(null);
  for (const row of rows) {
    const k = row.no;
    if (k < 0 || k >= CASSETTE_MAX) continue;
    cassettes.count = Math.max(cassettes.count, k + 1);
    cassettes.made[k] = row.made === undefined ? null : row.made;
    cassettes.rare[k] = row.rare === true ? 1 : 0;
    cassettes.look_n[k] = Math.min(row.looks.length, CASSETTE_LOOKS_MAX);
    for (let i = 0; i < cassettes.look_n[k]; i++) cassettes.look_words[k * CASSETTE_LOOKS_MAX + i] = row.looks[i];
  }
}

// Cassette `k` lies on `tile` (y * 256 + x) of the place at realm cell `cell` of land `land`.
export function cassette_put(cassettes, k, land, cell, tile) {
  cassettes.state[k] = CASSETTE_GROUND;
  cassettes.land[k] = land;
  cassettes.cell[k] = cell;
  cassettes.x[k] = tile & 255;
  cassettes.y[k] = tile >> 8;
}

// Cassette `k` lies by wild one `owner`'s place (her name's number `name`); `spot` says which (CASSETTE_SPOT_PLACE, _STOPS or _STONE).
export function cassette_own(cassettes, k, owner, spot, name) {
  cassettes.owner[k] = owner;
  cassettes.by[k] = (name & 63) | spot << 6;
}

// Where cassette `k` lies (CASSETTE_SPOT_PLACE, _STOPS or _STONE), and its owner's name number as it was met (0: none kept).
export function cassette_spot(cassettes, k) {
  return cassettes.by[k] >> 6;
}
// Does cassette `k` lie by a plain outcrop, so its words say "stone"?
export function cassette_stone(cassettes, k) {
  return cassette_spot(cassettes, k) === CASSETTE_SPOT_STONE ? 1 : 0;
}
export function cassette_name_no(cassettes, k) {
  return (cassettes.by[k] & 63) === 0 ? 0 : cassette_sp(k) * 256 + (cassettes.by[k] & 63);
}

// Every cassette in the satchel or sealed in a crate went to the Station at a dock: it leaves and is the Station's to keep.
export function cassette_home(cassettes) {
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] === CASSETTE_CARRIED || cassettes.state[k] === CASSETTE_SEALED) cassettes.state[k] = CASSETTE_HOME;
  }
}

// An End seals the satchel's cassettes into the crate: each leaves the satchel (state sealed) and its number goes into `into`, in the set's order.
// Returns how many.
export function cassette_seal(cassettes, into) {
  let count = 0;
  for (let k = 0; k < cassettes.count && count < into.length; k++) {
    if (cassettes.state[k] !== CASSETTE_CARRIED) continue;
    cassettes.state[k] = CASSETTE_SEALED;
    into[count] = k;
    count += 1;
  }
  return count;
}

// Cassette `k` is taken into the satchel: it lies on no tile now. Its
// cell stays: it is where it was found, which the dock hands the Station.
export function cassette_take(cassettes, k) {
  cassettes.state[k] = CASSETTE_CARRIED;
  cassettes.x[k] = 0;
  cassettes.y[k] = 0;
}

// A cassette came to lie in the place at `cell` (-1: he has left it): no other comes to lie there on this visit.
export function cassette_visit_set(cassettes, cell) {
  cassettes.visit = cell;
}

export function cassette_card_set(cassettes, k) {
  cassettes.card = k;
}

// The cassette of the set on tile (x, y) of the place at `cell` of land `land`, lying on the ground, or CASSETTE_NONE. A cell is the same
// number in every land, so the land is tested too.
export function cassette_at(cassettes, land, cell, x, y) {
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] === CASSETTE_GROUND && cassettes.land[k] === land && cassettes.cell[k] === cell && cassettes.x[k] === x
      && cassettes.y[k] === y) return k;
  }
  return CASSETTE_NONE;
}

// How many are in the satchel.
export function cassette_carried(cassettes) {
  let count = 0;
  for (let k = 0; k < cassettes.count; k++) if (cassettes.state[k] === CASSETTE_CARRIED) count += 1;
  return count;
}

// Is the cassette of the set's number `k` made and not yet lying anywhere?
export function cassette_waits(cassettes, k) {
  return cassette_made(cassettes, k) === 1 && cassettes.state[k] === CASSETTE_WAITS ? 1 : 0;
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
// one in the satchel and every one already home, each with whose place it was by (the id and the name, the spot) and where it was found
// (the land codes `land` by cell of the land in play, whose atlas slot is `slot`: 0..3 are meadow, pond, rock, wood; a ford or a cliff
// names no place), what it carries (the words and the Station's own genes) and the realm's seed. Written again at every dock: the
// Station keeps each once (state.mjs keepCassettes).
export function cassette_dock_rows(cassettes, seed, land = null, slot = LAND_MEADOWS) {
  const rows = [];
  for (let no = 0; no < cassettes.count; no++) {
    if (cassettes.state[no] !== CASSETTE_CARRIED && cassettes.state[no] !== CASSETTE_SEALED && cassettes.state[no] !== CASSETTE_HOME) continue;
    const owner = cassettes.owner[no], row = { no, seed, owner, name: loika_name_of(cassette_name_no(cassettes, no)), words: [], spot: cassette_spot(cassettes, no) };
    for (let i = 0; i < cassettes.look_n[no]; i++) row.words.push(cassettes.look_words[no * CASSETTE_LOOKS_MAX + i]);
    const ground = dock_ground(cassettes, no, land, slot);
    if (ground !== undefined) row.place = ground;
    row.cassette = cassettes.made[no];
    rows.push(row);
  }
  return rows;
}

// The word of the ground cassette `no` was found on, when the land in play (its codes by cell `land`, atlas slot `slot`) is its land.
function dock_ground(cassettes, no, land, slot) {
  const code = land && cassettes.cell[no] >= 0 && cassettes.land[no] === slot ? land[cassettes.cell[no]] : -1;
  return code >= 0 && code <= 3 ? WORD_GROUND[code] : undefined;
}
