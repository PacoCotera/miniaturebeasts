// The wild creatures of a place: the one file that names a creature's fields. A place keeps them as arrays side by side (the C-shaped form:
// one struct of CR_MAX in C), slot i of each array is one creature. The place's record (state/place.mjs) spreads creature_new(); the two
// adders call creature_set, the remover creature_copy, the save's load and write creature_read and creature_write. A field added is added
// here and in the save's record (store/save/record.mjs), nowhere else. The writers game_cr_* are here, and the rules (creatures, night,
// day, ease, habit, expedition) and restore.mjs import them from here. Two writers of the game record's own count of actions, game_act and
// game_acts_clear (g.acts), sit here too. A kind that keeps a routine (data/species.mjs SPF_ROUTINE) has fields the others do not use: her
// doings, her haunts, her habit, her ease.
import { CR_MAX, SLOT_N, ST_HAB, ST_IDLE, NO_FLIGHT, NO_VISITOR } from '../data/creatures.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

// What a creature is set with when it joins a place: the fields creature_set takes. The caller fills one (a scratch of its own, as
// rules/creatures.mjs fills its doings) and hands it to the adder.
export function creature_spec_new() {
  return {
    id: 0, sp: 0, x: 0, y: 0, face: 1, wary: 0, drive: 0, late: 0, st: 0, t: 0, hide: 0, gone: 0,
    bold: 0, ready: 0, go: 0, fl: NO_FLIGHT, fid: 0, wet: 0, visit_id: NO_VISITOR, visit_until: 0, edge_in: 0,
  };
}

export function creature_new() {
  return {
    cr_made: 0,                      // writer: game_cr_made. 1 once the place's wild creatures have been made (the first time he is in it).
    cr_n: 0,                             // writer: game_cr_add, game_cr_clear, game_cr_remove. How many creatures the place holds.
    cr_id: new Int16Array(CR_MAX),       // writer: game_cr_add. The realm's id of each.
    cr_sp: new Uint8Array(CR_MAX),       // writer: game_cr_add, game_cr_token. Its kind (data/species.mjs).
    cr_x: new Uint8Array(CR_MAX),        // writer: game_cr_add, game_cr_move
    cr_y: new Uint8Array(CR_MAX),        // writer: game_cr_add, game_cr_move
    // writer: game_cr_add, game_cr_move. The tile she left last (-1 none): a sidestep never goes back onto it.
    cr_px: new Int16Array(CR_MAX),
    cr_py: new Int16Array(CR_MAX),
    cr_stir: new Int16Array(CR_MAX).fill(-1),   // writer: game_cr_stir. The tile its idle step keeps near (y * TILE_KEY + x); not saved.
    cr_face: new Int8Array(CR_MAX),      // writer: game_cr_add, game_cr_move, game_cr_face. -1 left, 1 right.
    cr_held: new Uint8Array(CR_MAX),     // writer: game_cr_move, game_cr_held. Waits behind another creature in a row.
    cr_go_part: new Int8Array(CR_MAX),   // writer: game_cr_go. The part of day her target was made for (-1 none).
    cr_go_tile: new Int16Array(CR_MAX),  // writer: game_cr_go. Her target tile, y * TILE_KEY + x (-1 none).
    cr_wary: new Uint8Array(CR_MAX),     // writer: game_cr_add. Her doings in whole percent.
    cr_drive: new Uint8Array(CR_MAX),
    cr_late: new Uint8Array(CR_MAX),
    cr_hs: new Int16Array(CR_MAX * SLOT_N),   // writer: game_cr_add, game_cr_haunts. Her four haunts as places in the place's site list.
    // writer: game_cr_token, game_cr_made. 1 while the creatures listed are a save's list not yet taken up by the place's first entry
    // (their doings and haunts are not drawn yet).
    cr_live: 0,
    // writer: game_cr_add, game_cr_token, game_cr_hab_start, game_cr_hab_end, game_cr_state. What it does (data/creatures.mjs ST_*).
    cr_st: new Uint8Array(CR_MAX),
    cr_t: new Int16Array(CR_MAX),        // writer: game_cr_add, game_cr_token, game_cr_hab_end, game_cr_state. Its timer.
    // writer: game_cr_add, game_cr_token. Not 0 while she is hiding: she is not on her tile for a step.
    cr_hide: new Uint8Array(CR_MAX),
    cr_gone: new Uint8Array(CR_MAX),     // writer: game_cr_add, game_cr_token, game_cr_bolt, game_cr_back. 1 while she is gone (bolted).
    // writer: game_cr_hab_start, game_cr_hab_end. The habit that plays (data/habit.mjs HAB_*), HAB_NONE when none.
    cr_hab: new Uint8Array(CR_MAX),
    cr_hab_n: new Uint8Array(CR_MAX),    // writer: game_cr_hab_start, game_cr_hab_step. Actions of it gone by: the tell, then the beats.
    cr_hab_tell: new Uint8Array(CR_MAX), // writer: game_cr_hab_start. How many actions her tell lasts.
    // writer: game_cr_hab_note, game_cr_hab_start, game_cr_hab_end. The ranges noted of the play in progress, one bit each by range
    // (data/habit.mjs RANGE_*); cleared when the habit ends.
    cr_hab_notes: new Uint8Array(CR_MAX),
    // Her ease and hearing (rules/ease.mjs). Each has its writers named: game_cr_token_ease (a save's list) and game_cr_back (at ease
    // again) write all five.
    // writer: game_cr_ease_set. Her ease (data/ease.mjs EASE_*): 0 grazing, 1 ears up, 2 watching, 3 bolted.
    cr_ease: new Uint8Array(CR_MAX),
    cr_quiet: new Uint8Array(CR_MAX),    // writer: game_cr_ease_set. Quiet actions in a row at this ease (it settles after two or three).
    cr_crowd: new Uint8Array(CR_MAX),    // writer: game_cr_crowd_set. Light he has stayed within 2 tiles of her: the stay's count.
    // writer: game_cr_bolt. When her bolt ends: its part of day, or GONE_NIGHT_AT + the night; -1 none.
    cr_gone_key: new Int16Array(CR_MAX).fill(-1),
    cr_gone_rest: new Uint8Array(CR_MAX),   // writer: game_cr_bolt, game_cr_bolt_rest. Actions he has stayed far off since a day's bolt.
    // What a creature of any kind holds beyond that (the reference's token fields; writer: game_cr_add, game_cr_token). Its boldness in
    // whole hundredths, 1 when it is ready to shed a pod, 1 when its alert ends in hiding or flight (the reference's `go`, not her
    // routine's cr_go_*), the tiles of flight it has left, the id of the fruit it goes for, 1 while it is wet, the creature drawn to its
    // haunt for the calm window and the light it may arrive by, and 1 for one that came in over the place's edge.
    cr_bold: new Uint8Array(CR_MAX),
    cr_ready: new Uint8Array(CR_MAX),
    cr_go: new Uint8Array(CR_MAX),     // writer: game_cr_goes (and the add and token writers above)
    cr_fl: new Int8Array(CR_MAX).fill(NO_FLIGHT),   // writer: game_cr_flight (and the add and token writers above)
    cr_fid: new Int16Array(CR_MAX),
    cr_wet: new Uint8Array(CR_MAX),
    cr_visit_id: new Int32Array(CR_MAX).fill(NO_VISITOR),
    cr_visit_until: new Int16Array(CR_MAX),
    cr_edge_in: new Uint8Array(CR_MAX),
  };
}

// The record of the others (a kind that keeps no routine as well as one that does) of slot i from the spec c.
function others_set(p, i, c) {
  p.cr_bold[i] = c.bold;
  p.cr_ready[i] = c.ready;
  p.cr_go[i] = c.go;
  p.cr_fl[i] = c.fl;
  p.cr_fid[i] = c.fid;
  p.cr_wet[i] = c.wet;
  p.cr_visit_id[i] = c.visit_id;
  p.cr_visit_until[i] = c.visit_until;
  p.cr_edge_in[i] = c.edge_in;
  p.cr_stir[i] = -1;
}

// Sets every field of slot i of the place p from the spec c. Both adders call it: a save's token (haunts unset: clear_hs) and a creature
// made for the place (its haunts are left as they are, game_cr_haunts sets them).
function creature_set(p, i, c, clear_hs) {
  p.cr_id[i] = c.id;
  p.cr_sp[i] = c.sp;
  p.cr_x[i] = c.x;
  p.cr_y[i] = c.y;
  p.cr_px[i] = -1;
  p.cr_py[i] = -1;
  p.cr_face[i] = c.face;
  p.cr_held[i] = 0;
  p.cr_go_part[i] = -1;
  p.cr_go_tile[i] = -1;
  p.cr_wary[i] = c.wary;
  p.cr_drive[i] = c.drive;
  p.cr_late[i] = c.late;
  p.cr_st[i] = c.st;
  p.cr_t[i] = c.t;
  p.cr_hide[i] = c.hide;
  p.cr_gone[i] = c.gone;
  p.cr_hab[i] = 0;
  p.cr_hab_n[i] = 0;
  p.cr_hab_tell[i] = 0;
  p.cr_hab_notes[i] = 0;
  p.cr_ease[i] = 0;
  p.cr_quiet[i] = 0;
  p.cr_crowd[i] = 0;
  p.cr_gone_key[i] = -1;
  p.cr_gone_rest[i] = 0;
  others_set(p, i, c);
  if (clear_hs) for (let s = 0; s < SLOT_N; s++) p.cr_hs[i * SLOT_N + s] = -1;
}

// The others' record of slot `from` copied onto slot `to`.
function others_copy(p, to, from) {
  p.cr_bold[to] = p.cr_bold[from];
  p.cr_ready[to] = p.cr_ready[from];
  p.cr_go[to] = p.cr_go[from];
  p.cr_fl[to] = p.cr_fl[from];
  p.cr_fid[to] = p.cr_fid[from];
  p.cr_wet[to] = p.cr_wet[from];
  p.cr_visit_id[to] = p.cr_visit_id[from];
  p.cr_visit_until[to] = p.cr_visit_until[from];
  p.cr_edge_in[to] = p.cr_edge_in[from];
  p.cr_stir[to] = p.cr_stir[from];
}

// Slot `from` of the place copied onto slot `to`, every field.
function creature_copy(p, to, from) {
  p.cr_id[to] = p.cr_id[from];
  p.cr_sp[to] = p.cr_sp[from];
  p.cr_x[to] = p.cr_x[from];
  p.cr_y[to] = p.cr_y[from];
  p.cr_px[to] = p.cr_px[from];
  p.cr_py[to] = p.cr_py[from];
  p.cr_face[to] = p.cr_face[from];
  p.cr_held[to] = p.cr_held[from];
  p.cr_go_part[to] = p.cr_go_part[from];
  p.cr_go_tile[to] = p.cr_go_tile[from];
  p.cr_wary[to] = p.cr_wary[from];
  p.cr_drive[to] = p.cr_drive[from];
  p.cr_late[to] = p.cr_late[from];
  p.cr_st[to] = p.cr_st[from];
  p.cr_t[to] = p.cr_t[from];
  p.cr_hide[to] = p.cr_hide[from];
  p.cr_gone[to] = p.cr_gone[from];
  p.cr_hab[to] = p.cr_hab[from];
  p.cr_hab_n[to] = p.cr_hab_n[from];
  p.cr_hab_tell[to] = p.cr_hab_tell[from];
  p.cr_hab_notes[to] = p.cr_hab_notes[from];
  p.cr_ease[to] = p.cr_ease[from];
  p.cr_quiet[to] = p.cr_quiet[from];
  p.cr_crowd[to] = p.cr_crowd[from];
  p.cr_gone_key[to] = p.cr_gone_key[from];
  p.cr_gone_rest[to] = p.cr_gone_rest[from];
  others_copy(p, to, from);
  for (let s = 0; s < SLOT_N; s++) p.cr_hs[to * SLOT_N + s] = p.cr_hs[from * SLOT_N + s];
}

// The others' record of slot i taken from the save's record at c.
function others_read(p, i, rec, c) {
  p.cr_bold[i] = rec.pl_cr_bold[c + i];
  p.cr_ready[i] = rec.pl_cr_ready[c + i];
  p.cr_go[i] = rec.pl_cr_go[c + i];
  p.cr_fl[i] = rec.pl_cr_fl[c + i];
  p.cr_fid[i] = rec.pl_cr_fid[c + i];
  p.cr_wet[i] = rec.pl_cr_wet[c + i];
  p.cr_visit_id[i] = rec.pl_cr_visit_id[c + i];
  p.cr_visit_until[i] = rec.pl_cr_visit_until[c + i];
  p.cr_edge_in[i] = rec.pl_cr_edge_in[c + i];
  p.cr_stir[i] = -1;
}

// Slot i of the place p taken from the save's record, where the place's creatures start at c (its cell * CR_MAX).
export function creature_read(p, i, rec, c) {
  p.cr_id[i] = rec.pl_cr_id[c + i];
  p.cr_sp[i] = rec.pl_cr_sp[c + i];
  p.cr_x[i] = rec.pl_cr_x[c + i];
  p.cr_y[i] = rec.pl_cr_y[c + i];
  p.cr_px[i] = rec.pl_cr_px[c + i];
  p.cr_py[i] = rec.pl_cr_py[c + i];
  p.cr_face[i] = rec.pl_cr_face[c + i];
  p.cr_held[i] = rec.pl_cr_held[c + i];
  p.cr_go_part[i] = rec.pl_cr_go_part[c + i];
  p.cr_go_tile[i] = rec.pl_cr_go_tile[c + i];
  p.cr_wary[i] = rec.pl_cr_wary[c + i];
  p.cr_drive[i] = rec.pl_cr_drive[c + i];
  p.cr_late[i] = rec.pl_cr_late[c + i];
  p.cr_st[i] = rec.pl_cr_st[c + i];
  p.cr_t[i] = rec.pl_cr_t[c + i];
  p.cr_hide[i] = rec.pl_cr_hide[c + i];
  p.cr_gone[i] = rec.pl_cr_gone[c + i];
  p.cr_hab[i] = rec.pl_cr_hab[c + i];
  p.cr_hab_n[i] = rec.pl_cr_hab_n[c + i];
  p.cr_hab_tell[i] = rec.pl_cr_hab_tell[c + i];
  p.cr_hab_notes[i] = rec.pl_cr_hab_notes[c + i];
  p.cr_ease[i] = rec.pl_cr_ease[c + i];
  p.cr_quiet[i] = rec.pl_cr_quiet[c + i];
  p.cr_crowd[i] = rec.pl_cr_crowd[c + i];
  p.cr_gone_key[i] = rec.pl_cr_gone_key[c + i];
  p.cr_gone_rest[i] = rec.pl_cr_gone_rest[c + i];
  others_read(p, i, rec, c);
  for (let h = 0; h < SLOT_N; h++) p.cr_hs[i * SLOT_N + h] = rec.pl_cr_hs[(c + i) * SLOT_N + h];
}

// The others' record of slot i written into the save's record at c.
function others_write(p, i, rec, c) {
  rec.pl_cr_bold[c + i] = p.cr_bold[i];
  rec.pl_cr_ready[c + i] = p.cr_ready[i];
  rec.pl_cr_go[c + i] = p.cr_go[i];
  rec.pl_cr_fl[c + i] = p.cr_fl[i];
  rec.pl_cr_fid[c + i] = p.cr_fid[i];
  rec.pl_cr_wet[c + i] = p.cr_wet[i];
  rec.pl_cr_visit_id[c + i] = p.cr_visit_id[i];
  rec.pl_cr_visit_until[c + i] = p.cr_visit_until[i];
  rec.pl_cr_edge_in[c + i] = p.cr_edge_in[i];
}

// Slot i of the place p written into the save's record at c.
export function creature_write(p, i, rec, c) {
  rec.pl_cr_id[c + i] = p.cr_id[i];
  rec.pl_cr_sp[c + i] = p.cr_sp[i];
  rec.pl_cr_x[c + i] = p.cr_x[i];
  rec.pl_cr_y[c + i] = p.cr_y[i];
  rec.pl_cr_px[c + i] = p.cr_px[i];
  rec.pl_cr_py[c + i] = p.cr_py[i];
  rec.pl_cr_face[c + i] = p.cr_face[i];
  rec.pl_cr_held[c + i] = p.cr_held[i];
  rec.pl_cr_go_part[c + i] = p.cr_go_part[i];
  rec.pl_cr_go_tile[c + i] = p.cr_go_tile[i];
  rec.pl_cr_wary[c + i] = p.cr_wary[i];
  rec.pl_cr_drive[c + i] = p.cr_drive[i];
  rec.pl_cr_late[c + i] = p.cr_late[i];
  rec.pl_cr_st[c + i] = p.cr_st[i];
  rec.pl_cr_t[c + i] = p.cr_t[i];
  rec.pl_cr_hide[c + i] = p.cr_hide[i];
  rec.pl_cr_gone[c + i] = p.cr_gone[i];
  rec.pl_cr_hab[c + i] = p.cr_hab[i];
  rec.pl_cr_hab_n[c + i] = p.cr_hab_n[i];
  rec.pl_cr_hab_tell[c + i] = p.cr_hab_tell[i];
  rec.pl_cr_hab_notes[c + i] = p.cr_hab_notes[i];
  rec.pl_cr_ease[c + i] = p.cr_ease[i];
  rec.pl_cr_quiet[c + i] = p.cr_quiet[i];
  rec.pl_cr_crowd[c + i] = p.cr_crowd[i];
  rec.pl_cr_gone_key[c + i] = p.cr_gone_key[i];
  rec.pl_cr_gone_rest[c + i] = p.cr_gone_rest[i];
  others_write(p, i, rec, c);
  for (let h = 0; h < SLOT_N; h++) rec.pl_cr_hs[(c + i) * SLOT_N + h] = p.cr_hs[i * SLOT_N + h];
}

// ---- the wild creatures of the place he is in (g.place[g.slot]: each place keeps its own, where he left them) ----
// The record of the place he stands in, or the "no place" record (the last) before he is in one: the same as game_here in state/game.mjs, which this file cannot import.
function here(g) {
  return g.place[g.slot >= 0 ? g.slot : MAP_CELLS];
}

export function game_cr_clear(g) {
  here(g).cr_n = 0;
}

export function game_cr_made(g, slot) {
  g.place[slot].cr_made = 1;
  g.place[slot].cr_live = 0;
}

// A creature of an old save's list joins the place `cell` (not the place he is in) as the save has it: kind, tile, what it is doing, timer,
// hiding, facing and bolt (its doings are the spec's, none). Its doings and haunts are drawn when the place is first entered
// (rules/spawn.mjs spawn_arrive), until then they are unset. Returns its place in the list, or -1 when it is full.
export function game_cr_token(g, cell, c) {
  const p = g.place[cell];
  if (p.cr_n >= CR_MAX) return -1;
  const i = p.cr_n;
  creature_set(p, i, c, 1);
  p.cr_n += 1;
  p.cr_live = 1;
  return i;
}

// The habit a creature of an old save's list was playing (the one the place `cell` lists at i): her state is the save's (game_cr_token),
// only the habit's three numbers are set here.
export function game_cr_token_hab(g, cell, i, hab, n, tell, notes) {
  const p = g.place[cell];
  p.cr_hab[i] = hab;
  p.cr_hab_n[i] = n;
  p.cr_hab_tell[i] = tell;
  p.cr_hab_notes[i] = notes;
}

// The ease an old save's creature kept (her ease, quiet count and stay count) and her bolt's end (the key, the count of far actions): set
// for the one the place `cell` lists at i.
export function game_cr_token_ease(g, cell, i, ease, quiet, crowd, gone_key, gone_rest) {
  const p = g.place[cell];
  p.cr_ease[i] = ease;
  p.cr_quiet[i] = quiet;
  p.cr_crowd[i] = crowd;
  p.cr_gone_key[i] = gone_key;
  p.cr_gone_rest[i] = gone_rest;
}

// A haunt of a creature of an old save's list, as the save had it: its tile (y * TILE_KEY + x, -1 none), kept in her haunt as -2 - tile (a
// value under -1 is a tile not yet made a site) until the place is first entered
// and takes it up (rules/spawn.mjs spawn_take_list, which sets the haunt to its site with game_cr_haunts).
export function game_cr_token_hs(g, cell, i, slot, tile) {
  g.place[cell].cr_hs[i * SLOT_N + slot] = tile < 0 ? -1 : -2 - tile;
}

// The place holds a save's list, even an empty one: the creatures are not drawn when it is first entered.
export function game_cr_listed(g, cell) {
  g.place[cell].cr_live = 1;
}

// Her doings, drawn when the place she is listed in is first entered.
export function game_cr_doings(g, i, wary, drive, late) {
  const p = here(g);
  p.cr_wary[i] = wary;
  p.cr_drive[i] = drive;
  p.cr_late[i] = late;
}

// A creature joins the place with the kind, tile and doings of the spec. Returns its place in the list, or -1 when it is full.
export function game_cr_add(g, c) {
  const p = here(g);
  if (p.cr_n >= CR_MAX) return -1;
  const i = p.cr_n;
  creature_set(p, i, c, 0);
  p.cr_n += 1;
  return i;
}

export function game_cr_haunts(g, i, slot, site) {
  here(g).cr_hs[i * SLOT_N + slot] = site;
}

// She takes a step: the tile she leaves is kept, and her waiting count starts again.
export function game_cr_move(g, i, x, y, face) {
  const p = here(g);
  p.cr_px[i] = p.cr_x[i];
  p.cr_py[i] = p.cr_y[i];
  p.cr_x[i] = x;
  p.cr_y[i] = y;
  p.cr_held[i] = 0;
  if (face !== 0) p.cr_face[i] = face;
}

// It is put on the next tile with no track kept (a step away from him and a small stir step, which the reference makes without takeStep):
// the tile it left last and its waiting count stay as they were.
export function game_cr_slide(game, i, x, y, face) {
  const place = here(game);
  place.cr_x[i] = x;
  place.cr_y[i] = y;
  if (face !== 0) place.cr_face[i] = face;
}

// The tile its small idle steps keep within one tile of.
export function game_cr_stir(game, i, tile) {
  here(game).cr_stir[i] = tile;
}

export function game_cr_face(g, i, face) {
  here(g).cr_face[i] = face;
}

export function game_cr_held(g, i, held) {
  here(g).cr_held[i] = held;
}

export function game_cr_go(g, i, part, tile) {
  const p = here(g);
  p.cr_go_part[i] = part;
  p.cr_go_tile[i] = tile;
}

// What it is doing (ST_*) and how many actions that lasts.
export function game_cr_state(game, i, st, left) {
  const place = here(game);
  place.cr_st[i] = st;
  place.cr_t[i] = left;
}

// 1 when its alert ends in hiding or flight (the reference's `go`).
export function game_cr_goes(game, i, go) {
  here(game).cr_go[i] = go;
}

// The tiles of flight it has left, NO_FLIGHT when it is not fleeing.
export function game_cr_flight(game, i, fl) {
  here(game).cr_fl[i] = fl;
}

// A habit starts for her: its code, the count it starts at and how many actions her tell lasts. She holds still while it plays (the
// reference's c.st = 'hab').
export function game_cr_hab_start(g, i, hab, n, tell) {
  const p = here(g);
  p.cr_st[i] = ST_HAB;
  p.cr_hab[i] = hab;
  p.cr_hab_n[i] = n;
  p.cr_hab_tell[i] = tell;
  p.cr_hab_notes[i] = 0;
}

// A range was noted of the play in progress (the reference's c.hb.notes[range]).
export function game_cr_hab_note(g, i, range) {
  here(g).cr_hab_notes[i] |= 1 << range;
}

// One more action of the habit has gone by.
export function game_cr_hab_step(g, i) {
  here(g).cr_hab_n[i] += 1;
}

// The habit is over (played or lost): she plays none, is idle again with no timer (the reference's end()).
export function game_cr_hab_end(g, i) {
  const p = here(g);
  p.cr_st[i] = ST_IDLE;
  p.cr_t[i] = 0;
  p.cr_hab[i] = 0;
  p.cr_hab_n[i] = 0;
  p.cr_hab_tell[i] = 0;
  p.cr_hab_notes[i] = 0;
}

// Her ease and the count of quiet actions at it.
export function game_cr_ease_set(g, i, ease, quiet) {
  const p = here(g);
  p.cr_ease[i] = ease;
  p.cr_quiet[i] = quiet;
}

// The stay's count: light he has stayed within 2 tiles of her.
export function game_cr_crowd_set(g, i, crowd) {
  here(g).cr_crowd[i] = crowd;
}

// She bolts: gone, the key says when it ends, no far action counted yet. (Her state and her walk to her next haunt are the ways', later.)
export function game_cr_bolt(g, i, key) {
  const p = here(g);
  p.cr_gone[i] = 1;
  p.cr_gone_key[i] = key;
  p.cr_gone_rest[i] = 0;
}

export function game_cr_bolt_rest(g, i, rest) {
  here(g).cr_gone_rest[i] = rest;
}

// At ease again at her routine, wherever the part of day has her (the reference's backToRoutine): not gone, ease 0, idle.
export function game_cr_back(g, i) {
  const p = here(g);
  p.cr_gone[i] = 0;
  p.cr_gone_key[i] = -1;
  p.cr_gone_rest[i] = 0;
  p.cr_ease[i] = 0;
  p.cr_quiet[i] = 0;
  p.cr_crowd[i] = 0;
  p.cr_st[i] = ST_IDLE;
  p.cr_t[i] = 0;
}

export function game_act(g) {
  g.acts += 1;
}

// A new expedition starts its action count at none (the reference's actions: 0 at set-out).
export function game_acts_clear(g) {
  g.acts = 0;
}

// ---- a Loika leaves the place (her pod closes) or joins it at a tile (her pod opens) ----
// She leaves the list: the others keep their order (the reference splices her out of the place's creatures).
export function game_cr_remove(g, i) {
  const p = here(g);
  for (let k = i; k < p.cr_n - 1; k++) creature_copy(p, k, k + 1);
  p.cr_n -= 1;
}
