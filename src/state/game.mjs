// The one game record: where the explorer stands and faces, what he carries, the day, and what the last press made (events and one
// message); what each place keeps (its veil, bushes, slabs, pods and wild Loikas) is g.place[cell].
// Each field has one writer, named beside it; nothing outside this file assigns to the record. Rules ask through the queries and change it
// through the setters. game_new puts the record together from its sub-records, in the order the fields were always listed.
import { EVENT_MAX, DIR_DOWN } from '../data/walk.mjs';
import { EV_NONE, MSG_NONE } from '../data/codes.mjs';
import { MAP_CELLS, PLACE_RECS, PHASE_START, NAMED_MAX } from '../data/expedition.mjs';
import { NOTE_MAX } from '../data/day.mjs';
import { CR_MAX, SLOT_N } from '../data/creatures.mjs';
import { hold_new } from './hold.mjs';
import { place_new } from './place.mjs';
import { night_new } from './night.mjs';
import { bay_new, report_new, trip_new, trip_day_turn } from './bay.mjs';
import { dock_new } from './dock.mjs';
import { book_new } from './book.mjs';
import { her_new } from './her.mjs';

// The parts that have their own module, each with its writers there.
function parts_new() {
  return {
    night: night_new(),           // who is named, who is fed, who stands eating (state/night.mjs holds its writers)
    bay: bay_new(),               // the crates sealed for home (state/bay.mjs holds its writers)
    // the realm's seed and clock and the species met on the walk, which the crate and the pods' genome seeds carry (state/bay.mjs)
    trip: trip_new(),
    // the Station's side of the game: seated or not, the Probe's tier, the mibis, who is carried, the trips to hand over (state/dock.mjs)
    dock: dock_new(),
    // when and where each Loika was met, for her page (state/her.mjs holds its writer); kept beside the save (store/her-side.mjs)
    her: her_new(),
    report: report_new(),         // what the sealed screen says of the expedition that ended
  };
}

// The expedition's counters.
function counts_new() {
  return {
    exp_n: 1,                     // writer: game_count_exp. The expedition's number (the reference's S.expN)
    moments: 0,                   // writer: game_count_moment. The creature moments of the walk: the sealed screen's "creature acts".
    habits: 0,                    // writer: none yet (habits come with the creatures' acts). The sealed screen counts them.
    pages: 0,                     // writer: game_count_page. The pages the walk wrote in her record: one when a Loika is named.
    book: book_new(),             // the Log's rows (state/book.mjs); kept beside the save, not in it (store/book-side.mjs)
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
    last_why: 0,                  // writer: game_set_why
    carry: 0,                     // writer: game_set_carry. 1 while a fruit is in the hand.
    calls: 0,                     // writer: game_count_call
    msg_kind: MSG_NONE,           // writer: game_set_msg, game_msg_clear. What the message box says; the words are data/words.mjs's.
    msg_a: 0,
    msg_b: 0,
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
    spent: 0,                     // writer: game_light_spend, game_day_turn. The light spent since dawn, 0 to 599.
    days: 0,                      // writer: game_day_turn. The nights that have passed.
    note_kind: new Uint8Array(NOTE_MAX),    // writer: game_note_add, game_notes_reset
    note_a: new Int16Array(NOTE_MAX),
    note_b: new Int16Array(NOTE_MAX),
    note_pri: new Uint8Array(NOTE_MAX),
    note_age: new Uint8Array(NOTE_MAX),
    note_n: 0,
    held_kind: new Uint8Array(NOTE_MAX),    // writer: game_held_set, game_held_clear
    held_a: new Int16Array(NOTE_MAX),
    held_b: new Int16Array(NOTE_MAX),
    held_pri: new Uint8Array(NOTE_MAX),
    held_age: new Uint8Array(NOTE_MAX),
    held_n: 0,
    told_fruit: 0,                // writer: game_set_told_fruit. 1 once the first pick has said "+1 fruit": the line is said once.
  };
}

// Set out, the map, crossing into the next place: which place the explorer is in. What each place keeps is g.place (state/place.mjs).
function map_new() {
  return {
    phase: PHASE_START,           // writer: game_set_phase
    cell: -1,                     // writer: game_set_cell. The realm cell he is in (the reference's ex.pos).
    slot: -1,                     // writer: game_set_cell. The slot of that cell's place in the world record.
    start_cell: -1,               // writer: game_set_out. The cell he set out from (the reference's ex.start).
    range: 0,                     // writer: game_set_out, game_set_range. The Probe's range in cells (ex.range); read through game_range.
    named: new Int16Array(NAMED_MAX),   // writer: game_named_clear, game_named_add. The cells the reach names (ex.reach with reachWaterIn)
    named_n: 0,                   // writer: game_named_clear, game_named_add. How many of named are in use; 0 until the reach is worked out.
    cursor: -1,                   // writer: game_set_cursor. The start map's cursor.
    crossings: 0,                 // writer: game_count_crossing
    last_dir: -1,                 // writer: game_set_last_dir. The way he last stepped between cells (ex.lastDir); -1 before any.
    rev: new Uint8Array(MAP_CELLS),    // writer: game_map_reveal. 1 where the map shows the cell (the reference's seen.rev).
    been: new Uint8Array(MAP_CELLS),   // writer: game_map_been. 1 where he has been (seen.been).
    cr_acts: 0,                   // writer: game_cr_act. The actions the creatures have taken a turn for (the expedition actions).
  };
}

// The check button's lead after a Call, kept until it is reached (the reference's RT.leadPin; not saved: a loaded game works it out again):
// the place, the Calls made, the pods lying and carried it was made for, and its way.
function lead_new() {
  return {
    lead_cell: -1,                // writer: game_set_lead
    lead_calls: 0,                // writer: game_set_lead
    lead_pods: 0,                 // writer: game_set_lead
    lead_held: 0,                 // writer: game_set_lead
    lead_way: 0,                  // writer: game_set_lead. A WAY_ code, 0 for none pinned.
  };
}

export function game_new() {
  return { ...parts_new(), ...counts_new(), ...press_new(), ...day_new(), ...map_new(), ...lead_new() };
}

// The record of the place he stands in: g.place[g.slot], or the "no place" record (the last) before he is in one.
export function game_here(g) {
  return game_place(g, g.slot);
}

// The record of the place `slot`; slot -1 is the "no place" record.
export function game_place(g, slot) {
  return g.place[slot >= 0 ? slot : MAP_CELLS];
}

// A moment of the walk: a Loika fed from the hand (the reference's ex.moments).
export function game_count_moment(g) {
  g.moments += 1;
}

// A page of a Loika's record is written (the reference's S.pages[id].met).
export function game_count_page(g) {
  g.pages += 1;
}

// An expedition that explored or dug has ended: the next one is one more.
export function game_count_exp(g) {
  g.exp_n += 1;
}

export function game_set_pos(g, x, y) {
  g.x = x;
  g.y = y;
}

export function game_step_to(g, x, y) {
  g.x = x;
  g.y = y;
  g.moves += 1;
}

export function game_set_facing(g, dir) {
  g.facing = dir;
}

export function game_set_why(g, why) {
  g.last_why = why;
}

export function game_count_press(g) {
  g.presses += 1;
}

export function game_count_call(g) {
  g.calls += 1;
  game_here(g).calls += 1;
}

// Lifts the veil on one tile; returns 1 when the tile was still under it.
export function game_seen_lift(g, x, y) {
  return game_cell_lift(g, g.slot, x, y);
}

export function game_set_walked(g, walked) {
  game_here(g).walked = walked;
}

export function game_set_carry(g, carry) {
  g.carry = carry;
}

// The bush `feat` of the place `slot` (of the level's list) has no fruit left (1) or bears again (0).
export function game_set_bare(g, slot, feat, bare) {
  game_place(g, slot).bare[feat] = bare;
}

// The place `slot` has been turned to the day `days` (state/place.mjs `turned`).
export function game_place_turned(g, slot, days) {
  game_place(g, slot).turned = days;
}

export function game_set_msg(g, kind, a, b) {
  g.msg_kind = kind;
  g.msg_a = a;
  g.msg_b = b;
}

export function game_msg_clear(g) {
  game_set_msg(g, MSG_NONE, 0, 0);
}

export function game_events_clear(g) {
  g.ev_count = 0;
  g.ev_kind.fill(EV_NONE);
}

// A full queue drops the new event: one press makes at most four.
export function game_emit(g, kind, a, b) {
  if (g.ev_count >= EVENT_MAX) return;
  g.ev_kind[g.ev_count] = kind;
  g.ev_a[g.ev_count] = a;
  g.ev_b[g.ev_count] = b;
  g.ev_count += 1;
}

// ---- the day ----
export function game_light_spend(g, n) {
  g.spent += n;
}

// The night passes: a new day starts at dawn, with the light back at none spent.
export function game_day_turn(g) {
  g.spent = 0;
  g.days += 1;
  trip_day_turn(g.trip);
}

// ---- set out, the map, crossing into the next place ----
export function game_set_phase(g, phase) {
  g.phase = phase;
}

// The realm cell he is in and the slot of its place (-1 for a cell the game does not hold).
export function game_set_cell(g, cell, slot) {
  g.cell = cell;
  g.slot = slot;
}

export function game_set_out(g, cell, range) {
  g.start_cell = cell;
  g.named_n = 0;
  g.range = range;
}

export function game_named_clear(g) {
  g.named_n = 0;
}

// A cell the reach names; a cell already named, or one past NAMED_MAX, is not added.
export function game_named_add(g, cell) {
  for (let k = 0; k < g.named_n; k++) if (g.named[k] === cell) return;
  if (g.named_n >= NAMED_MAX) return;
  g.named[g.named_n] = cell;
  g.named_n += 1;
}

// Whether the expedition's reach names the cell.
export function game_is_named(g, cell) {
  for (let k = 0; k < g.named_n; k++) if (g.named[k] === cell) return 1;
  return 0;
}

// The Probe's range as the record is read from a save (restore.mjs).
export function game_set_range(g, range) {
  g.range = range;
}

// The Probe's range of the expedition, in cells: the one query every rule, the map and the land fetch read.
export function game_range(g) {
  return g.range;
}

// The lead pinned for the place `cell` after `calls` Calls, with `pods` lying in all places and `held` in the Case; way 0 lets go of it.
export function game_set_lead(g, cell, calls, pods, held, way) {
  g.lead_cell = cell;
  g.lead_calls = calls;
  g.lead_pods = pods;
  g.lead_held = held;
  g.lead_way = way;
}

export function game_set_cursor(g, cell) {
  g.cursor = cell;
}

export function game_count_crossing(g) {
  g.crossings += 1;
}

export function game_set_last_dir(g, dir) {
  g.last_dir = dir;
}

// The map shows a cell: returns 1 when it was not shown yet.
export function game_map_reveal(g, cell) {
  if (g.rev[cell]) return 0;
  g.rev[cell] = 1;
  return 1;
}

export function game_map_been(g, cell) {
  g.been[cell] = 1;
}

export function game_set_entered(g, slot) {
  g.place[slot].entered = 1;
}

// The tile (x, y) of the place `slot` is lifted from under the veil (a walk or a Call, also one that reaches into the cell next door); returns 1 when the tile was still under it.
export function game_cell_lift(g, slot, x, y) {
  const rows = game_place(g, slot).seen;
  const bit = 1 << x;
  if ((rows[y] & bit) !== 0) return 0;
  rows[y] = (rows[y] | bit) >>> 0;
  return 1;
}

// A note joins this press's notes (a full list drops the new one: a press makes a handful at most).
export function game_note_add(g, kind, a, b, pri, age) {
  if (g.note_n >= NOTE_MAX) return;
  g.note_kind[g.note_n] = kind;
  g.note_a[g.note_n] = a;
  g.note_b[g.note_n] = b;
  g.note_pri[g.note_n] = pri;
  g.note_age[g.note_n] = age;
  g.note_n += 1;
}

export function game_notes_reset(g) {
  g.note_n = 0;
}

// A note waits for the next press.
export function game_held_set(g, kind, a, b, pri, age) {
  if (g.held_n >= NOTE_MAX) return;
  g.held_kind[g.held_n] = kind;
  g.held_a[g.held_n] = a;
  g.held_b[g.held_n] = b;
  g.held_pri[g.held_n] = pri;
  g.held_age[g.held_n] = age;
  g.held_n += 1;
}

export function game_held_clear(g) {
  g.held_n = 0;
}

export function game_set_told_fruit(g, told) {
  g.told_fruit = told;
}

// ---- the wild Loikas of the place he is in (game_here(g): each place keeps its own, where he left them) ----
export function game_cr_clear(g) {
  game_here(g).cr_n = 0;
}

export function game_cr_made(g, slot) {
  g.place[slot].cr_made = 1;
  g.place[slot].cr_live = 0;
}

// A creature of an old save's list joins the place `cell` (not the place he is in) as the save has her: tile, what she is doing, timer, hiding, facing and bolt. Her doings and haunts are drawn
// when the place is first entered (rules/creatures.mjs creatures_arrive), until then they are unset. Returns her place in the list, or -1 when it is full.
export function game_cr_token(g, cell, id, x, y, st, t, hide, face, gone) {
  const p = g.place[cell];
  if (p.cr_n >= CR_MAX) return -1;
  const i = p.cr_n;
  p.cr_id[i] = id;
  p.cr_x[i] = x;
  p.cr_y[i] = y;
  p.cr_px[i] = -1;
  p.cr_py[i] = -1;
  p.cr_face[i] = face;
  p.cr_held[i] = 0;
  p.cr_go_part[i] = -1;
  p.cr_go_tile[i] = -1;
  p.cr_wary[i] = 0;
  p.cr_drive[i] = 0;
  p.cr_late[i] = 0;
  p.cr_st[i] = st;
  p.cr_t[i] = t;
  p.cr_hide[i] = hide;
  p.cr_gone[i] = gone;
  for (let s = 0; s < SLOT_N; s++) p.cr_hs[i * SLOT_N + s] = -1;
  p.cr_n += 1;
  p.cr_live = 1;
  return i;
}

// The place holds a save's list, even an empty one: the creatures are not drawn when it is first entered.
export function game_cr_listed(g, cell) {
  g.place[cell].cr_live = 1;
}

// Her doings, drawn when the place she is listed in is first entered.
export function game_cr_doings(g, i, wary, drive, late) {
  const p = game_here(g);
  p.cr_wary[i] = wary;
  p.cr_drive[i] = drive;
  p.cr_late[i] = late;
}

// A Loika joins the place at a tile with her doings. Returns her place in the list, or -1 when it is full.
export function game_cr_add(g, id, x, y, wary, drive, late) {
  const p = game_here(g);
  if (p.cr_n >= CR_MAX) return -1;
  const i = p.cr_n;
  p.cr_id[i] = id;
  p.cr_x[i] = x;
  p.cr_y[i] = y;
  p.cr_px[i] = -1;
  p.cr_py[i] = -1;
  p.cr_face[i] = 1;
  p.cr_held[i] = 0;
  p.cr_go_part[i] = -1;
  p.cr_go_tile[i] = -1;
  p.cr_wary[i] = wary;
  p.cr_drive[i] = drive;
  p.cr_late[i] = late;
  p.cr_st[i] = 0;
  p.cr_t[i] = 0;
  p.cr_hide[i] = 0;
  p.cr_gone[i] = 0;
  p.cr_n += 1;
  return i;
}

export function game_cr_haunts(g, i, slot, site) {
  game_here(g).cr_hs[i * SLOT_N + slot] = site;
}

// She takes a step: the tile she leaves is kept, and her waiting count starts again.
export function game_cr_move(g, i, x, y, face) {
  const p = game_here(g);
  p.cr_px[i] = p.cr_x[i];
  p.cr_py[i] = p.cr_y[i];
  p.cr_x[i] = x;
  p.cr_y[i] = y;
  p.cr_held[i] = 0;
  if (face !== 0) p.cr_face[i] = face;
}

export function game_cr_face(g, i, face) {
  game_here(g).cr_face[i] = face;
}

export function game_cr_held(g, i, held) {
  game_here(g).cr_held[i] = held;
}

export function game_cr_go(g, i, part, tile) {
  const p = game_here(g);
  p.cr_go_part[i] = part;
  p.cr_go_tile[i] = tile;
}

export function game_cr_act(g) {
  g.cr_acts += 1;
}

// ---- a Loika leaves the place (her pod closes) or joins it at a tile (her pod opens) ----
// She leaves the list: the others keep their order (the reference splices her out of the place's creatures).
export function game_cr_remove(g, i) {
  const p = game_here(g);
  for (let k = i; k < p.cr_n - 1; k++) {
    p.cr_id[k] = p.cr_id[k + 1];
    p.cr_x[k] = p.cr_x[k + 1];
    p.cr_y[k] = p.cr_y[k + 1];
    p.cr_px[k] = p.cr_px[k + 1];
    p.cr_py[k] = p.cr_py[k + 1];
    p.cr_face[k] = p.cr_face[k + 1];
    p.cr_held[k] = p.cr_held[k + 1];
    p.cr_go_part[k] = p.cr_go_part[k + 1];
    p.cr_go_tile[k] = p.cr_go_tile[k + 1];
    p.cr_wary[k] = p.cr_wary[k + 1];
    p.cr_drive[k] = p.cr_drive[k + 1];
    p.cr_late[k] = p.cr_late[k + 1];
    p.cr_st[k] = p.cr_st[k + 1];
    p.cr_t[k] = p.cr_t[k + 1];
    p.cr_hide[k] = p.cr_hide[k + 1];
    p.cr_gone[k] = p.cr_gone[k + 1];
    for (let s = 0; s < SLOT_N; s++) p.cr_hs[k * SLOT_N + s] = p.cr_hs[(k + 1) * SLOT_N + s];
  }
  p.cr_n -= 1;
}

// Queries: read-only.
export function game_seen_at(g, x, y) {
  return (game_here(g).seen[y] >>> x) & 1;
}
