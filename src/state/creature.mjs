// The wild creatures of a place: the one file that names a creature's fields. A place keeps them as arrays side by side (the C-shaped form:
// one struct of CR_MAX in C), slot i of each array is one creature. The place's record (state/place.mjs) spreads creature_new(); the two
// adders call creature_set, the remover creature_copy, the save's load and write creature_read and creature_write. A field added is added
// here and in the save's record (store/save/record.mjs), nowhere else. This file holds the record and the writers that put a creature in
// the place or take it out (the adders, the save's tokens, the remover); the writers of a turn are state/creature-turn.mjs, those of a
// creature's habit, ease and bolt state/creature-routine.mjs. A kind that keeps a routine (data/species.mjs SPF_ROUTINE) has fields the
// others do not use: her doings, her haunts, her habit, her ease.
import { CR_MAX, SLOT_N, NO_FLIGHT, NO_VISITOR, GO_BOLT } from '../data/creatures.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { VISITOR_ID_BASE } from '../data/night.mjs';

// What a creature is set with when it joins a place: the fields creature_set takes. The caller fills one (a scratch of its own, as
// rules/creatures.mjs fills its doings) and hands it to the adder. The habit and ease fields are a save's: a creature made for the place
// starts with none (no habit, at ease, no bolt).
export function creature_spec_new() {
  return {
    id: 0, sp: 0, x: 0, y: 0, face: 1, wary: 0, drive: 0, late: 0, st: 0, timer: 0, hide: 0, gone: 0,
    hab: 0, hab_n: 0, hab_tell: 0, hab_notes: 0, ease: 0, quiet: 0, crowd: 0, gone_key: -1, gone_rest: 0, gone_tile: -1,
    bold: 0, ready: 0, go: 0, fl: NO_FLIGHT, fid: 0, wet: 0, visit_id: NO_VISITOR, visit_until: 0, visitor: NO_VISITOR,
    edge_in: 0,
  };
}

export function creature_new() {
  return {
    cr_made: 0,                      // writer: game_cr_made. 1 once the place's wild creatures have been made (the first time he is in it).
    // writer: game_cr_storm_shed, game_cr_storms_clear. Bit sp: a creature of kind sp shed in the rain here this expedition (not saved).
    cr_storm: 0,
    // writer: game_cr_taken, game_cr_storms_clear. Bit sp: kind sp has had its settle moment (calm or warm) here this expedition.
    cr_taken: 0,
    cr_n: 0,                             // writer: game_cr_add, game_cr_clear, game_cr_remove_at. How many creatures the place holds.
    // writer: game_cr_add. The realm's id of each, or 1000000 + a realm id for one that came in over the place's edge (the reference's
    // visitor): the Loikas' tables by id (data/night.mjs ID_MAX) do not hold it; what it did is state/moment.mjs's own place.
    cr_id: new Int32Array(CR_MAX),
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
    // writer: game_cr_go, game_cr_back. Her target tile, y * TILE_KEY + x (-1 none); while she is gone, the stand of her next haunt.
    cr_go_tile: new Int16Array(CR_MAX),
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
    // writer: game_cr_add, game_cr_token, game_cr_hide. The actions it has left to hide in a hole; not 0 while
    // it hides, off the tiles' steps.
    cr_hide: new Uint8Array(CR_MAX),
    cr_gone: new Uint8Array(CR_MAX),     // writer: game_cr_add, game_cr_token, game_cr_bolt, game_cr_back. 1 while she is gone (bolted).
    // writer: game_cr_hab_start, game_cr_hab_end. The habit that plays (data/habit.mjs HAB_*), HAB_NONE when none.
    cr_hab: new Uint8Array(CR_MAX),
    cr_hab_n: new Uint8Array(CR_MAX),    // writer: game_cr_hab_start, game_cr_hab_step. Actions of it gone by: the tell, then the beats.
    cr_hab_tell: new Uint8Array(CR_MAX), // writer: game_cr_hab_start. How many actions her tell lasts.
    // writer: game_cr_hab_note, game_cr_hab_start, game_cr_hab_end. The ranges noted of the play in progress, one bit each by range
    // (data/habit.mjs RANGE_*); cleared when the habit ends.
    cr_hab_notes: new Uint8Array(CR_MAX),
    // Her ease and hearing (rules/ease.mjs). Each has its writers named: game_cr_token (a save's list) and game_cr_back (at ease
    // again) write all five.
    // writer: game_cr_ease_set. Her ease (data/ease.mjs EASE_*): 0 grazing, 1 ears up, 2 watching, 3 bolted.
    cr_ease: new Uint8Array(CR_MAX),
    cr_quiet: new Uint8Array(CR_MAX),    // writer: game_cr_ease_set. Quiet actions in a row at this ease (it settles after two or three).
    cr_crowd: new Uint8Array(CR_MAX),    // writer: game_cr_crowd_set. Light he has stayed within 2 tiles of her: the stay's count.
    // writer: game_cr_bolt. When her bolt ends: its part of day, or GONE_NIGHT_AT + the night; -1 none.
    cr_gone_key: new Int16Array(CR_MAX).fill(-1),
    cr_gone_rest: new Uint8Array(CR_MAX),   // writer: game_cr_bolt, game_cr_bolt_rest. Actions he has stayed far off since a day's bolt.
    ...others_new(),
  };
}

// What a creature of any kind holds beyond that (the reference's token fields; writer: game_cr_add, game_cr_token). Its boldness in
// whole hundredths, 1 when it is ready to shed a pod, 1 when its alert ends in hiding or flight (the reference's `go`, not her routine's
// cr_go_*), the tiles of flight it has left, the id of the fruit it goes for, 1 while it is wet, the actions it has curled up in the rain
// (-99 once it shed for it; not saved), the quiet actions it has settled for, the ones it has stood by a warm stone (not saved), the
// creature drawn to its haunt for the calm window and the light it may arrive by, and 1 for one that came in over the place's edge.
function others_new() {
  return {
    cr_bold: new Uint8Array(CR_MAX),
    cr_ready: new Uint8Array(CR_MAX),
    cr_go: new Uint8Array(CR_MAX),     // writer: game_cr_goes (and the add and token writers above)
    cr_fl: new Int8Array(CR_MAX).fill(NO_FLIGHT),   // writer: game_cr_flight (and the add and token writers above)
    cr_fid: new Int16Array(CR_MAX),    // writer: game_cr_fid. What it goes for: a fruit's id (seek) or a hole's tile (dive).
    cr_wet: new Uint8Array(CR_MAX),    // writer: game_cr_wet
    cr_curl: new Int8Array(CR_MAX),    // writer: game_cr_curl
    cr_calm: new Uint8Array(CR_MAX),   // writer: game_cr_calm. Quiet actions it has settled for.
    cr_warm: new Uint8Array(CR_MAX),   // writer: game_cr_warm. Quiet actions it has stood by a warm stone (not saved).
    // writer: game_cr_visit. The creature drawn to her haunt for the calm window (a Loika's side), NO_VISITOR when none: the id of the one
    // whose cr_visit_id is hers. It stays after the visitor's walk ends, until her window is over.
    cr_visitor: new Int32Array(CR_MAX).fill(NO_VISITOR),
    cr_visit_id: new Int32Array(CR_MAX).fill(NO_VISITOR),
    cr_visit_until: new Int16Array(CR_MAX),
    cr_edge_in: new Uint8Array(CR_MAX),
    cr_bt: new Uint16Array(CR_MAX),   // writer: game_cr_bt. The action count of her next idle beat's try (live.bt[id]); 0 for none. Saved.
  };
}

// The record of the others (a kind that keeps no routine as well as one that does) of slot i from the spec c.
function others_set(place, i, creature) {
  place.cr_bold[i] = creature.bold;
  place.cr_ready[i] = creature.ready;
  place.cr_go[i] = creature.go;
  place.cr_fl[i] = creature.fl;
  place.cr_fid[i] = creature.fid;
  place.cr_wet[i] = creature.wet;
  place.cr_curl[i] = 0;
  place.cr_calm[i] = 0;
  place.cr_warm[i] = 0;
  place.cr_visitor[i] = creature.visitor;
  place.cr_visit_id[i] = creature.visit_id;
  place.cr_visit_until[i] = creature.visit_until;
  place.cr_edge_in[i] = creature.edge_in;
  place.cr_bt[i] = 0;
  place.cr_stir[i] = -1;
}

// Sets every field of slot i of the place p from the spec c. Both adders call it: a save's token (haunts unset: clear_hs) and a creature
// made for the place (its haunts are left as they are, game_cr_haunts sets them).
function creature_set(place, i, creature, clear_hs) {
  place.cr_id[i] = creature.id;
  place.cr_sp[i] = creature.sp;
  place.cr_x[i] = creature.x;
  place.cr_y[i] = creature.y;
  place.cr_px[i] = -1;
  place.cr_py[i] = -1;
  place.cr_face[i] = creature.face;
  place.cr_held[i] = 0;
  place.cr_go_part[i] = creature.gone !== 0 ? GO_BOLT : -1;   // a bolted creature's target is her bolt's (-1: none, she stays)
  place.cr_go_tile[i] = creature.gone !== 0 ? creature.gone_tile : -1;
  place.cr_wary[i] = creature.wary;
  place.cr_drive[i] = creature.drive;
  place.cr_late[i] = creature.late;
  place.cr_st[i] = creature.st;
  place.cr_t[i] = creature.timer;
  place.cr_hide[i] = creature.hide;
  place.cr_gone[i] = creature.gone;
  place.cr_hab[i] = creature.hab;
  place.cr_hab_n[i] = creature.hab_n;
  place.cr_hab_tell[i] = creature.hab_tell;
  place.cr_hab_notes[i] = creature.hab_notes;
  place.cr_ease[i] = creature.ease;
  place.cr_quiet[i] = creature.quiet;
  place.cr_crowd[i] = creature.crowd;
  place.cr_gone_key[i] = creature.gone_key;
  place.cr_gone_rest[i] = creature.gone_rest;
  others_set(place, i, creature);
  if (clear_hs) for (let slot = 0; slot < SLOT_N; slot++) place.cr_hs[i * SLOT_N + slot] = -1;
}

// The others' record of slot `from` copied onto slot `to`.
function others_copy(place, to, from) {
  place.cr_bold[to] = place.cr_bold[from];
  place.cr_ready[to] = place.cr_ready[from];
  place.cr_go[to] = place.cr_go[from];
  place.cr_fl[to] = place.cr_fl[from];
  place.cr_fid[to] = place.cr_fid[from];
  place.cr_wet[to] = place.cr_wet[from];
  place.cr_curl[to] = place.cr_curl[from];
  place.cr_calm[to] = place.cr_calm[from];
  place.cr_warm[to] = place.cr_warm[from];
  place.cr_visitor[to] = place.cr_visitor[from];
  place.cr_visit_id[to] = place.cr_visit_id[from];
  place.cr_visit_until[to] = place.cr_visit_until[from];
  place.cr_edge_in[to] = place.cr_edge_in[from];
  place.cr_bt[to] = place.cr_bt[from];
  place.cr_stir[to] = place.cr_stir[from];
}

// Slot `from` of the place copied onto slot `to`, every field.
function creature_copy(place, to, from) {
  place.cr_id[to] = place.cr_id[from];
  place.cr_sp[to] = place.cr_sp[from];
  place.cr_x[to] = place.cr_x[from];
  place.cr_y[to] = place.cr_y[from];
  place.cr_px[to] = place.cr_px[from];
  place.cr_py[to] = place.cr_py[from];
  place.cr_face[to] = place.cr_face[from];
  place.cr_held[to] = place.cr_held[from];
  place.cr_go_part[to] = place.cr_go_part[from];
  place.cr_go_tile[to] = place.cr_go_tile[from];
  place.cr_wary[to] = place.cr_wary[from];
  place.cr_drive[to] = place.cr_drive[from];
  place.cr_late[to] = place.cr_late[from];
  place.cr_st[to] = place.cr_st[from];
  place.cr_t[to] = place.cr_t[from];
  place.cr_hide[to] = place.cr_hide[from];
  place.cr_gone[to] = place.cr_gone[from];
  place.cr_hab[to] = place.cr_hab[from];
  place.cr_hab_n[to] = place.cr_hab_n[from];
  place.cr_hab_tell[to] = place.cr_hab_tell[from];
  place.cr_hab_notes[to] = place.cr_hab_notes[from];
  place.cr_ease[to] = place.cr_ease[from];
  place.cr_quiet[to] = place.cr_quiet[from];
  place.cr_crowd[to] = place.cr_crowd[from];
  place.cr_gone_key[to] = place.cr_gone_key[from];
  place.cr_gone_rest[to] = place.cr_gone_rest[from];
  others_copy(place, to, from);
  for (let slot = 0; slot < SLOT_N; slot++) place.cr_hs[to * SLOT_N + slot] = place.cr_hs[from * SLOT_N + slot];
}

// A creature's quiet count stops here: nothing asks for more than the glow's eight, and the save keeps the count in four bits, two
// creatures to a byte (`at` is where the creature is in the record's lists). Past 255 a byte would wrap and the creature would start over.
export const CALM_MAX = 15;

function calm_read(rec, at) {
  return (rec.pl_cr_calm[at >> 1] >> ((at & 1) * 4)) & CALM_MAX;
}

function calm_write(rec, at, calm) {
  const shift = (at & 1) * 4;
  rec.pl_cr_calm[at >> 1] = (rec.pl_cr_calm[at >> 1] & ~(CALM_MAX << shift)) | (calm << shift);
}

// The others' record of slot i taken from the save's record at c.
function others_read(place, i, rec, creature) {
  place.cr_bold[i] = rec.pl_cr_bold[creature + i];
  place.cr_ready[i] = rec.pl_cr_ready[creature + i];
  place.cr_go[i] = rec.pl_cr_go[creature + i];
  place.cr_fl[i] = rec.pl_cr_fl[creature + i];
  place.cr_fid[i] = rec.pl_cr_fid[creature + i];
  place.cr_wet[i] = rec.pl_cr_wet[creature + i];
  place.cr_curl[i] = 0;
  place.cr_calm[i] = calm_read(rec, creature + i);
  place.cr_warm[i] = 0;
  place.cr_visitor[i] = rec.pl_cr_visitor[creature + i];
  place.cr_visit_id[i] = rec.pl_cr_visit_id[creature + i];
  place.cr_visit_until[i] = rec.pl_cr_visit_until[creature + i];
  place.cr_edge_in[i] = rec.pl_cr_edge_in[creature + i];
  place.cr_bt[i] = rec.pl_cr_bt[creature + i];
  place.cr_stir[i] = -1;
}

// The save keeps a creature's id in 16 bits, so a visitor's id (VISITOR_ID_BASE + her realm id) is kept as the base cut to 16 bits plus the
// realm id. No realm id reaches that cut (the base is 16960 and the realm's ids end at 1024), and it plus the greatest realm id is under
// 32768, so an id from it up is a visitor's: give her the whole id back.
const VISITOR_ID_CUT = VISITOR_ID_BASE & 0xffff;
function id_read(saved) {
  return saved >= VISITOR_ID_CUT ? VISITOR_ID_BASE + saved - VISITOR_ID_CUT : saved;
}

// Slot i of the place p taken from the save's record, where the place's creatures start at c (its cell * CR_MAX).
export function creature_read(place, i, rec, creature) {
  place.cr_id[i] = id_read(rec.pl_cr_id[creature + i]);
  place.cr_sp[i] = rec.pl_cr_sp[creature + i];
  place.cr_x[i] = rec.pl_cr_x[creature + i];
  place.cr_y[i] = rec.pl_cr_y[creature + i];
  place.cr_px[i] = rec.pl_cr_px[creature + i];
  place.cr_py[i] = rec.pl_cr_py[creature + i];
  place.cr_face[i] = rec.pl_cr_face[creature + i];
  place.cr_held[i] = rec.pl_cr_held[creature + i];
  place.cr_go_part[i] = rec.pl_cr_go_part[creature + i];
  place.cr_go_tile[i] = rec.pl_cr_go_tile[creature + i];
  place.cr_wary[i] = rec.pl_cr_wary[creature + i];
  place.cr_drive[i] = rec.pl_cr_drive[creature + i];
  place.cr_late[i] = rec.pl_cr_late[creature + i];
  place.cr_st[i] = rec.pl_cr_st[creature + i];
  place.cr_t[i] = rec.pl_cr_t[creature + i];
  place.cr_hide[i] = rec.pl_cr_hide[creature + i];
  place.cr_gone[i] = rec.pl_cr_gone[creature + i];
  place.cr_hab[i] = rec.pl_cr_hab[creature + i];
  place.cr_hab_n[i] = rec.pl_cr_hab_n[creature + i];
  place.cr_hab_tell[i] = rec.pl_cr_hab_tell[creature + i];
  place.cr_hab_notes[i] = rec.pl_cr_hab_notes[creature + i];
  place.cr_ease[i] = rec.pl_cr_ease[creature + i];
  place.cr_quiet[i] = rec.pl_cr_quiet[creature + i];
  place.cr_crowd[i] = rec.pl_cr_crowd[creature + i];
  place.cr_gone_key[i] = rec.pl_cr_gone_key[creature + i];
  place.cr_gone_rest[i] = rec.pl_cr_gone_rest[creature + i];
  others_read(place, i, rec, creature);
  for (let slot = 0; slot < SLOT_N; slot++) place.cr_hs[i * SLOT_N + slot] = rec.pl_cr_hs[(creature + i) * SLOT_N + slot];
}

// The others' record of slot i written into the save's record at c.
function others_write(place, i, rec, creature) {
  rec.pl_cr_bold[creature + i] = place.cr_bold[i];
  rec.pl_cr_ready[creature + i] = place.cr_ready[i];
  rec.pl_cr_go[creature + i] = place.cr_go[i];
  rec.pl_cr_fl[creature + i] = place.cr_fl[i];
  rec.pl_cr_fid[creature + i] = place.cr_fid[i];
  rec.pl_cr_wet[creature + i] = place.cr_wet[i];
  calm_write(rec, creature + i, place.cr_calm[i]);
  rec.pl_cr_visitor[creature + i] = place.cr_visitor[i];
  rec.pl_cr_visit_id[creature + i] = place.cr_visit_id[i];
  rec.pl_cr_visit_until[creature + i] = place.cr_visit_until[i];
  rec.pl_cr_edge_in[creature + i] = place.cr_edge_in[i];
  rec.pl_cr_bt[creature + i] = place.cr_bt[i];
}

// Slot i of the place p written into the save's record at c.
export function creature_write(place, i, rec, creature) {
  rec.pl_cr_id[creature + i] = place.cr_id[i];
  rec.pl_cr_sp[creature + i] = place.cr_sp[i];
  rec.pl_cr_x[creature + i] = place.cr_x[i];
  rec.pl_cr_y[creature + i] = place.cr_y[i];
  rec.pl_cr_px[creature + i] = place.cr_px[i];
  rec.pl_cr_py[creature + i] = place.cr_py[i];
  rec.pl_cr_face[creature + i] = place.cr_face[i];
  rec.pl_cr_held[creature + i] = place.cr_held[i];
  rec.pl_cr_go_part[creature + i] = place.cr_go_part[i];
  rec.pl_cr_go_tile[creature + i] = place.cr_go_tile[i];
  rec.pl_cr_wary[creature + i] = place.cr_wary[i];
  rec.pl_cr_drive[creature + i] = place.cr_drive[i];
  rec.pl_cr_late[creature + i] = place.cr_late[i];
  rec.pl_cr_st[creature + i] = place.cr_st[i];
  rec.pl_cr_t[creature + i] = place.cr_t[i];
  rec.pl_cr_hide[creature + i] = place.cr_hide[i];
  rec.pl_cr_gone[creature + i] = place.cr_gone[i];
  rec.pl_cr_hab[creature + i] = place.cr_hab[i];
  rec.pl_cr_hab_n[creature + i] = place.cr_hab_n[i];
  rec.pl_cr_hab_tell[creature + i] = place.cr_hab_tell[i];
  rec.pl_cr_hab_notes[creature + i] = place.cr_hab_notes[i];
  rec.pl_cr_ease[creature + i] = place.cr_ease[i];
  rec.pl_cr_quiet[creature + i] = place.cr_quiet[i];
  rec.pl_cr_crowd[creature + i] = place.cr_crowd[i];
  rec.pl_cr_gone_key[creature + i] = place.cr_gone_key[i];
  rec.pl_cr_gone_rest[creature + i] = place.cr_gone_rest[i];
  others_write(place, i, rec, creature);
  for (let slot = 0; slot < SLOT_N; slot++) rec.pl_cr_hs[(creature + i) * SLOT_N + slot] = place.cr_hs[i * SLOT_N + slot];
}

// ---- the wild creatures of the place he is in (g.place[g.slot]: each place keeps its own, where he left them) ----
// The record of the place he stands in, or the "no place" record (the last) before he is in one: the same as game_here in
// state/game.mjs, which this file cannot import.
function here(game) {
  return game.place[game.slot >= 0 ? game.slot : MAP_CELLS];
}

export function game_cr_clear(game) {
  here(game).cr_n = 0;
}

export function game_cr_made(game, slot) {
  game.place[slot].cr_made = 1;
  game.place[slot].cr_live = 0;
}

// A creature of an old save's list joins the place `cell` (not the place he is in) as the save has it: kind, tile, what it is doing, timer,
// hiding, facing, bolt, habit and ease (its doings are the spec's, none). Its doings and haunts are drawn when the place is first entered
// (rules/spawn.mjs spawn_arrive), until then they are unset. Returns its place in the list, or -1 when it is full.
export function game_cr_token(game, cell, creature) {
  const place = game.place[cell];
  if (place.cr_n >= CR_MAX) return -1;
  const i = place.cr_n;
  creature_set(place, i, creature, 1);
  place.cr_n += 1;
  place.cr_live = 1;
  return i;
}

// A haunt of a creature of an old save's list, as the save had it: its tile (y * TILE_KEY + x, -1 none), kept in her haunt as -2 - tile (a
// value under -1 is a tile not yet made a site) until the place is first entered
// and takes it up (rules/spawn.mjs spawn_take_list, which sets the haunt to its site with game_cr_haunts).
export function game_cr_token_hs(game, cell, i, slot, tile) {
  game.place[cell].cr_hs[i * SLOT_N + slot] = tile < 0 ? -1 : -2 - tile;
}

// The place holds a save's list, even an empty one: the creatures are not drawn when it is first entered.
export function game_cr_listed(game, cell) {
  game.place[cell].cr_live = 1;
}

// Her doings, drawn when the place she is listed in is first entered.
export function game_cr_doings(game, i, wary, drive, late) {
  const place = here(game);
  place.cr_wary[i] = wary;
  place.cr_drive[i] = drive;
  place.cr_late[i] = late;
}

// A creature joins the place with the kind, tile and doings of the spec. Returns its place in the list, or -1 when it is full.
export function game_cr_add(game, creature) {
  const place = here(game);
  if (place.cr_n >= CR_MAX) return -1;
  const i = place.cr_n;
  creature_set(place, i, creature, 0);
  place.cr_n += 1;
  return i;
}

export function game_cr_haunts(game, i, slot, site) {
  here(game).cr_hs[i * SLOT_N + slot] = site;
}


// ---- a Loika leaves the place (her pod closes) or joins it at a tile (her pod opens) ----
// She leaves the list: the others keep their order (the reference splices her out of the place's creatures).
// `cell` may be a place he is not in (slot -1 is the "no place" record, as in game_place).
export function game_cr_remove_at(game, cell, i) {
  const place = game.place[cell >= 0 ? cell : MAP_CELLS];
  for (let k = i; k < place.cr_n - 1; k++) creature_copy(place, k, k + 1);
  place.cr_n -= 1;
}
