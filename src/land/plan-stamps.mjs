// The stamps (art/places/ldtk/stamps, baked/land-rules/stamps.json): the set pieces a plan places, as a table the baker hands in once.
//   land_stamps_make(json)             the table ST from the parsed file: n stamps, each
//                                      id (the stamp's word, an entry of ST.words: it is part of a hash), kind (STK_*), lands (the bits of
//                                      the land codes it stands on), w, h, ax, ay (its anchor), flip (1 when it may be mirrored east-west),
//                                      and its cells: rows h of w characters each, as character codes, at ST.rows[s * STAMP_CELLS ..]
//   ST.overhang, ST.nook, ST.cramped, ST.split   the stamps the plan names by id (-1 when the file has none)
//   stamp_pick(ST, kind, land, u)      the stamp of a kind a land may take that a share u of the list picks, or -1 for none
//   stamp_cell(ST, s, flip, i, j)      the character at column i, row j of the stamp, mirrored when flip is 1
import { STK_WORDS } from './plan-k.mjs';

const STAMP_CELLS = 64;
const LAND_WORDS = ['meadow', 'pond', 'rock', 'wood'];

function kind_code(word) {
  return STK_WORDS.indexOf(word);
}

function lands_mask(list) {
  let m = 0;
  for (const w of list) m |= 1 << LAND_WORDS.indexOf(w);
  return m;
}

function stamp_set(ST, s, st) {
  ST.words.push(st.id);
  ST.kind[s] = kind_code(st.kind);
  ST.lands[s] = lands_mask(st.lands);
  ST.w[s] = st.w;
  ST.h[s] = st.h;
  ST.ax[s] = st.anchor[0];
  ST.ay[s] = st.anchor[1];
  ST.flip[s] = st.flip === 'ew' ? 1 : 0;
  for (let j = 0; j < st.h; j++) for (let i = 0; i < st.w; i++) ST.rows[s * STAMP_CELLS + j * st.w + i] = st.rows[j].charCodeAt(i);
}

export function land_stamps_make(json) {
  const n = json.stamps.length;
  const ST = {
    n, words: [], kind: new Uint8Array(n), lands: new Uint8Array(n), w: new Uint8Array(n), h: new Uint8Array(n), ax: new Uint8Array(n),
    ay: new Uint8Array(n), flip: new Uint8Array(n), rows: new Uint8Array(n * STAMP_CELLS), overhang: -1, nook: -1, cramped: -1, split: -1,
  };
  for (let s = 0; s < n; s++) stamp_set(ST, s, json.stamps[s]);
  ST.overhang = ST.words.indexOf('overhang');
  ST.nook = ST.words.indexOf('bed-nook');
  ST.cramped = ST.words.indexOf('bed-cramped');
  ST.split = ST.words.indexOf('split-stone-ground');
  return ST;
}

// The stamps of a kind that a land may take, in the file's order: how many.
function of_kind(ST, kind, land) {
  let n = 0;
  for (let s = 0; s < ST.n; s++) if (ST.kind[s] === kind && ((ST.lands[s] >> land) & 1) === 1) n++;
  return n;
}

export function stamp_pick(ST, kind, land, u) {
  const n = of_kind(ST, kind, land);
  if (n === 0) return -1;
  let at = Math.floor(u * n) % n;
  for (let s = 0; s < ST.n; s++) {
    if (ST.kind[s] !== kind || ((ST.lands[s] >> land) & 1) === 0) continue;
    if (at === 0) return s;
    at--;
  }
  return -1;
}

export function stamp_cell(ST, s, flip, i, j) {
  const w = ST.w[s];
  return ST.rows[s * STAMP_CELLS + j * w + (flip === 1 ? w - 1 - i : i)];
}
