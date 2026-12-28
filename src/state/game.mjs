// The one game record: where the explorer stands and faces, what he carries, the day, and what the last press made (events and one
// message); what each place keeps (its veil, bushes, slabs, pods and wild Loikas) is g.place[cell]. A note names the setter rules call;
// the file's own copy, clear and load functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to the
// record. Rules ask through the queries and change it through the setters. game_new spreads five makers (the records, the press, the
// day, the expedition, the lead): one literal would pass 60 lines.
import { EVENT_MAX, DIR_DOWN } from '../data/walk.mjs';
import { EV_NONE, MSG_NONE } from '../data/codes.mjs';
import { MAP_CELLS, PLACE_RECS, PHASE_START, NAMED_MAX } from '../data/expedition.mjs';
import { NOTE_MAX } from '../data/day.mjs';
import { game_note_room } from './note-say.mjs';
import { CALLS_MAX } from '../data/save-limits.mjs';
import { hold_new } from './hold.mjs';
import { place_new } from './place.mjs';
import { night_new } from './night.mjs';
import { bay_new, report_new, trip_new, trip_day_turn } from './bay.mjs';
import { dock_new } from './dock.mjs';
import { book_new } from './book.mjs';
import { her_new } from './her.mjs';
import { lead_new } from './lead.mjs';
import { weather_new, weather_trail_add } from './weather.mjs';
import { far_new } from './far.mjs';
import { strike_new } from './strike.mjs';
import { dug_new, dug_sync, dug_day_turn } from './dug.mjs';
import { rest_new } from './rest.mjs';
import { roster_new } from './roster.mjs';
import { once_new } from './once.mjs';
import { moment_new } from './moment.mjs';
import { beat_new } from './beat.mjs';
import { own_marks_new } from './own-marks.mjs';
import { cassette_new } from './cassette.mjs';
import { haunt_new } from './haunt.mjs';
import { cross_new, away_new } from './cross.mjs';

// The records that have their own module, each with its writers there, and the place records.
function parts_new() {
  return {
    once: once_new(),             // the one-time lines, signs and hints spent, in the order spent (state/once.mjs holds its writers)
    night: night_new(),           // who is named, who is fed, who stands eating (state/night.mjs holds its writers)
    bay: bay_new(),               // the crates sealed for home (state/bay.mjs holds its writers)
    trip: trip_new(),             // the realm's seed and clock and the species met on the walk (state/bay.mjs)
    cross: cross_new(), away: away_new(),   // the step across the map's edge, and what the lands he left hold for the end (state/cross.mjs)
    dock: dock_new(),             // the Station's side: seated or not, the tier, the mibis, who is carried, the trips (state/dock.mjs)
    // when and where each Loika was met and last seen, for her page (state/her.mjs holds its writers; store/save/record-pages.mjs)
    her: her_new(),
    report: report_new(),         // what the sealed screen says of the expedition that ended
    weather: weather_new(),       // the storm band and the fog bank (state/weather.mjs holds its writers)
    far: far_new(),               // what the storm did to the stones and cups of the places not held (state/far.mjs holds its writers)
    strike: strike_new(),         // the stray and the warned strikes, the hits (state/strike.mjs holds its writers)
    dug: dug_new(),               // what a Rupar left in the places on this expedition (state/dug.mjs holds its writers)
    rest: rest_new(),             // the rest at camp, run-time only (state/rest.mjs holds its writers)
    roster: roster_new(),        // the realm's creatures, which cell each is in (state/roster.mjs holds its writers)
    moment: moment_new(),        // what the creatures did this expedition (state/moment.mjs holds its writers)
    // writer: game_set_world. The seed's land, read-only (state/world.mjs): the world turn reads the realm's edges and the far stones.
    world: null,
    cam: null,                    // writer: game_set_cam. The page's camera of his place, run-time only (rules/camera.mjs camera_shown_has)
    book: book_new(),             // the Log's rows (state/book.mjs); the save record holds them (store/save/record-pages.mjs)
    hold: hold_new(),             // what is carried (state/hold.mjs holds its writers)
    // what each place keeps (state/place.mjs), by realm cell; the last is the "no place" record. Read the one he is in through game_here.
    place: Array.from({ length: PLACE_RECS }, place_new),
  };
}

// Where he stands, the press and what the message box says.
function press_new() {
  return {
    x: 0,                      // writer: game_set_pos, game_step_to
    y: 0,                         // writer: game_set_pos, game_step_to
    facing: DIR_DOWN,             // writer: game_set_facing
    presses: 0,                   // writer: game_count_press
    moves: 0,                     // writer: game_step_to
    still: 0,                     // writer: game_count_press (1), game_step_to (0). 1 while his last press was no step. Not saved.
    last_why: 0,                  // writer: game_set_why
    carry: 0,                     // writer: game_set_carry. 1 while a fruit is in the hand.
    // writer: game_set_gait. The next step's gait (data/ease.mjs GAIT_*): a tapped arrow creeps, a held one's repeat walks. Not saved.
    gait: 0,
    calls: 0,                     // writer: game_count_call
    knoll_read: -1,               // writer: game_knoll_read. The cell whose knoll top he Called from on this visit, -1 for none. Not saved.
    partner: -1,                  // writer: state/partner.mjs. The dock's mibi that walks with him, -1 for none. Not saved.
    msg_kind: MSG_NONE,           // writer: game_set_msg, game_msg_clear. What the message box says; the words are data/words.mjs's.
    msg_a: 0,
    msg_b: 0, sweep_told: -1,   // writer: state/sweep-find.mjs. The cell whose sweep arrival line is spent. Not saved.
    ev_kind: new Uint8Array(EVENT_MAX),   // writer: game_emit, game_events_clear
    ev_a: new Int16Array(EVENT_MAX),
    ev_b: new Int16Array(EVENT_MAX),
    ev_count: 0,
  };
}

// The day, and the notes the message box takes one of a press, the loudest; the others wait for the next press (two presses at most).
// note_*: the notes of this press (those that waited, then the day's); held_*: the ones that wait.
function day_new() {
  return {
    spent: 0,                     // writer: game_light_spend, game_day_turn. The light spent since dawn, 0 to DAY_LIGHT - 1.
    days: 0,                      // writer: game_day_turn. The nights that have passed.
    note_kind: new Uint8Array(NOTE_MAX),    // writer: game_note_add, game_notes_reset
    note_a: new Int32Array(NOTE_MAX),
    note_b: new Int32Array(NOTE_MAX),
    note_pri: new Uint8Array(NOTE_MAX),
    note_age: new Uint8Array(NOTE_MAX),
    note_n: 0,
    tells_made: 0, beats_made: 0, // writer: game_told_put, habit_play. Every tell and beat line shown: a hold stops at one. Run-time.
    note_made: 0,                 // writer: game_note_add. Every note made, kept or not: a wait reads the difference. Run-time.
    held_kind: new Uint8Array(NOTE_MAX),    // writer: game_held_set, game_held_clear
    held_a: new Int32Array(NOTE_MAX),
    held_b: new Int32Array(NOTE_MAX),
    held_pri: new Uint8Array(NOTE_MAX),
    held_age: new Uint8Array(NOTE_MAX),
    held_n: 0,
  };
}

// The expedition: its number and counters, the place he is in, the map and the reach. What each place keeps is g.place (state/place.mjs).
function expedition_new() {
  return {
    exp_n: 1,                     // writer: game_count_exp. The expedition's number (the reference's S.expN)
    moments: 0,                   // writer: game_count_moment. The creature moments of the walk: the sealed screen's "creature acts".
    pages: 0,                     // writer: game_count_page. The pages the walk wrote in her record: one when a Loika is named.
    phase: PHASE_START,           // writer: game_set_phase
    cell: -1,                     // writer: game_set_cell. The realm cell he is in (the reference's ex.pos).
    slot: -1,                     // writer: game_set_cell. The slot of that cell's place in the world record.
    start_cell: -1,               // writer: game_set_out. The cell he set out from (the reference's ex.start).
    out_day: -1, load_day: 0,     // writer: game_set_out, restore. Set-out day, -1 not known; the load day when it is not known.
    last_start: -1,               // writer: game_set_out, game_flag_is_start (cross.mjs), restore. The last set-out or flag; -1 before any.
    range: 0,                     // writer: game_set_out, restore. The Probe's range in cells (ex.range); read as g.range.
    named: new Int16Array(NAMED_MAX),   // writer: game_named_clear, game_named_add. The cells the reach names (ex.reach with reachWaterIn)
    named_n: 0,                   // writer: game_named_clear, game_named_add. How many of named are in use; 0 until the reach is known.
    cursor: -1,                   // writer: game_set_cursor. The start map's cursor.
    target: -1,                   // writer: game_set_target, restore. The realm cell of his target place (format 27); -1 for none.
    target_who: -1,               // writer: game_set_target(_who), restore. The Loika he is finding (format 28); -1 for none.
    haunt: haunt_new(),           // writer: state/haunt.mjs. The empty haunt card's read and the trail to a haunt; not saved.
    crossings: 0,                 // writer: game_count_crossing
    told: new Set(),              // writer: game_told_put. The Loikas whose tell line was shown, habit not ended. Not saved.
    last_dir: -1,                 // writer: game_set_last_dir. The way he last stepped between cells (ex.lastDir); -1 before any.
    rev: new Uint8Array(MAP_CELLS),    // writer: game_map_reveal. 1 where the map shows the cell (the reference's seen.rev).
    been: new Uint8Array(MAP_CELLS),   // writer: game_map_been. 1 where he has been (seen.been).
    // acts counts every action that spends light or counts as one (the reference's S.exp.actions); read by the weather, draws and crossing.
    acts: 0,                   // writer: game_act, game_acts_clear (game_acts_clear starts it at none).
    // The action count the place last turned at (rules/act-turn.mjs): a press turns the place once per moved count. Run-time, not saved.
    turn_acts: 0,              // writer: game_turn_mark, game_turn_clear
    // The Waits made, run-time and not saved: the page watches it move to ripple the view (ui/wipe.mjs; the reference's FX.waitAt).
    waits: 0,                  // writer: game_count_wait
    // The Loikas' idle beats in progress and the page's clock they are made by (state/beat.mjs): run-time, not saved.
    beat: beat_new(),          // writer: rules/beat.mjs
    own_marks: own_marks_new(),   // writer: state/own-marks.mjs (rules/own-marks.mjs), restore. His own marks on the map (format 42).
    cassette: cassette_new(),   // writer: state/cassette.mjs (rules/cassette.mjs, platform/cassettes.mjs), restore. Where the realm's are.
  };
}

// The seed's land the game is played on (never changed by the game).
export function game_set_world(game, world) {
  game.world = world;
}

// The page's camera of the place he stands in (main.mjs sets it at each draw).
export function game_set_cam(game, cam) {
  game.cam = cam;
}

export function game_new() {
  return { ...parts_new(), ...press_new(), ...day_new(), ...expedition_new(), ...lead_new() };
}

// The record of the place he stands in: g.place[g.slot], or the "no place" record (the last) before he is in one.
export function game_here(game) {
  return game_place(game, game.slot);
}

// The record of the place `slot`; slot -1 is the "no place" record.
export function game_place(game, slot) {
  return game.place[slot >= 0 ? slot : MAP_CELLS];
}

// A moment of the walk: a Loika fed from the hand (the reference's ex.moments).
export function game_count_moment(game) {
  game.moments += 1;
}

// A Wait is made (rules/wait.mjs wait_light).
export function game_count_wait(game) {
  game.waits += 1;
}

export function game_act(game) {
  game.acts += 1;
}

// A new expedition starts its action count at none (the reference's actions: 0 at set-out).
export function game_acts_clear(game) {
  game.acts = 0;
}

// A page of a Loika's record is written (the reference's S.pages[id].met).
export function game_count_page(game) {
  game.pages += 1;
}

// An expedition that explored or dug has ended: the next one is one more.
export function game_count_exp(game) {
  game.exp_n += 1;
}

export function game_set_pos(game, x, y) {
  game.x = x;
  game.y = y;
}

export function game_step_to(game, x, y) {
  game.x = x;
  game.y = y;
  game.moves += 1;
  game.still = 0;
}

export function game_set_facing(game, dir) {
  game.facing = dir;
}

export function game_set_why(game, why) {
  game.last_why = why;
}

export function game_count_press(game) { game.presses += 1; game.still = 1; }   // a press that is no step leaves him still

// The Call read the eight places round from the knoll top of `cell` (-1: he is off the knoll again).
export function game_knoll_read(game, cell) {
  game.knoll_read = cell;
}

export function game_count_call(game) {
  game.calls += 1;
  const here = game_here(game);
  if (here.calls < CALLS_MAX) here.calls += 1;
}

// Lifts the veil on one tile; returns 1 when the tile was still under it.
export function game_seen_lift(game, x, y) {
  return game_cell_lift(game, game.slot, x, y);
}

export function game_set_walked(game, walked) {
  game_here(game).walked = walked;
}

export function game_set_gait(game, gait) {
  game.gait = gait;
}

export function game_set_carry(game, carry) {
  game.carry = carry;
}

// The bush `feat` of the place `slot` (of the level's list) has no fruit left (1) or bears again (0).
export function game_set_bare(game, slot, feat, bare) {
  game_place(game, slot).bare[feat] = bare;
}

// The place `slot` has been turned to the day `days` (state/place.mjs `turned`).
export function game_place_turned(game, slot, days) {
  game_place(game, slot).turned = days;
}

export function game_set_msg(game, kind, first, second) {
  game.msg_kind = kind;
  game.msg_a = first;
  game.msg_b = second;
}

export function game_msg_clear(game) {
  game_set_msg(game, MSG_NONE, 0, 0);
}

export function game_events_clear(game) {
  game.ev_count = 0;
  game.ev_kind.fill(EV_NONE);
}

// A counted press starts: what the last one said goes (its events, then its message) and the press is counted.
export function game_press_start(game) {
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
}

// A full queue drops the new event: one press makes at most four.
export function game_emit(game, kind, first, second) {
  if (game.ev_count >= EVENT_MAX) return;
  game.ev_kind[game.ev_count] = kind;
  game.ev_a[game.ev_count] = first;
  game.ev_b[game.ev_count] = second;
  game.ev_count += 1;
}

// The place has turned for the act the count is at.
export function game_turn_mark(game) {
  game.turn_acts = game.acts;
}

// A new expedition counts its actions again from none, so the place has turned for none of them.
export function game_turn_clear(game) {
  game.turn_acts = 0;
}

// ---- the day ----
export function game_light_spend(game, amount) {
  game.spent += amount;
}

// The night passes: a new day starts at dawn, with the light back at none spent.
export function game_day_turn(game) {
  game.spent = 0;
  game.days += 1; dug_day_turn(game.dug);   // what a Rupar dug today may be dug again
  trip_day_turn(game.trip);
}

// ---- set out, the map, crossing into the next place ----
export function game_set_phase(game, phase) {
  game.phase = phase;
}

// The realm cell he is in and the slot of its place (-1 for a cell the game does not hold).
export function game_set_cell(game, cell, slot) {
  game.cell = cell;
  game.slot = slot;
  dug_sync(game);   // the place now in play knows the ways dug in it
}

export function game_set_out(game, cell, range) {
  game.start_cell = cell; game.last_start = cell; game.out_day = game.days;
  game.named_n = 0;
  game.range = range;
}

export function game_named_clear(game) {
  game.named_n = 0;
}

// A cell the reach names; a cell already named, or one past NAMED_MAX, is not added.
export function game_named_add(game, cell) {
  for (let k = 0; k < game.named_n; k++) if (game.named[k] === cell) return;
  if (game.named_n >= NAMED_MAX) return;
  game.named[game.named_n] = cell;
  game.named_n += 1;
}

// Whether the expedition's reach names the cell.
export function game_is_named(game, cell) {
  for (let k = 0; k < game.named_n; k++) if (game.named[k] === cell) return 1;
  return 0;
}

export function game_set_cursor(game, cell) {
  game.cursor = cell;
}

export function game_count_crossing(game) {
  game.crossings += 1;
}

export function game_set_last_dir(game, dir) {
  game.last_dir = dir;
}

// The map shows a cell: returns 1 when it was not shown yet.
export function game_map_reveal(game, cell) {
  if (game.rev[cell]) return 0;
  game.rev[cell] = 1;
  return 1;
}

// He is on `cell` of the map: it is seen to be been, and it is on the trail (the reference's markBeen and ex.trail.push, :1908).
export function game_map_been(game, cell) {
  game.been[cell] = 1;
  weather_trail_add(game.weather, cell);
}

export function game_set_entered(game, slot) {
  game.place[slot].entered = 1;
  game.place[slot].seen_day = game.days;
}

// The Probe's sweep read the kinds `kinds` (one bit a kind number) of tracks and the SWEEP_* bits `signs` in the place on this world turn;
// a reading of nothing clears the one before.
export function game_sweep_put(game, slot, kinds, signs, turn) {
  const place = game_place(game, slot);
  place.tracks = kinds;
  place.signs = signs;
  place.sweep_turn = kinds === 0 && signs === 0 ? 0 : turn;
}

// A creature of kind `sp` was in sight in the place: the place keeps the kind, one bit a kind number, for the map's kinds seen there.
export function game_kinds_put(game, slot, sp) {
  game_place(game, slot).kinds |= 1 << sp;
}

// How many fruit he has seen in the place and not taken (a place he is not in keeps the count he left it with).
export function game_fruit_known_put(game, slot, count) {
  game_place(game, slot).fruit_known = count;
}

// The place at realm cell `cell` is his target, or none when `cell` is -1. A place and a Loika are never both the target.
export function game_set_target(game, cell) {
  game.target = cell;
  game.target_who = -1;
}

// The Loika with this id is his target (the place she was last seen in, state/map-target.mjs): her sighting is the target, not its place.
export function game_set_target_who(game, id) {
  game.target = -1;
  game.target_who = id;
}

// He stepped on tile (x, y) of the place `slot` this expedition.
export function game_trod_put(game, slot, x, y) {
  const place = game_place(game, slot);
  place.trod[y] = (place.trod[y] | (1 << x)) >>> 0;
}

// A set-out starts the expedition's trodden line over; the line is not kept between expeditions.
export function game_trod_clear(game) {
  for (let i = 0; i < MAP_CELLS; i++) game.place[i].trod.fill(0);
}

// He has entered the place on this expedition (the ever flag, entered, is game_set_entered's).
export function game_set_exp_in(game, slot) {
  game.place[slot].exp_in = 1;
}

// A set-out starts the expedition's places over.
export function game_exp_in_clear(game) {
  for (let i = 0; i < MAP_CELLS; i++) game.place[i].exp_in = 0;
}

// It rained in the place at his last action in it (the reference's live.rainOn); a lull is only said where it was raining.
export function game_rain_on_put(game, slot, raining) {
  game_place(game, slot).rain_on = raining;
}

// A set-out starts the places' rain over: the reference's live entries are made new with the expedition.
export function game_rain_on_clear(game) {
  for (let i = 0; i < MAP_CELLS; i++) game.place[i].rain_on = 0;
}

// A set-out starts the Calls over: the reference keeps them on the expedition (callsAt on S.exp, made new by startExpedition).
export function game_calls_clear(game) {
  for (let i = 0; i < MAP_CELLS; i++) game.place[i].calls = 0;
}

// The places of the last expedition are the places of this one, taken when a night passes and when the expedition ends.
export function game_last_in_take(game) {
  for (let i = 0; i < MAP_CELLS; i++) game.place[i].last_in = game.place[i].exp_in;
}

// The tile (x, y) of the place `slot` is lifted from under the veil (a walk or a Call, also one that reaches into the cell next door);
// returns 1 when the tile was still under it.
export function game_cell_lift(game, slot, x, y) {
  const place = game_place(game, slot);
  const bit = 1 << x;
  if ((place.seen[y] & bit) !== 0) return 0;
  place.seen[y] = (place.seen[y] | bit) >>> 0;
  place.seen_day = game.days;
  return 1;
}

// A note joins this press's notes (a full list gives up its quietest to a louder note, else drops the new one). A note equal in kind, first
// and second to one in the list is kept once, at the younger age (a hold of ten waits makes the same note ten times). Every call is counted
// in note_made, so a wait can tell it made one. `note` is { kind, first, second, pri, age }, stored in the note_a and note_b arrays.
export function game_note_add(game, note) {
  game.note_made += 1;
  for (let i = 0; i < game.note_n; i++) {
    if (game.note_kind[i] !== note.kind || game.note_a[i] !== note.first || game.note_b[i] !== note.second) continue;
    if (note.age < game.note_age[i]) game.note_age[i] = note.age;
    return;
  }
  if (game.note_n >= NOTE_MAX && game_note_room(game, note.pri) === 0) return;   // a full list gives up its quietest to a louder note
  game.note_kind[game.note_n] = note.kind;
  game.note_a[game.note_n] = note.first;
  game.note_b[game.note_n] = note.second;
  game.note_pri[game.note_n] = note.pri;
  game.note_age[game.note_n] = note.age;
  game.note_n += 1;
}

export function game_notes_reset(game) {
  game.note_n = 0;
}

// A note waits for the next press: `note` is { kind, first, second, pri, age }, as game_note_add takes it.
export function game_held_set(game, note) {
  if (game.held_n >= NOTE_MAX) return;
  game.held_kind[game.held_n] = note.kind;
  game.held_a[game.held_n] = note.first;
  game.held_b[game.held_n] = note.second;
  game.held_pri[game.held_n] = note.pri;
  game.held_age[game.held_n] = note.age;
  game.held_n += 1;
}

export function game_held_clear(game) {
  game.held_n = 0;
}

// Queries: read-only.
export function game_seen_at(game, x, y) {
  return (game_here(game).seen[y] >>> x) & 1;
}
