// The one game record: where the explorer stands and faces, what he has seen of the place, what he carries, what each bush holds, and what the last press made (events and one message).
// Each field has one writer, named beside it; nothing outside this file assigns to the record. Rules ask through the queries and change it through the setters.
import { EVENT_MAX, DIR_DOWN, EV_NONE, PLACE_MAX_H, FEAT_MAX, MSG_NONE } from '../data/walk.mjs';
import { MAP_CELLS, PLACES_MAX, PHASE_START } from '../data/expedition.mjs';
import { NOTE_MAX } from '../data/day.mjs';
import { CR_MAX, SLOT_N } from '../data/creatures.mjs';
import { hold_new, slab_new, podw_new } from './hold.mjs';
import { night_new } from './night.mjs';
import { bay_new, report_new } from './bay.mjs';

export function game_new() {
  const g = {
    night: night_new(),           // step 6: who is named, who is fed, who stands eating (state/night.mjs holds its writers)
    bay: bay_new(),               // step 7: the crates sealed for home (state/bay.mjs holds its writers)
    report: report_new(),         // step 7: what the sealed screen says of the expedition that ended
    exp_n: 1,                     // writer: game_count_exp. The expedition's number (the reference's S.expN): the next one is one more once this one has explored or dug.
    moments: 0,                   // writer: game_count_moment. The creature moments of the walk (a Loika fed from the hand): the sealed screen's "creature acts".
    habits: 0,                    // writer: none yet (the habits an expedition notes come with step 10's creature acts). The sealed screen counts them.
    pages: 0,                     // writer: game_count_page. The pages the walk wrote in her record: one when a Loika is named. Her bed and her haunts' parts (the bedding-down habit's) are a later step's. The tally counts them.
    hold: hold_new(),             // step 4: what is carried (state/hold.mjs holds its writers)
    slab: null,                   // step 4: what has become of each slab of the place he is in (the slot's record in slab_of; set below)
    pod: null,                    // step 4: the pods lying in the place he is in (the slot's record in pod_of)
    slab_of: Array.from({ length: PLACES_MAX }, slab_new),   // step 4: each place keeps its own slabs and pods when he crosses into another
    pod_of: Array.from({ length: PLACES_MAX }, podw_new),
    x: 0,                        // writer: game_set_pos, game_step_to
    y: 0,                         // writer: game_set_pos, game_step_to
    facing: DIR_DOWN,             // writer: game_set_facing
    presses: 0,                   // writer: game_count_press
    moves: 0,                     // writer: game_step_to
    last_why: 0,                  // writer: game_set_why
    seen: new Uint32Array(PLACE_MAX_H),   // writer: game_seen_lift. One bit a tile, row y bit x: lifted by a walk or a Call. A tile with no bit is under the veil.
    walked: 0,                    // writer: game_set_walked. 1 once most of the place's walkable ground is seen ("explored").
    carry: 0,                     // writer: game_set_carry. 1 while a fruit is in the hand.
    bare: new Uint8Array(FEAT_MAX),   // writer: game_set_bare. 1 where the bush of that place in the list has no fruit left.
    calls: 0,                     // writer: game_count_call
    msg_kind: MSG_NONE,           // writer: game_set_msg, game_msg_clear. What the message box says; the words are data/words.mjs's.
    msg_a: 0,
    msg_b: 0,
    ev_kind: new Uint8Array(EVENT_MAX),   // writer: game_emit, game_events_clear
    ev_a: new Int16Array(EVENT_MAX),
    ev_b: new Int16Array(EVENT_MAX),
    ev_count: 0,
    // ---- step 2: the day ----
    spent: 0,                     // writer: game_light_spend, game_day_turn. The light spent since dawn, 0 to 599.
    days: 0,                      // writer: game_day_turn. The nights that have passed.
    // The message box takes one note a press, the loudest; the others wait for the next press (two presses at most). note_*: the notes of this press (those that waited, then the day's); held_*: the ones that wait.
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
    // ---- step 3: set out, the map, crossing into the next place. The fields above are the place the explorer is in; these say which place that is and keep the others'.
    phase: PHASE_START,           // writer: game_set_phase
    cell: -1,                     // writer: game_set_cell. The realm cell he is in (the reference's ex.pos).
    slot: -1,                     // writer: game_set_cell. The slot of that cell's place in the world record.
    start_cell: -1,               // writer: game_set_out. The cell he set out from (the reference's ex.start).
    cursor: -1,                   // writer: game_set_cursor. The start map's cursor.
    crossings: 0,                 // writer: game_count_crossing
    last_dir: -1,                 // writer: game_set_last_dir. The way he last stepped from cell to cell (the reference's ex.lastDir); -1 before any.
    rev: new Uint8Array(MAP_CELLS),    // writer: game_map_reveal. 1 where the map shows the cell (the reference's seen.rev).
    been: new Uint8Array(MAP_CELLS),   // writer: game_map_been. 1 where he has been (seen.been).
    entered: new Uint8Array(PLACES_MAX),   // writer: game_set_entered. 1 once he has been in the slot's place (the first time is named in the message box).
    cell_seen: new Uint32Array(MAP_CELLS * PLACE_MAX_H),   // writer: game_seen_lift, game_cell_lift. The veil rows of every cell of the realm; seen is the one of the place he is in.
    slot_walked: new Uint8Array(PLACES_MAX),
    slot_bare: new Uint8Array(PLACES_MAX * FEAT_MAX),
    // ---- step 5: the wild Loikas of each place. Each place keeps its own (they stay where he left them); cr_* are the views of the place he is in, as `seen` is of the cell's rows. ----
    slot_cr_n: new Uint8Array(PLACES_MAX),     // writer: game_cr_swap. How many Loikas each place holds.
    slot_cr_made: new Uint8Array(PLACES_MAX),  // writer: game_cr_made. 1 once the place's Loikas have been made (the first time he is in it).
    slot_cr: {                                 // the places' lists, CR_MAX each; the views below are the current place's part
      id: new Int16Array(PLACES_MAX * CR_MAX), x: new Uint8Array(PLACES_MAX * CR_MAX), y: new Uint8Array(PLACES_MAX * CR_MAX), px: new Int16Array(PLACES_MAX * CR_MAX), py: new Int16Array(PLACES_MAX * CR_MAX),
      face: new Int8Array(PLACES_MAX * CR_MAX), held: new Uint8Array(PLACES_MAX * CR_MAX), go_part: new Int8Array(PLACES_MAX * CR_MAX), go_tile: new Int16Array(PLACES_MAX * CR_MAX),
      wary: new Uint8Array(PLACES_MAX * CR_MAX), drive: new Uint8Array(PLACES_MAX * CR_MAX), late: new Uint8Array(PLACES_MAX * CR_MAX), hs: new Int16Array(PLACES_MAX * CR_MAX * SLOT_N),
    },
    cr_n: 0,                      // writer: game_cr_add, game_cr_clear, game_cr_swap
    cr_id: null,                  // writer: game_cr_add. The realm's id of each.
    cr_x: null,                   // writer: game_cr_add, game_cr_move
    cr_y: null,                   // writer: game_cr_add, game_cr_move
    cr_px: null,                  // writer: game_cr_add, game_cr_move. The tile she left last (-1 none): a sidestep never goes back onto it.
    cr_py: null,
    cr_face: null,                // writer: game_cr_add, game_cr_move, game_cr_face. -1 left, 1 right.
    cr_held: null,                // writer: game_cr_move, game_cr_held. Waits behind another creature in a row.
    cr_go_part: null,             // writer: game_cr_go. The part of day her target was made for (-1 none).
    cr_go_tile: null,             // writer: game_cr_go. Her target tile, y * TILE_KEY + x (-1 none).
    cr_wary: null,                // writer: game_cr_add. Her doings in whole percent.
    cr_drive: null,
    cr_late: null,
    cr_hs: null,                  // writer: game_cr_add, game_cr_haunts. Her four haunts as places in the place's site list.
    cr_acts: 0,                   // writer: game_cr_act. The actions the creatures have taken a turn for (the reference's expedition actions).
  };
  g.slab = g.slab_of[0];
  g.pod = g.pod_of[0];
  game_cr_swap(g, -1, 0);
  return g;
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
}

// Lifts the veil on one tile; returns 1 when the tile was still under it.
export function game_seen_lift(g, x, y) {
  const bit = 1 << x;
  if ((g.seen[y] & bit) !== 0) return 0;
  g.seen[y] = (g.seen[y] | bit) >>> 0;
  return 1;
}

export function game_set_walked(g, walked) {
  g.walked = walked;
}

export function game_set_carry(g, carry) {
  g.carry = carry;
}

export function game_set_bare(g, slot, bare) {
  g.bare[slot] = bare;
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

// ---- step 2: the day ----
export function game_light_spend(g, n) {
  g.spent += n;
}

// The night passes: a new day starts at dawn, with the light back at none spent.
export function game_day_turn(g) {
  g.spent = 0;
  g.days += 1;
}

// ---- step 3: set out, the map, crossing into the next place ----
export function game_set_phase(g, phase) {
  g.phase = phase;
}

// The realm cell he is in and the slot of its place (-1 for a cell the game does not hold).
export function game_set_cell(g, cell, slot) {
  g.cell = cell;
  g.slot = slot;
}

export function game_set_out(g, cell) {
  g.start_cell = cell;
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
  g.entered[slot] = 1;
}

// The explored flag and the bushes' state of the place he is in go under its slot, those of the slot he goes to come up, and `seen` becomes the veil rows of the realm cell that slot stands in (the rows
// of every cell are kept, so a Call can lift land next door). A slot never entered is a place with nothing lifted.
export function game_slot_swap(g, from, to, cell) {
  game_cr_swap(g, from, to);   // step 5: the place's wild Loikas go with it
  if (from >= 0) {
    g.slot_walked[from] = g.walked;
    g.slot_bare.set(g.bare, from * FEAT_MAX);
  }
  g.slab = g.slab_of[to];   // step 4: the place he goes to keeps what became of its slabs and pods
  g.pod = g.pod_of[to];
  g.seen = g.cell_seen.subarray(cell * PLACE_MAX_H, (cell + 1) * PLACE_MAX_H);
  g.walked = g.slot_walked[to];
  g.bare.set(g.slot_bare.subarray(to * FEAT_MAX, (to + 1) * FEAT_MAX));
}

// A Call that reaches into the cell next door lifts the tile (x, y) of its place; returns 1 when the tile was still under the veil.
export function game_cell_lift(g, cell, x, y) {
  const at = cell * PLACE_MAX_H + y;
  const bit = 1 << x;
  if ((g.cell_seen[at] & bit) !== 0) return 0;
  g.cell_seen[at] = (g.cell_seen[at] | bit) >>> 0;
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

// ---- step 5: the wild Loikas ----
export function game_cr_clear(g) {
  g.cr_n = 0;
}

// The Loikas of the place he leaves go under its slot (their count is kept), those of the slot he goes to come up: the cr_* arrays become the views of that place's part of the lists.
export function game_cr_swap(g, from, to) {
  if (from >= 0) g.slot_cr_n[from] = g.cr_n;
  const a = to * CR_MAX;
  const b = a + CR_MAX;
  const s = g.slot_cr;
  g.cr_id = s.id.subarray(a, b);
  g.cr_x = s.x.subarray(a, b);
  g.cr_y = s.y.subarray(a, b);
  g.cr_px = s.px.subarray(a, b);
  g.cr_py = s.py.subarray(a, b);
  g.cr_face = s.face.subarray(a, b);
  g.cr_held = s.held.subarray(a, b);
  g.cr_go_part = s.go_part.subarray(a, b);
  g.cr_go_tile = s.go_tile.subarray(a, b);
  g.cr_wary = s.wary.subarray(a, b);
  g.cr_drive = s.drive.subarray(a, b);
  g.cr_late = s.late.subarray(a, b);
  g.cr_hs = s.hs.subarray(a * SLOT_N, b * SLOT_N);
  g.cr_n = g.slot_cr_n[to];
}

export function game_cr_made(g, slot) {
  g.slot_cr_made[slot] = 1;
}

// A Loika joins the place at a tile with her doings. Returns her place in the list, or -1 when it is full.
export function game_cr_add(g, id, x, y, wary, drive, late) {
  if (g.cr_n >= CR_MAX) return -1;
  const i = g.cr_n;
  g.cr_id[i] = id;
  g.cr_x[i] = x;
  g.cr_y[i] = y;
  g.cr_px[i] = -1;
  g.cr_py[i] = -1;
  g.cr_face[i] = 1;
  g.cr_held[i] = 0;
  g.cr_go_part[i] = -1;
  g.cr_go_tile[i] = -1;
  g.cr_wary[i] = wary;
  g.cr_drive[i] = drive;
  g.cr_late[i] = late;
  g.cr_n += 1;
  return i;
}

export function game_cr_haunts(g, i, slot, site) {
  g.cr_hs[i * SLOT_N + slot] = site;
}

// She takes a step: the tile she leaves is kept, and her waiting count starts again.
export function game_cr_move(g, i, x, y, face) {
  g.cr_px[i] = g.cr_x[i];
  g.cr_py[i] = g.cr_y[i];
  g.cr_x[i] = x;
  g.cr_y[i] = y;
  g.cr_held[i] = 0;
  if (face !== 0) g.cr_face[i] = face;
}

export function game_cr_face(g, i, face) {
  g.cr_face[i] = face;
}

export function game_cr_held(g, i, held) {
  g.cr_held[i] = held;
}

export function game_cr_go(g, i, part, tile) {
  g.cr_go_part[i] = part;
  g.cr_go_tile[i] = tile;
}

export function game_cr_act(g) {
  g.cr_acts += 1;
}

// ---- step 6: a Loika leaves the place (her pod closes) or joins it at a tile (her pod opens) ----
// She leaves the list: the others keep their order (the reference splices her out of the place's creatures).
export function game_cr_remove(g, i) {
  for (let k = i; k < g.cr_n - 1; k++) {
    g.cr_id[k] = g.cr_id[k + 1];
    g.cr_x[k] = g.cr_x[k + 1];
    g.cr_y[k] = g.cr_y[k + 1];
    g.cr_px[k] = g.cr_px[k + 1];
    g.cr_py[k] = g.cr_py[k + 1];
    g.cr_face[k] = g.cr_face[k + 1];
    g.cr_held[k] = g.cr_held[k + 1];
    g.cr_go_part[k] = g.cr_go_part[k + 1];
    g.cr_go_tile[k] = g.cr_go_tile[k + 1];
    g.cr_wary[k] = g.cr_wary[k + 1];
    g.cr_drive[k] = g.cr_drive[k + 1];
    g.cr_late[k] = g.cr_late[k + 1];
    for (let s = 0; s < SLOT_N; s++) g.cr_hs[k * SLOT_N + s] = g.cr_hs[(k + 1) * SLOT_N + s];
  }
  g.cr_n -= 1;
}

// Queries: read-only.
export function game_seen_at(g, x, y) {
  return (g.seen[y] >>> x) & 1;
}
