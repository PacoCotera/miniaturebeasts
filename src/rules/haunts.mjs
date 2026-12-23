// Haunts and routines of the wild Loika (the reference's gen7/haunts.mjs, canon: the book's page on the wild Loika's routines). Pure: a
// function of the realm seed, a place's site list and the ids given; nothing is stored here and nothing is drawn. A site list is plain
// arrays: { n, k, x, y, hollow, id } (rules/sites.mjs makes it); a Loika's haunts are four places in it (NO_SITE for none). The order of
// every list and every draw is the reference's, so the same seed and id give her the same haunts.
import { cheb } from './cheb.mjs';
import { CAMP_RING } from '../data/prints.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import {
  SITE_MAX, SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND,
  SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_BED, SLOT_N, SLOT_TAG, NO_SITE, HAUNT_GAP,
  DOING_COPIES, DRIVE_LOW, DRIVE_HIGH, EFF_LOW, EFF_HIGH, CURIOUS_BELOW, HALF_DRAW, WARY_AT, RESTLESS_AT, LATE_AT,
  NIGHT_TWO_BELOW, BED_CHANGE_BELOW, ROUTINE_EARLY, ROUTINE_LATE, STAND_RING, TILE_KEY, RT_AFTERNOON, RT_DUSK,
} from '../data/creatures.mjs';
import { dice_draw_isisi, dice_draw_isis, dice_draw_isib, dice_draw_isii, dice_draw_isiis, dice_pick_index } from './dice.mjs';

function bit(k) {
  return 1 << k;
}
const KINDS_WATER = bit(SITE_REED) | bit(SITE_SHORE);
const KINDS_REED = bit(SITE_REED);
const KINDS_SWEEP = bit(SITE_SWEEP);
const KINDS_GROVE = bit(SITE_GROVE);
const KINDS_OUTCROP = bit(SITE_OUTCROP);
const KINDS_BED = bit(SITE_GROVE) | bit(SITE_SWEEP);
const KINDS_REAL = bit(SITE_REED) | bit(SITE_SHORE) | bit(SITE_SWEEP) | bit(SITE_GROVE) | bit(SITE_OUTCROP);

// Scratch sets, fixed in size as C statics would be: a set is made, used and left behind within one call.
const ORDER_LIST = set_new(SITE_MAX);   // farthest_of
const ROOM_LIST = set_new(SITE_MAX);   // room_slot
const BED_STRICT = set_new(SITE_MAX);   // bed_pick
const BED_POOL = set_new(SITE_MAX);
const BED_HOLLOW = set_new(SITE_MAX);
const BED_REST = set_new(SITE_MAX);
const FIRST_REAL = set_new(SITE_MAX);   // haunts_first
const FIRST_REEDS = set_new(SITE_MAX);
const FIRST_WATER = set_new(SITE_MAX);
const FIRST_CHOSEN = set_new(SLOT_N);
const NIGHT_OUT = new Int16Array(SLOT_N);   // haunts_night
const NIGHT_ORDER = new Int16Array(3);
const NIGHT_KEY = new Uint32Array(3);
const NIGHT_CANDS = set_new(SITE_MAX);
const NIGHT_OTHERS = set_new(SLOT_N);
const NIGHT_USED = set_new(SLOT_N);
const NIGHT_APART = set_new(SLOT_N);
const NIGHT_HOLLOW = set_new(SITE_MAX);

// A night's pick is tagged with a prefix, the night's number and a word ('n' + night + 'water'), written as
// character codes into one fixed buffer.
const TAG_MAX = 24;
const TAG = new Uint8Array(TAG_MAX);
function tag_make(prefix, night, word) {
  let length = 0;
  for (let i = 0; i < prefix.length; i++) TAG[length++] = prefix.charCodeAt(i);
  let digits = 1;
  for (let remaining = night; remaining >= 10; remaining = (remaining / 10) | 0) digits += 1;
  let remaining = night;
  for (let i = digits - 1; i >= 0; i--) {
    TAG[length + i] = 48 + (remaining % 10);
    remaining = (remaining / 10) | 0;
  }
  length += digits;
  for (let i = 0; i < word.length; i++) TAG[length++] = word.charCodeAt(i);
  return length;
}

// ---------- an individual: her doings, in whole percent ----------
// The record of one Loika: the realm's seed and her id, which every draw of her haunts is made from, and her three doings.
export function doings_new() {
  return { seed: 0, id: 0, wary: 0, drive: 0, late: 0, fed: 0 };
}

// Her doings, drawn from the species' pools by her own seed (the realm's seed and her id): two copies of each of the three open doings.
export function haunts_doings(seed, id, out) {
  out.seed = seed;
  out.id = id;
  let curious = 0;
  let drive = 0;
  let eff = 0;
  for (let copy = 0; copy < DOING_COPIES; copy++) {
    if (dice_draw_isisi(seed, 'loika', id, 'attitude', copy) < CURIOUS_BELOW) curious += 1;
    drive += dice_draw_isisi(seed, 'loika', id, 'drive', copy) < HALF_DRAW ? DRIVE_LOW : DRIVE_HIGH;
    eff += dice_draw_isisi(seed, 'loika', id, 'efficiency', copy) < HALF_DRAW ? EFF_LOW : EFF_HIGH;
  }
  out.wary = 100 - 50 * curious;
  out.drive = drive / DOING_COPIES;
  out.late = 100 - (((eff / DOING_COPIES) - EFF_LOW) * 100) / (EFF_HIGH - EFF_LOW);
}

export function haunts_is_late(doings) {
  return doings.late >= LATE_AT ? 1 : 0;
}
export function haunts_is_wary(doings) {
  return doings.wary >= WARY_AT ? 1 : 0;
}
function is_restless(doings) {
  return doings.drive >= RESTLESS_AT ? 1 : 0;
}

// ---------- lists of sites by place in the list ----------
// A set of sites: `at` holds their places in the site list and `n` says how many of its first entries are meant (the shared record of the
// pick functions below; a C struct of a fixed array and a count).
function set_new(max) {
  return { at: new Int16Array(max), count: 0 };
}
const NO_SITES = set_new(0);

function gap_of(sites, first, second) {
  return cheb(sites.x[first], sites.y[first], sites.x[second], sites.y[second]);
}

// Is the site at least HAUNT_GAP from each of the set (NO_SITE entries are none)?
function is_clear(sites, site, apart) {
  for (let i = 0; i < apart.count; i++) if (apart.at[i] !== NO_SITE && gap_of(sites, site, apart.at[i]) < HAUNT_GAP) return 0;
  return 1;
}

function is_in(set, site) {
  for (let i = 0; i < set.count; i++) if (set.at[i] === site) return 1;
  return 0;
}

// Into `out`, the sites of the kinds in mask, in the list's order, not among `skip` and at least HAUNT_GAP from each of `apart`.
function list_make(sites, mask, skip, apart, out) {
  out.count = 0;
  for (let site = 0; site < sites.count; site++) {
    if ((mask & bit(sites.kind[site])) === 0 || is_in(skip, site) || !is_clear(sites, site, apart)) continue;
    out.at[out.count++] = site;
  }
}

// Into `out`, the first `count` of the four haunts `held`, or all but the one of `slot` (-1 leaves none out).
function set_of_haunts(held, count, slot, out) {
  out.count = 0;
  for (let i = 0; i < count; i++) if (i !== slot) out.at[out.count++] = held[i];
}

// Into `out`, the sites of `set` that are hollow trunks.
function set_hollow(sites, set, out) {
  out.count = 0;
  for (let i = 0; i < set.count; i++) if (sites.hollow[set.at[i]]) out.at[out.count++] = set.at[i];
}

// pick: one of the set by the draw of the realm's seed, her id and the tag, or NO_SITE for an empty set.
function pick_of(set, doings, tag) {
  if (set.count === 0) return NO_SITE;
  return set.at[dice_pick_index(dice_draw_isis(doings.seed, 'pick', doings.id, tag), set.count)];
}

// The same pick with the tag held in the TAG buffer (its first tag_n characters).
function pick_of_tag(set, doings, tag_n) {
  if (set.count === 0) return NO_SITE;
  return set.at[dice_pick_index(dice_draw_isib(doings.seed, 'pick', doings.id, TAG, tag_n), set.count)];
}

// The set to pick a bed from: its hollow trunks (made into `hollow`) when there are any, else the whole set.
function hollow_or_all(sites, set, hollow) {
  set_hollow(sites, set, hollow);
  return hollow.count > 0 ? hollow : set;
}

function dist2(sites, site, from) {
  const dx = sites.x[site] - sites.x[from];
  const dy = sites.y[site] - sites.y[from];
  return dx * dx + dy * dy;
}

// Whether `first` goes before `other` in the order of distance from `from` (negative when it does): the nearer first, the farther first
// for a restless one, ties by the site's own number.
function order_before(sites, first, other, from, restless) {
  const d_first = dist2(sites, first, from);
  const d_other = dist2(sites, other, from);
  return (restless ? d_other - d_first : d_first - d_other) || sites.id[first] - sites.id[other];
}

// The set ordered by distance from `from`, in place (insertion sort: a total order, so stable or not is the same).
function order_by_distance(sites, order, from, restless) {
  for (let i = 1; i < order.count; i++) {
    const inserted = order.at[i];
    let j = i - 1;
    while (j >= 0 && order_before(sites, inserted, order.at[j], from, restless) < 0) {
      order.at[j + 1] = order.at[j];
      j -= 1;
    }
    order.at[j + 1] = inserted;
  }
}

// farthest: a restless one takes the far ones, a homebody the near ones: the set ordered by squared distance from `from` (then the site's
// own number), the first half (rounded up) picked from.
function farthest_of(sites, set, from, doings, tag) {
  if (set.count === 0) return NO_SITE;
  const order = ORDER_LIST;
  order.count = set.count;
  for (let i = 0; i < set.count; i++) order.at[i] = set.at[i];
  order_by_distance(sites, order, from, is_restless(doings));
  order.count = Math.max(1, Math.ceil(set.count / 2));
  return pick_of(order, doings, tag);
}

// ---------- three haunts and a bed, on day 0 ----------
// A slot takes a site of its kinds with room round it, else any site with room, else plain land with room: the farthest or the nearest of
// them by her drive. `taken` holds the haunts chosen so far, none of them taken again and each at a gap from the new one; the first of
// them, the water, is what the farthest and the nearest are measured from.
function room_slot(sites, doings, kinds, taken, tag) {
  const list = ROOM_LIST;
  list_make(sites, kinds, taken, taken, list);
  if (list.count === 0) list_make(sites, KINDS_REAL, taken, taken, list);
  if (list.count === 0) list_make(sites, bit(SITE_LAND), taken, taken, list);
  return farthest_of(sites, list, taken.at[0], doings, tag);
}

function count_kinds(sites, mask) {
  let count = 0;
  for (let site = 0; site < sites.count; site++) if (mask & bit(sites.kind[site])) count += 1;
  return count;
}

// The groves and sweeps that are none of her other haunts (`also` is one more site left out, NO_SITE for none), into out.
function bed_kind_sites(sites, chosen, also, out) {
  out.count = 0;
  for (let site = 0; site < sites.count; site++) {
    if ((KINDS_BED & bit(sites.kind[site])) === 0) continue;
    if (site !== chosen.at[2] && site !== chosen.at[0] && site !== also) out.at[out.count++] = site;
  }
}

// Into `out`, the members of `set` at a gap from the chosen haunts.
function set_clear(sites, set, chosen, out) {
  out.count = 0;
  for (let i = 0; i < set.count; i++) if (is_clear(sites, set.at[i], chosen)) out.at[out.count++] = set.at[i];
}

// The sites her bed may be, into BED_POOL: a grove or a sweep spaced from her three haunts (chosen: water, grass, third); else land spaced
// from them; else the groves and sweeps whatever their space; else those that the grass haunt does not hold.
function bed_pool(sites, chosen) {
  const strict = BED_STRICT;
  const pool = BED_POOL;
  bed_kind_sites(sites, chosen, chosen.at[1], strict);
  set_clear(sites, strict, chosen, pool);
  if (pool.count === 0) list_make(sites, bit(SITE_LAND), NO_SITES, chosen, pool);
  if (pool.count === 0) {
    pool.count = strict.count;
    for (let i = 0; i < strict.count; i++) pool.at[i] = strict.at[i];
  }
  if (pool.count === 0) bed_kind_sites(sites, chosen, NO_SITE, pool);
}

// The sites of every kind but plain land that are not her third haunt: the bed when nothing else holds.
function bed_rest(sites, third, out) {
  out.count = 0;
  for (let site = 0; site < sites.count; site++) if (sites.kind[site] !== SITE_LAND && site !== third) out.at[out.count++] = site;
}

// The bed: a grove or a sweep, a hollow before any other, never the third haunt; spaced from the rest when it can be. chosen holds
// her water, grass and third haunts.
function bed_pick(sites, doings, chosen) {
  bed_pool(sites, chosen);
  let bed = pick_of(hollow_or_all(sites, BED_POOL, BED_HOLLOW), doings, 'bed');
  if (bed === NO_SITE) {
    bed_rest(sites, chosen.at[2], BED_REST);
    bed = pick_of(BED_REST, doings, 'bed');
  }
  return bed === NO_SITE ? chosen.at[2] : bed;
}

// Her water haunt: a reed before a shore, a shore before any real site; NO_SITE when the place has none.
function water_haunt(sites, doings) {
  list_make(sites, KINDS_REED, NO_SITES, NO_SITES, FIRST_REEDS);
  list_make(sites, KINDS_WATER, NO_SITES, NO_SITES, FIRST_WATER);
  const first = FIRST_REEDS.count > 0 ? pick_of(FIRST_REEDS, doings, 'water') : pick_of(FIRST_WATER, doings, 'water');
  if (first !== NO_SITE) return first;
  list_make(sites, KINDS_REAL, NO_SITES, NO_SITES, FIRST_REAL);
  return pick_of(FIRST_REAL, doings, 'water');
}

// Her haunts on day 0 into hs (four places in the list). Returns 0 when the place has no site of her kind to start from.
export function haunts_first(doings, sites, hs) {
  const water_site = water_haunt(sites, doings);
  if (water_site === NO_SITE) return 0;
  const chosen = FIRST_CHOSEN;
  chosen.at.fill(NO_SITE);
  chosen.at[0] = water_site;
  chosen.count = 1;
  let grass_site = room_slot(sites, doings, KINDS_SWEEP, chosen, 'grass');
  if (grass_site === NO_SITE) grass_site = water_site;
  chosen.at[1] = grass_site;
  chosen.count = 2;
  const third_kinds = haunts_is_wary(doings) && count_kinds(sites, KINDS_OUTCROP) > 0 ? KINDS_OUTCROP : KINDS_GROVE;
  let third = room_slot(sites, doings, third_kinds, chosen, 'third');
  if (third === NO_SITE) third = grass_site;
  chosen.at[2] = third;
  chosen.count = 3;
  hs[SLOT_WATER] = water_site;
  hs[SLOT_GRASS] = grass_site;
  hs[SLOT_THIRD] = third;
  hs[SLOT_BED] = bed_pick(sites, doings, chosen);
  return 1;
}

// Are her four haunts at least HAUNT_GAP apart (a haunt that is none is apart from all)?
export function haunts_apart(sites, hs) {
  for (let i = 0; i < SLOT_N; i++) {
    for (let j = i + 1; j < SLOT_N; j++) {
      if (hs[i] !== NO_SITE && hs[j] !== NO_SITE && gap_of(sites, hs[i], hs[j]) < HAUNT_GAP) return 0;
    }
  }
  return 1;
}

// ---------- a night's change (canon 4): one or two of the three haunts change, her bed now and then ----------
function slot_kinds(sites, hs, slot) {
  if (slot === SLOT_WATER) return KINDS_WATER;
  if (slot === SLOT_GRASS) return KINDS_SWEEP;
  return sites.kind[hs[SLOT_THIRD]] === SITE_OUTCROP ? KINDS_OUTCROP : KINDS_GROVE;
}

// The three haunts that may change, in the order of the night's draws (a stable insertion sort on them), into NIGHT_ORDER.
function night_order(doings, night) {
  const order = NIGHT_ORDER;
  const key = NIGHT_KEY;
  order[0] = SLOT_WATER;
  order[1] = SLOT_GRASS;
  order[2] = SLOT_THIRD;
  for (let i = 0; i < 3; i++) key[i] = dice_draw_isiis(doings.seed, 'ord', doings.id, night, SLOT_TAG[order[i]]);
  for (let i = 1; i < 3; i++) {
    const moved = order[i];
    const moved_key = key[i];
    let j = i - 1;
    while (j >= 0 && key[j] > moved_key) {
      order[j + 1] = order[j];
      key[j + 1] = key[j];
      j -= 1;
    }
    order[j + 1] = moved;
    key[j + 1] = moved_key;
  }
}

// One haunt changes, in `out`: a site of its kinds with room round it, none of the four held. (The third haunt is changed once a night, so
// its kind is read before it has changed.)
function night_change_slot(doings, sites, out, night, slot) {
  set_of_haunts(out, SLOT_N, slot, NIGHT_OTHERS);
  set_of_haunts(out, SLOT_N, -1, NIGHT_USED);
  list_make(sites, slot_kinds(sites, out, slot), NIGHT_USED, NIGHT_OTHERS, NIGHT_CANDS);
  const site = pick_of_tag(NIGHT_CANDS, doings, tag_make('n', night, SLOT_TAG[slot]));
  if (site !== NO_SITE) out[slot] = site;
}

// Now and then her bed changes, in `out`: a grove or a sweep spaced from the three haunts, a hollow before any other.
function night_change_bed(doings, sites, out, night) {
  set_of_haunts(out, SLOT_N, -1, NIGHT_USED);
  set_of_haunts(out, 3, -1, NIGHT_APART);
  list_make(sites, KINDS_BED, NIGHT_USED, NIGHT_APART, NIGHT_CANDS);
  const tag_n = tag_make('nb', night, '');
  const site = pick_of_tag(hollow_or_all(sites, NIGHT_CANDS, NIGHT_HOLLOW), doings, tag_n);
  if (site !== NO_SITE) out[SLOT_BED] = site;
}

export function haunts_night(doings, hs, sites, night) {
  const out = NIGHT_OUT;
  for (let i = 0; i < SLOT_N; i++) out[i] = hs[i];
  const n_change = 1 + (dice_draw_isii(doings.seed, 'nchg', doings.id, night) < NIGHT_TWO_BELOW ? 1 : 0);
  night_order(doings, night);
  for (let rank = 0; rank < n_change; rank++) night_change_slot(doings, sites, out, night, NIGHT_ORDER[rank]);
  if (dice_draw_isii(doings.seed, 'bedchg', doings.id, night) < BED_CHANGE_BELOW) night_change_bed(doings, sites, out, night);
  for (let i = 0; i < SLOT_N; i++) hs[i] = out[i];
}

// Her haunts after `night` nights (the realm's turns): walked from day 0, a pure function of the seed and her id. Returns 0 with no haunts.
export function haunts_on(doings, sites, night, hs) {
  if (!haunts_first(doings, sites, hs)) return 0;
  for (let night_number = 1; night_number <= night; night_number++) haunts_night(doings, hs, sites, night_number);
  return 1;
}

// ---------- the routine: where she is by part of day ----------
// The slot she keeps at a routine part of day (RT_*): an early one is up and bedded before the dusk is done, a late one wakes slow and
// walks to her bed in the dusk. One he fed by hand (`fed`, set by the routine's walk and the habit) was told "be at her bed by dusk": from
// the afternoon she keeps it, late or not, so she is there when the dusk begins and her tell is the first one he can see.
export function haunts_slot(doings, rt_part) {
  if (doings.fed === 1 && (rt_part === RT_AFTERNOON || rt_part === RT_DUSK)) return SLOT_BED;
  return haunts_is_late(doings) ? ROUTINE_LATE[rt_part] : ROUTINE_EARLY[rt_part];
}

// The stand tile of a haunt: the site's own tile if free, else the nearest of the ring round it. free(ctx, x, y) says whether a tile can be
// stood on and is unoccupied. Returns the tile as y * TILE_KEY + x, or -1.
export function haunts_stand(sites, site, free, ctx, pick = 0) {
  if (site === NO_SITE) return -1;
  if (free(ctx, sites.x[site], sites.y[site])) return sites.y[site] * TILE_KEY + sites.x[site];
  return haunts_beside(sites.x[site], sites.y[site], free, ctx, pick);
}

// The `nth` tile (from 0, row by row) `free` takes on the ring of tiles `ring` from the tile `centre`, as y * TILE_KEY + x,
// or -1 when it has fewer.
function ring_nth(centre, ring, free, ctx, nth) {
  const cx = centre % TILE_KEY;
  const cy = (centre / TILE_KEY) | 0;
  let want = nth;
  for (let dy = -ring; dy <= ring; dy++) {
    for (let dx = -ring; dx <= ring; dx++) {
      const on_ring = Math.max(Math.abs(dx), Math.abs(dy)) === ring;
      if (on_ring && free(ctx, cx + dx, cy + dy) && want-- === 0) return (cy + dy) * TILE_KEY + (cx + dx);
    }
  }
  return -1;
}

// The tile east of (cx, cy) that `free` takes, else the one west of it, as y * TILE_KEY + x, or -1 when neither: a creature drawn from the
// side stands there to face (cx, cy).
export function haunts_side(cx, cy, free, ctx) {
  for (let dx = 1; dx >= -1; dx -= 2) if (free(ctx, cx + dx, cy)) return cy * TILE_KEY + cx + dx;
  return -1;
}

// The tile (y * TILE_KEY + x) `free` takes within STAND_RING tiles of (cx, cy), the nearest ring that has one first, not (cx, cy): the
// first of that ring, or with `pick` the `pick`th of its free tiles (round again to the first when the ring has fewer); -1 when none.
export function haunts_beside(cx, cy, free, ctx, pick = 0) {
  for (let ring = 1; ring <= STAND_RING; ring++) {
    let count = 0;
    while (ring_nth(cy * TILE_KEY + cx, ring, free, ctx, count) >= 0) count++;
    if (count > 0) return ring_nth(cy * TILE_KEY + cx, ring, free, ctx, pick % count);
  }
  return -1;
}

// The tile of the way down the walking distance `field`, one step on from tile `at` (y * TILE_KEY + x) that has `steps` steps to go: the
// first neighbour (up, down, left, right) nearer the target, or -1.
function way_next(lv, field, at, steps) {
  const width = lv.grid.width;
  for (let dir = 0; dir < 4; dir++) {
    const x = (at % TILE_KEY) + DIR_DX[dir];
    const y = ((at / TILE_KEY) | 0) + DIR_DY[dir];
    if (x < 0 || y < 0 || x >= width || y >= lv.grid.height) continue;
    if (field[y * width + x] >= 0 && field[y * width + x] < steps) return y * TILE_KEY + x;
  }
  return -1;
}

// The tile of the way down the walking distance `field` from tile `from` that lies nearest the camp, within CAMP_RING of it and fit for
// a print, by `fits` (the nearest first on a tie, from the start); -1 for none.
export function way_nearest(lv, camp, field, from, fits) {
  let best = -1;
  let gap = CAMP_RING + 1;
  let at = from;
  for (let steps = field[((from / TILE_KEY) | 0) * lv.grid.width + (from % TILE_KEY)]; at >= 0 && steps >= 0; steps--) {
    const tile_x = at % TILE_KEY;
    const tile_y = (at / TILE_KEY) | 0;
    const near = cheb(tile_x, tile_y, camp.at_x, camp.at_y);
    if (near < gap && fits(lv, tile_x, tile_y) === 1) { gap = near; best = at; }
    at = way_next(lv, field, at, steps);
  }
  return best;
}
