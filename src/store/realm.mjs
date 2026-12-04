// The reader of baked/realm.json (parity/bake-realm.mjs): the realm of one seed as the map and the expedition rules read it. The bytes come
// in from the caller; a bad file comes back as an error code. Plain records and typed arrays; the rules never change it, and ask it through
// the queries of state/realm.mjs.
import { MAP_W, MAP_H, MAP_CELLS, MAP_BLOCKS, CORE_COLOURS, START_MAX, REACH_MAX, NAMED_MAX } from '../data/expedition.mjs';
import { ID_MAX } from '../data/night.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { PACK_REALM } from '../data/pack-file.mjs';
import {
  REALM_T_HEAD, REALM_T_LAND, REALM_T_PASS, REALM_T_ISLAND, REALM_T_WATER, REALM_T_BLOCKS, REALM_T_FADE, REALM_T_START, REALM_T_REACH_AT,
  REALM_T_REACH, REALM_T_NAMED_AT, REALM_T_NAMED, REALM_T_COLOURS, REALM_TABLES, REALM_COLOURS,
} from '../data/seed-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK } from './pack.mjs';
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

// The tables of a realm pack, each by its number, as views of the file's bytes; null where one is missing or is not the length the
// game is built for. The start places' lists (reach, named) are checked against where each starts.
function realm_tables(pack) {
  const tables = {
    head: pack_table_of(pack, REALM_T_HEAD, 1), land: pack_table_of(pack, REALM_T_LAND, MAP_CELLS),
    pass: pack_table_of(pack, REALM_T_PASS, MAP_CELLS), island: pack_table_of(pack, REALM_T_ISLAND, MAP_CELLS),
    water: pack_table_of(pack, REALM_T_WATER, MAP_CELLS), blocks: pack_table_of(pack, REALM_T_BLOCKS, MAP_CELLS * MAP_BLOCKS),
    fade: pack_table_of(pack, REALM_T_FADE, CORE_COLOURS), start: pack_table(pack, REALM_T_START),
    reach_at: pack_table(pack, REALM_T_REACH_AT), reach: pack_table(pack, REALM_T_REACH),
    named_at: pack_table(pack, REALM_T_NAMED_AT), named: pack_table(pack, REALM_T_NAMED),
    colours: pack_table_of(pack, REALM_T_COLOURS, REALM_COLOURS.length),
  };
  if (Object.values(tables).some((table) => table === null)) return null;
  const starts = tables.start.length;
  const lists_whole = tables.reach_at.length === starts + 1 && tables.named_at.length === starts + 1 &&
    tables.reach_at[starts] === tables.reach.length && tables.named_at[starts] === tables.named.length;
  return starts <= START_MAX && lists_whole ? tables : null;
}

// Each start's list out of `numbers` (it begins at at[i] and ends where the next one begins) into `into` at the fixed place the rules read
// it: list i at i * most, `count[i]` of them. Returns 0 when a list is longer than `most` or the starts are not in order.
function lists_spread(lists, most, into, count) {
  for (let i = 0; i < lists.at.length - 1; i++) {
    const first = lists.at[i];
    const length = lists.at[i + 1] - first;
    if (length < 0 || length > most) return 0;
    into.set(lists.numbers.subarray(first, first + length), i * most);
    count[i] = length;
  }
  return 1;
}

// The record of a realm from its tables: the map's tables stay views of the file; the start places' lists are copied to the fixed places
// (realm.reach[start * REACH_MAX + k]) the rules read.
function realm_make(tables) {
  const colour = (name) => tables.colours[REALM_COLOURS.indexOf(name)];
  const realm = {
    seed: tables.head[0],
    // filled by store/set.mjs from the seed's manifest (creatures_ranks): each Loika's place among the realm's by id
    loika_rank: new Int16Array(ID_MAX).fill(-1),
    // the seed's order of the names (rules/loika-names.mjs names_order, filled where a game begins): name_order[k] is the table place (from
    // 0) of the k-th name
    name_order: new Uint8Array(LOIKA_NAME_COUNT),
    land: tables.land, pass: tables.pass, island: tables.island, water: tables.water, blocks: tables.blocks, fade: tables.fade,
    start_n: tables.start.length, start_cell: new Int16Array(START_MAX).fill(-1), reach: new Int16Array(START_MAX * REACH_MAX).fill(-1),
    reach_n: new Uint8Array(START_MAX), named: new Int16Array(START_MAX * NAMED_MAX).fill(-1), named_n: new Uint8Array(START_MAX),
    col_ink: colour('ink'), col_night: colour('night'), col_void: colour('void'), col_sea: colour('sea'), col_slate: colour('slate'),
    col_bone: colour('bone'), col_orange: colour('orange'), col_amber: colour('amber'), col_cream: colour('cream'),
    col_white: colour('white'), col_stone: colour('stone'),
  };
  realm.start_cell.set(tables.start);
  return realm;
}

// bytes: the seed's realm.bin. Returns { err, realm }. realm.start_cell[i] is the i-th place a first start offers; realm.reach[i *
// REACH_MAX + k] its k-th reached cell (realm.reach_n[i] of them).
export function realm_load_pack(bytes) {
  const out = { err: REALM_OK, realm: null };
  const pack = pack_new();
  if (pack_open_n(bytes, PACK_REALM, REALM_TABLES, pack) !== PACK_OK) { out.err = REALM_ERR_FORMAT; return out; }
  const tables = realm_tables(pack);
  if (tables === null) { out.err = REALM_ERR_SIZE; return out; }
  const realm = realm_make(tables);
  roam_new(realm);
  const reach = { at: tables.reach_at, numbers: tables.reach };
  const named = { at: tables.named_at, numbers: tables.named };
  const reach_ok = lists_spread(reach, REACH_MAX, realm.reach, realm.reach_n);
  const named_ok = lists_spread(named, NAMED_MAX, realm.named, realm.named_n);
  if (reach_ok === 0 || named_ok === 0) { out.err = REALM_ERR_SIZE; return out; }
  out.realm = realm;
  return out;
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
