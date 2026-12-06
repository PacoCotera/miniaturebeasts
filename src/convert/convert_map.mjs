// The map half of the converter: one region's map (what is seen, the wild creatures, what was changed in a place) written into the record.
// Each function reads one field group of the old save, writes fixed fields of the record, and accounts for what it leaves (scan.mjs). An
// entry of the wrong kind sets the scan's error; the record is then thrown away by the caller.
import { MAP_CELLS, ROWS_MAX, CR_MAX, BARE_MAX, LIVE_CR_MAX, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../data/save-limits.mjs';
import { ST_WORDS, ST_IDLE, SLOT_N, SLOT_TAG, TILE_KEY, NO_FLIGHT, NO_VISITOR } from '../data/creatures.mjs';
import { HAB_SLEEP, HAB_CALM, HAB_SHAKE, RANGE_FAR, RANGE_MID, RANGE_NEAR } from '../data/habit.mjs';
import { EASE_GONE, GONE_NONE } from '../data/ease.mjs';
import { day_part, gone_key } from '../state/night.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { SP_N } from '../data/species.mjs';
import { PLACE_MAX_H } from '../data/walk.mjs';
import { SWEEP_BEAT, SWEEP_BOLT } from '../data/map.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { scan_int, scan_hundredths, scan_len, scan_fail, scan_add, scan_elems, scan_keys } from './scan.mjs';
import { piece_id_kind, pieces_entry } from './convert_pieces.mjs';

const U32 = 4294967295;
const I32_MIN = -2147483648;
const I32_MAX = 2147483647;

// A place key of the old save: the cell number as a string, or -1 when it is not a cell of the map.
function cell_of_key(k) {
  if (!/^[0-9]+$/.test(k)) return -1;
  const cell = +k;
  return cell < MAP_CELLS ? cell : -1;
}

// The cell flags of the seen record: rev, been and into are lists of 0 and 1 by cell; walked is an object keyed by cell.
function map_flags(sc, rec, seen) {
  const count = scan_len(sc, seen.rev, MAP_CELLS);
  for (let cell = 0; cell < count; cell++) rec.rev[cell] = scan_int(sc, seen.rev[cell], 0, 1, 0);
  const nb = scan_len(sc, seen.been, MAP_CELLS);
  for (let cell = 0; cell < nb; cell++) rec.been[cell] = scan_int(sc, seen.been[cell], 0, 1, 0);
  const ni = scan_len(sc, seen.into, MAP_CELLS);
  for (let cell = 0; cell < ni; cell++) rec.into[cell] = scan_int(sc, seen.into[cell], 0, 1, 0);
  const wk = Object.keys(seen.walked || {});
  for (let i = 0; i < wk.length; i++) {
    const cell = cell_of_key(wk[i]);
    if (cell < 0) scan_add(sc, 'seen.walked{} (a key that is not a place cell)', 1);
    else rec.walked[cell] = seen.walked[wk[i]] ? 1 : 0;
  }
}

// The veil's rows of each place: one bit a tile. A key that is not a cell of the map is a cave's and is dropped, counted.
function map_tiles(sc, rec, seen) {
  const keys = Object.keys(seen.tile || {});
  for (let i = 0; i < keys.length; i++) {
    const cell = cell_of_key(keys[i]), rows = seen.tile[keys[i]];
    if (cell < 0) { scan_add(sc, 'seen.tile{} (a key that is not a place cell)', 1); continue; }
    const count = scan_len(sc, rows, ROWS_MAX);
    const tile = rec.tile_count;
    rec.tile_cell[tile] = cell;
    rec.tile_h[tile] = count;
    for (let y = 0; y < count; y++) rec.tile_rows[tile * ROWS_MAX + y] = scan_int(sc, rows[y], 0, U32, 0);
    rec.tile_count += 1;
  }
}

// The seen record in, the flags and the rows out.
export function map_seen(sc, rec, seen) {
  map_flags(sc, rec, seen);
  map_tiles(sc, rec, seen);
}

// A sign's `tr`: the kinds of creature the Probe read tracks of, as kind numbers. One bit a kind; a number the rewrite
// has no kind for is counted.
function sign_kinds(sc, tr) {
  let kinds = 0;
  for (const sp of Array.isArray(tr) ? tr : []) {
    if (Number.isInteger(sp) && sp >= 0 && sp < SP_N) kinds |= 1 << sp;
    else scan_add(sc, 'regions[].map.signs{}.tr (a kind the rewrite has no number for)', 1);
  }
  return kinds;
}

// One place's sign: its tracks, its slow beat and its charged stone are carried with the turn they were read on; a sign with none of them
// keeps no reading, and the rest of it (the deep read, the pod, the gate) is counted.
function sign_one(sc, rec, cell, sign) {
  rec.pl_tracks[cell] = sign_kinds(sc, sign.tr);
  rec.pl_signs[cell] = (sign.b ? SWEEP_BEAT : 0) | (sign.k ? SWEEP_BOLT : 0);
  if (rec.pl_tracks[cell] !== 0 || rec.pl_signs[cell] !== 0) rec.pl_tracks_turn[cell] = scan_int(sc, sign.t, 0, 32767, 0);
  if (sign.pd || sign.d || sign.g) scan_add(sc, 'regions[].map.signs', 1);
}

// The places' signs (`regions[].map.signs{}`), carried in part (format 22).
export function map_signs(sc, rec, signs) {
  for (const key of Object.keys(signs || {})) {
    const cell = cell_of_key(key);
    if (cell >= 0 && signs[key] !== null && typeof signs[key] === 'object') sign_one(sc, rec, cell, signs[key]);
    else scan_add(sc, 'regions[].map.signs{} (a key that is not a place cell)', 1);
  }
}

// The wild creatures of the region: one record each. b is the reference's own percent over 100 (a draw of pct(), two decimals), kept as
// whole hundredths, 0 to 100, with no rounding; s and cv are carried as they are.
export function map_creatures(sc, rec, cr) {
  const count = scan_len(sc, cr, CR_MAX);
  for (let i = 0; i < count; i++) {
    const creature = cr[i];
    rec.cr_id[i] = scan_int(sc, creature.id, I32_MIN, I32_MAX, 0);
    rec.cr_sp[i] = scan_int(sc, creature.sp, 0, 255, 0);
    rec.cr_cell[i] = scan_int(sc, creature.c, 0, MAP_CELLS - 1, 0);
    rec.cr_b[i] = scan_hundredths(sc, creature.b, 0, 100, 0);
    rec.cr_s[i] = scan_int(sc, creature.s, I32_MIN, I32_MAX, 0);
    rec.cr_cv[i] = scan_int(sc, creature.cv, I32_MIN, I32_MAX, 0);
    rec.cr_young[i] = scan_int(sc, creature.young, 0, 1, 0);
  }
  rec.cr_count = count;
  scan_elems(sc, 'regions[].map.cr[]', cr, ['id', 'sp', 'c', 'b', 's', 'cv', 'young']);
}

// What a token's `st` word is as a code (data/creatures.mjs ST_WORDS); a word no code names is idle, counted as left out.
function token_st(sc, word) {
  const k = ST_WORDS.indexOf(word);
  if (k >= 0) return k;
  scan_add(sc, 'exp.live{}.cr[].st (a word the rewrite has no code for)', 1);
  return ST_IDLE;
}

// The creatures standing in the places of the expedition: place, id, kind, tile, and what she is doing (state, timer, hiding, facing,
// gone). `gone` is the reference's record of a bolt (where she went to and when): the flag, its end (token_gone) and its target tile.
// The ways of her habits, ease and cues are not carried and stay in `dropped`.
export function map_tokens(sc, rec, toks) {
  const count = scan_len(sc, toks, LIVE_CR_MAX);
  for (let i = 0; i < count; i++) {
    const token = toks[i][1];
    rec.lc_cell[i] = toks[i][0];
    rec.lc_id[i] = scan_int(sc, token.id, I32_MIN, I32_MAX, 0);
    rec.lc_sp[i] = scan_int(sc, token.sp, 0, 255, 0);
    rec.lc_x[i] = scan_int(sc, token.x, -1, 255, 0);
    rec.lc_y[i] = scan_int(sc, token.y, -1, 255, 0);
    rec.lc_st[i] = token_st(sc, token.st);
    rec.lc_t[i] = scan_int(sc, token.t, 0, 32767, 0);
    rec.lc_hide[i] = scan_int(sc, token.hide, 0, 255, 0);
    rec.lc_face[i] = token.face < 0 ? -1 : 1;
    rec.lc_gone_key[i] = token_gone(rec, token.gone);
    rec.lc_gone[i] = token.gone ? 1 : 0;   // a bolt the save's clock has ended is still hers until her first action ends it (key GONE_NONE)
    rec.lc_gone_tile[i] = token_gone_tile(sc, token.gone);
    token_ease(sc, rec, i, token);
    token_others(sc, rec, i, token);
    token_hab(sc, rec, i, token.hb);
    token_hs(sc, rec, i, token.ind);
  }
  rec.lc_count = count;
  scan_elems(sc, 'exp.live{}.cr[]', toks.map((token) => token[1]), ['id', 'sp', 'x', 'y', 'st', 't', 'hide', 'face', 'gone', 'hb',
    'ease', 'quiet', 'crowd', 'b', 'ready', 'go', 'fl', 'fid', 'wet', 'visit', 'visitor', 'edgeIn']);
}

// A flag the old save wrote as a boolean or as 0 and 1.
function token_flag(sc, value) {
  if (typeof value === 'boolean') return value ? 1 : 0;
  return scan_int(sc, value, 0, 1, 0);
}

// What a creature of any kind holds beyond its place and state (record-others.mjs): her bold in whole hundredths, ready, the go that ends
// an alert in flight, the tiles of flight left (null is none), the fruit she goes for, wet, who she is drawn to (`visit`: { id, until }),
// the one she drew (`visitor`, 0 for none) and edgeIn.
function token_others(sc, rec, i, token) {
  rec.lc_bold[i] = scan_hundredths(sc, token.b, 0, 100, 0);
  rec.lc_ready[i] = token_flag(sc, token.ready);
  rec.lc_go[i] = token_flag(sc, token.go);
  rec.lc_fl[i] = scan_int(sc, token.fl, 0, 127, NO_FLIGHT);
  rec.lc_fid[i] = scan_int(sc, token.fid, 0, 32767, 0);
  rec.lc_wet[i] = token_flag(sc, token.wet);
  rec.lc_edge_in[i] = token_flag(sc, token.edgeIn);
  const visitor = scan_int(sc, token.visitor, 0, I32_MAX, 0);
  rec.lc_visitor[i] = visitor > 0 ? visitor : NO_VISITOR;   // the reference's 0 is none
  const visit = token.visit;
  if (visit === undefined || visit === null) return;
  if (typeof visit !== 'object' || Array.isArray(visit)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.lc_visit_id[i] = scan_int(sc, visit.id, 0, I32_MAX, NO_VISITOR);
  rec.lc_visit_until[i] = scan_int(sc, visit.until, 0, 32767, 0);
  scan_keys(sc, 'exp.live{}.cr[].visit', visit, ['id', 'until']);
}

// The four haunts she keeps (`ind.hs`: { water, grass, third, bed }, each { k, x, y, i }) as their tiles: the reference keeps them as the
// save has them, drawn the night she was made, while the rewrite draws a place's
// haunts again on its first entry for the night the save is at; the place takes the tiles up (rules/spawn.mjs spawn_take_list). The
// rest of `ind` (her doings, her name, her routine's target) is made again.
function token_hs(sc, rec, i, ind) {
  if (!ind || typeof ind !== 'object' || !ind.hs || typeof ind.hs !== 'object') return;
  for (let slot = 0; slot < SLOT_N; slot++) {
    const held = ind.hs[SLOT_TAG[slot]];
    if (!held || typeof held !== 'object') continue;
    const x = scan_int(sc, held.x, 0, TILE_KEY - 1, -1);
    const y = scan_int(sc, held.y, 0, 255, -1);
    if (x >= 0 && y >= 0) rec.lc_hs_at[i * SLOT_N + slot] = y * TILE_KEY + x;
  }
}

// Her bolt's end (`gone`: { t, night, part }), as the key of rec.lc_gone_key: a night's bolt ends with the night the save is at, a day's
// with the part of day it was made in. A bolt the save's own clock has ended (a day's with no part of day or one that has passed, a night's
// of another turn) is GONE_NONE: she stays gone until her first routine action ends it (the reference's hauntStep :2322-2323), and with no
// bolt at all GONE_NONE is not gone.
function token_gone(rec, gone) {
  if (!gone) return GONE_NONE;
  if (gone.night !== undefined && gone.night !== null) return gone.night === rec.turn ? gone_key(PART_NIGHT, rec.exp_nights) : GONE_NONE;
  const part = day_part(rec.day_spent);
  return gone.part === WORD_PARTS[part] ? part : GONE_NONE;
}

// The tile her bolt walks to (`gone.t`: { x, y }, the stand of her next haunt) as y * TILE_KEY + x, or -1 when the bolt has none.
function token_gone_tile(sc, gone) {
  if (!gone || typeof gone !== 'object' || !gone.t || typeof gone.t !== 'object') return -1;
  const x = scan_int(sc, gone.t.x, 0, TILE_KEY - 1, -1);
  const y = scan_int(sc, gone.t.y, 0, PLACE_MAX_H - 1, -1);
  return x >= 0 && y >= 0 ? y * TILE_KEY + x : -1;
}

// Her ease (0 to 3), her quiet count, her stay's count and the count of far actions of a day's bolt (`gone.rest`),
// as the old save kept them.
function token_ease(sc, rec, i, token) {
  rec.lc_ease[i] = scan_int(sc, token.ease, 0, EASE_GONE, 0);
  // ease 3 is a bolt's: with no bolt in the token she is at ease
  if (!token.gone && rec.lc_ease[i] === EASE_GONE) rec.lc_ease[i] = 0;
  // the reference counts quiet actions without end while she grazes; only two or three are read
  rec.lc_quiet[i] = Math.min(255, scan_int(sc, token.quiet, 0, I32_MAX, 0));
  rec.lc_crowd[i] = Math.min(255, scan_int(sc, token.crowd, 0, I32_MAX, 0));
  if (token.gone && typeof token.gone === 'object') rec.lc_gone_rest[i] = Math.min(255, scan_int(sc, token.gone.rest, 0, I32_MAX, 0));
}

const HAB_PLAYING = { sleep: HAB_SLEEP, calm: HAB_CALM, shake: HAB_SHAKE };

// The habit a creature is playing (`hb`: { k, n, tell, v, notes, pose }): carried as its three numbers (the pose is told by the count; the
// wary one a calm habit calms is the creature's own `visitor` of its token, and a habit with none left ends lost); the ranges noted of
// a habit in play are carried.
function token_hab(sc, rec, i, hb) {
  if (hb === undefined || hb === null) return;
  if (typeof hb !== 'object' || Array.isArray(hb)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  if (!Object.hasOwn(HAB_PLAYING, hb.k)) { scan_add(sc, 'exp.live{}.cr[].hb', 1); return; }
  rec.lc_hab[i] = HAB_PLAYING[hb.k];
  rec.lc_hab_n[i] = scan_int(sc, hb.n, 0, 255, 0);
  rec.lc_hab_tell[i] = scan_int(sc, hb.tell, 0, 255, 0);
  rec.lc_hab_notes[i] = notes_bits(hb.notes);
}

// The ranges a play holds notes of (`notes`: { far, mid, near }) as one bit each.
function notes_bits(notes) {
  if (!notes || typeof notes !== 'object') return 0;
  return (notes.far ? 1 << RANGE_FAR : 0) | (notes.mid ? 1 << RANGE_MID : 0) | (notes.near ? 1 << RANGE_NEAR : 0);
}

// A feature's id is a letter or two and a number: b3 (a bush), k5, m2, sf7 (a strike mark). The first letter's code and the number are
// kept; a bush emptied is a feature with `bare` set.
function map_bare_one(sc, rec, cell, id) {
  const match = /^([a-z]+)([0-9]+)$/.exec(id);
  if (!match) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  if (rec.bare_count >= BARE_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
  const i = rec.bare_count;
  rec.bare_cell[i] = cell;
  rec.bare_kind[i] = match[1].charCodeAt(0);
  rec.bare_n[i] = +match[2];
  rec.bare_count += 1;
}

// What the player changed in each place: S.cells[place][feature] = { bare, took, ... }. The bushes emptied are kept; the rest of each
// state is dropped, by field name.
export function map_cells(sc, rec, cells) {
  const places = Object.keys(cells);
  for (let i = 0; i < places.length; i++) {
    const cell = cell_of_key(places[i]);
    if (cell < 0) { scan_add(sc, 'cells{} (a key that is not a place cell)', 1); continue; }
    const feats = cells[places[i]], ids = Object.keys(feats);
    for (let j = 0; j < ids.length; j++) {
      const st = feats[ids[j]];
      if (st && st.bare) map_bare_one(sc, rec, cell, ids[j]);
      // a stone's, a cup's or a mark's state (convert_pieces.mjs)
      if (piece_id_kind(ids[j]) !== 0) pieces_entry(sc, rec, cell, ids[j], st);
      else if (st !== null && typeof st === 'object') scan_keys(sc, 'cells{}{}', st, ['bare']);
    }
  }
}
