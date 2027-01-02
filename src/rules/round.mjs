// The Untuva's round (data/round.mjs): in a place with fruit bushes she keeps up to three of them, drawn from the realm's seed, her id and
// the place's bushes, and stops at one in the morning, at midday and in the afternoon: she sets out a little into the part, walks one tile
// every second action, stands beside the bush and eats for ROUND_EAT_T actions (the fruit stays on it), and after her afternoon stop she
// naps (rules/moment.mjs). With two bushes her stops are A, B, A; with one, A three times; none: no round, she wanders as she did. Her
// stops are not saved: they follow from the level, so an old save's Untuva keeps hers. The walk and the meal are rules/creatures.mjs's.
// Reads the level and the creature world; writes through state/ (night_round_set). A stop is 0 (morning), 1 (midday) or 2 (afternoon).
import { ID_MAX } from '../data/night.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_CUP, FEAT_HOLE } from '../data/pieces.mjs';
import { SP_FLAGS, SPF_ROUND, SPF_PLACES, SP_TUIKIS, SP_RUPAR, SP_PEPLOS, SP_AZKON, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import {
  ROUND_MORNING, ROUND_MIDDAY, ROUND_AFTERNOON, ROUND_EATING, ROUND_OVER,
  ROUND_SET_MIN, ROUND_SET_SPAN, PLACE_BURROW, PLACE_OF_PART, PLACE_OF_PART_RUPAR,
  PLACE_FRUIT, PLACE_SUN, PLACE_BANK, PLACE_FLOWERS, PLACE_DEW, PLACE_OF_PART_PEPLOS, PLACE_AZKON_FRUIT, PLACE_OF_PART_AZKON, ROUND_STOPS,
  PLACE_GRASS,
  CASSETTE_BLOCK_PLACE, PLACE_OF_PART_WICKLE, PLACE_GRASS_CUP, PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK,
  PLACE_OF_PART_TULIKO, PLACE_STONES, PLACE_HOLE_REACH,
} from '../data/round.mjs';
import { HINT_NONE, HINT_FRUIT } from '../data/diet.mjs';
import { game_here } from '../state/game.mjs';
import { night_round_of, night_round_set, night_has_page, night_sleep_of, night_sleep_set } from '../state/night.mjs';
import { HAB_SWAY, ROW_SWAY, habit_row } from '../data/habit.mjs';
import { SWAY_DAY_BIT, SWAY_RT } from '../data/sway.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { weather_rain } from '../state/weather.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { cheb } from './cheb.mjs';
import { cr_can_stand, cr_manhattan, cr_apart, cr_tile_sheltered } from './cr-step.mjs';
import { haunts_stand, haunts_beside, haunts_side } from './haunts.mjs';
import { sites_place, sites_rock, stones_site, hollow_burrow } from './sites.mjs';
import { feature_nearest } from './feat-near.mjs';
import { tall_grass_at } from '../state/sites.mjs';
import {
  sites_rupar_place, sites_rupar_bank, sites_rupar_spread, sites_tuliko_place, place_own, sites_tuliko_tree,
} from './sites-rupar.mjs';
import { sites_peplos_place } from './sites-peplos.mjs';
import { sites_azkon_place } from './sites-azkon.mjs';
import { sites_wickle_place } from './sites-wickle.mjs';
import { night_asleep, creatures_rt_part, creatures_midday } from './night.mjs';
import { stand_haunt_free, stand_hidden, stand_sheltered, stand_on, stand_wild, STAND_SET } from './stand.mjs';
import { grid_reached } from '../state/grid.mjs';

const NEIGHBOURS = 8;
const NEAR_DX = [0, 1, 1, 1, 0, -1, -1, -1];
const NEAR_DY = [-1, -1, 0, 1, 1, 1, 0, -1];
const FIRST_KEY = 7;   // the draw of her first bush; the draws of her set-out moments are 8 * the night + the stop

// The level's slot of its k-th fruit bush, or -1 when it has fewer.
function bush_slot(level, k) {
  let seen = 0;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH) continue;
    if (seen === k) return slot;
    seen++;
  }
  return -1;
}

function bush_count(level) {
  let count = 0;
  for (let slot = 0; slot < level.feat_n; slot++) if (level.feat_kind[slot] === FEAT_BUSH) count++;
  return count;
}

// The bush nearest bush `from` that is neither `skip_a` nor `skip_b` (-1 for none left out); the first of a tie; `from` when none is left.
function bush_nearest(level, from, skip_a, skip_b) {
  let best = from;
  let best_dist = Infinity;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH || slot === skip_a || slot === skip_b) continue;
    const dist = cr_manhattan(level.feat_x[from], level.feat_y[from], level.feat_x[slot], level.feat_y[slot]);
    if (dist < best_dist) { best_dist = dist; best = slot; }
  }
  return best;
}

// The hint under an Untuva (data/diet.mjs): HINT_FRUIT while she stands beside the bush of the stop of the part of day `stop` (0 morning,
// 1 midday, 2 afternoon; any other part has none), else none. A kind that keeps places has none.
export function round_hint(game, level, i, stop) {
  const place = game_here(game);
  if ((SP_FLAGS[place.cr_sp[i]] & (SPF_ROUND | SPF_PLACES)) !== SPF_ROUND || place.cr_id[i] >= ID_MAX) return HINT_NONE;
  if (stop < 0 || stop > 2) return HINT_NONE;
  const slot = round_bush(level, place.cr_id[i], stop);
  return slot >= 0 && round_beside(game, level, i, slot) === 1 ? HINT_FRUIT : HINT_NONE;
}

// The level's slot of the bush of stop `stop`, or -1 when the place has none: her first by her own draw, her second the bush nearest the
// first, her third the nearest to the second that she has not stopped at; with fewer than three the stops go round.
export function round_bush(level, id, stop) {
  const count = bush_count(level);
  if (count === 0) return -1;
  const first = bush_slot(level, dice_pick_index(dice_draw_isii(level.cw.seed, 'round', id, FIRST_KEY), count));
  if (stop === 0) return first;
  if (count < 3) return stop === 1 && count === 2 ? bush_nearest(level, first, first, -1) : first;
  const second = bush_nearest(level, first, first, -1);
  return stop === 1 ? second : bush_nearest(level, second, first, second);
}

// The stop of an Untuva's round she made last today (her first when none is made).
export function round_last_stop(game, id) {
  const record = night_round_of(game.night, id);
  for (let stop = ROUND_STOPS - 1; stop > 0; stop--) if ((record & (1 << stop)) !== 0) return stop;
  return 0;
}

// How much light into the part she sets out for her stop: ROUND_SET_MIN to ROUND_SET_MIN + ROUND_SET_SPAN - 1, her own moment by the
// seed, her id and the night (`turn`).
export function round_set_out(level, id, turn, stop) {
  return ROUND_SET_MIN + (dice_draw_isii(level.cw.seed, 'round', id, turn * 8 + stop) % ROUND_SET_SPAN);
}

// Does creature i keep a round that has its stop `stop` still to make: she keeps one, the stop is not made and her round is not over.
export function round_open(game, i, stop) {
  const place = game_here(game);
  if ((SP_FLAGS[place.cr_sp[i]] & (SPF_ROUND | SPF_PLACES)) !== SPF_ROUND || place.cr_id[i] >= ID_MAX) return 0;
  return (night_round_of(game.night, place.cr_id[i]) & (ROUND_OVER | ROUND_EATING | (1 << stop))) === 0 ? 1 : 0;
}

// Is she beside bush `slot` (a tile away at most, a diagonal too).
export function round_beside(game, level, i, slot) {
  const place = game_here(game);
  return cheb(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]) <= 1 ? 1 : 0;
}

// The tile beside bush `slot` that she can stand on and is nearest her, as y * the place's width + x, or -1 when none is free (she waits).
export function round_stand(game, level, i, slot) {
  return stand_by_tile(game, level, i, level.feat_y[slot] * 256 + level.feat_x[slot], -1);
}

// The same beside the tile `at` (y * 256 + x), whatever lies there; beside pod `pod` (-1 for a bush): where he keeps a tile to dig from.
export function stand_by_tile(game, level, i, at, pod) {
  const place = game_here(game);
  let best = -1;
  let best_dist = Infinity;
  for (let k = 0; k < NEIGHBOURS; k++) {
    const x = (at & 255) + NEAR_DX[k];
    const y = (at >> 8) + NEAR_DY[k];
    if (cr_can_stand(game, level, i, x, y) === 0 || (pod >= 0 && dig_left(game, level, pod, x, y) === 0)) continue;
    const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], x, y);
    if (dist < best_dist) { best_dist = dist; best = y * level.grid.width + x; }
  }
  return best;
}

// ---------- the stop by a buried pod (rules/pod-stop.mjs) ----------
// Does a tile straight beside the pod stay free, for him to dig from, when she stands on (sx, sy)?
export function dig_left(game, level, pod, sx, sy) {
  const pods = game_here(game).pod;
  for (let k = 0; k < NEIGHBOURS; k += 2) {
    const x = pods.x[pod] + NEAR_DX[k];
    const y = pods.y[pod] + NEAR_DY[k];
    if ((x !== sx || y !== sy) && grid_reached(level.grid, x, y) === 1 && stand_wild(game, level, -1, x, y) === 1) return 1;
  }
  return 0;
}

// The slot of the midday bush of creature j of the place, -1 when the place has no bush, or -2 for one that keeps no round.
export function round_midday_bush(place, level, j) {
  const kept = (SP_FLAGS[place.cr_sp[j]] & (SPF_ROUND | SPF_PLACES)) === SPF_ROUND && place.cr_id[j] < ID_MAX;
  return kept ? round_bush(level, place.cr_id[j], 1) : -2;
}

// Does creature i stand eating at her midday stop, in the midday part of day and no rain?
export function round_midday_eating(game, i) {
  const place = game_here(game);
  if (creatures_midday(game.spent) === 0 || weather_rain(game.weather, game.cell % MAP_W)) return 0;
  if ((SP_FLAGS[place.cr_sp[i]] & (SPF_ROUND | SPF_PLACES)) !== SPF_ROUND) return 0;
  return (night_round_of(game.night, place.cr_id[i]) & (ROUND_MIDDAY | ROUND_EATING)) === (ROUND_MIDDAY | ROUND_EATING) ? 1 : 0;
}

// Her stop `stop` is made: she stands eating at it.
export function round_mark(game, i, stop) {
  const id = game_here(game).cr_id[i];
  night_round_set(game.night, id, night_round_of(game.night, id) | (1 << stop) | ROUND_EATING);
}

// Her meal at a bush is over (she was eating it: ROUND_EATING): 1 when she naps now, after her afternoon stop; 0 for her other stops, when
// she is idle again. Returns -1 when the meal was not a stop of her round.
export function round_meal_end(game, i) {
  const place = game_here(game);
  const id = place.cr_id[i];
  const record = night_round_of(game.night, id);
  if ((record & ROUND_EATING) === 0) return -1;
  const last = (record & ROUND_AFTERNOON) !== 0 ? 1 : 0;
  const afternoon = last === 1 && round_has_places(place.cr_sp[i]) === 0 ? 1 : 0;   // an Azkon's last bush ends her round, with no nap
  night_round_set(game.night, id, (record & ~ROUND_EATING) | (afternoon ? ROUND_OVER : 0));
  return afternoon;
}

// A fruit he put down was her meal and her nap: her round is over for today.
export function round_over(game, i) {
  const id = game_here(game).cr_id[i];
  night_round_set(game.night, id, night_round_of(game.night, id) | ROUND_OVER);
}


// ---------- the Tuikis's three places (rules/sites.mjs sites_place draws them) ----------
// Does the kind keep three places of its own (the Tuikis).
export function round_has_places(kind) {
  return (SP_FLAGS[kind] & SPF_PLACES) !== 0 ? 1 : 0;
}

// Does creature i keep three places of her own (a Tuikis that is not a visitor).
export function round_places_open(game, i) {
  const place = game_here(game);
  return round_has_places(place.cr_sp[i]) === 1 && place.cr_id[i] < ID_MAX ? 1 : 0;
}

const PLACE_AT = { x: [0], y: [0] };   // one place of hers as a one-site list, which haunts_stand takes
const FREE_CTX = { game: null, lv: null, self: -1, kind: SP_TUIKIS };

// Does the burrow of Tuikis i lie within `reach` tiles of where she stands: that is where she may settle and
// glow outside a cave, as rules/settle.mjs asks of her.
export function round_burrow_near(game, level, i, reach) {
  if (round_places_open(game, i) === 0) return 0;
  const place = game_here(game);
  if (sites_place(level, place.cr_id[i], PLACE_BURROW, PLACE_AT) === 0) return 0;
  return cheb(place.cr_x[i], place.cr_y[i], PLACE_AT.x[0], PLACE_AT.y[0]) <= reach ? 1 : 0;
}

// Does Peplos i stand within `reach` tiles of her dew site (sites_peplos_place PLACE_DEW: the dew cup nearest her flowers, else her
// flowers, where dew sits in a leaf)? The game stands her within STAND_RING tiles of it, so that is her reach there.
export function round_dew_near(game, level, i, reach) {
  const place = game_here(game);
  const at = round_places_thing(level, place.cr_id[i], PLACE_DEW);
  return at >= 0 && cheb(place.cr_x[i], place.cr_y[i], at & 255, at >> 8) <= reach ? 1 : 0;
}

// Her place of the part of day rt, by kind: the table of the Tuikis, Rupar, Peplos, Azkon, Wickle or Tuliko (data/round.mjs).
const PART_PLACES = {
  [SP_RUPAR]: PLACE_OF_PART_RUPAR, [SP_PEPLOS]: PLACE_OF_PART_PEPLOS, [SP_AZKON]: PLACE_OF_PART_AZKON, [SP_WICKLE]: PLACE_OF_PART_WICKLE,
  [SP_TULIKO]: PLACE_OF_PART_TULIKO,
};
export function round_place_of(kind, rt) {
  return (PART_PLACES[kind] ?? PLACE_OF_PART)[rt];
}

const BANK_MINE = { x: [0], y: [0] };
const BANK_OTHER = { x: [0], y: [0] };

// Does the Rupar of the realm's list at `k` keep the bank at BANK_MINE, is she up and in this place, with an id lower than `id`.
function bank_mate(game, level, k, id) {
  const roster = game.roster;
  if (roster.cell[k] !== level.cw.cell || roster.cv[k] !== 0 || roster.sp[k] !== SP_RUPAR || roster.id[k] >= id) return 0;
  if (night_asleep(game, roster.id[k]) || sites_rupar_bank(level, roster.id[k], BANK_OTHER) === 0) return 0;
  return BANK_OTHER.x[0] === BANK_MINE.x[0] && BANK_OTHER.y[0] === BANK_MINE.y[0] ? 1 : 0;
}

// How many Rupars of this place with a lower id keep the same bank as Rupar `id` and are up: her rank among them, 0 for the one that digs.
function bank_rank(game, level, id) {
  if (sites_rupar_bank(level, id, BANK_MINE) === 0) return 0;
  let rank = 0;
  for (let k = 0; k < game.roster.count; k++) rank += bank_mate(game, level, k, id);
  return rank;
}

const BUSH_CTX = { game: null, lv: null, self: -1, kind: SP_TUIKIS, bx: 0, by: 0 };
const GAP_CTX = { game: null, self: -1, sheltered: 0, free: null, inner: null };   // the stand with a free tile between (stand_spaced)

// Is (x, y) a stand `GAP_CTX.free` takes with a free tile between it and the next of her kind, and sheltered where her plain stand is.
function gap_free(ctx, x, y) {
  if ((stand_on(ctx.game, ctx.inner.lv, x, y, ctx.self) & STAND_SET) !== 0) return 0;   // never a cup's own tile: she could not reach it
  if (ctx.free(ctx.inner, x, y) === 0 || (ctx.sheltered === 1 && stand_sheltered(ctx.inner.lv, x, y) === 0)) return 0;
  return cr_apart(ctx.game, ctx.self, ctx.inner.kind, x, y);
}

// The stand `find` makes from the free test it is handed, as it is (find(free, ctx): the tile y * TILE_KEY + x, or -1).
function stand_plain(game, self, free, ctx, find) {
  return find(free, ctx);
}

// The stand `find` makes where she has room: one with a free tile between her and the next of her kind, never out of a shelter her plain
// stand has; else the plain stand, as it was.
function stand_spaced(game, self, free, ctx, find) {
  const plain = find(free, ctx);
  if (plain < 0) return plain;
  GAP_CTX.game = game;
  GAP_CTX.self = self;
  GAP_CTX.free = free;
  GAP_CTX.inner = ctx;
  GAP_CTX.sheltered = cr_tile_sheltered(ctx.lv, plain);
  const spaced = find(gap_free, GAP_CTX);
  return spaced >= 0 ? spaced : plain;
}

// Can creature `ctx.self` stand on (x, y), a tile beside the bush at (ctx.bx, ctx.by): the Untuva's stand at a bush (cr_can_stand).
function bush_free(ctx, x, y) {
  return cheb(x, y, ctx.bx, ctx.by) <= 1 ? cr_can_stand(ctx.game, ctx.lv, ctx.self, x, y) : 0;
}

// Is `which` one of the Rupar's places (PLACE_FRUIT .. PLACE_BANK, before the Peplos's codes).
function rupar_place(which) {
  return which >= PLACE_FRUIT && which < PLACE_FLOWERS ? 1 : 0;
}

// Is `which` one of the Azkon's places (PLACE_AZKON_FRUIT .. PLACE_AZKON_SHELTER).
function azkon_place(which) {
  return which >= PLACE_AZKON_FRUIT && which < PLACE_GRASS ? 1 : 0;
}

// Is `which` one of the Tuliko's places (PLACE_TULIKO_BUSH .. PLACE_TULIKO_TRUNK, after the Wickle's).
function tuliko_place(which) {
  return which >= PLACE_TULIKO_BUSH ? 1 : 0;
}

// The kind of creature that keeps the place `which`.
function place_kind(which) {
  if (tuliko_place(which) === 1) return SP_TULIKO;
  if (which >= PLACE_GRASS) return SP_WICKLE;
  if (azkon_place(which) === 1) return SP_AZKON;
  if (which >= PLACE_FLOWERS) return SP_PEPLOS;
  return [SP_TUIKIS, SP_RUPAR][rupar_place(which)];
}

// The place `which` (a PLACE_*) of Tuikis, Rupar, Peplos, Azkon, Wickle or Tuliko `id` into PLACE_AT; 0 when she has none.
function place_drawn(level, id, which) {
  if (tuliko_place(which) === 1) return sites_tuliko_place(level, id, which, PLACE_AT);
  if (which >= PLACE_GRASS) return sites_wickle_place(level, id, which, PLACE_AT);
  if (azkon_place(which) === 1) return sites_azkon_place(level, id, which, round_bush(level, id, 0), PLACE_AT) >= 0 ? 1 : 0;
  if (which >= PLACE_FLOWERS) return sites_peplos_place(level, id, which, PLACE_AT);
  return rupar_place(which) === 1 ? sites_rupar_place(level, id, which, PLACE_AT) : sites_place(level, id, which, PLACE_AT);
}

// Is the Wickle `id`'s grass (her place of midday and the afternoon, PLACE_GRASS) a tile of tall grass in this place: 0 when the place
// has none to draw her from, or draws her a flower (her sway needs the grass; rules/wickle-day.mjs).
export function round_grass_is_tall(level, id) {
  return id < ID_MAX && sites_wickle_place(level, id, PLACE_GRASS, PLACE_AT) === 1 ? tall_grass_at(level, PLACE_AT.x[0], PLACE_AT.y[0]) : 0;
}

// Has a Wickle of this place begun her sway today? One is seen in a place a day.
function sway_had_here(game) {
  const place = game_here(game);
  for (let j = 0; j < place.cr_n; j++) {
    if (place.cr_sp[j] === SP_WICKLE && (night_sleep_of(game.night, place.cr_id[j]) & SWAY_DAY_BIT) !== 0) return 1;
  }
  return 0;
}

// Is a Wickle's sway still to come today (data/habit.mjs HAB_SWAY): it is midday or the afternoon (creatures_tick's rt), she is named
// and it is not begun today, no rain, she not hiding and not stirred, no Wickle of the place has swayed today, and her place for the
// day is tall grass (`tall`, round_grass_is_tall: a place that draws her only a flower has none, and there she settles by day). Then she
// does not settle: her count starts over (rules/settle.mjs), so she goes to her grass and sways (rules/notice.mjs sway_tick asks this
// too, so the two cannot differ).
export function sway_to_come(game, i, tall) {
  const place = game_here(game);
  if (SWAY_RT[creatures_rt_part(game.spent, 1)] === 0 || tall === 0 || habit_row(place.cr_sp[i], HAB_SWAY) !== ROW_SWAY) return 0;
  return Number(sway_free(game, place, i) === 1 && sway_had_here(game) === 0);
}

// Is she named, in no rain, not hiding and not stirred (the day's own part of her sway).
function sway_free(game, place, i) {
  if (night_has_page(game.night, place.cr_id[i]) === 0 || weather_rain(game.weather, game.cell % MAP_W)) return 0;
  return place.cr_hide[i] === 0 && place.cr_ease[i] === 0 ? 1 : 0;
}

// Her sway begins (rules/notice.mjs sway_tick): its bit of her day's record is set.
export function sway_mark(game, i) {
  const id = game_here(game).cr_id[i];
  night_sleep_set(game.night, id, night_sleep_of(game.night, id) | SWAY_DAY_BIT);
}

// Is PLACE_AT, as drawn, a fruit bush (the Rupar's morning place where the place has a bush)?
function at_bush(level) {
  return level.feat_at[PLACE_AT.y[0] * level.grid.width + PLACE_AT.x[0]] !== 0 ? 1 : 0;
}

// The tile (y * 256 + x, as a cassette's tile is kept) of the thing itself that place `which` of `id` is (the hole, the flowers, the long
// grass, the trunk, the burrow, the rocks), not where she stands by it; -1 when she has no such place.
export function round_places_thing(level, id, which) {
  return id >= ID_MAX || place_drawn(level, id, which) === 0 ? -1 : PLACE_AT.y[0] * 256 + PLACE_AT.x[0];
}

const BURROW_NONE = 0;   // burrow_kind: no hole or hollow is there, nor an outcrop (a plain grove, or no site)
const BURROW_HOLE = 1;   // a hole, or a hollow trunk
const BURROW_STONE = 2;  // a plain outcrop stands in for it
const BURROW_AT = { x: [0], y: [0] };

// What Tuikis `id`'s burrow, as sites_place draws it (a hole near her stones, else a hollow trunk, else any other outcrop or grove), is.
function burrow_kind(level, id) {
  const stones = stones_site(level, id, PLACE_STONES, 0);
  if (stones < 0) return BURROW_NONE;
  const sites = level.cw.sites;
  BURROW_AT.x[0] = sites.x[stones];
  BURROW_AT.y[0] = sites.y[stones];
  if (feature_nearest(level, FEAT_HOLE, BURROW_AT, PLACE_HOLE_REACH, BURROW_AT) === 1) return BURROW_HOLE;
  const site = hollow_burrow(level, id, stones, BURROW_AT);
  if (site < 0) return BURROW_NONE;
  if (sites_rock(sites.kind[site]) === 1) return BURROW_STONE;
  return sites.hollow[site] > 0 ? BURROW_HOLE : BURROW_NONE;
}

// Is the thing place `which` of `id` names really in this place (a den at a rock face, a tree, a hole or a hollow), not the site that
// stands in for it where it is not? The Wickle's grass, the Peplos's flowers and the Azkon's rocks are drawn only where they are.
export function round_places_own(level, id, which) {
  if (id >= ID_MAX) return 0;
  if (rupar_place(which) === 1) return place_own(level, id, which, PLACE_AT);
  if (which === PLACE_TULIKO_TRUNK) return sites_tuliko_tree(level, id, PLACE_AT);
  return which === PLACE_BURROW ? Number(burrow_kind(level, id) !== BURROW_NONE) : 1;   // a plain grove is no burrow
}

// Is place `which` of `id` a plain outcrop standing in for the burrow (a Tuikis's, where no hole or hollow trunk is)?
export function round_places_stone(level, id, which) {
  return id < ID_MAX && which === PLACE_BURROW && burrow_kind(level, id) === BURROW_STONE ? 1 : 0;
}

// The place (a PLACE_*) the cassettes of block `block` lie beside: -1 for a kind with its own rule (a Loika's bed, an Untuva's bush).
export function round_cassette_place(block) {
  return CASSETTE_BLOCK_PLACE[block];
}

// The tile creature `self` (-1 for one not yet made) stands at for the place `which` (a PLACE_*) of Tuikis or Rupar `id`: the place's
// own tile when it is free, else the nearest tile round it (haunts_stand), a tile beside the bush for a Rupar's bush; y * TILE_KEY + x,
// or -1 when she has no place or none is free.
export function round_places_stand(game, level, id, self, which) {
  if (round_places_thing(level, id, which) < 0) return -1;   // fills PLACE_AT
  if (which === PLACE_BANK) sites_rupar_spread(level, id, bank_rank(game, level, id), PLACE_AT);   // the others wait round the digger
  const bush = (rupar_place(which) === 1 || which === PLACE_AZKON_FRUIT) && at_bush(level) === 1;
  if (bush || (tuliko_place(which) === 1 && which !== PLACE_TULIKO_EDGE)) return stand_beside(game, level, self, which);
  FREE_CTX.game = game;
  FREE_CTX.lv = level;
  FREE_CTX.self = self;
  FREE_CTX.kind = place_kind(which);
  return place_stand(level, which, id, FREE_CTX);
}

// The tile creature `self` stands at beside PLACE_AT, drawn for `which`: a tile beside the bush when it is free, else (her trunk, her
// leaves, or her bush when every tile beside it is taken) a tile within the stand ring that no picture hides her on.
function stand_beside(game, level, self, which) {
  BUSH_CTX.game = game;
  BUSH_CTX.lv = level;
  BUSH_CTX.self = self;
  BUSH_CTX.kind = place_kind(which);
  BUSH_CTX.bx = PLACE_AT.x[0];
  BUSH_CTX.by = PLACE_AT.y[0];
  const apart = which === PLACE_TULIKO_TRUNK ? stand_plain : stand_spaced;   // a Tuliko sleeps on a tile beside her trunk where one is free
  const beside = (free, ctx) => haunts_beside(BUSH_CTX.bx, BUSH_CTX.by, free, ctx);
  const near = apart(game, self, at_bush(level) === 1 ? bush_free : peplos_stand_free, BUSH_CTX, beside);
  return near >= 0 || tuliko_place(which) === 0 ? near : apart(game, self, peplos_stand_free, BUSH_CTX, beside);
}

// The stand for PLACE_AT, drawn for `which`: beside the cup for the Wickle's cup, else the place's own tile when free, else the nearest (a
// sunning spot another stands on: the tile beside it, one of those round it by her id).
function place_stand(level, which, id, ctx) {
  const beside = which === PLACE_GRASS_CUP ? cup_beside(level, id, ctx) : -1;
  if (beside >= 0) return beside;
  const free = azkon_place(which) === 0 && which >= PLACE_FLOWERS ? peplos_stand_free : stand_haunt_free;
  const find = (free_at, at) => haunts_stand(PLACE_AT, 0, free_at, at, which === PLACE_SUN ? id : 0);
  // the sun spot and the bank are shared on purpose: the herd sits round the one that sits or digs there
  return which === PLACE_SUN || which === PLACE_BANK ? find(free, ctx) : stand_spaced(ctx.game, ctx.self, free, ctx, find);
}

// The Wickle's stand at her cup (PLACE_AT, drawn): the tile east of it, else west (she drinks only from a cup on one of those), else one
// near it with a free tile to the next, picked by her own number, so that a herd stands loosely round it and not in a square; never the
// cup's own, nor where a picture hides her. -1 when PLACE_AT is her grass (no cup in reach) or no tile near fits.
function cup_beside(level, id, ctx) {
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_CUP || level.feat_x[slot] !== PLACE_AT.x[0] || level.feat_y[slot] !== PLACE_AT.y[0]) continue;
    const side = haunts_side(PLACE_AT.x[0], PLACE_AT.y[0], peplos_stand_free, ctx);
    const near = (free, at) => haunts_beside(PLACE_AT.x[0], PLACE_AT.y[0], free, at, id);
    return side >= 0 ? side : stand_spaced(ctx.game, ctx.self, peplos_stand_free, ctx, near);
  }
  return -1;
}

// Can creature `ctx.self` stand on (x, y) for a Peplos's place: free, and no picture drawn over her there hides her.
function peplos_stand_free(ctx, x, y) {
  return stand_hidden(ctx.lv, x, y) === 0 ? stand_haunt_free(ctx, x, y) : 0;
}

// Does Rupar i stand beside her fruit bush with her morning meal there still to make today: her morning is the bush's, as the Untuva's stop
// is, and the meal is the Untuva's (round_mark, seek_eat_act). The bush is the one she draws.
export function round_places_eats(game, level, i) {
  const place = game_here(game);
  if (place.cr_sp[i] !== SP_RUPAR || (night_round_of(game.night, place.cr_id[i]) & (ROUND_MORNING | ROUND_EATING)) !== 0) return 0;
  if (place_drawn(level, place.cr_id[i], PLACE_FRUIT) === 0 || at_bush(level) === 0) return 0;
  return cheb(place.cr_x[i], place.cr_y[i], PLACE_AT.x[0], PLACE_AT.y[0]) <= 1 ? 1 : 0;
}

// The stop of the Azkon's morning round that creature i makes next: the first of the three she has not made today, -1 when she is no
// Azkon or her round is over (a fruit he put down was her meal), ROUND_STOPS when the three are made. The bush of a stop is round_bush's;
// the bush of her first stop is her own place of the morning.
export function round_azkon_stop(game, i) {
  const place = game_here(game);
  if (place.cr_sp[i] !== SP_AZKON || place.cr_id[i] >= ID_MAX) return -1;
  const record = night_round_of(game.night, place.cr_id[i]);
  if ((record & ROUND_OVER) !== 0) return -1;
  for (let stop = 0; stop < ROUND_STOPS; stop++) if ((record & (1 << stop)) === 0) return stop;
  return ROUND_STOPS;
}
