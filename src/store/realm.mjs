// The reader of baked/realm.json (parity/bake-realm.mjs): the realm of one seed as the map and the expedition rules read it. The bytes come
// in from the caller; a bad file comes back as an error code. Plain records and typed arrays; the rules never change it, and ask it through
// the queries of state/realm.mjs.
import { MAP_W, MAP_H, MAP_CELLS, MAP_BLOCKS, CORE_COLOURS, START_MAX, REACH_MAX, NAMED_MAX } from '../data/expedition.mjs';
import { ID_MAX } from '../data/night.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { roam_new } from './roam.mjs';

export const REALM_OK = 0;
export const REALM_ERR_FORMAT = 1;
export const REALM_ERR_SIZE = 2;

// Does the file's map hold the sizes the game is built for?
function realm_size_ok(rec) {
  const sized = rec.mw === MAP_W && rec.mh === MAP_H && rec.blocks.length === MAP_CELLS * MAP_BLOCKS && rec.fade.length === CORE_COLOURS;
  const cells = rec.land.length === MAP_CELLS && rec.pass.length === MAP_CELLS && rec.island.length === MAP_CELLS &&
    rec.water.length === MAP_CELLS;
  return sized && cells && rec.start_places.length <= START_MAX;
}

function realm_new(rec) {
  return {
    seed: rec.seed,
    // filled by store/set.mjs from the seed's manifest (creatures_ranks): each Loika's place among the realm's by id
    loika_rank: new Int16Array(ID_MAX).fill(-1),
    // the seed's order of the names (rules/loika-names.mjs names_order, filled where a game begins): name_order[k] is the table place (from
    // 0) of the k-th name
    name_order: new Uint8Array(LOIKA_NAME_COUNT),
    land: Uint8Array.from(rec.land), pass: Uint8Array.from(rec.pass), island: Uint8Array.from(rec.island),
    water: Uint8Array.from(rec.water),
    blocks: Uint8Array.from(rec.blocks), fade: Uint8Array.from(rec.fade),
    start_n: rec.start_places.length, start_cell: new Int16Array(START_MAX).fill(-1), reach: new Int16Array(START_MAX * REACH_MAX).fill(-1),
    reach_n: new Uint8Array(START_MAX), named: new Int16Array(START_MAX * NAMED_MAX).fill(-1), named_n: new Uint8Array(START_MAX),
    col_ink: rec.colours.ink, col_night: rec.colours.night, col_void: rec.colours.void, col_sea: rec.colours.sea,
    col_slate: rec.colours.slate, col_bone: rec.colours.bone,
    col_orange: rec.colours.orange, col_amber: rec.colours.amber, col_cream: rec.colours.cream, col_white: rec.colours.white,
    col_stone: rec.colours.stone,
  };
}

// The cells each start reaches and names, from the file's lists by start cell. REALM_ERR_SIZE when a list is longer than the record holds.
function starts_fill(realm, rec) {
  for (let i = 0; i < realm.start_n; i++) {
    const cell = rec.start_places[i];
    const list = rec.reach[cell];
    if (list.length > REACH_MAX) return REALM_ERR_SIZE;
    realm.start_cell[i] = cell;
    realm.reach_n[i] = list.length;
    for (let k = 0; k < list.length; k++) realm.reach[i * REACH_MAX + k] = list[k];
    const named = rec.named[cell];
    if (named.length > NAMED_MAX) return REALM_ERR_SIZE;
    realm.named_n[i] = named.length;
    for (let k = 0; k < named.length; k++) realm.named[i * NAMED_MAX + k] = named[k];
  }
  return REALM_OK;
}

// rec: the parsed JSON. Returns { err, realm }. realm.start_cell[i] is the i-th place a first start offers; realm.reach[i * REACH_MAX + k]
// its k-th reached cell (realm.reach_n[i] of them).
export function realm_load(rec) {
  const out = { err: REALM_OK, realm: null };
  if (!rec || rec.format !== 1) { out.err = REALM_ERR_FORMAT; return out; }
  if (!realm_size_ok(rec)) { out.err = REALM_ERR_SIZE; return out; }
  const realm = realm_new(rec);
  roam_new(realm);
  out.err = starts_fill(realm, rec);
  if (out.err === REALM_OK) out.realm = realm;
  return out;
}
