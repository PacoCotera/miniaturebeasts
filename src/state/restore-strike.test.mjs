// Unit test of the strikes in the save: the stray, the two warned strikes, the hits and the struck stones go through the codec and back; a
// save written, read and written again is the same bytes;
// a record of format 11 reads with none; the entries of a place the game does not hold stay. Run: node --test
// src/state/restore-strike.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from './game.mjs';
import { world_new, world_add } from './world.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import {
  strike_stray_set, strike_ms_set, strike_ps_set, strike_pass_set, strike_hit_set, strike_stray_clear, strike_ps_clear, strike_dark_set, strike_cost_set, strike_skull_set,
} from './strike.mjs';
import { piece_set_struck } from './pieces.mjs';
import { load_strike, write_strike } from './restore-strike.mjs';
import { strike_skull_at } from './strike.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../data/save-limits.mjs';
import { SCOPE_PLACE, HIT_NEVER } from '../data/strike.mjs';

const CELL = 196;
const FEATS = [{ kind: FEAT_BUSH, id: 0, x: 2, y: 2 }, { kind: FEAT_STONE, id: 0, x: 1, y: 1, ch: 2 }, { kind: FEAT_STONE, id: 3, x: 6, y: 6, ch: 0 }];

function make_world(cell) {
  const p = place_hand(8, 8);
  for (const f of FEATS) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.ch !== undefined) p.fit[0].feat_ch[s] = f.ch;
  }
  const w = world_new({});
  world_add(w, cell, level_make(p, Uint8Array.from([0, 1])));
  return w;
}

function struck_game() {
  const g = game_new();
  strike_stray_set(g.strike, { at: 41, scope: SCOPE_PLACE, cell: CELL, x: 7, y: 3 });
  strike_ms_set(g.strike, 88, 40);
  strike_ps_set(g.strike, { cell: CELL, x: 6, y: 6, at: 42, peak: 1 });
  strike_ps_set(g.strike, { cell: 5, x: 2, y: 3, at: 9, peak: 0 });   // a place he left with its strike waiting
  strike_pass_set(g.strike, 1);
  strike_hit_set(g.strike, 30);
  g.strike.hits = 2;
  piece_set_struck(g.place[CELL].piece, 2, 1);   // the stone k3
  return g;
}

test('the strikes go through the codec and back, and written again they are the same bytes', () => {
  const w = make_world(CELL);
  const g = struck_game();
  const rec = save_new();
  write_strike(rec, g, w);
  const text = codec_write(rec);
  const back = codec_read(text);
  assert.equal(back.err, SAVE_OK);
  const h = game_new();
  load_strike(back.record, h, w);
  assert.deepEqual(h.strike, g.strike);
  assert.deepEqual([...h.place[CELL].piece.struck.slice(0, 4)], [0, 0, 1, 0]);
  const rec2 = save_new();
  write_strike(rec2, h, w);
  assert.equal(codec_write(rec2), text);
});

test('a strike that no longer waits writes its start values, so a read and written save is the same bytes', () => {
  const w = make_world(CELL);
  const g = struck_game();
  strike_stray_clear(g.strike);
  strike_ps_clear(g.strike, CELL);
  strike_ps_clear(g.strike, 5);
  const rec = save_new();
  write_strike(rec, g, w);
  assert.equal(rec.sk_stray_at + rec.sk_stray_x + rec.sk_ps_count + rec.sk_ps_x[0] + rec.sk_ps_at[0], 0);
  const h = game_new();
  load_strike(codec_read(codec_write(rec)).record, h, w);
  const rec2 = save_new();
  write_strike(rec2, h, w);
  assert.equal(codec_write(rec2), codec_write(rec));
});

test('a record of format 11 has no strike and no struck stone', () => {
  const rec = save_new();
  const back = codec_read(JSON.stringify({ ...JSON.parse(codec_write(rec)), format: 11 }));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const g = game_new();
  load_strike(back.record, g, make_world(CELL));
  assert.equal(g.strike.stray_on + g.strike.ms_on + g.strike.ps_on[CELL] + g.strike.pass_warned + g.strike.hits, 0);
  assert.equal(g.strike.hit_at, HIT_NEVER);
});

test('the dark Probe, its cost and the skulls go through the codec and back, the same bytes', () => {
  const w = make_world(CELL);
  const g = game_new();
  strike_dark_set(g.strike, 1);
  strike_cost_set(g.strike, 2, 3, 0, 2);
  strike_skull_set(g.strike, CELL);
  strike_skull_set(g.strike, 5);
  const rec = save_new();
  write_strike(rec, g, w);
  assert.deepEqual([rec.sk_dark, rec.sk_dark_pods, rec.sk_dark_e, rec.sk_dark_d, rec.sk_dark_s, rec.sk_skull[CELL], rec.sk_skull[5], rec.sk_skull[6]], [1, 2, 3, 0, 2, 1, 1, 0]);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const h = game_new();
  load_strike(back.record, h, w);
  assert.deepEqual([h.strike.dark, h.strike.dark_pods, h.strike.dark_mat[0], h.strike.dark_mat[2], strike_skull_at(h.strike, CELL), strike_skull_at(h.strike, 5), strike_skull_at(h.strike, 6)], [1, 2, 3, 2, 1, 1, 0]);
  const rec2 = save_new();
  write_strike(rec2, h, w);
  assert.equal(codec_write(rec2), codec_write(rec));
});

test('the struck stones of a place the game does not hold stay in the record', () => {
  const g = struck_game();
  const rec = save_new();
  write_strike(rec, g, make_world(CELL));
  assert.equal(rec.ss_count, 1);
  write_strike(rec, game_new(), make_world(5));   // another place held: the entry of CELL stays
  assert.equal(rec.ss_count, 1);
  assert.equal(rec.ss_cell[0], CELL);
  assert.equal(rec.ss_n[0], 3);
});
