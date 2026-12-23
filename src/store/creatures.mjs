// What the rules read of a place's wild Loikas, made once when the place is loaded: the props that make sites (by family, on the tile they
// stand on), the tiles the ground is walked from, and who lives there (their ids in the realm's order, from the seed's manifest.bin). Plain
// records and typed arrays; the haunt rules fill `sites` from them.
import {
  PROP_FAM_MAX, CR_MAX, FIELD_CACHE_MAX, FAM_NONE, FAM_SWEEPS, FAM_REEDS, CREATURE_SORT, SPRITE_FLAG_HOLLOW,
} from '../data/creatures.mjs';
import { PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W } from '../data/place-file.mjs';
import { TILE, APRON, PROP_SORT_BIAS } from '../data/walk.mjs';
import { SPRITE_NO_CROWN } from '../data/tileset.mjs';
import { sites_new } from '../state/sites.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { PACK_MANIFEST } from '../data/pack-file.mjs';
import {
  MANIFEST_T_HEAD, MANIFEST_T_HAS, MANIFEST_T_SIDES, MANIFEST_T_WAYS, MANIFEST_T_LOIKA_AT, MANIFEST_T_LOIKA, MANIFEST_TABLES,
  MANIFEST_WAYS_BITS,
} from '../data/seed-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK } from './pack.mjs';

export const CREATURES_OK = 0;
export const CREATURES_ERR_FORMAT = 1;   // not a manifest pack
export const CREATURES_ERR_PLACE = 2;    // the manifest has no place in this cell
export const CREATURES_ERR_SIZE = 3;     // a table of the manifest is not the length the game is built for

const START_MAX = 256;
const PLACE_SIDES = 4;                   // N, S, W, E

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
export function manifest_load(bytes) {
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

// The realm's Loikas by id, from the seed's manifest (every place's list): rank[id] is how many of the realm's Loikas have a smaller id
// (the reference's rank, which her seeded name is read at), -1 for an id the realm has none of.
// rank is an Int16Array of ID_MAX places (one for every id of the realm's list); an
// id past it is left out. A mark for each id that is there, then a running count over the marks. Returns how many Loikas the realm has.
export function creatures_ranks(manifest, rank) {
  rank.fill(-1);
  for (const id of manifest.loika) if (id < rank.length) rank[id] = 0;
  let count = 0;
  for (let id = 0; id < rank.length; id++) if (rank[id] === 0) rank[id] = count++;
  return count;
}

// 1 for each of a place's `count` openings that is open, from the manifest's bits (bit i is the opening i). The manifest has bits for
// MANIFEST_WAYS_BITS openings: a place with more has the rest shut.
function ways_open(bits, count) {
  const ways = new Uint8Array(count);
  for (let i = 0; i < count && i < MANIFEST_WAYS_BITS; i++) ways[i] = (bits >> i) & 1;
  return ways;
}

// The empty record of a place's creature world, with the manifest's tables for the place.
function creatures_new(place, manifest) {
  const cell = place.cell;
  return {
    // 1 for each of the grid's openings that is not closed in the bake (rules/lines.mjs reads the closed ones)
    seed: manifest.seed, cell, ways: ways_open(manifest.ways[cell], place.open_n),
    // the kind of each side N, S, W, E with every neighbour in range (docs/place-format.md: 0 open)
    sides: manifest.sides.subarray(cell * PLACE_SIDES, (cell + 1) * PLACE_SIDES),
    prop_n: 0, prop_fam: new Uint8Array(PROP_FAM_MAX), prop_x: new Int16Array(PROP_FAM_MAX), prop_y: new Int16Array(PROP_FAM_MAX),
    prop_hollow: new Uint8Array(PROP_FAM_MAX),
    start_n: 0, start_x: new Int16Array(START_MAX), start_y: new Int16Array(START_MAX),
    loika_n: 0, loika_id: new Int16Array(CR_MAX),
    sites: sites_new(),
    // the walking-distance fields cached for the next move, and the two lists a way round the others is made in (rules/creatures.mjs)
    field_n: 0, field_key: new Int16Array(FIELD_CACHE_MAX), field: [], shut: new Uint8Array(place.width * place.height),
    scratch: new Int16Array(place.width * place.height),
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

// What a picture drawn over a mibi on a tile hides: a crown (drawn over everything) or a prop whose feet lie below hers (drawn after her)
// whose box holds the tile's middle. Tall grass and reeds are walked through and hide no one. Read from the place's own props and
// crowns once, when the place is loaded, so nothing is saved or baked (state/level.mjs level_hidden_at asks).
// The box [left, top, right, bottom] of sprite `kind` standing at (x, y) of the picture.
function sprite_box(tiles, kind, x, y) {
  const left = x - tiles.sprite_ax[kind], top = y - tiles.sprite_ay[kind];
  return [left, top, left + tiles.sprite_w[kind], top + tiles.sprite_h[kind]];
}

// Marks each tile of the place whose middle lies in `box`. `sort` is the prop's own sort: the tile is marked only when the prop is drawn
// after a mibi on it; -1 for a crown, which is drawn over everything.
function box_mark(hidden, place, box, sort) {
  for (let ty = 0; ty < place.height; ty++) {
    const cy = (ty + APRON) * TILE + 28;
    if (cy <= box[1] || cy >= box[3]) continue;
    if (sort >= 0 && sort - APRON * TILE - PROP_SORT_BIAS <= ty * TILE + CREATURE_SORT) continue;   // her feet are in front of it
    for (let tx = 0; tx < place.width; tx++) {
      const cx = (tx + APRON) * TILE + 24;
      if (cx > box[0] && cx < box[2]) hidden[ty * place.width + tx] = 1;
    }
  }
}

function hidden_fill(place, tiles) {
  const hidden = new Uint8Array(place.width * place.height);
  for (let i = 0; i < place.prop_n; i++) {
    const kind = place.prop_kind[i], fam = kind < tiles.sprite_fam.length ? tiles.sprite_fam[kind] : FAM_NONE;
    const crown = tiles.sprite_crown[kind];
    if (crown !== SPRITE_NO_CROWN) box_mark(hidden, place, sprite_box(tiles, crown, place.prop_x[i], place.prop_y[i]), -1);
    if (fam === FAM_SWEEPS || fam === FAM_REEDS) continue;
    box_mark(hidden, place, sprite_box(tiles, kind, place.prop_x[i], place.prop_y[i]), place.prop_sort[i]);
  }
  for (let i = 0; i < place.crown_n; i++) {
    box_mark(hidden, place, sprite_box(tiles, place.crown_kind[i], place.crown_x[i], place.crown_y[i]), -1);
  }
  return hidden;
}

// The tiles the ground is walked from: the spawn, and each way in that is open, lit along its whole run (from..to, one based).
function starts_fill(cw, place) {
  start_add(cw, place.spawn_x, place.spawn_y);
  for (let i = 0; i < place.open_n; i++) {
    if (!cw.ways[i]) continue;
    for (let k = place.open_from[i] - 1; k <= place.open_to[i] - 1; k++) {
      if (place.open_side[i] === PLACE_SIDE_N) start_add(cw, k, 0);
      else if (place.open_side[i] === PLACE_SIDE_S) start_add(cw, k, place.height - 1);
      else if (place.open_side[i] === PLACE_SIDE_W) start_add(cw, 0, k);
      else start_add(cw, place.width - 1, k);
    }
  }
}

// place: a place record (store/place.mjs); tiles: the tile set (store/tiles.mjs: what family of site each sprite makes and whether it is
// the hollow trunk); manifest: the seed's manifest (manifest_load). { err, cw }.
export function creatures_load(place, tiles, manifest) {
  const out = { err: CREATURES_OK, cw: null };
  if (!manifest) { out.err = CREATURES_ERR_FORMAT; return out; }
  if (manifest.has[place.cell] !== 1) { out.err = CREATURES_ERR_PLACE; return out; }
  const cw = creatures_new(place, manifest);
  props_fill(cw, place, tiles);
  cw.hidden = hidden_fill(place, tiles);
  starts_fill(cw, place);
  const loika = manifest.loika.subarray(manifest.loika_at[place.cell], manifest.loika_at[place.cell + 1]);
  cw.loika_n = Math.min(loika.length, CR_MAX);
  cw.loika_id.set(loika.subarray(0, cw.loika_n));
  out.cw = cw;
  return out;
}
