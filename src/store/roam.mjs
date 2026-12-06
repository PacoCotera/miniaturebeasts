// The reader of a seed's roam.bin (a pack, docs/place-format-2.md 'The seed's other files'; land/seed-pack.mjs writes it): the kind of each
// cell edge, the gate's cell and the realm's creature list of a new game, put into the realm record once, when the seed is read. The edges
// and the list are views of the file's bytes, which stay alive with the record. A seed with no file (null) has no roam: every edge is
// shut, so no creature steps anywhere. A file that is not whole comes back as an error code, never a throw. The walkable part of the
// land (`comp`, store/roam-comp.mjs) is made from the edges once they are read.
import { MAP_CELLS } from '../data/expedition.mjs';
import { CR_MAX as ROSTER_MAX } from '../data/save-limits.mjs';
import { PACK_ROAM } from '../data/pack-file.mjs';
import { ROAM_T_HEAD, ROAM_T_EDGE, ROAM_T_CREATURES, ROAM_TABLES, ROAM_FIELDS } from '../data/seed-file.mjs';
import { roam_comp } from './roam-comp.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK } from './pack.mjs';

export const ROAM_OK = 0;
export const ROAM_ERR_FORMAT = 1;     // not a roam pack
export const ROAM_ERR_SIZE = 2;       // a table is not the length the game is built for

// The record's fields a realm has before any file is read (store/realm.mjs realm_load): every edge shut, no gate, no creatures.
export function roam_new(realm) {
  realm.edge = new Uint8Array(2 * MAP_CELLS).fill(255);
  realm.gate = -1;
  realm.roam_n = 0;
  realm.roam_cr = new Uint16Array(0);
  realm.comp = new Uint8Array(MAP_CELLS);
}

// bytes: the seed's roam.bin, or null for none. Returns ROAM_OK or the code it failed with.
export function roam_load(realm, bytes) {
  if (bytes === null || bytes === undefined) return ROAM_OK;
  const pack = pack_new();
  if (pack_open_n(bytes, PACK_ROAM, ROAM_TABLES, pack) !== PACK_OK) return ROAM_ERR_FORMAT;
  const head = pack_table_of(pack, ROAM_T_HEAD, 2);
  const edge = pack_table_of(pack, ROAM_T_EDGE, 2 * MAP_CELLS);
  const creatures = pack_table(pack, ROAM_T_CREATURES);
  if (head === null || edge === null || creatures === null) return ROAM_ERR_SIZE;
  if (creatures.length % ROAM_FIELDS !== 0 || creatures.length > ROSTER_MAX * ROAM_FIELDS) return ROAM_ERR_SIZE;
  realm.edge = edge;
  realm.gate = head[1];
  realm.roam_n = creatures.length / ROAM_FIELDS;
  realm.roam_cr = creatures;
  realm.comp = roam_comp(realm);
  return ROAM_OK;
}
