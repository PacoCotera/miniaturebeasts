// Unit tests of her lee (rules/lee.mjs): when a grown Azkon at his heel shelters him from the storm, and when she does not. Run:
// node --test src/rules/lee.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell, game_set_phase, game_set_pos, game_here, game_press_start } from '../state/game.mjs';
import { dock_mibi_add, dock_mibi_set, dock_carry_add, dock_set_out } from '../state/dock.mjs';
import { weather_band_set, weather_bank_set, weather_band_gone } from '../state/weather.mjs';
import { partner_weather } from '../state/partner-weather.mjs';
import { signs_partner_weather } from './signs.mjs';
import { PW_NONE, PW_SETTLE, PW_BOUNCE } from '../data/partner.mjs';
import { MSG_PT_SETTLES, MSG_PT_BOUNCES } from '../data/codes.mjs';
import { SP_PEPLOS } from '../data/species.mjs';
import { strike_set_out, strike_land_stray } from './strike.mjs';
import { strike_pass_set, strike_stray_set } from '../state/strike.mjs';
import { signs_after_act, signs_lee_line } from './signs.mjs';
import { partner_pick, partner_arrive, partner_stay } from './partner.mjs';
import { partner_lee } from './lee.mjs';
import { walk_press } from './walk.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { SCOPE_PLACE } from '../data/strike.mjs';
import { MSG_LEE, MSG_SIGN_SHELTER, MSG_SIGN_WARN, MSG_CASSETTE_LIES, MSG_PLATE_LOST_FIRST, MSG_DARK_REFUSE } from '../data/codes.mjs';
import { NOTE_PRI_PLAIN, NOTE_PRI_DAY } from '../data/day.mjs';
import { notes_end } from './notes.mjs';
import { SIGN_PRI_HAZARD } from '../data/signs.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { SP_AZKON, SP_LOIKA } from '../data/species.mjs';
import { sites_new } from '../state/sites.mjs';

const NOW = 5000;
const CELL = 5 * 16 + 5;   // column 5, under the band
const says = (grow_at) => ({ born: 0, grow_at, since: 0, since_floor: 0, bonded: 0, name: new Uint8Array(16), name_at: 0 });

function field() {
  const lv = level_make(place_hand(24, 28), Uint8Array.from([0, 1]));
  lv.veilable.fill(1);
  lv.cw = { sites: sites_new(), seed: 7, prop_n: 0, prop_x: [], prop_y: [], prop_fam: [] };
  return lv;
}

// In a place in rain with a partner of `kind`, grown at NOW - 1 or (young) at NOW + 99, standing at (10, 10) and stopped.
function walk_with(kind, grow = NOW - 1) {
  const g = game_new();
  dock_set_out(g.dock, 3, 3);
  dock_mibi_add(g.dock, 1, kind, 0);
  dock_mibi_set(g.dock, 0, says(grow));
  dock_carry_add(g.dock, 1);
  game_set_cell(g, CELL, CELL);
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 10, 10);
  g.trip.seed = 7;
  weather_band_set(g.weather, 4, 1, 0);
  g.weather.beat = 1;
  strike_set_out(g);
  partner_pick(g, NOW);
  partner_arrive(g, 10, 10);
  return g;
}

// He took one step right (she steps into the tile he left) and then stopped with a press that is no step.
function stopped(g, lv) {
  walk_press(g, lv, DIR_RIGHT);
  game_press_start(g);
}

test('a grown Azkon beside him in rain, he stopped: the lee holds; the strike takes no plate and the open-ground sign is silent', () => {
  const g = walk_with(SP_AZKON);
  const lv = field();
  stopped(g, lv);
  assert.equal(partner_lee(g), 1);
  strike_pass_set(g.strike, 1);
  strike_stray_set(g.strike, { at: g.acts, scope: SCOPE_PLACE, cell: CELL, x: g.x, y: g.y });
  strike_land_stray(g, lv, 0);
  assert.equal(g.dock.exp_shield, 3, 'no plate lost');
  signs_after_act(g, lv);
  const kinds = Array.from(g.note_kind.slice(0, g.note_n));
  assert.ok(!kinds.includes(MSG_SIGN_SHELTER), 'no open-ground warning');
  // a press that says the strike's warning gets no lee line and does not spend it; the next quiet press in her lee says it
  game_note_say(g, MSG_SIGN_WARN, 0, 0, SIGN_PRI_HAZARD);
  signs_lee_line(g);
  assert.ok(!Array.from(g.note_kind.slice(0, g.note_n)).includes(MSG_LEE), 'not with the warning');
  assert.equal(g.strike.lee_told, 0, 'not spent');
  g.note_n = 0;
  game_note_say(g, MSG_CASSETTE_LIES, 0, 0, NOTE_PRI_DAY);
  signs_lee_line(g);
  assert.equal(g.strike.lee_told, 0, 'a note above the plain is louder: not said, not spent');
  g.note_n = 0;
  g.rest.on = 1;
  signs_lee_line(g);
  assert.equal(g.strike.lee_told, 0, 'in a rest: not said, not spent');
  g.rest.on = 0;
  // weather's line and a wild one's line (plain notes) are not louder: her line is said, spent, and is the one shown
  g.note_n = 0;
  game_note_say(g, MSG_PLATE_LOST_FIRST, 0, 0, NOTE_PRI_PLAIN);
  game_note_say(g, MSG_DARK_REFUSE, 0, 0, NOTE_PRI_PLAIN);
  signs_lee_line(g);
  assert.ok(Array.from(g.note_kind.slice(0, g.note_n)).includes(MSG_LEE), 'her line, over the plain ones');
  notes_end(g);
  assert.equal(g.msg_kind, MSG_LEE, 'and it is the line shown');
  assert.equal(g.strike.lee_told, 1);
});

test('without her a strike takes a plate and the warning shows (as today)', () => {
  const g = game_new();
  dock_set_out(g.dock, 3, 3);
  game_set_cell(g, CELL, CELL);
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 11, 10);
  weather_band_set(g.weather, 4, 1, 0);
  strike_set_out(g);
  const lv = field();
  assert.equal(partner_lee(g), 0);
  strike_pass_set(g.strike, 1);
  strike_stray_set(g.strike, { at: g.acts, scope: SCOPE_PLACE, cell: CELL, x: 11, y: 10 });
  strike_land_stray(g, lv, 0);
  assert.equal(g.dock.exp_shield, 2);
  signs_after_act(g, lv);
  assert.ok(Array.from(g.note_kind.slice(0, g.note_n)).includes(MSG_SIGN_SHELTER));
});

test('the line is said once on a walk; walking on, no rain, told to stay, a young one and another kind give no lee', () => {
  const lv = field();
  const g = walk_with(SP_AZKON);
  stopped(g, lv);
  signs_lee_line(g);
  g.note_n = 0;
  signs_lee_line(g);
  assert.ok(!Array.from(g.note_kind.slice(0, g.note_n)).includes(MSG_LEE), 'once on the walk');
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(partner_lee(g), 0, 'he walked on: she is at his heel again, no cover');
  game_press_start(g);
  assert.equal(partner_lee(g), 1, 'and stopped again');
  g.weather.band_on = 0;
  assert.equal(partner_lee(g), 0, 'no rain');
  g.weather.band_on = 1;
  partner_stay(g);
  assert.equal(partner_lee(g), 0, 'told to stay');
  const young = walk_with(SP_AZKON, NOW + 99);
  stopped(young, lv);
  assert.equal(partner_lee(young), 0, 'a young one is no partner');
  const loika = walk_with(SP_LOIKA);
  stopped(loika, lv);
  assert.equal(loika.partner >= 0 && partner_lee(loika), 0, 'no other kind');
  assert.equal(game_here(loika).pt_x >= 0, true);
});

// The Peplos at his heel reads the weather's turn (rules/partner-weather.mjs): the band or the bank is laid, then she is asked.
function weather_of(kind, band, bank) {
  const g = walk_with(kind);
  weather_band_gone(g.weather);
  if (band !== null) weather_band_set(g.weather, band.x, 1, band.t);
  if (bank !== null) weather_bank_set(g.weather, { ...bank, at: 0 });
  return g;
}

test('a Peplos at his heel settles for rain or a fog bank within 12 light and bounces when it will clear; never twice in a row', () => {
  assert.equal(partner_weather(weather_of(SP_PEPLOS, { x: 2.3, t: 0 }, null)), PW_SETTLE, 'rain comes in 9');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, { x: 1.9, t: 0 }, null)), PW_NONE, 'in 21: not yet');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, { x: 4, t: 0 }, null)), PW_NONE, 'it rains and goes on');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, { x: 5.3, t: 0 }, null)), PW_BOUNCE, 'the rain stops in 9');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, { x: 4, t: 85 }, null)), PW_BOUNCE, 'a lull begins in 5');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, null, { x: 8, y: 5.5, dx: -0.08, dy: 0 })), PW_SETTLE, 'the bank comes in 2');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, null, { x: 7.7, y: 5.5, dx: 0.08, dy: 0 })), PW_BOUNCE, 'the bank leaves in 3');
  assert.equal(partner_weather(weather_of(SP_PEPLOS, null, { x: 6, y: 5.5, dx: 0.08, dy: 0 })), PW_NONE, 'it stays');
  const both = weather_of(SP_PEPLOS, { x: 5.3, t: 0 }, { x: 8, y: 5.5, dx: -0.08, dy: 0 });
  assert.equal(partner_weather(both), PW_SETTLE, 'the nearer turn wins: the bank in 2, the rain stops in 9');
  const g = weather_of(SP_PEPLOS, { x: 2.3, t: 0 }, null);
  signs_partner_weather(g);
  assert.deepEqual(Array.from(g.note_kind.slice(0, g.note_n)), [MSG_PT_SETTLES]);
  g.note_n = 0;
  signs_partner_weather(g);
  assert.equal(g.note_n, 0, 'the same line is not said again');
  weather_band_set(g.weather, 5.3, 1, 0);
  signs_partner_weather(g);
  assert.deepEqual(Array.from(g.note_kind.slice(0, g.note_n)), [MSG_PT_BOUNCES]);
});

test('no help from a Loika, from a Peplos told to stay, or with no partner', () => {
  assert.equal(partner_weather(weather_of(SP_LOIKA, { x: 2.3, t: 0 }, null)), PW_NONE);
  const g = weather_of(SP_PEPLOS, { x: 2.3, t: 0 }, null);
  partner_stay(g);
  assert.equal(partner_weather(g), PW_NONE);
  signs_partner_weather(g);
  assert.equal(g.note_n, 0);
  assert.equal(partner_weather(game_new()), PW_NONE);
});
