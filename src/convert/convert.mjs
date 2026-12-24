// The converter: the old save (parsed JSON, any version the reference's loader accepts, plus v8) to the rewrite's save record, and the list
// of every old field it did not carry. Pure: no storage, no clock (`now` is handed in), no throw. The answer is { err, record, dropped }:
// err is a SAVE_* code, record is null unless it is SAVE_OK, and dropped is a list of { field, count, step, why, listed } (scan.mjs): each
// field the record has no place for yet, with how many values it held and the plan step that will take it. The old save is read once and
// never written back in the old shape (plan part (a)).
import {
  SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_FIELD, MAP_CELLS, KNOWN_MAX, FOUND_MAX, MIBI_MAX, CARRY_MAX, REACH_MAX, FRUIT_MAX, CALLS_MAX,
  AFOOT_YES, AFOOT_NO, CARRY_NONE, CARRY_FRUIT, FACE_UP, FACE_DOWN, FACE_LEFT, FACE_RIGHT,
} from '../data/save-limits.mjs';
import { chain_run } from './chain.mjs';
import { ONCE_KEY } from '../data/once.mjs';
import { save_new } from '../store/save/record.mjs';
import {
  U32, I32_MIN, I32_MAX, BIG, scan_new, scan_int, scan_len, scan_fail, scan_add, scan_keys, scan_elems, scan_record, scan_index, is_record,
  is_absent,
} from './scan.mjs';
import { map_seen, map_creatures, map_cells, map_tokens, map_signs } from './convert_map.mjs';
import { conv_world_pods, conv_case, conv_bay, conv_trips } from './convert_hold.mjs';
import { conv_weather } from './convert_weather.mjs';
import { conv_strike, conv_skulls } from './convert_strike.mjs';
import { pieces_warm, pieces_tufts, pieces_gather } from './convert_pieces.mjs';
import { ID_MAX } from '../data/night.mjs';
import { conv_day_hab, conv_habits } from './convert_day.mjs';
import { conv_dock } from './convert_dock.mjs';
import { conv_pages } from './convert_pages.mjs';
import { DAY_OLD_TO_NEW } from '../store/save/migrate-54.mjs';

const TAKEN_TOP = [
  'v', 'seed', 'began', 'turn', 'expN', 'tier', 'deepRead', 'totalActions', 'nextId', 'realmRev', 'biomeV', 'shield', 'walkTurn',
  'probeSeen', 'carrySeen', 'lead',
  'known', 'found', 'met', 'carried', 'mibis', 'day', 'exp', 'regions', 'named', 'metIds', 'bay', 'trips', 'hold', 'habits', 'dockSeen',
    'retSeen', 'carryRefused', 'book', 'pages', 'seenAt', 'follow', 'looks'];

// The realm's own numbers.
function conv_realm(sc, rec, save) {
  rec.seed = scan_int(sc, save.seed, 0, U32, 0);
  rec.began = scan_int(sc, save.began, 0, BIG, 0);
  rec.turn = scan_int(sc, save.turn, 0, I32_MAX, 0);
  rec.exp_n = scan_int(sc, save.expN, 0, I32_MAX, 1);
  rec.tier = scan_int(sc, save.tier, 0, 255, 1);
  rec.deep_read = scan_int(sc, save.deepRead, 0, I32_MAX, 0);
  rec.total_actions = scan_int(sc, save.totalActions, 0, BIG, 0);
  rec.next_id = scan_int(sc, save.nextId, 1, I32_MAX, 1);
  rec.realm_rev = scan_int(sc, save.realmRev, 0, I32_MAX, 0);
  rec.biome_v = scan_int(sc, save.biomeV, 1, 255, 1);
  rec.shield = scan_int(sc, save.shield, 0, 255, 0);
  rec.dock_broken = save.shield === 0 ? 1 : 0;   // the reference writes 0 for a break and nothing before the Station's first word
  rec.walk_turn = scan_int(sc, save.walkTurn, -1, I32_MAX, -1);
  rec.probe_seen = scan_int(sc, save.probeSeen, 0, I32_MAX, 0);
  rec.carry_seen = scan_int(sc, save.carrySeen, 0, I32_MAX, 0);
  rec.lead_id = scan_int(sc, save.lead, I32_MIN, I32_MAX, -1);
  if (save.day && typeof save.day === 'object') {
    // the old game's day is 600 light
    rec.day_spent = DAY_OLD_TO_NEW * scan_int(sc, save.day.spent, 0, Math.floor(I32_MAX / DAY_OLD_TO_NEW), 0);
    rec.day_camps = scan_int(sc, save.day.camps, 0, I32_MAX, 0);
    conv_day_hab(sc, rec, save.day.hab);
    // pend: its storm cells are conv_weather's, the rest of it is counted there
    scan_keys(sc, 'day', save.day, ['spent', 'camps', 'pend', 'hab']);
  }
}

// The places he had entered when the last night passed or the last expedition ended (the reference's lastEntered): a flag a place.
function conv_last_in(sc, rec, cells) {
  const count = scan_len(sc, cells || [], MAP_CELLS);
  for (let i = 0; i < count; i++) rec.pl_last_in[scan_int(sc, cells[i], 0, MAP_CELLS - 1, 0)] = 1;
}

// The Calls he made in each place on this expedition (exp.callsAt, by cell). A count stops at a byte, as the game's own does. A key that is
// not a place cell is dropped and counted.
function conv_calls(sc, rec, calls_at) {
  const calls = scan_record(sc, calls_at);
  if (calls === null) return;
  for (const key of Object.keys(calls)) {
    const cell = scan_index(key, MAP_CELLS);
    if (cell < 0) { scan_add(sc, 'exp.callsAt{} (a key that is not a place cell)', 1); continue; }
    rec.pl_calls[cell] = Math.min(scan_int(sc, calls[key], 0, BIG, 0), CALLS_MAX);
  }
}

// The one region: its generator, its place in the atlas (the one row of the open lands), its map. Region 1 keeps the realm's
// seed (checked); a second region is dropped, counted.
function conv_region(sc, rec, save) {
  const region = save.regions[0];
  if (region.seed !== save.seed) scan_fail(sc, SAVE_ERR_BROKEN);
  rec.region_gen = scan_int(sc, region.gen, 0, 255, 7);
  const across = scan_int(sc, region.slot && region.slot[0], 0, 4, 2);
  const down = scan_int(sc, region.slot && region.slot[1], 0, 4, 2);
  rec.land_n = 1;
  rec.land_slot[0] = down * 5 + across;
  rec.land_played[0] = scan_int(sc, region.turnSeen, 0, I32_MAX, 0);
  scan_keys(sc, 'regions[]', region, ['gen', 'slot', 'turnSeen', 'map']);
  if (save.regions.length > 1) scan_add(sc, 'regions[2..]', save.regions.length - 1);
  const map = region.map;
  map_seen(sc, rec, map.seen || { rev: [], been: [], into: [], walked: {}, tile: {} });
  map_creatures(sc, rec, map.cr);
  map_cells(sc, rec, map.cells || {});
  map_signs(sc, rec, map.signs);
  conv_skulls(sc, rec, map.skulls);
  conv_last_in(sc, rec, map.lastEntered);
  // lastPos and lastStorm: the weather's anchor and where the turn said the storm was (convert_weather.mjs)
  scan_keys(sc, 'regions[].map', map, ['seen', 'cr', 'cells', 'pods', 'lastPos', 'lastStorm', 'skulls', 'lastEntered', 'signs']);
}

// Keeps who has been met and named: the ids in the order met (`metIds`), then any other named id. An id past the rewrite's table, or
// a name past its room, is counted as dropped.
function conv_named(sc, rec, save) {
  const named = is_record(save.named) ? save.named : {};
  const order = Array.isArray(save.metIds) ? save.metIds.map(String) : [];
  const keys = order.filter((k) => named[k]).concat(Object.keys(named).filter((k) => named[k] && !order.includes(k)));
  for (let i = 0; i < keys.length; i++) {
    const id = scan_index(keys[i], ID_MAX);
    if (id < 0) { scan_add(sc, 'named{} (an id past the rewrite\'s table)', 1); continue; }
    rec.named_id[rec.named_count] = id;
    rec.named_count += 1;
  }
}

// A list of species numbers (the kinds known, met, met on this walk) into `out`: how many it holds.
function kinds_list(sc, list, out) {
  const count = scan_len(sc, list, KNOWN_MAX);
  for (let i = 0; i < count; i++) out[i] = scan_int(sc, list[i], 0, 255, 0);
  return count;
}

// known and met: species numbers; found: each key to its code of data/once.mjs, in the order spent; carried: mibi ids. A list over its
// maximum is refused, never cut; a found key with no code is counted as dropped.
function conv_lists(sc, rec, save) {
  rec.known_count = kinds_list(sc, save.known, rec.known);
  rec.met_count = kinds_list(sc, save.met, rec.met);
  const found = scan_len(sc, save.found, FOUND_MAX);
  for (let i = 0; i < found; i++) {
    if (typeof save.found[i] !== 'string') { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const code = ONCE_KEY.indexOf(save.found[i]);
    if (code > 0) { rec.found[rec.found_count] = code; rec.found_count += 1; } else scan_add(sc, 'found[] (a key with no code)', 1);
  }
  rec.carried_count = scan_len(sc, save.carried, CARRY_MAX);
  for (let i = 0; i < rec.carried_count; i++) rec.carried_id[i] = scan_int(sc, save.carried[i], I32_MIN, I32_MAX, 0);
}

// The mibis: who they are. What each has done is not carried, and is dropped by field name.
function conv_mibis(sc, rec, save) {
  const count = scan_len(sc, save.mibis, MIBI_MAX);
  for (let i = 0; i < count; i++) {
    const mibi = save.mibis[i];
    rec.mibi_id[i] = scan_int(sc, mibi.id, I32_MIN, I32_MAX, 0);
    rec.mibi_sp[i] = scan_int(sc, mibi.sp, 0, 255, 0);
    rec.mibi_born[i] = scan_int(sc, mibi.born, 0, I32_MAX, 0);
    rec.mibi_bonded[i] = mibi.bonded ? 1 : 0;
    rec.mibi_since[i] = Math.floor(scan_int(sc, mibi.since, 0, BIG, 0) / 1000);   // real seconds, as the Station adapter reads it
    rec.mibi_released[i] = mibi.released ? 1 : 0;
    rec.mibi_name[i] = typeof mibi.name === 'string' ? mibi.name : '';
  }
  rec.mibi_count = count;
  scan_elems(sc, 'mibis[]', save.mibis, ['id', 'sp', 'name', 'born', 'bonded', 'since', 'released']);
}

const FACES = { up: FACE_UP, down: FACE_DOWN, left: FACE_LEFT, right: FACE_RIGHT };

// The creatures standing in the places of the expedition, and the fruit on the ground: place, id, kind, tile. The rest of
// a token is carried by map_tokens.
function conv_live(sc, rec, live) {
  const keys = Object.keys(live);
  const toks = [];
  const frs = [];
  const tfs = [];
  for (let i = 0; i < keys.length; i++) {
    const cell = scan_index(keys[i], MAP_CELLS);
    if (cell < 0) { scan_add(sc, 'exp.live{} (a key that is not a place cell)', 1); continue; }
    rec.lc_live[cell] = 1;   // a place with a live entry holds exactly its list, whatever it names (maybe none)
    for (const token of live[keys[i]].cr || []) toks.push([cell, token]);
    for (const fruit of live[keys[i]].fr || []) frs.push([cell, fruit]);
    pieces_gather(tfs, cell, live[keys[i]]);
    rec.fr_next[cell] = scan_int(sc, live[keys[i]].fid, 0, I32_MAX, 0);   // the place's next fruit id
    rec.pl_rain_on[cell] = live[keys[i]].rainOn ? 1 : 0;   // it was raining there at his last action in it
    scan_keys(sc, 'exp.live{}', live[keys[i]], ['cr', 'fr', 'fid', 'tf', 'strike', 'struck', 'rainOn']);
  }
  map_tokens(sc, rec, toks);
  conv_fruit(sc, rec, frs);
  pieces_tufts(sc, rec, tfs);
}

function conv_fruit(sc, rec, frs) {
  const count = scan_len(sc, frs, FRUIT_MAX);
  for (let i = 0; i < count; i++) {
    const fruit = frs[i][1];
    rec.fr_cell[i] = frs[i][0];
    rec.fr_id[i] = scan_int(sc, fruit.id, I32_MIN, I32_MAX, 0);
    rec.fr_x[i] = scan_int(sc, fruit.x, -1, 255, 0);
    rec.fr_y[i] = scan_int(sc, fruit.y, -1, 255, 0);
    rec.fr_put[i] = fruit.put ? 1 : 0;
  }
  rec.fr_count = count;
  scan_elems(sc, 'exp.live{}.fr[]', frs.map((fruit) => fruit[1]), ['id', 'x', 'y', 'put']);
}

// The cell lists of an expedition: the places in reach, and the places entered (a flag a place: order is read nowhere in the reference).
function conv_cells(sc, rec, ex) {
  rec.reach_count = scan_len(sc, ex.reach || [], REACH_MAX);
  for (let i = 0; i < rec.reach_count; i++) rec.reach[i] = scan_int(sc, ex.reach[i], 0, MAP_CELLS - 1, 0);
  const entered = scan_len(sc, ex.entered || [], MAP_CELLS);
  for (let i = 0; i < entered; i++) rec.pl_exp_in[scan_int(sc, ex.entered[i], 0, MAP_CELLS - 1, 0)] = 1;
}

const EXP_TAKEN = [
  'callsAt', 'pos', 'start', 'actions', 'range', 'hold', 'shield', 'smax', 'carry', 'patch', 'cargo', 'reach', 'entered', 'live', 'n',
  'nights', 'storm', 'fog', 'hadStorm', 'tripStorm', 'stormCells', 'warm', 'stray', 'mstrike', 'passWarned', 'hitAt', 'stats', 'dark',
  'darkRep', 'met', 'trail'
];
const CARGO_TAKEN = ['d', 'e', 's', 'pods', 'samples'];

// The expedition under way: where he stands, its own numbers, the supplies, what the walk has left in the places and the case; what none
// of these takes is counted. exp_cell is the place he is in: patch.key when he is afoot, else the map's pos.
function conv_exp(sc, rec, save) {
  const ex = save.exp;
  if (is_absent(ex)) { rec.afoot = AFOOT_NO; return; }
  const patch = ex.patch && typeof ex.patch === 'object' ? ex.patch : null;
  const cargo = ex.cargo && typeof ex.cargo === 'object' ? ex.cargo : {};
  rec.exp_on = 1;
  rec.afoot = patch && save.phase === 'patch' ? AFOOT_YES : AFOOT_NO;
  conv_exp_stand(sc, rec, ex, patch);
  conv_exp_numbers(sc, rec, ex);
  cargo_supplies(sc, rec, cargo);
  conv_exp_walk(sc, rec, ex);
  conv_case(sc, rec, cargo, 'exp.cargo');
  scan_keys(sc, 'exp', ex, EXP_TAKEN);
  scan_keys(sc, 'exp.cargo', cargo, CARGO_TAKEN);
  if (patch) scan_keys(sc, 'exp.patch', patch, ['x', 'y', 'dir']);
}

// Where he stands: the place's cell (the patch's key when he is afoot, else the map's pos), the tile and the way he faces.
function conv_exp_stand(sc, rec, ex, patch) {
  rec.exp_cell = scan_int(sc, patch && /^[0-9]+$/.test(String(patch.key)) ? +patch.key : ex.pos, 0, MAP_CELLS - 1, 0);
  rec.exp_x = scan_int(sc, patch && patch.x, 0, 255, 0);
  rec.exp_y = scan_int(sc, patch && patch.y, 0, 255, 0);
  rec.exp_facing = patch && Object.hasOwn(FACES, patch.dir) ? FACES[patch.dir] : FACE_UP;
}

// The expedition's own numbers: where it set out from, its range and hold, the actions spent, the light's Shield, the fruit in his
// hand when he holds one, and the expedition's number.
function conv_exp_numbers(sc, rec, ex) {
  rec.exp_start = scan_int(sc, ex.start, 0, MAP_CELLS - 1, 0);
  rec.exp_range = scan_int(sc, ex.range, 0, 255, 0);
  rec.exp_hold = scan_int(sc, ex.hold, 0, 255, 0);
  rec.exp_actions = scan_int(sc, ex.actions, 0, BIG, 0);
  rec.exp_shield = scan_int(sc, ex.shield, 0, 255, 0);
  rec.exp_smax = scan_int(sc, ex.smax, 0, 255, 0);
  if (ex.carry === 'fruit') rec.exp_carry = CARRY_FRUIT;
  else if (is_absent(ex.carry)) rec.exp_carry = CARRY_NONE;
  else scan_fail(sc, SAVE_ERR_FIELD);
  rec.exp_own_n = scan_int(sc, ex.n, 0, I32_MAX, 1);
}

// The supplies of a cargo (an expedition's, or the hold an old save keeps between two).
function cargo_supplies(sc, rec, cargo) {
  rec.cargo_d = scan_int(sc, cargo.d, 0, I32_MAX, 0);
  rec.cargo_e = scan_int(sc, cargo.e, 0, I32_MAX, 0);
  rec.cargo_s = scan_int(sc, cargo.s, 0, I32_MAX, 0);
}

// What the walk has left behind it: the nights that passed (state `days`), the kinds met (the crate sealed at the walk's end lists
// them), the places in reach and entered, the Calls made, who and what stands in the places and the stones still warm.
function conv_exp_walk(sc, rec, ex) {
  rec.exp_nights = scan_int(sc, ex.nights, 0, I32_MAX, 0);
  rec.exp_met_count = kinds_list(sc, ex.met || [], rec.exp_met);
  conv_cells(sc, rec, ex);
  conv_calls(sc, rec, ex.callsAt);
  conv_live(sc, rec, ex.live || {});
  pieces_warm(sc, rec, ex.warm);
}

// The hold an old save keeps between expeditions (a full Bay leaves the finds in it): supplies, pods and samples as an expedition's cargo
// is. Only when none is under way: an expedition's cargo is the hold.
function conv_hold(sc, rec, held) {
  const hold = scan_record(sc, held);
  if (hold === null) return;
  cargo_supplies(sc, rec, hold);
  conv_case(sc, rec, hold, 'hold');
  scan_keys(sc, 'hold', hold, CARGO_TAKEN);
}

// The pods lying, the Bay's crates and the trips: what the old save holds beside the expedition.
function conv_stock(sc, rec, save) {
  conv_world_pods(sc, rec, save.regions[0].map.pods);
  conv_bay(sc, rec, save.bay);
  conv_trips(sc, rec, save.trips);
  if (!save.exp) conv_hold(sc, rec, save.hold);
  else if (save.hold) scan_add(sc, 'hold', 1);
}

// The whole conversion: the chain first (a code when the loader would not play the bytes), then each part of the record. now: the date
// handed in, used only by the v8 step.
export function save_convert(old, now) {
  const run = chain_run(old, now);
  if (run.err !== SAVE_OK) return { err: run.err, record: null, dropped: [] };
  const save = run.save, rec = save_new(), sc = scan_new();
  conv_realm(sc, rec, save);
  conv_lists(sc, rec, save);
  conv_named(sc, rec, save);
  conv_pages(sc, rec, save);
  conv_habits(sc, rec, save.habits);
  conv_mibis(sc, rec, save);
  conv_dock(sc, rec, save);
  conv_region(sc, rec, save);
  conv_exp(sc, rec, save);
  conv_weather(sc, rec, save);
  conv_strike(sc, rec, save);
  conv_stock(sc, rec, save);
  scan_keys(sc, '', save, TAKEN_TOP);
  if (sc.err !== SAVE_OK) return { err: sc.err, record: null, dropped: [] };
  return { err: SAVE_OK, record: rec, dropped: sc.list };
}
