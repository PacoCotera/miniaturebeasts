// Unit tests of her partner's picture rules (render/partner.mjs): a kind with no frames in the pack is not drawn, and the curl is only for
// a kind with curl frames of its own. Run: node --test src/render/partner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_in_pack, partner_pose, POSE_CURL, POSE_WAIT, POSE_WATCH } from './partner.mjs';
import { game_new, game_set_cell, game_set_phase, game_here } from '../state/game.mjs';
import { dock_mibi_add } from '../state/dock.mjs';
import { game_set_partner, game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { PARTNER_STAY } from '../data/partner.mjs';
import { CREATURE_ROW_N, CREATURE_ROW_FRAMES, CREATURE_ROWS } from '../data/creatures.mjs';
import { SP_LOIKA, SP_UNTUVA, SP_RUPAR } from '../data/species.mjs';

function staying(kind) {
  const game = game_new();
  dock_mibi_add(game.dock, 1, kind, 0);
  game_set_cell(game, 40, 40);
  game_set_phase(game, PHASE_PLACE);
  game_set_partner(game, 0);
  game_partner_put(game, 3, 3);
  game_partner_stay(game, PARTNER_STAY);
  assert.equal(game_here(game).pt_stay, PARTNER_STAY);
  return game;
}

test('a kind with no frames in the pack is not drawn', () => {
  const rows = new Int32Array(CREATURE_ROWS * CREATURE_ROW_N);
  rows[SP_LOIKA * CREATURE_ROW_N + CREATURE_ROW_FRAMES] = 4;
  assert.equal(partner_in_pack(rows, SP_LOIKA), 1);
  assert.equal(partner_in_pack(rows, SP_RUPAR), 0);
  assert.equal(partner_in_pack(rows, CREATURE_ROWS + 3), 0);
});

test('at night she curls only if her kind has curl frames of its own, else she keeps her held frame', () => {
  assert.equal(partner_pose(staying(SP_LOIKA), true), POSE_CURL);
  assert.equal(partner_pose(staying(SP_UNTUVA), true), POSE_CURL);
  assert.equal(partner_pose(staying(SP_RUPAR), true), POSE_WAIT);
  assert.equal(partner_pose(staying(SP_LOIKA), false), POSE_WATCH);
});
