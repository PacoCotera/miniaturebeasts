// What the rules read of a place's wild Loikas (step 5), made once when the place is loaded: the props that make sites (by family, on the tile they stand on), the tiles the ground is walked from,
// and who lives there (their ids in the realm's order, from baked/creatures.json). Plain records and typed arrays; the haunt rules fill `sites` from them.
import { PROP_FAM_MAX, CR_MAX, FIELD_CACHE_MAX, FAM_NONE, FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS } from '../data/creatures.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { sites_new } from '../state/sites.mjs';

export const CREATURES_OK = 0;
export const CREATURES_ERR_FORMAT = 1;   // not a file of this format version
export const CREATURES_ERR_PLACE = 2;    // the file has no row for this place

const START_MAX = 256;
const HOLLOW_KIND = 'tree-hollow';

// The family of a prop by the name of its sprite (the reference's famOf): tall grass, a tree, a boulder, a reed.
export function creatures_fam_of(name) {
  if (name.startsWith('tall-grass')) return FAM_SWEEPS;
  if (name.startsWith('tree-')) return FAM_TREES;
  if (name.startsWith('boulder')) return FAM_ROCKS;
  if (name.startsWith('reed')) return FAM_REEDS;
  return FAM_NONE;
}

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

// The realm's Loikas by id, from the seed's manifest (every place's list): rank[id] is how many of the realm's Loikas have a smaller id (the reference's rank, which her seeded name is read at), -1 for an id the
// realm has none of. rank is an Int16Array of ID_MAX places; an id past it is left out. Returns how many Loikas the realm has.
export function creatures_ranks(rec, rank) {
  const ids = [];
  for (const id of Object.keys(rec.places)) for (const loika of rec.places[id].loika) if (loika >= 0 && loika < rank.length) ids.push(loika);
  ids.sort((a, b) => a - b);
  rank.fill(-1);
  for (let i = 0; i < ids.length; i++) rank[ids[i]] = i;
  return ids.length;
}

// place: baked_place_load's place; sprites: the tile set's sprite table (each with the kind's name); rec: the parsed baked/creatures.json. { err, cw }.
export function creatures_load(place, sprites, rec) {
  const out = { err: CREATURES_OK, cw: null };
  if (!rec || rec.format !== 1) { out.err = CREATURES_ERR_FORMAT; return out; }
  const row = rec.places[place.id];
  if (!row) { out.err = CREATURES_ERR_PLACE; return out; }
  const grid = place.grid;
  const cw = {
    seed: rec.seed, cell: row.cell, ways: Uint8Array.from(row.ways),   // 1 for each of the grid's openings that is not closed in the bake (rules/lines.mjs reads the closed ones)
    sides: Uint8Array.from(row.sides || [0, 0, 0, 0]),   // the kind of each side N, S, W, E with every neighbour in range (docs/place-format.md: 0 open); a manifest of land f901589-1 has none, so all open
    prop_n: 0, prop_fam: new Uint8Array(PROP_FAM_MAX), prop_x: new Int16Array(PROP_FAM_MAX), prop_y: new Int16Array(PROP_FAM_MAX), prop_hollow: new Uint8Array(PROP_FAM_MAX),
    start_n: 0, start_x: new Int16Array(START_MAX), start_y: new Int16Array(START_MAX),
    loika_n: 0, loika_id: new Int16Array(CR_MAX),
    sites: sites_new(),
    // the walking-distance fields kept for the next step, and the two lists a way round the others is made in (rules/creatures.mjs)
    field_n: 0, field_key: new Int16Array(FIELD_CACHE_MAX), field: [], shut: new Uint8Array(grid.w * grid.h), scratch: new Int16Array(grid.w * grid.h),
  };
  for (let i = 0; i < place.props.length; i++) {
    const q = place.props[i];
    const s = sprites[q.kind];
    const fam = s ? creatures_fam_of(s.kind) : FAM_NONE;
    if (fam !== FAM_NONE) prop_add(cw, fam, Math.floor(q.x / TILE) - APRON, Math.floor(q.y / TILE) - APRON, s.kind === HOLLOW_KIND ? 1 : 0);
  }
  for (let i = 0; i < grid.feats.length; i++) if (grid.feats[i].tree === 'hollow') prop_add(cw, FAM_TREES, grid.feats[i].x, grid.feats[i].y, 1);
  start_add(cw, grid.spawn_x, grid.spawn_y);
  for (let i = 0; i < grid.openings.length; i++) {   // a way in is lit along its whole run: from..to, one based
    const o = grid.openings[i];
    if (!row.ways[i]) continue;
    for (let k = o.from - 1; k <= o.to - 1; k++) {
      if (o.side === 'N') start_add(cw, k, 0);
      else if (o.side === 'S') start_add(cw, k, grid.h - 1);
      else if (o.side === 'W') start_add(cw, 0, k);
      else start_add(cw, grid.w - 1, k);
    }
  }
  for (let i = 0; i < row.loika.length && i < CR_MAX; i++) cw.loika_id[cw.loika_n++] = row.loika[i];
  out.cw = cw;
  return out;
}
