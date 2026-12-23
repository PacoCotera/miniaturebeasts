// link_reconcile after a page reload: the Station already says docked and the page's seat is docked, but the dock word was not said in
// this visit. It counts as said, so the Companion signs the realm file (link_sign) and does not answer "lifted".
// Run: node --test src/main-dock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.window = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); } } };
const { link_open, link_reconcile, link_sign, link_waking_set, link_dock, link_lift } = await import('./main-dock.mjs');

// the parts of a game the page reads for the Station: its seat, its world and whether it has walked
const gameAt = (seated) => ({ dock: { seated, trip_n: 0 }, trip: { seed: 7, turn: 0 }, phase: 0 });

test('a reload while docked: the Station agrees, the page counts the word as said', async () => {
  link_open('{"format":0}');
  assert.deepEqual(await link_sign('MBR1\n{}'), { ok: false, why: 'lifted' });
  link_reconcile(gameAt(0), true);   // the Station says docked, the seat is lifted: told, not signed for
  assert.deepEqual(await link_sign('MBR1\n{}'), { ok: false, why: 'lifted' });
  link_reconcile(gameAt(1), true);   // the reload case: both docked, nothing said yet in this visit
  const answer = await link_sign('MBR1\n{}');
  assert.notEqual(answer.why, 'lifted');
});

test('while a realm wakes the Dock control does nothing: no dock, no lift, nothing written over the realm that came in', () => {
  link_open('{"format":0}');
  const game = { dock: { seated: 0 } };
  link_waking_set(1);
  assert.equal(link_dock(game, 0), 0);
  assert.equal(link_lift({ dock: { seated: 1 } }, 0), 0);
  assert.equal(game.dock.seated, 0, 'the seat did not change');
  link_waking_set(0);
});
