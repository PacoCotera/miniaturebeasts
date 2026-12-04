// What the rules read of a place's wild Loikas, made once when the place is loaded: the props that make sites (by family, on the tile they
// stand on), the tiles the ground is walked from, and who lives there (their ids in the realm's order, from baked/creatures.json). Plain
// records and typed arrays; the haunt rules fill `sites` from them.
import { PROP_FAM_MAX, CR_MAX, FIELD_CACHE_MAX, FAM_NONE, SPRITE_FLAG_HOLLOW } from '../data/creatures.mjs';
import { PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W } from '../data/place-file.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { sites_new } from '../state/sites.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { PACK_MANIFEST } from '../data/pack-file.mjs';
import {
  MANIFEST_T_HEAD, MANIFEST_T_HAS, MANIFEST_T_SIDES, MANIFEST_T_WAYS, MANIFEST_T_LOIKA_AT, MANIFEST_T_LOIKA, MANIFEST_TABLES,
} from '../data/seed-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK } from './pack.mjs';

export const CREATURES_OK = 0;
const CREATURES_ERR_FORMAT = 1;   // not a file of this format version
const CREATURES_ERR_PLACE = 2;    // the file has no row for this place
const CREATURES_ERR_SIZE = 3;     // a table of the manifest is not the length the game is built for
const PLACE_SIDES = 4;            // N, S, W, E

const START_MAX = 256;

function prop_add(cw, fam, x, y, hollow) {
  if (cw.prop_n >= PROP_FAM_MAX) return;
  cw.prop_fam[cw.prop_n] = fam;
  cw.prop_x[cw.prop_n] = x;
  cw.prop_y[cw.prop_n] = y;
  cw.prop_hollow[cw.prop_n] = hollow;
  cw.prop_n += 1;
}

function start_add(cw, x, y) {
  if (cw.start_n >= START_MAX) return;
  cw.start_x[cw.start_n] = x;
  cw.start_y[cw.start_n] = y;
  cw.start_n += 1;
}

// The manifest of a seed from its manifest.bin: { seed, has, sides, ways, loika_at, loika }, every table a view of the file's bytes and
// by cell (has[cell] 1 where the seed has a place; the cell's four sides; its ways in as bits; its Loikas' ids from loika[loika_at[cell]]
// up to loika[loika_at[cell + 1]]). Returns { err, manifest }: CREATURES_ERR_FORMAT for a file that is not whole, CREATURES_ERR_SIZE for a
// table that is not the length the game is built for.
export function manifest_load_pack(bytes) {
  const out = { err: CREATURES_OK, manifest: null };
  const pack = pack_new();
  if (pack_open_n(bytes, PACK_MANIFEST, MANIFEST_TABLES, pack) !== PACK_OK) { out.err = CREATURES_ERR_FORMAT; return out; }
  const head = pack_table_of(pack, MANIFEST_T_HEAD, 1);
  const has = pack_table_of(pack, MANIFEST_T_HAS, MAP_CELLS);
  const sides = pack_table_of(pack, MANIFEST_T_SIDES, MAP_CELLS * PLACE_SIDES);
  const ways = pack_table_of(pack, MANIFEST_T_WAYS, MAP_CELLS);
  const loika_at = pack_table_of(pack, MANIFEST_T_LOIKA_AT, MAP_CELLS + 1);
  const loika = pack_table(pack, MANIFEST_T_LOIKA);
  const tables = [head, has, sides, ways, loika_at, loika];
  if (tables.some((table) => table === null) || loika_at[MAP_CELLS] !== loika.length) { out.err = CREATURES_ERR_SIZE; return out; }
  out.manifest = { seed: head[0], has, sides, ways, loika_at, loika };
  return out;
}

// creatures_ranks for a manifest record (manifest_load_pack): a mark for each id that is there, then a running count over the marks.
export function creatures_ranks_pack(manifest, rank) {
  rank.fill(-1);
  for (const id of manifest.loika) if (id < rank.length) rank[id] = 0;
  let count = 0;
  for (let id = 0; id < rank.length; id++) if (rank[id] === 0) rank[id] = count++;
  return count;
}

// The realm's Loikas by id, from the seed's manifest (every place's list): rank[id] is how many of the realm's Loikas have a smaller id
// (the reference's rank, which her seeded name is read at), -1 for an id the realm has none of. rank is an Int16Array of ID_MAX places; an
// id past it is left out. Returns how many Loikas the realm has.
export function creatures_ranks(rec, rank) {
  const ids = [];
  for (const id of Object.keys(rec.places))
    for (const loika of rec.places[id].loika) if (loika >= 0 && loika < rank.length) ids.push(loika);
  ids.sort((first, second) => first - second);
  rank.fill(-1);
  for (let i = 0; i < ids.length; i++) rank[ids[i]] = i;
  return ids.length;
}

// The manifest's row of the place in a cell, or null for none. The manifest is keyed by the place's id, which the record does not hold.
function row_of_cell(rec, cell) {
  for (const id of Object.keys(rec.places)) if (rec.places[id].cell === cell) return rec.places[id];
  return null;
}

// The empty record of a place's creature world, with the manifest's row for the place.
function creatures_new(place, rec, row) {
  return {
    // 1 for each of the grid's openings that is not closed in the bake (rules/lines.mjs reads the closed ones)
    seed: rec.seed, cell: row.cell, ways: Uint8Array.from(row.ways),
    // the kind of each side N, S, W, E with every neighbour in range (docs/place-format.md: 0 open); a manifest of land f901589-1 has none,
    // so all open
    sides: Uint8Array.from(row.sides || [0, 0, 0, 0]),
    prop_n: 0, prop_fam: new Uint8Array(PROP_FAM_MAX), prop_x: new Int16Array(PROP_FAM_MAX), prop_y: new Int16Array(PROP_FAM_MAX),
    prop_hollow: new Uint8Array(PROP_FAM_MAX),
    start_n: 0, start_x: new Int16Array(START_MAX), start_y: new Int16Array(START_MAX),
    loika_n: 0, loika_id: new Int16Array(CR_MAX),
    sites: sites_new(),
    // the walking-distance fields kept for the next step, and the two lists a way round the others is made in (rules/creatures.mjs)
    field_n: 0, field_key: new Int16Array(FIELD_CACHE_MAX), field: [], shut: new Uint8Array(place.w * place.h),
    scratch: new Int16Array(place.w * place.h),
  };
}

// The props that make sites, on the tile each stands on (the place's pixel position less the apron).
function props_fill(cw, place, tiles) {
  for (let i = 0; i < place.prop_n; i++) {
    const kind = place.prop_kind[i];
    const fam = kind < tiles.sprite_fam.length ? tiles.sprite_fam[kind] : FAM_NONE;
    if (fam === FAM_NONE) continue;
    const hollow = (tiles.sprite_flag[kind] & SPRITE_FLAG_HOLLOW) !== 0 ? 1 : 0;
    prop_add(cw, fam, Math.floor(place.prop_x[i] / TILE) - APRON, Math.floor(place.prop_y[i] / TILE) - APRON, hollow);
  }
}

// The tiles the ground is walked from: the spawn, and each way in that is open, lit along its whole run (from..to, one based).
function starts_fill(cw, place, row) {
  start_add(cw, place.spawn_x, place.spawn_y);
  for (let i = 0; i < place.open_n; i++) {
    if (!row.ways[i]) continue;
    for (let k = place.open_from[i] - 1; k <= place.open_to[i] - 1; k++) {
      if (place.open_side[i] === PLACE_SIDE_N) start_add(cw, k, 0);
      else if (place.open_side[i] === PLACE_SIDE_S) start_add(cw, k, place.h - 1);
      else if (place.open_side[i] === PLACE_SIDE_W) start_add(cw, 0, k);
      else start_add(cw, place.w - 1, k);
    }
  }
}

// place: a place record (store/place.mjs); tiles: the tile set (store/tiles.mjs: what family of site each sprite makes and whether it is
// the hollow trunk); rec: the parsed baked/creatures.json. { err, cw }.
export function creatures_load(place, tiles, rec) {
  const out = { err: CREATURES_OK, cw: null };
  if (!rec || rec.format !== 1) { out.err = CREATURES_ERR_FORMAT; return out; }
  const row = row_of_cell(rec, place.cell);
  if (!row) { out.err = CREATURES_ERR_PLACE; return out; }
  const cw = creatures_new(place, rec, row);
  props_fill(cw, place, tiles);
  starts_fill(cw, place, row);
  for (let i = 0; i < row.loika.length && i < CR_MAX; i++) cw.loika_id[cw.loika_n++] = row.loika[i];
  out.cw = cw;
  return out;
}
