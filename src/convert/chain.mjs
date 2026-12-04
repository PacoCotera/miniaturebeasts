// The migration chain: the old save, whatever shape the reference's loader accepted, brought to one shape (a v10 realm with its seen record
// folded, its carried list and its defaults filled). One function per step, each pure (the input is never changed) and returning a new
// object; the old save is JSON, so it is copied with structuredClone. Nothing here throws on a bad save: chain_check answers with a code
// first, and the steps run only on a save it let through. The reference's own steps are ported as they are, with the file they come from:
// src/logic/regions.mjs (migrate8, foldOldSeen, realmStatus), src/logic/seen.mjs (seenFromOld), src/logic/care.mjs (migrateCarried),
// index.html (load, worldFields).
import {
  MAP_CELLS, SAVE_V_PLAY, SAVE_V_FLAT, SAVE_V_RESET_MIN, SAVE_V_RESET_MAX, GEN_PLAYED, SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER,
  SAVE_ERR_RESET, SAVE_ERR_NOWORLD
} from '../data/save-limits.mjs';

const BIOME_V_NEWEST = 3;              // regions.mjs REALM_BIOME_V
const GOOD_CLOCK = Date.UTC(2026, 0, 1);   // a time before this is a clock that was never set (regions.mjs)
const MAP_KEYS = [
  'seen', 'signs', 'pins', 'cells', 'pods', 'cr', 'svy', 'svyF', 'opened', 'skulls', 'lastStorm', 'lastEntered', 'lastTrail', 'lastPos'
];
const OLD_SEEN_KEYS = ['revealed', 'visited', 'called', 'veil'];
const is_obj = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// What the loader would do with these bytes, as a code: SAVE_OK (the chain can run), or why not. The order is the reference's (index.html
// load, reset.mjs resetPlan, regions.mjs realmStatus).
export function chain_check(old) {
  if (!is_obj(old) || typeof old.v !== 'number') return SAVE_ERR_BROKEN;
  const refused = chain_check_version(old.v);
  if (refused !== SAVE_OK) return refused;
  return old.v === SAVE_V_FLAT ? chain_check_flat(old) : chain_check_play(old);
}

// Does the loader take a save of this version at all: SAVE_OK for the flat one and the realm one (their shapes are checked apart).
function chain_check_version(version) {
  if (version > SAVE_V_PLAY) return SAVE_ERR_NEWER;
  if (version >= SAVE_V_RESET_MIN && version <= SAVE_V_RESET_MAX && version !== SAVE_V_FLAT) return SAVE_ERR_RESET;
  return version === SAVE_V_FLAT || version === SAVE_V_PLAY ? SAVE_OK : SAVE_ERR_BROKEN;
}

// A save of the realm's version: no world at all, a biome newer than ours, then its regions and its first region's world.
function chain_check_play(old) {
  if (!Array.isArray(old.regions) && old.seed == null && is_obj(old.st)) return SAVE_ERR_NOWORLD;
  if (typeof old.biomeV === 'number' && old.biomeV > BIOME_V_NEWEST) return SAVE_ERR_NEWER;
  const regions = chain_check_regions(old.regions);
  return regions === SAVE_OK ? chain_check_world(old, old.regions[0].map) : regions;
}

// The realm's list of regions: each an object with a map (the shape first, for every region, then the generation).
function chain_check_regions(regions) {
  if (!Array.isArray(regions) || regions.length === 0) return SAVE_ERR_BROKEN;
  if (!regions.every((region) => is_obj(region) && is_obj(region.map))) return SAVE_ERR_BROKEN;
  return regions.every((region) => region.gen === GEN_PLAYED) ? SAVE_OK : SAVE_ERR_NEWER;
}

// The checks load() makes once a region is mounted: a seed, a creature list and a mibi list.
function chain_check_world(old, map) {
  if (typeof old.seed !== 'number' || !Array.isArray(map.cr) || !Array.isArray(old.mibis)) return SAVE_ERR_BROKEN;
  return SAVE_OK;
}

function chain_check_flat(old) {
  if (typeof old.seed !== 'number' || !Array.isArray(old.cr) || !Array.isArray(old.mibis)) return SAVE_ERR_BROKEN;
  const gen = old.gen == null ? 1 : old.gen;
  return gen === GEN_PLAYED ? SAVE_OK : SAVE_ERR_NEWER;
}

// An old save's seen fields (revealed, visited, called, veil, veilPre) in, the seen record out (seen.mjs seenFromOld). Every tile he had
// seen stays seen, nothing else opens.
function seen_from_old(old) {
  const sn = {
    f: 1, rev: new Array(MAP_CELLS).fill(0), been: new Array(MAP_CELLS).fill(0), into: new Array(MAP_CELLS).fill(0), walked: {}, tile: {}
  };
  if (Array.isArray(old.revealed)) old.revealed.forEach((value, cell) => { if (value) sn.rev[cell] = 1; });
  if (Array.isArray(old.visited)) old.visited.forEach((value, cell) => { if (value) sn.been[cell] = 1; });
  const called = old.called || {};
  for (const cell of Object.keys(called)) if (called[cell]) sn.walked[cell] = 1;
  const srcs = [old.veil, old.veilPre];
  for (let i = 0; i < srcs.length; i++) seen_fold_rows(sn, srcs[i], i === 0);
  return sn;
}

// A veil key that names a place's cell (not a cave's, which starts with c) marks the place as one he has been in.
function is_cell_key(key) {
  return key[0] !== 'c' && !isNaN(+key);
}

function seen_fold_rows(sn, src, is_veil) {
  const keys = Object.keys(src || {});
  for (let i = 0; i < keys.length; i++) {
    const rows = src[keys[i]];
    if (!Array.isArray(rows)) continue;
    if (!sn.tile[keys[i]]) sn.tile[keys[i]] = new Array(rows.length).fill(0);
    const tile = sn.tile[keys[i]];
    for (let y = 0; y < rows.length; y++) tile[y] = ((tile[y] || 0) | (rows[y] || 0)) >>> 0;
    if (is_veil && is_cell_key(keys[i])) sn.into[+keys[i]] = 1;
  }
}

// The old seen fields of a holder (a region's map, or a flat save) folded into its seen record, and dropped from it (regions.mjs
// foldOldSeen). pre: the object that may hold veilPre.
function seen_fold(holder, pre) {
  if (is_obj(holder.seen) && holder.seen.f === 1) { for (const k of OLD_SEEN_KEYS) delete holder[k]; return; }
  let any = 0;
  for (const k of OLD_SEEN_KEYS) if (Object.hasOwn(holder, k)) any = 1;
  if (!any) return;
  holder.seen = seen_from_old({ ...holder, veilPre: pre ? pre.veilPre : undefined });
  for (const k of OLD_SEEN_KEYS) delete holder[k];
  if (pre) delete pre.veilPre;
}

// The earliest real time the save holds (the Station's start, a mibi's `since`, a crate), else now (regions.mjs beganOf).
function began_of(save, now) {
  const mibi_times = (mibis) => (mibis || []).map((mibi) => mibi && mibi.since);
  const station = is_obj(save.st) ? [save.st.at, ...mibi_times(save.st.mibis)] : [];
  const crate_times = (save.bay || []).map((crate) => crate && crate.at);
  const times = [...station, ...mibi_times(save.mibis), ...crate_times].filter((value) => Number.isFinite(value) && value >= GOOD_CLOCK);
  return times.length ? Math.min(...times) : now;
}

// Step v8 -> v10 (regions.mjs migrate8): a flat save of one map becomes a realm of one region, the Meadows, at the centre of the atlas.
export function step_8_to_10(v8, now) {
  const save = structuredClone(v8);
  seen_fold(save, save);
  const map = {};
  for (const k of MAP_KEYS) if (k !== 'lastPos' && Object.hasOwn(save, k)) { map[k] = save[k]; delete save[k]; }
  if (is_obj(save.ui) && Object.hasOwn(save.ui, 'lastPos')) { map.lastPos = save.ui.lastPos; delete save.ui.lastPos; }
  const gen = save.gen == null ? 1 : save.gen;
  delete save.gen;
  const began = began_of(save, now);
  const g1 = {
    id: 'g1', n: 1, kind: 'home', biome: 'mixed', slot: [2, 2], ev: null, name: null, seed: save.seed, gen: gen, opened: began,
    openedTurn: 0,
    turnSeen: save.turn || 0, closes: null, closed: false, exploredN: 0, seenN: 0, map: map
  };
  return { ...save, v: SAVE_V_PLAY, began: began, here: 'g1', regions: [g1] };
}

// Step "seen folded": the realm's regions each hold the seen record; the old fields (revealed, visited, called, veil, veilPre) are read
// once into it. The reference does this at every mount, and its own v10 saves of the owner (his 180) still hold the old fields because the
// shape changed while v stayed 10.
function step_fold_seen(old) {
  const save = structuredClone(old);
  for (let i = 0; i < save.regions.length; i++) seen_fold(save.regions[i].map, save.regions[i].id === save.here ? save : null);
  return save;
}

// Step "carried": the one-slot `with` becomes the `carried` list (care.mjs migrateCarried), and the care fields get their defaults
// (normalizeCare, without the Station's released ids).
function step_carried(old) {
  const save = structuredClone(old);
  if (!Array.isArray(save.carried)) {
    const partner = save.with;
    save.carried = partner != null && save.mibis.some((match) => match.id === partner) ? [partner] : [];
    save.lead = partner ?? null;
    save.carrySeen = 0;
    delete save.with;
  }
  if (save.lead === undefined) save.lead = null;
  if (typeof save.carrySeen !== 'number') save.carrySeen = 0;
  if (!Array.isArray(save.carryRefused)) save.carryRefused = [];
  return save;
}

// The fields a new world has, which a save that lacks one is given (index.html worldFields; the map fields are the region's). A field
// present is kept as it is, whatever it holds.
function defaults() {
  return {
    turn: 0, expN: 1, trips: [], habits: {}, looks: {}, pages: {},
    day: { spent: 0, camps: 0, pend: { trail: [], storm: [] }, camp: null, hab: {} }, known: [], found: [], met: [], firsts: {},
    tier: 1, deepRead: 0, bay: [], hold: null, walkTurn: -1, probeSeen: 0, retSeen: [], phase: 'setup', ui: {}, exp: null, report: null,
      totalActions: 0, log: [], hist: [] };
}

// Step "defaults filled": every field a new world has and the save lacks, and a nextId counted from the ids the save holds when it has none
// (load() does both).
function step_fill(old) {
  const save = structuredClone(old);
  const start = defaults();
  for (const k of Object.keys(start)) if (!Object.hasOwn(save, k)) save[k] = start[k];
  if (!(Number.isInteger(save.nextId) && save.nextId > 0)) save.nextId = 1 + ids_max(save, /^[rpbn](\d+)$/);
  return save;
}

// The highest number in any string `id` of a save that the pattern matches, at any depth (index.html idsIn, nextId).
function ids_max(node, re) {
  let best = 0;
  if (Array.isArray(node)) for (const child of node) best = Math.max(best, ids_max(child, re));
  else if (is_obj(node)) {
    if (typeof node.id === 'string') { const match = re.exec(node.id); if (match) best = Math.max(best, +match[1]); }
    for (const k of Object.keys(node)) best = Math.max(best, ids_max(node[k], re));
  }
  return best;
}

// The whole chain: { err, save }. now is handed in (the date of v8's `began`); the clock is never read here.
export function chain_run(old, now) {
  const err = chain_check(old);
  if (err !== SAVE_OK) return { err: err, save: null };
  let save = old.v === SAVE_V_FLAT ? step_8_to_10(old, now) : old;
  save = step_fold_seen(save);
  save = step_carried(save);
  save = step_fill(save);
  return { err: SAVE_OK, save: save };
}
