// A game set down in a record and taken up again: restore_load puts a save record into a new game record, restore_write puts the game into
// the save record. The record is the one of store/save/record.mjs, which the converter of an old save also fills; a record from an old save
// has no play block (play_on 0), so what only the page keeps starts as a new game's. Writer rule: restore_load is the one writer of the
// game record at load (rules/resume.mjs calls it on a new record); it assigns the record's fields directly and goes through no rule, and
// its restore-*.mjs siblings (bay, crate, dock, fruit, hold, pages, pieces, place, strike, tokens, weather) assign the sub-records they
// take. It writes the once-flags, the counters and the screen (cursor, phase, cell, range, tile) itself. restore_write is called by
// main.mjs and reads the game record, assigning only the save record. What the page does not model is never touched: restore_write changes
// only the fields it names, so a record read from an old save keeps the rest (mibis, tokens of the places it does not hold) whole.
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { TIER_RANGE } from '../data/fit.mjs';
import { AFOOT_NO, AFOOT_YES, CARRY_NONE, CARRY_FRUIT, SAVE_OK, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { world_slot } from './world.mjs';
import { game_set_world } from './game.mjs';
import { once_spend, once_clear, once_at } from './once.mjs';
import { named_fill, named_fill_start } from './named.mjs';
import { load_crate, write_crate } from './restore-crate.mjs';
import { load_dock, write_dock } from './restore-dock.mjs';
import { load_pages, write_pages } from './restore-pages.mjs';
import { load_map, write_map } from './restore-map.mjs';
import { load_weather, write_weather } from './restore-weather.mjs';
import { load_strike, write_strike } from './restore-strike.mjs';
import { load_dug, write_dug } from './restore-dug.mjs';
import { load_moment, write_moment } from './restore-moment.mjs';
import { roster_set, roster_write, roster_from_realm } from './roster.mjs';
import { load_fruit, write_fruit } from './restore-fruit.mjs';
import { load_pieces, write_pieces } from './restore-pieces.mjs';
import { load_bay, write_bay } from './restore-bay.mjs';
import { load_hold, write_hold, load_held, write_held, load_night, write_night } from './restore-hold.mjs';
import { load_place, write_place, load_bare, write_bare, load_rows, write_rows } from './restore-place.mjs';
import { restore_tokens } from './restore-tokens.mjs';

// The screen he was on: a place on foot, the reach view, or the start map. Returns SAVE_OK, or an error code when the record names a
// place the game does not hold.
function load_screen(rec, game, world, phase) {
  game.cursor = rec.play_cursor;
  if (phase === PHASE_START) { game.phase = PHASE_START; return SAVE_OK; }
  game.phase = phase;
  game.cell = rec.exp_cell;
  game.start_cell = rec.exp_start;
  // an old record has no range (it plays at the first tier's) and no reach (it takes a first start's from the realm)
  game.range = rec.exp_range > 0 ? rec.exp_range : TIER_RANGE[1];
  if (rec.reach_count > 0) named_fill(game, world.realm, rec.reach, rec.reach_count);
  else named_fill_start(game, world.realm);
  game.last_dir = rec.play_last_dir;
  const slot = world_slot(world, rec.exp_cell);
  game.slot = slot;   // on the reach view too: the place he stands on is the one a night's turn reaches
  game.facing = rec.exp_facing;   // on the reach view too: the way he stepped, which the foot's Ahead reads
  if (phase === PHASE_MAP) return SAVE_OK;
  if (slot < 0) return SAVE_ERR_FIELD;
  game.x = rec.exp_x;
  game.y = rec.exp_y;
  return SAVE_OK;
}

// The screen a record was written on: an old save has no play block, so it is told by whether an expedition was under
// way and whether he was afoot.
function phase_of(rec) {
  if (rec.play_on) return rec.play_phase;
  if (!rec.exp_on) return PHASE_START;
  return rec.afoot === AFOOT_YES ? PHASE_PLACE : PHASE_MAP;
}

// The counts the walk keeps: light spent, nights, the carry, actions, presses and the rest.
function load_counters(rec, game) {
  game.spent = rec.day_spent;
  game.days = rec.exp_nights;
  game.out_day = rec.exp_out_day;
  game.load_day = game.out_day < 0 ? game.days : 0;   // only an unknown set-out day needs it
  game.find_kind = rec.exp_find;
  game.carry = rec.exp_carry === CARRY_FRUIT ? 1 : 0;
  game.acts = rec.exp_actions;
  game.presses = rec.play_presses;
  game.moves = rec.play_moves;
  game.calls = rec.play_calls;
  game.crossings = rec.play_crossings;
  game.exp_n = rec.exp_n;
  game.moments = rec.play_moments;
  game.pages = rec.play_pages;
}

function write_counters(rec, game) {
  rec.day_spent = game.spent;
  rec.exp_nights = game.days;
  rec.exp_out_day = game.out_day;
  rec.exp_find = game.find_kind;
  rec.exp_carry = game.carry ? CARRY_FRUIT : CARRY_NONE;
  rec.exp_actions = game.acts;
  rec.play_presses = game.presses;
  rec.play_moves = game.moves;
  rec.play_calls = game.calls;
  rec.play_crossings = game.crossings;
  rec.exp_n = game.exp_n;
  rec.play_moments = game.moments;
  rec.play_pages = game.pages;
}

// The once-flags, in the order they were spent.
function load_once(rec, game) {
  once_clear(game.once);
  for (let i = 0; i < rec.found_count; i++) once_spend(game.once, rec.found[i]);
}

function write_once(rec, game) {
  rec.found.fill(0);
  rec.found_count = game.once.count;
  for (let i = 0; i < game.once.count; i++) rec.found[i] = once_at(game.once, i);
}

// The sub-records of the Bay, the dock, the Log, the weather and the Station's side of the walk.
function load_sides(rec, game) {
  load_bay(rec, game);
  load_crate(rec, game);
  load_dock(rec, game);
  load_pages(rec, game);
  load_map(rec, game);
  load_weather(rec, game);
}

function write_sides(rec, game) {
  write_bay(rec, game);
  write_crate(rec, game);
  write_dock(rec, game);
  write_pages(rec, game);
  write_map(rec, game);
  write_weather(rec, game);
}

// rec into game (a new game record) over the places of world. Returns SAVE_OK, or SAVE_ERR_FIELD when the screen he was on is a
// place the game does not hold.
export function restore_load(rec, game, world) {
  game.trip.atlas = rec.land_slot[rec.land_now];   // first: the loads below tell a row of this land from another's by it
  game.rev.set(rec.rev);
  game.been.set(rec.been);
  load_rows(rec, game);
  for (let k = 0; k < world.count; k++) load_place(rec, game, world.cell[k]);
  load_once(rec, game);
  if (rec.play_on === 0) restore_tokens(rec, game);
  load_bare(rec, game, world);
  load_hold(rec, game);
  load_held(rec, game);
  load_night(rec, game);
  load_counters(rec, game);
  load_sides(rec, game);
  game_set_world(game, world);
  // a record with no creatures listed is a new game's: the realm's own list
  if (rec.cr_count > 0 || world.realm.roam_n === 0) roster_set(game.roster, rec);
  else roster_from_realm(game.roster, world.realm);
  load_fruit(rec, game);
  load_pieces(rec, game, world);
  load_strike(rec, game, world);
  load_dug(rec, game);
  load_moment(rec, game);
  return load_screen(rec, game, world, phase_of(rec));
}

// The screen's own fields: where he stands and which view. The start map keeps the record's cell, start and range, which no walk set.
function write_screen(rec, game) {
  const started = game.phase !== PHASE_START;
  rec.exp_on = started ? 1 : 0;
  rec.afoot = game.phase === PHASE_PLACE ? AFOOT_YES : AFOOT_NO;
  rec.exp_cell = started ? game.cell : rec.exp_cell;
  rec.exp_start = started ? game.start_cell : rec.exp_start;
  rec.exp_range = started ? game.range : rec.exp_range;
  rec.exp_x = game.x;
  rec.exp_y = game.y;
  rec.exp_facing = game.facing;
  rec.play_on = 1;
  rec.play_phase = game.phase;
  rec.play_cursor = game.cursor;
  rec.play_last_dir = game.last_dir;
}

// game into rec, in place: only what the game models. The places of world are the ones it holds; the flags and entries of other cells
// in rec stay as they are.
export function restore_write(rec, game, world) {
  rec.rev.set(game.rev);
  rec.been.set(game.been);
  write_rows(rec, game);
  write_bare(rec, game, world);
  write_hold(rec, game);
  write_held(rec, game);
  write_night(rec, game);
  for (let k = 0; k < world.count; k++) write_place(rec, game, world.cell[k]);
  write_once(rec, game);
  write_screen(rec, game);
  write_counters(rec, game);
  write_sides(rec, game);
  roster_write(rec, game.roster);
  write_fruit(rec, game);
  write_pieces(rec, game, world);
  write_strike(rec, game, world);
  write_dug(rec, game);
  write_moment(rec, game);
}
