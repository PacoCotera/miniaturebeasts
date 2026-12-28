// The adapter between the rewrite and the old Station: it turns dock_out into the Companion's part of the one
// JSON save the old Companion and the Station share, and reads dock_in out of the Station's part of it. The Station is used as it is, from
// the pin; it speaks no messages, only that file. It touches the store through two keys and no others: the Companion's id
// (`mbrw-companion-id-1`, the rewrite's own) and the shared save of the Station it is staged with (`<prefix>save-v8@<id>`). It never writes
// the Station's part, never writes another key of the Station's, never deletes a key and never calls the Caddy service. No `mb-` key of the
// live store is read or written: the prefix is the staged Station's `mbrw-`. Not C-shaped and never ported (the stand-in for the wire; the
// device has a link driver in its place, DECISIONS step 9c2). main hands it the two records.
import { DOCK_VER } from '../data/dock.mjs';
import { station_doc_make, station_wid, station_other_realm, station_other_began, OLD_SAVE_V } from './station-old-out.mjs';
import { station_in_read } from './station-old-in.mjs';

export const OLD_WROTE = 0;           // the document was written
export const OLD_HELD_NEWER = 1;      // the stored save is a newer build's: kept as it is, nothing written
export const OLD_HELD_BROKEN = 2;     // the stored bytes are not a save: kept as they are, nothing written
export const OLD_FAILED = 3;          // the store refused the write (full, blocked or private): play goes on in memory
export const OLD_BAD_OUT = 4;         // dock_out is a version this adapter does not know
export const OLD_OTHER_REALM = 5;     // the stored save holds a household of another world: kept as it is, nothing written

const ID_KEY = 'mbrw-companion-id-1';
const ID_RE = /^c[0-9a-z]{12}$/;
const ID_LETTERS = '0123456789abcdefghijklmnopqrstuvwxyz';

// The two keys of the adapter. `prefix` is the Station's key prefix: the staged copy's `mbrw-` (tools/stage-station.sh).
export function station_keys(prefix = 'mbrw-') {
  return { id: ID_KEY, save: (id) => prefix + 'save-v8@' + id };
}

// A Companion id the Station accepts (st/companions.mjs ID_RE): `c` and twelve letters or digits.
function station_id_make(rand) {
  let id = 'c';
  for (let i = 0; i < 12; i++) id += ID_LETTERS[Math.floor(rand() * 36)];
  return id;
}

// The adapter: its store (getItem, setItem), the Station's key prefix, the clock and the random source, when the realm in play
// began (a call, 0: not known), and its Companion id, made once and kept.
export function station_open(store, prefix, now, rand, began = () => 0) {
  const keys = station_keys(prefix);
  let id = null;
  try { id = store.getItem(keys.id); } catch { id = null; }
  if (id === null || !ID_RE.test(id)) {
    id = station_id_make(rand);
    try { store.setItem(keys.id, id); } catch { /* no storage: this visit only */ }
  }
  return { store, keys, id, now, began, last_sig: '' };
}

// What the stored save is: nothing, a save to build on, a newer build's, or bytes that are not a save (the reference's storedSave).
function stored_read(ad) {
  let raw = null;
  try { raw = ad.store.getItem(ad.keys.save(ad.id)); } catch { return { held: OLD_HELD_BROKEN, doc: null }; }
  if (raw === null) return { held: -1, doc: null };
  let doc = null;
  try { doc = JSON.parse(raw); } catch { return { held: OLD_HELD_BROKEN, doc: null }; }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc) || typeof doc.v !== 'number') return { held: OLD_HELD_BROKEN, doc: null };
  if (doc.v > OLD_SAVE_V) return { held: OLD_HELD_NEWER, doc: null };
  return { held: -1, doc };
}

// After dock_offer, and after any dock_take that changed what dock_out says: the document, with the Companion's save (`save`, its codec
// text) and the Station's part as it was stored. Returns OLD_*.
export function station_offer(ad, out, save, cassettes = [], landmarks = { names: [], kinds: [] }) {
  if (out.ver !== DOCK_VER) return OLD_BAD_OUT;
  const had = stored_read(ad);
  if (had.held >= 0) return had.held;
  if (station_other_realm(had.doc, station_wid(out.seed), ad.began())) return OLD_OTHER_REALM;
  const doc = station_doc_make(out, had.doc, { id: ad.id, at: ad.now() }, save, landmarks);
  doc.cassettes = cassettes;   // the cassettes the Companion has carried home (state/cassette.mjs cassette_dock_rows)
  try { ad.store.setItem(ad.keys.save(ad.id), JSON.stringify(doc)); } catch { return OLD_FAILED; }
  return OLD_WROTE;
}

// The identity of what a dock_in says, so that the same words read twice are told once.
function in_sig(inn) {
  const parts = [];
  for (const key of Object.keys(inn)) parts.push(typeof inn[key] === 'number' ? inn[key] : Array.from(inn[key]));
  return JSON.stringify(parts);
}

// On the `storage` event of the Station's save key, and once after each `mb-dock` the page sent: dock_in, filled from the Station's part.
// Returns 1 when `inn` holds something new, else 0 (the same words as the last read, no Station's part of this world yet, or a save that
// cannot be read, or one that holds a realm other than the Companion's: another world than `wid`, or one begun at another time).
// `inn` is the record main hands over (state/dock.mjs dock_in_new).
export function station_poll(ad, inn, wid) {
  const had = stored_read(ad);
  if (had.held >= 0 || had.doc === null || station_other_began(had.doc, ad.began())) return 0;
  if (station_in_read(had.doc, ad.id, inn, wid) === 0) return 0;
  const sig = in_sig(inn);
  if (sig === ad.last_sig) return 0;
  ad.last_sig = sig;
  return 1;
}

