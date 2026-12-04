// Haunts and routines of the wild Loika (the reference's gen7/haunts.mjs, canon: the book's page on the wild Loika's routines). Pure: a function of the realm seed, a place's site list and the ids given;
// nothing is stored here and nothing is drawn. A site list is plain arrays: { n, k, x, y, hollow, id } (rules/sites.mjs makes it); a Loika's haunts are four places in it (NO_SITE for none).
// The order of every list and every draw is the reference's, so the same seed and id give her the same haunts.
import {
  SITE_MAX, SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND,
  SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_BED, SLOT_N, SLOT_TAG, NO_SITE, HAUNT_GAP,
  DOING_COPIES, DRIVE_LOW, DRIVE_HIGH, EFF_LOW, EFF_HIGH, CURIOUS_BELOW, HALF_DRAW, WARY_AT, RESTLESS_AT, LATE_AT,
  NIGHT_TWO_BELOW, BED_CHANGE_BELOW, ROUTINE_EARLY, ROUTINE_LATE, STAND_RING, TILE_KEY,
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

// Scratch lists, fixed in size as C statics would be: a list is made, used and left behind within one call, and a count says how much of
// it is meant.
const ORDER_LIST = new Int16Array(SITE_MAX);   // farthest_of
const ROOM_LIST = new Int16Array(SITE_MAX);   // room_slot
const BED_STRICT = new Int16Array(SITE_MAX);   // bed_pick
const BED_POOL = new Int16Array(SITE_MAX);
const BED_HOLLOW = new Int16Array(SITE_MAX);
const BED_REST = new Int16Array(SITE_MAX);
const FIRST_REAL = new Int16Array(SITE_MAX);   // haunts_first
const FIRST_REEDS = new Int16Array(SITE_MAX);
const FIRST_WATER = new Int16Array(SITE_MAX);
const FIRST_CHOSEN = new Int16Array(SLOT_N);
const FIRST_NOT = new Int16Array(SLOT_N);
const NIGHT_OUT = new Int16Array(SLOT_N);   // haunts_night
const NIGHT_ORDER = new Int16Array(3);
const NIGHT_KEY = new Uint32Array(3);
const NIGHT_CANDS = new Int16Array(SITE_MAX);
const NIGHT_OTHERS = new Int16Array(SLOT_N);
const NIGHT_USED = new Int16Array(SLOT_N);
const NIGHT_APART = new Int16Array(SLOT_N);
const NIGHT_HOLLOW = new Int16Array(SITE_MAX);

// A night's pick is tagged with a prefix, the night's number and a word ('n' + night + 'water'), written as character codes into
// one fixed buffer.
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
export function doings_new() {
  return { wary: 0, drive: 0, late: 0 };
}

// Her doings, drawn from the species' pools by her own seed (the realm's seed and her id): two copies of each of the three open doings.
export function haunts_doings(seed, id, out) {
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
function gap_of(sites, first, second) {
  return Math.max(Math.abs(sites.x[first] - sites.x[second]), Math.abs(sites.y[first] - sites.y[second]));
}

// Is the site at least HAUNT_GAP from each of the chosen (NO_SITE entries are none)?
function is_clear(sites, site, chosen, chosen_n) {
  for (let i = 0; i < chosen_n; i++) if (chosen[i] !== NO_SITE && gap_of(sites, site, chosen[i]) < HAUNT_GAP) return 0;
  return 1;
}

function is_in(list, count, site) {
  for (let i = 0; i < count; i++) if (list[i] === site) return 1;
  return 0;
}

// The sites of the kinds in mask, in the list's order, not among `not`, with room round them when `room` is set. Returns the count.
function list_make(sites, mask, not, not_n, chosen, chosen_n, room, out) {
  let count = 0;
  for (let site = 0; site < sites.n; site++) {
    if ((mask & bit(sites.k[site])) === 0) continue;
    if (is_in(not, not_n, site)) continue;
    if (room && !is_clear(sites, site, chosen, chosen_n)) continue;
    out[count++] = site;
  }
  return count;
}

// pick: one of the list by the draw of the realm's seed, her id and the tag, or NO_SITE for an empty list.
function pick_of(list, count, seed, id, tag) {
  if (count === 0) return NO_SITE;
  return list[dice_pick_index(dice_draw_isis(seed, 'pick', id, tag), count)];
}

// The same pick with the tag held in the TAG buffer (its first tag_n characters).
function pick_of_tag(list, count, seed, id, tag_n) {
  if (count === 0) return NO_SITE;
  return list[dice_pick_index(dice_draw_isib(seed, 'pick', id, TAG, tag_n), count)];
}

function dist2(sites, site, from) {
  const dx = sites.x[site] - sites.x[from];
  const dy = sites.y[site] - sites.y[from];
  return dx * dx + dy * dy;
}

// farthest: a restless one takes the far ones, a homebody the near ones: the list ordered by squared distance from `from` (then the site's
// own number), the first half (rounded up) picked from.
function farthest_of(sites, list, count, from, restless, seed, id, tag) {
  if (count === 0) return NO_SITE;
  const order = ORDER_LIST;
  for (let i = 0; i < count; i++) order[i] = list[i];
  for (let i = 1; i < count; i++) {   // insertion sort: a total order, so stable or not is the same
    const inserted = order[i];
    let j = i - 1;
    while (j >= 0) {
      const dv = dist2(sites, inserted, from);
      const dj = dist2(sites, order[j], from);
      const before = (restless ? dj - dv : dv - dj) || sites.id[inserted] - sites.id[order[j]];
      if (before >= 0) break;
      order[j + 1] = order[j];
      j -= 1;
    }
    order[j + 1] = inserted;
  }
  const top = Math.max(1, Math.ceil(count / 2));
  return pick_of(order, top, seed, id, tag);
}

// ---------- three haunts and a bed, on day 0 ----------
// A slot takes a site of its kinds with room round it, else any site with room, else plain land with room: the farthest or the nearest of them by her drive.
function room_slot(sites, doings, seed, id, kinds, not, not_n, tag, from, chosen, chosen_n) {
  const list = ROOM_LIST;
  let count = list_make(sites, kinds, not, not_n, chosen, chosen_n, 1, list);
  if (count === 0) count = list_make(sites, KINDS_REAL, not, not_n, chosen, chosen_n, 1, list);
  if (count === 0) count = list_make(sites, bit(SITE_LAND), not, not_n, chosen, chosen_n, 1, list);
  return farthest_of(sites, list, count, from, is_restless(doings), seed, id, tag);
}

function count_kinds(sites, mask) {
  let count = 0;
  for (let site = 0; site < sites.n; site++) if (mask & bit(sites.k[site])) count += 1;
  return count;
}

// The groves and sweeps that are none of her other haunts (`also` is one more site left out, NO_SITE for none), into out. Returns the
// count.
function bed_kind_sites(sites, third, water_site, also, out) {
  let count = 0;
  for (let site = 0; site < sites.n; site++) {
    if ((KINDS_BED & bit(sites.k[site])) === 0) continue;
    if (site !== third && site !== water_site && site !== also) out[count++] = site;
  }
  return count;
}

// The sites her bed may be, into BED_POOL: a grove or a sweep spaced from her three haunts (chosen: water, grass, third); else land spaced
// from them; else the groves and sweeps whatever their space; else those that the grass haunt does not hold. Returns the count.
function bed_pool(sites, chosen) {
  const water_site = chosen[0];
  const third = chosen[2];
  const strict = BED_STRICT;
  const strict_n = bed_kind_sites(sites, third, water_site, chosen[1], strict);
  const pool = BED_POOL;
  let pool_n = 0;
  for (let i = 0; i < strict_n; i++) if (is_clear(sites, strict[i], chosen, 3)) pool[pool_n++] = strict[i];
  if (pool_n === 0) {
    for (let site = 0; site < sites.n; site++) if (sites.k[site] === SITE_LAND && is_clear(sites, site, chosen, 3)) pool[pool_n++] = site;
  }
  if (pool_n === 0) {
    for (let i = 0; i < strict_n; i++) pool[pool_n++] = strict[i];
  }
  if (pool_n === 0) pool_n = bed_kind_sites(sites, third, water_site, NO_SITE, pool);
  return pool_n;
}

// The bed: a grove or a sweep, a hollow before any other, never the third haunt; spaced from the rest when it can be. chosen holds her
// water, grass and third haunts.
function bed_pick(sites, seed, id, chosen) {
  const third = chosen[2];
  const pool = BED_POOL;
  const pool_n = bed_pool(sites, chosen);
  const hol = BED_HOLLOW;
  let hol_n = 0;
  for (let i = 0; i < pool_n; i++) if (sites.hollow[pool[i]]) hol[hol_n++] = pool[i];
  let bed = hol_n > 0 ? pick_of(hol, hol_n, seed, id, 'bed') : pick_of(pool, pool_n, seed, id, 'bed');
  if (bed === NO_SITE) {
    const rest = BED_REST;
    let rest_n = 0;
    for (let site = 0; site < sites.n; site++) if (sites.k[site] !== SITE_LAND && site !== third) rest[rest_n++] = site;
    bed = pick_of(rest, rest_n, seed, id, 'bed');
  }
  return bed === NO_SITE ? third : bed;
}

// Her haunts on day 0 into hs (four places in the list). Returns 0 when the place has no site of her kind to start from.
export function haunts_first(seed, id, sites, doings, hs) {
  const real = FIRST_REAL;
  const real_n = list_make(sites, KINDS_REAL, real, 0, real, 0, 0, real);
  const reeds = FIRST_REEDS;
  const reed_n = list_make(sites, KINDS_REED, reeds, 0, reeds, 0, 0, reeds);
  const water = FIRST_WATER;
  const water_n = list_make(sites, KINDS_WATER, water, 0, water, 0, 0, water);
  let water_site = reed_n > 0 ? pick_of(reeds, reed_n, seed, id, 'water') : pick_of(water, water_n, seed, id, 'water');
  if (water_site === NO_SITE) water_site = pick_of(real, real_n, seed, id, 'water');
  if (water_site === NO_SITE) return 0;
  const chosen = FIRST_CHOSEN.fill(NO_SITE);
  chosen[0] = water_site;
  const not = FIRST_NOT;
  not[0] = water_site;
  let grass_site = room_slot(sites, doings, seed, id, KINDS_SWEEP, not, 1, 'grass', water_site, chosen, 1);
  if (grass_site === NO_SITE) grass_site = water_site;
  chosen[1] = grass_site;
  not[1] = grass_site;
  const third_kinds = haunts_is_wary(doings) && count_kinds(sites, KINDS_OUTCROP) > 0 ? KINDS_OUTCROP : KINDS_GROVE;
  let third = room_slot(sites, doings, seed, id, third_kinds, not, 2, 'third', water_site, chosen, 2);
  if (third === NO_SITE) third = grass_site;
  chosen[2] = third;
  hs[SLOT_WATER] = water_site;
  hs[SLOT_GRASS] = grass_site;
  hs[SLOT_THIRD] = third;
  hs[SLOT_BED] = bed_pick(sites, seed, id, chosen);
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
  return sites.k[hs[SLOT_THIRD]] === SITE_OUTCROP ? KINDS_OUTCROP : KINDS_GROVE;
}

export function haunts_night(seed, id, hs, sites, night) {
  const out = NIGHT_OUT;
  for (let i = 0; i < SLOT_N; i++) out[i] = hs[i];
  const n_change = 1 + (dice_draw_isii(seed, 'nchg', id, night) < NIGHT_TWO_BELOW ? 1 : 0);
  const order = NIGHT_ORDER;
  const key = NIGHT_KEY;
  order[0] = SLOT_WATER;
  order[1] = SLOT_GRASS;
  order[2] = SLOT_THIRD;
  for (let i = 0; i < 3; i++) key[i] = dice_draw_isiis(seed, 'ord', id, night, SLOT_TAG[order[i]]);
  for (let i = 1; i < 3; i++) {   // insertion sort on the draws, stable
    const moved = order[i];
    const kv = key[i];
    let j = i - 1;
    while (j >= 0 && key[j] > kv) {
      order[j + 1] = order[j];
      key[j + 1] = key[j];
      j -= 1;
    }
    order[j + 1] = moved;
    key[j + 1] = kv;
  }
  const cands = NIGHT_CANDS;
  for (let rank = 0; rank < n_change; rank++) {
    const slot = order[rank];
    const others = NIGHT_OTHERS;
    let others_n = 0;
    for (let slot_index = 0; slot_index < SLOT_N; slot_index++) if (slot_index !== slot) others[others_n++] = out[slot_index];
    const used = NIGHT_USED;
    for (let slot_index = 0; slot_index < SLOT_N; slot_index++) used[slot_index] = out[slot_index];
    const count = list_make(sites, slot_kinds(sites, hs, slot), used, 4, others, others_n, 1, cands);
    const site = pick_of_tag(cands, count, seed, id, tag_make('n', night, SLOT_TAG[slot]));
    if (site !== NO_SITE) out[slot] = site;
  }
  if (dice_draw_isii(seed, 'bedchg', id, night) < BED_CHANGE_BELOW) {
    const used = NIGHT_USED;
    for (let slot_index = 0; slot_index < SLOT_N; slot_index++) used[slot_index] = out[slot_index];
    const apart = NIGHT_APART;
    for (let slot_index = 0; slot_index < 3; slot_index++) apart[slot_index] = out[slot_index];
    const count = list_make(sites, KINDS_BED, used, 4, apart, 3, 1, cands);
    const hol = NIGHT_HOLLOW;
    let hol_n = 0;
    for (let i = 0; i < count; i++) if (sites.hollow[cands[i]]) hol[hol_n++] = cands[i];
    const tag_n = tag_make('nb', night, '');
    const site = hol_n > 0 ? pick_of_tag(hol, hol_n, seed, id, tag_n) : pick_of_tag(cands, count, seed, id, tag_n);
    if (site !== NO_SITE) out[SLOT_BED] = site;
  }
  for (let i = 0; i < SLOT_N; i++) hs[i] = out[i];
}

// Her haunts after `night` nights (the realm's turns): walked from day 0, a pure function of the seed and her id. Returns 0 with no haunts.
export function haunts_on(seed, id, sites, doings, night, hs) {
  if (!haunts_first(seed, id, sites, doings, hs)) return 0;
  for (let night_number = 1; night_number <= night; night_number++) haunts_night(seed, id, hs, sites, night_number);
  return 1;
}

// ---------- the routine: where she is by part of day ----------
// The slot she keeps at a routine part of day (RT_*): an early one is up and bedded before the dusk is done, a late one wakes slow and walks to her bed in the dusk.
export function haunts_slot(doings, rt_part) {
  return haunts_is_late(doings) ? ROUTINE_LATE[rt_part] : ROUTINE_EARLY[rt_part];
}

// The stand tile of a haunt: the site's own tile if free, else the nearest of the ring round it. free(ctx, x, y) says whether a tile can be
// stood on and is unoccupied. Returns the tile as y * TILE_KEY + x, or -1.
export function haunts_stand(sites, site, free, ctx) {
  if (site === NO_SITE) return -1;
  const sx = sites.x[site];
  const sy = sites.y[site];
  if (free(ctx, sx, sy)) return sy * TILE_KEY + sx;
  for (let ring = 1; ring <= STAND_RING; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === ring && free(ctx, sx + dx, sy + dy)) return (sy + dy) * TILE_KEY + (sx + dx);
      }
    }
  }
  return -1;
}
