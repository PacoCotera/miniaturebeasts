// Tests of the new world's record: the player's game stays, the old land goes. Run: node --test src/store/save/new-world.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { record_keep_player } from './new-world.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK } from '../../data/save-limits.mjs';

function played() {
  const old = save_new();
  old.seed = 6; old.began = 1000; old.turn = 9; old.tier = 2; old.shield = 1; old.next_id = 40;
  old.mibi_count = 2; old.mibi_id[0] = 11; old.mibi_id[1] = 12; old.mibi_name[0] = 'Pip';
  old.carried_count = 1; old.carried_id[0] = 11; old.lead_id = 11;
  old.known_count = 3; old.known[2] = 5;
  old.bay_n = 1; old.bay_num[0] = 4;
  old.hold_pod_n = 1; old.hold_pod_bur[0] = 1;
  old.dock_seated = 1; old.named_count = 1; old.named_id[0] = 7;
  old.rev[100] = 1; old.been[100] = 1; old.cr_count = 5; old.exp_on = 1; old.rep_kind = 2; old.pl_pod_n[3] = 1; old.wx_band_on = 1;
  old.held_n = 1; old.exp_met_count = 2; old.play_on = 1; old.play_moments = 6;
  return old;
}

test('the mibis, the hold, the Bay, the dock and the world turn stay; the carried come home', () => {
  const out = record_keep_player(save_new(), played());
  assert.equal(out.began, 1000); assert.equal(out.turn, 9); assert.equal(out.tier, 2);
  assert.equal(out.shield, 1); assert.equal(out.next_id, 40);
  assert.equal(out.mibi_count, 2); assert.equal(out.mibi_id[1], 12); assert.equal(out.mibi_name[0], 'Pip');
  assert.equal(out.carried_count, 0); assert.equal(out.lead_id, -1);
  assert.equal(out.known_count, 3); assert.equal(out.bay_n, 1); assert.equal(out.bay_num[0], 4);
  assert.equal(out.hold_pod_n, 1); assert.equal(out.hold_pod_bur[0], 1);
  assert.equal(out.dock_seated, 1); assert.equal(out.named_id[0], 7); assert.equal(out.play_moments, 6);
});

test('the old land goes: the map, its creatures, the expedition, the report, the weather and the notes', () => {
  const out = record_keep_player(save_new(), played());
  assert.equal(out.rev[100], 0); assert.equal(out.been[100], 0); assert.equal(out.cr_count, 0); assert.equal(out.exp_on, 0);
  assert.equal(out.rep_kind, 0); assert.equal(out.pl_pod_n[3], 0); assert.equal(out.wx_band_on, 0);
  assert.equal(out.held_n, 0); assert.equal(out.exp_met_count, 0); assert.equal(out.play_on, 0);
});

test('the new game takes the new seed and the old record is not touched', () => {
  const old = played();
  const fresh = save_new();
  fresh.seed = 61;
  const out = record_keep_player(fresh, old);
  assert.equal(out.seed, 61);
  assert.equal(old.seed, 6); assert.equal(old.carried_count, 1);
  out.mibi_id[0] = 99;
  assert.equal(old.mibi_id[0], 11);
});

test('the new record writes and reads back whole', () => {
  const out = record_keep_player(save_new(), played());
  const back = codec_read(codec_write(out));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.mibi_count, 2);
});
