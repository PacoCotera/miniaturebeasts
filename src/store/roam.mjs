// The reader of a seed's baked roam data (tools/bake-roam.mjs, baked/land/<version>/seeds/<seed>/roam.json): the kind of each cell
// edge, the gate's cell and the realm's creature list of a new game, put into the realm record once, when the seed is read. A seed with
// no file (null) has no roam: every edge is shut, so no creature steps anywhere. A file that is not whole comes back as an error code,
// never a throw.
import { MAP_CELLS } from '../data/expedition.mjs';
import { CR_MAX as ROSTER_MAX } from '../data/save-limits.mjs';
import { PACK_ROAM } from '../data/pack-file.mjs';
import { ROAM_T_HEAD, ROAM_T_EDGE, ROAM_T_CREATURES, ROAM_TABLES, ROAM_FIELDS } from '../data/seed-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK } from './pack.mjs';

const ROAM_FORMAT = 1;
export const ROAM_OK = 0;
export const ROAM_ERR_FORMAT = 1;
export const ROAM_ERR_SIZE = 2;

// The record's fields a realm has before any file is read (store/realm.mjs realm_load): every edge shut, no gate, no creatures.
export function roam_new(realm) {
  realm.edge = new Uint8Array(2 * MAP_CELLS).fill(255);
  realm.gate = -1;
  realm.roam_n = 0;
  realm.roam_cr = new Int32Array(ROSTER_MAX * ROAM_FIELDS);
}

// bytes: the seed's roam.bin, or null for none. The edges and the creature list stay views of the file's bytes. Returns ROAM_OK or the code
// it failed with.
export function roam_load_pack(realm, bytes) {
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
  return ROAM_OK;
}

// rec: the parsed JSON, or null. Returns ROAM_OK or the code it failed with.
export function roam_load(realm, rec) {
  if (rec === null || rec === undefined) return ROAM_OK;
  if (rec.format !== ROAM_FORMAT) return ROAM_ERR_FORMAT;
  if (rec.edge.length !== 2 * MAP_CELLS || rec.cr.length > ROSTER_MAX) return ROAM_ERR_SIZE;
  for (let i = 0; i < rec.edge.length; i++) realm.edge[i] = rec.edge[i];
  realm.gate = rec.gate;
  realm.roam_n = rec.cr.length;
  for (let i = 0; i < rec.cr.length; i++) {
    if (rec.cr[i].length !== ROAM_FIELDS) return ROAM_ERR_SIZE;
    for (let k = 0; k < ROAM_FIELDS; k++) realm.roam_cr[i * ROAM_FIELDS + k] = rec.cr[i][k];
  }
  return ROAM_OK;
}
