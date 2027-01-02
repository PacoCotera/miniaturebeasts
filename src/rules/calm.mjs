// The calm window of a named Loika's day (the reference's logic/habits.mjs calmWindow and index.html habitWorld, edgeVisitor and
// habitVisit, commit f901589): in a ten-light stretch of a part of the day she is not at her bed, a wary creature of her place is drawn to
// her haunt, the nearest one that is free; a place with no wary creature at all has one come in over its edge from the next cell. The drawn
// one (her visitor) walks to within CALM_STAY tiles of her and stays while it is calm. The day's record says how each window went
// (night.calm_win). The calm habit's own play (her tell and four beats with the visitor near, rules/habit.mjs) asks this module whether it
// is due or lost and for its beats. The Loika partner's calm (the reference's calmedBy) is state/partner-lights.mjs.
// Writes only through state/ (game_cr_visit, game_cr_visit_end, game_cr_visitor_clear, game_cr_add, game_cr_face, night_calm_*,
// night_calmed_set); the visitor's step is rules/cr-step.mjs's, which writes through state/ too.
import {
  SLOT_BED, SLOT_N, NO_SITE, NO_VISITOR, BOLD_CURIOUS, TILE_KEY, ST_QUIET, ST_ALERT, ST_FLEE, ST_DIVE, ST_HIDDEN,
} from '../data/creatures.mjs';
import { DAY_PART_N, PART_FROM, PART_LEN, PART_NIGHT } from '../data/day.mjs';
import { DIR_COUNT } from '../data/walk.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import {
  HAB_NONE, HAB_CALM, CALM_OPENS, CALM_SHUTS, CALM_SPAN, CALM_ARRIVE, CALM_PART_MIN, CALM_STAY, CALM_CAME, CALM_FAR,
  CALM_TURN_BEAT, CALM_COME_BEAT, CALM_COME_APART,
  CW_NONE, CW_DRAWN, CW_BUSY, CW_ALONE, CW_OFF, DAY_PLAYED,
} from '../data/habit.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { VISITOR_ID_BASE, EARNED_SETTLED } from '../data/night.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { creature_spec_new, game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_visit, game_cr_visit_end, game_cr_visitor_clear } from '../state/creature-routine.mjs';
import { game_cr_face } from '../state/creature-turn.mjs';
import { night_calm_of, night_calm_set, night_calm_came, night_calmed_set, night_earned_add } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { doings_new, haunts_slot, haunts_is_wary } from './haunts.mjs';
import { creature_of } from './night.mjs';
import { stand_haunt_free } from './stand.mjs';
import { cr_step_toward } from './cr-step.mjs';

const DOINGS = doings_new();
const WINDOW = { from: 0, to: 0 };
const FOUND = { best: -1, any: 0 };
const FREE_CTX = { game: null, lv: null, self: -1 };
const VISITOR = creature_spec_new();
const FREE_FROM = new Int16Array(DAY_PART_N);
const FREE_TO = new Int16Array(DAY_PART_N);

// The parts of the day she is not at her bed in, as the light they leave the window to open and shut in (FREE_FROM, FREE_TO): how many.
// A routine part of day has the number of the clock's part for the first five (data/creatures.mjs RT_DAWN to
// RT_DUSK); the night is her bed's.
function free_parts(doings) {
  let count = 0;
  for (let part = 0; part < PART_NIGHT; part++) {
    if (haunts_slot(doings, part) === SLOT_BED || PART_LEN[part] < CALM_PART_MIN) continue;
    FREE_FROM[count] = PART_FROM[part] + CALM_OPENS;
    FREE_TO[count] = PART_FROM[part] + PART_LEN[part] - CALM_SHUTS;
    count += 1;
  }
  return count;
}

// Her window of the day `day` of the world, in light of the day spent (out.from, out.to): a part of day she is not at her bed in and a
// light in it, both drawn from the seed. Returns 0, with `out` as it was, when no part of day is free.
export function calm_window(seed, id, day, doings, out) {
  const count = free_parts(doings);
  if (count === 0) return 0;
  const part = dice_pick_index(dice_draw_isii(seed, 'calmp', id, day), count);
  const span = Math.max(1, FREE_TO[part] - FREE_FROM[part]);
  out.from = FREE_FROM[part] + dice_pick_index(dice_draw_isii(seed, 'calmt', id, day), span);
  out.to = out.from + CALM_SPAN;
  return 1;
}

// Is the creature at place i a named one (the reference's c.ind): of a kind that keeps a routine and has haunts of its own.
function has_individual(place, i) {
  return (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0 && place.cr_hs[i * SLOT_N + SLOT_BED] !== NO_SITE ? 1 : 0;
}

// Is it a wary one (the reference's isWary): a named one by her doings, any other by its bold.
function is_wary(place, i) {
  if (has_individual(place, i) === 0) return place.cr_bold[i] <= BOLD_CURIOUS ? 1 : 0;
  DOINGS.wary = place.cr_wary[i];
  return haunts_is_wary(DOINGS);
}

// May it be drawn to her haunt: not hiding, not drawn to anyone and drawing no one, in no habit of its own, idle, seeking
// or watching, its ease under 2.
function is_free(place, i) {
  const state = place.cr_st[i];
  if (place.cr_hide[i] !== 0 || place.cr_visit_id[i] !== NO_VISITOR || place.cr_visitor[i] !== NO_VISITOR) return 0;
  if (place.cr_hab[i] !== HAB_NONE || place.cr_ease[i] >= 2) return 0;
  return ST_QUIET[state];
}

// The wary creature of the place nearest her that is free: FOUND.best is its place in the list (-1 for none) and FOUND.any is 1 when there
// is a wary one at all, free or not.
function nearest_free_wary(game, her) {
  const place = game_here(game);
  let nearest = CALM_FAR;
  FOUND.best = -1;
  FOUND.any = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (i === her || is_wary(place, i) === 0) continue;
    FOUND.any = 1;
    if (is_free(place, i) === 0) continue;
    const dist = cheb(place.cr_x[i], place.cr_y[i], place.cr_x[her], place.cr_y[her]);
    if (dist < nearest) {
      nearest = dist;
      FOUND.best = i;
    }
  }
}

// Is (x, y) on the outer two rows and columns of the place that a creature may come in on.
function on_rim(grid, x, y) {
  return x <= 1 || x >= grid.width - 2 || y <= 1 || y >= grid.height - 2 ? 1 : 0;
}

// The tile her routine has her walking to, else the one she stands on.
function her_spot(place, her) {
  const target = place.cr_go_part[her] >= 0 ? place.cr_go_tile[her] : -1;
  return target >= 0 ? target : place.cr_y[her] * TILE_KEY + place.cr_x[her];
}

// The free tile on the rim of the place nearest the one her haunt has her at (y * TILE_KEY + x, the first of
// equals in reading order), or -1.
function rim_tile(game, level, her) {
  const grid = level.grid;
  const spot = her_spot(game_here(game), her);
  let nearest = CALM_FAR;
  let at = -1;
  FREE_CTX.game = game;
  FREE_CTX.lv = level;
  for (let y = 1; y < grid.height - 1; y++) {
    for (let x = 1; x < grid.width - 1; x++) {
      if (on_rim(grid, x, y) === 0 || stand_haunt_free(FREE_CTX, x, y) === 0) continue;
      const dist = cheb(x, y, spot % TILE_KEY, (spot / TILE_KEY) | 0);
      if (dist < nearest) {
        nearest = dist;
        at = y * TILE_KEY + x;
      }
    }
  }
  return at;
}

// The realm's creature in the cell that is a wary one of a kind that keeps no routine and is not in a cave: its place in the list, or -1.
function roster_wary_in(roster, cell) {
  for (let i = 0; i < roster.count; i++) {
    if (roster.cell[i] !== cell || roster.cv[i] !== 0 || (SP_FLAGS[roster.sp[i]] & SPF_ROUTINE) !== 0) continue;
    if (roster.bold[i] <= BOLD_CURIOUS) return i;
  }
  return -1;
}

// The first wary creature of the realm's list that stands in a cell next to this one, the cells tried up, down, left, right: its
// place in the list, or -1.
function neighbour_wary(roster, cell) {
  for (let dir = 0; dir < DIR_COUNT; dir++) {
    const beside = realm_neighbour(cell, dir);
    if (beside < 0) continue;
    const at = roster_wary_in(roster, beside);
    if (at >= 0) return at;
  }
  return -1;
}

// A place with no wary creature at all gets one from the next cell, in at the rim nearest her haunt (the reference's edgeVisitor): it has
// the id VISITOR_ID_BASE + the one it had there. Returns its place in the list, or -1 when no cell next to this one has one, the rim has no
// free tile or the place is full.
function edge_visitor(game, level, her) {
  const roster = game.roster;
  const tile = rim_tile(game, level, her);
  const from = tile < 0 ? -1 : neighbour_wary(roster, level.cw.cell);
  if (from < 0) return -1;
  VISITOR.id = VISITOR_ID_BASE + roster.id[from];
  VISITOR.sp = roster.sp[from];
  VISITOR.x = tile % TILE_KEY;
  VISITOR.y = (tile / TILE_KEY) | 0;
  VISITOR.bold = roster.bold[from];
  VISITOR.edge_in = 1;
  const at = game_cr_add(game, VISITOR);
  for (let slot = 0; slot < SLOT_N && at >= 0; slot++) game_cr_haunts(game, at, slot, NO_SITE);
  return at;
}

// Her window is open and she has drawn no one: the nearest free wary one is drawn, else (when the place has none at all and no draw was
// made today) one comes in over the edge; with none the day's record says why.
function draw_visitor(game, level, her) {
  const id = game_here(game).cr_id[her];
  nearest_free_wary(game, her);
  let best = FOUND.best;
  if (best < 0 && FOUND.any === 0 && night_calm_of(game.night, id) === CW_NONE) best = edge_visitor(game, level, her);
  if (best >= 0) {
    game_cr_visit(game, best, her, WINDOW.to + CALM_ARRIVE);
    night_calm_set(game.night, id, CW_DRAWN);
  } else if (night_calm_of(game.night, id) === CW_NONE) {
    night_calm_set(game.night, id, FOUND.any === 1 ? CW_BUSY : CW_ALONE);
  }
}

// Outside her window the visitor she drew is forgotten once it has had its time to arrive (with no window today, at once), unless her calm
// habit is playing: she is calming it still, and the habit's end forgets it.
function forget_visitor(game, her, has) {
  const place = game_here(game);
  if (place.cr_visitor[her] === NO_VISITOR || place.cr_hab[her] === HAB_CALM) return;
  if (game.spent >= (has === 1 ? WINDOW.to + CALM_ARRIVE : 0)) game_cr_visitor_clear(game, her);
}

// One Loika's window at this action: inside it, with no one drawn yet, one is drawn; outside it her visitor is forgotten in its time. A
// Loika who is hiding or gone draws no one.
function calm_one(game, level, her) {
  const place = game_here(game);
  if (place.cr_hide[her] !== 0 || place.cr_gone[her] !== 0) return;
  DOINGS.wary = place.cr_wary[her];
  DOINGS.drive = place.cr_drive[her];
  DOINGS.late = place.cr_late[her];
  const has = calm_window(level.cw.seed, place.cr_id[her], game.trip.turn, DOINGS, WINDOW);
  const open = has === 1 && game.spent >= WINDOW.from && game.spent < WINDOW.to;
  if (!open) forget_visitor(game, her, has);
  else if (place.cr_visitor[her] === NO_VISITOR) draw_visitor(game, level, her);
}

// The calm windows of the place at the start of an action, before the creatures take their turn (the
// reference's habitWorld). A cave has none.
export function calm_world(game, level) {
  if (level.ground === GROUND_CAVE) return;
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) if (has_individual(place, i) === 1) calm_one(game, level, i);
}

// The day's record of her calm habit says how it went (DAY_*); when it played, she took to him while he kept still: kept for good.
export function calm_record(game, id, state) {
  night_calmed_set(game.night, id, state);
  if (state === DAY_PLAYED) night_earned_add(game.night, id, EARNED_SETTLED);
}

// The place in the creature list of the one drawn to her haunt for her window, or -1 when she has none or it is no longer in the place.
function visitor_of(game, her) {
  return creature_of(game, game_here(game).cr_visitor[her]);
}

// Is her calm habit due (the calm branch of the reference's habitDue, the tile test apart: it is the habit's): none played today, and
// the one drawn to her is in the place, not hiding, idle, seeking or watching, and has come within CALM_CAME tiles of her.
export function calm_due(game, her) {
  const place = game_here(game);
  const visitor = visitor_of(game, her);
  if (game.night.calmed[place.cr_id[her]] !== 0 || visitor < 0 || place.cr_hide[visitor] !== 0) return 0;
  const state = place.cr_st[visitor];
  if (ST_QUIET[state] === 0) return 0;
  return cheb(place.cr_x[visitor], place.cr_y[visitor], place.cr_x[her], place.cr_y[her]) <= CALM_CAME ? 1 : 0;
}

// Is her calm habit lost: the one she is calming is gone from the place, hides, or is startled, alert, diving or hidden.
export function calm_lost(game, her) {
  const place = game_here(game);
  const visitor = visitor_of(game, her);
  if (visitor < 0 || place.cr_hide[visitor] !== 0) return 1;
  const state = place.cr_st[visitor];
  return state === ST_FLEE || state === ST_ALERT || state === ST_DIVE || state === ST_HIDDEN ? 1 : 0;
}

// A beat of her calm habit: the first turns her to it (when it does not stand in her column), the last brings it a step closer when it is
// more than CALM_COME_APART tiles from her.
export function calm_beat(game, level, her, beat) {
  const place = game_here(game);
  const visitor = visitor_of(game, her);
  if (visitor < 0) return;
  if (beat === CALM_TURN_BEAT && place.cr_x[visitor] !== place.cr_x[her]) {
    game_cr_face(game, her, Math.sign(place.cr_x[visitor] - place.cr_x[her]));
  }
  const apart = cheb(place.cr_x[visitor], place.cr_y[visitor], place.cr_x[her], place.cr_y[her]);
  if (beat === CALM_COME_BEAT && apart > CALM_COME_APART) {
    cr_step_toward(game, level, visitor, place.cr_y[her] * TILE_KEY + place.cr_x[her], 0);
  }
}

// The walk of a creature drawn to a Loika's haunt (the reference's habitVisit): it comes to within CALM_STAY tiles of her and stays. Its
// walk is over when she is gone from the place or bolted or its time to arrive is up; then, if it was not up, the day's record says it was
// kept off. Returns 1 when the walk has its action.
export function calm_visit(game, level, i) {
  const place = game_here(game);
  const her = creature_of(game, place.cr_visit_id[i]);
  const apart = her < 0 ? CALM_FAR : cheb(place.cr_x[i], place.cr_y[i], place.cr_x[her], place.cr_y[her]);
  if (apart <= CALM_CAME) night_calm_came(game.night, place.cr_id[her]);
  const early = game.spent < place.cr_visit_until[i];
  if (her < 0 || place.cr_gone[her] !== 0 || !early) {
    if (her >= 0 && early) night_calm_set(game.night, place.cr_id[her], CW_OFF);
    game_cr_visit_end(game, i);
    return 0;
  }
  if (apart > CALM_STAY) cr_step_toward(game, level, i, place.cr_y[her] * TILE_KEY + place.cr_x[her], 0);
  return 1;
}
