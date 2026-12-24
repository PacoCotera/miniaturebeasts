// Unit tests of her partner's picture rules (render/partner.mjs): a kind with no frames in the pack is not drawn, and the curl is only for
// a kind with curl frames of its own. Run: node --test src/render/partner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_in_pack, partner_pose, partner_lift, POSE_BOB, POSE_IDLE, POSE_CURL, POSE_WAIT, POSE_WATCH } from './partner.mjs';
import { game_new, game_set_cell, game_set_phase, game_here } from '../state/game.mjs';
import { dock_mibi_add } from '../state/dock.mjs';
import { game_set_partner, game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { PARTNER_STAY } from '../data/partner.mjs';
import { SP_LOIKA, SP_UNTUVA } from '../data/species.mjs';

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
  assert.equal(partner_in_pack(10), 1);
  assert.equal(partner_in_pack(0), 0);
});

test('at night she curls only if her kind has curl frames of its own, else she keeps her held frame', () => {
  assert.equal(partner_pose(staying(SP_LOIKA), true), POSE_CURL);
  assert.equal(partner_pose(staying(SP_UNTUVA), true), POSE_CURL);
  assert.equal(partner_pose(staying(3), true), POSE_WAIT);   // kind 3 has no frames in the pack
  assert.equal(partner_pose(staying(SP_LOIKA), false), POSE_WATCH);
});

test('her bob hops two pixels on the up frames of her bounce, none on the landed one or with less motion', () => {
  const lifts = [0, 300, 600, 900].map((now) => partner_lift(POSE_BOB, { now, motion: 1 }));
  assert.deepEqual(lifts, [2, 2, 2, 0]);
  assert.equal(partner_lift(POSE_BOB, { now: 0, motion: 0 }), 0);
  assert.equal(partner_lift(POSE_IDLE, { now: 0, motion: 1 }), 0);
});
