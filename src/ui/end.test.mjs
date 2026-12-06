// The end of an expedition: the tally's count runs for TALLY_MS and ✓ jumps it to its end; the sealed screen says what the expedition ended on and
// its crates; the Case opened from End says what End will do. Run: node --test src/ui/end.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TALLY_MS, REP_SEALED } from '../data/end.mjs';
import { game_new } from '../state/game.mjs';
import { report_set } from '../state/bay.mjs';
import {
  end_build, end_tally_open, end_tally_skip, end_tally_running, end_tally_probe, end_case_show, end_case_hide, sealed_show, sealed_menu_show,
  sealed_hide,
} from './end.mjs';
import { status_new } from '../rules/status.mjs';
import { cargo_build } from './cargo.mjs';
import { screens_fixture, said_since, hud_pieces, part_pictures } from './screens-fixture.mjs';

const log = screens_fixture();
end_build(hud_pieces);
cargo_build(hud_pieces, part_pictures);
const view = new Uint8Array(450 * 600);
const pods = { pod_one: Array.from({ length: 8 }, () => ({ width: 1, height: 1, pixels: new Uint8Array(1), flip: 0 })) };

test('the tally counts for TALLY_MS and is then done', () => {
  end_tally_open(1000, 0);
  assert.equal(end_tally_running(1000), 1);
  assert.equal(end_tally_running(1000 + TALLY_MS - 1), 1);
  assert.equal(end_tally_running(1000 + TALLY_MS), 0);
});

test('✓ while it counts jumps the count to its end, once', () => {
  end_tally_open(1000, 0);
  assert.equal(end_tally_skip(1500), 1);
  assert.equal(end_tally_running(1500), 0);
  assert.equal(end_tally_skip(1600), 0, 'nothing left to skip');
});

test('with less motion asked for the count stands at its end at once', () => {
  end_tally_open(1000, 1);
  assert.equal(end_tally_running(1000), 0);
});

test('the tally reads what the game brought home, as far into the count as the clock says', () => {
  const game = game_new();
  game.bay.count = 1;
  game.bay.mat[0] = 4;
  const out = [0, 0, 0];
  end_tally_open(0, 0);
  const passed = end_tally_probe(game, 100, out);
  assert.equal(passed, 100);
  const later = [0, 0, 0];
  end_tally_probe(game, TALLY_MS, later);
  assert.ok(later[0] >= out[0], 'the counts only rise');
});

test('the Case opened from End says what End will do when no crate is sealed, and hides it again', () => {
  const game = game_new();
  const from = log.length;
  assert.equal(end_case_show(view, game, 0, true), 0);
  assert.ok(said_since(log, from).length > 0);
  end_case_hide();
});

test('after the dock the sealed card still says the pod; a crate that held none says supplies only', () => {
  const game = game_new();
  report_set(game.report, { kind: REP_SEALED, number: 1, days: 1, places: 1, tier: 1, data: 0, acts: 0 }, { sealed: -1, pods: 1 });
  let from = log.length;
  sealed_show(view, pods, game, status_new());
  assert.ok(said_since(log, from).includes('Expedition 1 · one pod and supplies'));
  report_set(game.report, { kind: REP_SEALED, number: 1, days: 1, places: 1, tier: 1, data: 0, acts: 0 }, { sealed: -1, pods: 0 });
  from = log.length;
  sealed_show(view, pods, game, status_new());
  assert.ok(said_since(log, from).includes('Expedition 1 · supplies'));
  sealed_hide();
});

test('the sealed screen says how the expedition ended, and under the menu its bar is titled Menu', () => {
  const game = game_new();
  let from = log.length;
  sealed_show(view, pods, game, status_new());
  assert.ok(said_since(log, from).some((words) => words !== ''));
  from = log.length;
  sealed_menu_show(view, pods, game, status_new(), { ok: 'Choose', back: 'Close' });
  const said = said_since(log, from);
  assert.ok(said.includes('Menu'));
  sealed_hide();
});
