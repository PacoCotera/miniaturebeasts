// Haunts and routines of the wild Loika (the reference's gen7/haunts.mjs, canon: the book's page on the wild Loika's routines). Pure: a function of the realm seed, a place's site list and the ids given;
// nothing is stored here and nothing is drawn. A site list is plain arrays: { n, k, x, y, hollow, id } (rules/sites.mjs makes it); a Loika's haunts are four places in it (NO_SITE for none).
// The order of every list and every draw is the reference's, so the same seed and id give her the same haunts.
import {
  SITE_MAX, SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND,
  SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_BED, SLOT_N, SLOT_TAG, NO_SITE, HAUNT_GAP,
  DOING_COPIES, DRIVE_LOW, DRIVE_HIGH, EFF_LOW, EFF_HIGH, CURIOUS_BELOW, HALF_DRAW, WARY_AT, RESTLESS_AT, LATE_AT,
  NIGHT_TWO_BELOW, BED_CHANGE_BELOW, ROUTINE_EARLY, ROUTINE_LATE, STAND_RING, TILE_KEY,
} from '../data/creatures.mjs';
import { dice_draw_isisi, dice_draw_isis, dice_draw_isii, dice_draw_isiis, dice_pick_index } from './dice.mjs';

const BIT = (k) => 1 << k;
const KINDS_WATER = BIT(SITE_REED) | BIT(SITE_SHORE);
const KINDS_REED = BIT(SITE_REED);
const KINDS_SWEEP = BIT(SITE_SWEEP);
const KINDS_GROVE = BIT(SITE_GROVE);
const KINDS_OUTCROP = BIT(SITE_OUTCROP);
const KINDS_BED = BIT(SITE_GROVE) | BIT(SITE_SWEEP);
const KINDS_REAL = BIT(SITE_REED) | BIT(SITE_SHORE) | BIT(SITE_SWEEP) | BIT(SITE_GROVE) | BIT(SITE_OUTCROP);

// ---------- an individual: her doings, in whole percent ----------
export function doings_new() {
  return { wary: 0, drive: 0, late: 0 };
}

// Her doings, drawn from the species' pools by her own seed (the realm's seed and her id): two copies of each of the three open doings.
export function haunts_doings(seed, id, out) {
  let curious = 0;
  let drive = 0;
  let eff = 0;
  for (let p = 0; p < DOING_COPIES; p++) {
    if (dice_draw_isisi(seed, 'loika', id, 'attitude', p) < CURIOUS_BELOW) curious += 1;
    drive += dice_draw_isisi(seed, 'loika', id, 'drive', p) < HALF_DRAW ? DRIVE_LOW : DRIVE_HIGH;
    eff += dice_draw_isisi(seed, 'loika', id, 'efficiency', p) < HALF_DRAW ? EFF_LOW : EFF_HIGH;
  }
  out.wary = 100 - 50 * curious;
  out.drive = drive / DOING_COPIES;
  out.late = 100 - (((eff / DOING_COPIES) - EFF_LOW) * 100) / (EFF_HIGH - EFF_LOW);
}

export function haunts_is_late(d) {
  return d.late >= LATE_AT ? 1 : 0;
}
export function haunts_is_wary(d) {
  return d.wary >= WARY_AT ? 1 : 0;
}
function is_restless(d) {
  return d.drive >= RESTLESS_AT ? 1 : 0;
}

// ---------- lists of sites by place in the list ----------
function gap_of(sites, a, b) {
  return Math.max(Math.abs(sites.x[a] - sites.x[b]), Math.abs(sites.y[a] - sites.y[b]));
}

// Is site s at least HAUNT_GAP from each of the chosen (NO_SITE entries are none)?
function is_clear(sites, s, chosen, chosen_n) {
  for (let i = 0; i < chosen_n; i++) if (chosen[i] !== NO_SITE && gap_of(sites, s, chosen[i]) < HAUNT_GAP) return 0;
  return 1;
}

function is_in(list, n, s) {
  for (let i = 0; i < n; i++) if (list[i] === s) return 1;
  return 0;
}

// The sites of the kinds in mask, in the list's order, not among `not`, with room round them when `room` is set. Returns the count.
function list_make(sites, mask, not, not_n, chosen, chosen_n, room, out) {
  let n = 0;
  for (let s = 0; s < sites.n; s++) {
    if ((mask & BIT(sites.k[s])) === 0) continue;
    if (is_in(not, not_n, s)) continue;
    if (room && !is_clear(sites, s, chosen, chosen_n)) continue;
    out[n++] = s;
  }
  return n;
}

// pick: one of the list by the draw of the realm's seed, her id and the tag, or NO_SITE for an empty list.
function pick_of(list, n, seed, id, tag) {
  if (n === 0) return NO_SITE;
  return list[dice_pick_index(dice_draw_isis(seed, 'pick', id, tag), n)];
}

// farthest: a restless one takes the far ones, a homebody the near ones: the list ordered by squared distance from `from` (then the site's own number), the first half (rounded up) picked from.
function farthest_of(sites, list, n, from, restless, seed, id, tag) {
  if (n === 0) return NO_SITE;
  const order = new Int16Array(n);
  for (let i = 0; i < n; i++) order[i] = list[i];
  const dist = (s) => (sites.x[s] - sites.x[from]) * (sites.x[s] - sites.x[from]) + (sites.y[s] - sites.y[from]) * (sites.y[s] - sites.y[from]);
  for (let i = 1; i < n; i++) {   // insertion sort: a total order, so stable or not is the same
    const v = order[i];
    let j = i - 1;
    while (j >= 0) {
      const dv = dist(v);
      const dj = dist(order[j]);
      const before = (restless ? dj - dv : dv - dj) || sites.id[v] - sites.id[order[j]];
      if (before >= 0) break;
      order[j + 1] = order[j];
      j -= 1;
    }
    order[j + 1] = v;
  }
  const top = Math.max(1, Math.ceil(n / 2));
  return pick_of(order, top, seed, id, tag);
}

// ---------- three haunts and a bed, on day 0 ----------
// A slot takes a site of its kinds with room round it, else any site with room, else plain land with room: the farthest or the nearest of them by her drive.
function room_slot(sites, d, seed, id, kinds, not, not_n, tag, from, chosen, chosen_n) {
  const list = new Int16Array(SITE_MAX);
  let n = list_make(sites, kinds, not, not_n, chosen, chosen_n, 1, list);
  if (n === 0) n = list_make(sites, KINDS_REAL, not, not_n, chosen, chosen_n, 1, list);
  if (n === 0) n = list_make(sites, BIT(SITE_LAND), not, not_n, chosen, chosen_n, 1, list);
  return farthest_of(sites, list, n, from, is_restless(d), seed, id, tag);
}

function count_kinds(sites, mask) {
  let n = 0;
  for (let s = 0; s < sites.n; s++) if (mask & BIT(sites.k[s])) n += 1;
  return n;
}

// The bed: a grove or a sweep, a hollow before any other, never the third haunt; spaced from the rest when it can be.
function bed_pick(sites, seed, id, w, g, third, chosen) {
  const strict = new Int16Array(SITE_MAX);
  let strict_n = 0;
  for (let s = 0; s < sites.n; s++) {
    if ((KINDS_BED & BIT(sites.k[s])) !== 0 && s !== third && s !== w && s !== g) strict[strict_n++] = s;
  }
  const pool = new Int16Array(SITE_MAX);
  let pool_n = 0;
  for (let i = 0; i < strict_n; i++) if (is_clear(sites, strict[i], chosen, 3)) pool[pool_n++] = strict[i];
  if (pool_n === 0) {
    for (let s = 0; s < sites.n; s++) if (sites.k[s] === SITE_LAND && is_clear(sites, s, chosen, 3)) pool[pool_n++] = s;
  }
  if (pool_n === 0 && strict_n > 0) {
    for (let i = 0; i < strict_n; i++) pool[pool_n++] = strict[i];
  }
  if (pool_n === 0) {
    for (let s = 0; s < sites.n; s++) if ((KINDS_BED & BIT(sites.k[s])) !== 0 && s !== third && s !== w) pool[pool_n++] = s;
  }
  const hol = new Int16Array(SITE_MAX);
  let hol_n = 0;
  for (let i = 0; i < pool_n; i++) if (sites.hollow[pool[i]]) hol[hol_n++] = pool[i];
  let bed = hol_n > 0 ? pick_of(hol, hol_n, seed, id, 'bed') : pick_of(pool, pool_n, seed, id, 'bed');
  if (bed === NO_SITE) {
    const rest = new Int16Array(SITE_MAX);
    let rest_n = 0;
    for (let s = 0; s < sites.n; s++) if (sites.k[s] !== SITE_LAND && s !== third) rest[rest_n++] = s;
    bed = pick_of(rest, rest_n, seed, id, 'bed');
  }
  return bed === NO_SITE ? third : bed;
}

// Her haunts on day 0 into hs (four places in the list). Returns 0 when the place has no site of her kind to start from.
export function haunts_first(seed, id, sites, d, hs) {
  const real = new Int16Array(SITE_MAX);
  const real_n = list_make(sites, KINDS_REAL, real, 0, real, 0, 0, real);
  const reeds = new Int16Array(SITE_MAX);
  const reed_n = list_make(sites, KINDS_REED, reeds, 0, reeds, 0, 0, reeds);
  const water = new Int16Array(SITE_MAX);
  const water_n = list_make(sites, KINDS_WATER, water, 0, water, 0, 0, water);
  let w = reed_n > 0 ? pick_of(reeds, reed_n, seed, id, 'water') : pick_of(water, water_n, seed, id, 'water');
  if (w === NO_SITE) w = pick_of(real, real_n, seed, id, 'water');
  if (w === NO_SITE) return 0;
  const chosen = new Int16Array(4).fill(NO_SITE);
  chosen[0] = w;
  const not = new Int16Array(3);
  not[0] = w;
  let g = room_slot(sites, d, seed, id, KINDS_SWEEP, not, 1, 'grass', w, chosen, 1);
  if (g === NO_SITE) g = w;
  chosen[1] = g;
  not[1] = g;
  const third_kinds = haunts_is_wary(d) && count_kinds(sites, KINDS_OUTCROP) > 0 ? KINDS_OUTCROP : KINDS_GROVE;
  let third = room_slot(sites, d, seed, id, third_kinds, not, 2, 'third', w, chosen, 2);
  if (third === NO_SITE) third = g;
  chosen[2] = third;
  hs[SLOT_WATER] = w;
  hs[SLOT_GRASS] = g;
  hs[SLOT_THIRD] = third;
  hs[SLOT_BED] = bed_pick(sites, seed, id, w, g, third, chosen);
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
  const out = new Int16Array(SLOT_N);
  for (let i = 0; i < SLOT_N; i++) out[i] = hs[i];
  const n_change = 1 + (dice_draw_isii(seed, 'nchg', id, night) < NIGHT_TWO_BELOW ? 1 : 0);
  const order = [SLOT_WATER, SLOT_GRASS, SLOT_THIRD];
  const key = [0, 0, 0];
  for (let i = 0; i < 3; i++) key[i] = dice_draw_isiis(seed, 'ord', id, night, SLOT_TAG[order[i]]);
  for (let i = 1; i < 3; i++) {   // insertion sort on the draws, stable
    const v = order[i];
    const kv = key[i];
    let j = i - 1;
    while (j >= 0 && key[j] > kv) {
      order[j + 1] = order[j];
      key[j + 1] = key[j];
      j -= 1;
    }
    order[j + 1] = v;
    key[j + 1] = kv;
  }
  const cands = new Int16Array(SITE_MAX);
  for (let o = 0; o < n_change; o++) {
    const slot = order[o];
    const others = new Int16Array(3);
    let others_n = 0;
    for (let s = 0; s < SLOT_N; s++) if (s !== slot) others[others_n++] = out[s];
    const used = new Int16Array(4);
    for (let s = 0; s < SLOT_N; s++) used[s] = out[s];
    const n = list_make(sites, slot_kinds(sites, hs, slot), used, 4, others, others_n, 1, cands);
    const c = pick_of(cands, n, seed, id, 'n' + night + SLOT_TAG[slot]);
    if (c !== NO_SITE) out[slot] = c;
  }
  if (dice_draw_isii(seed, 'bedchg', id, night) < BED_CHANGE_BELOW) {
    const used = new Int16Array(4);
    for (let s = 0; s < SLOT_N; s++) used[s] = out[s];
    const apart = new Int16Array(3);
    for (let s = 0; s < 3; s++) apart[s] = out[s];
    const n = list_make(sites, KINDS_BED, used, 4, apart, 3, 1, cands);
    const hol = new Int16Array(SITE_MAX);
    let hol_n = 0;
    for (let i = 0; i < n; i++) if (sites.hollow[cands[i]]) hol[hol_n++] = cands[i];
    const c = hol_n > 0 ? pick_of(hol, hol_n, seed, id, 'nb' + night) : pick_of(cands, n, seed, id, 'nb' + night);
    if (c !== NO_SITE) out[SLOT_BED] = c;
  }
  for (let i = 0; i < SLOT_N; i++) hs[i] = out[i];
}

// Her haunts after `night` nights (the realm's turns): walked from day 0, a pure function of the seed and her id. Returns 0 with no haunts.
export function haunts_on(seed, id, sites, d, night, hs) {
  if (!haunts_first(seed, id, sites, d, hs)) return 0;
  for (let n = 1; n <= night; n++) haunts_night(seed, id, hs, sites, n);
  return 1;
}

// ---------- the routine: where she is by part of day ----------
// The slot she keeps at a routine part of day (RT_*): an early one is up and bedded before the dusk is done, a late one wakes slow and walks to her bed in the dusk.
export function haunts_slot(d, rt_part) {
  return haunts_is_late(d) ? ROUTINE_LATE[rt_part] : ROUTINE_EARLY[rt_part];
}

// The stand tile of a haunt: the site's own tile if free, else the nearest of the ring round it. free(ctx, x, y) says whether a tile can be stood on and is unoccupied.
// Returns the tile as y * TILE_KEY + x, or -1.
export function haunts_stand(sites, s, free, ctx) {
  if (s === NO_SITE) return -1;
  const sx = sites.x[s];
  const sy = sites.y[s];
  if (free(ctx, sx, sy)) return sy * TILE_KEY + sx;
  for (let r = 1; r <= STAND_RING; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(ctx, sx + dx, sy + dy)) return (sy + dy) * TILE_KEY + (sx + dx);
      }
    }
  }
  return -1;
}
