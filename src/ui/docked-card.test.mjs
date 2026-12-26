// The docked card: its words and where it stands, on the screen while docked and below it otherwise. Run: node --test src/ui/docked-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { screens_fixture, said_since } from './screens-fixture.mjs';
import { docked_card_build, docked_card_show } from './docked-card.mjs';
import { lv } from '../lvgl/lv.mjs';
import { BAR_H, SCREEN_H } from '../data/walk.mjs';

const log = screens_fixture();

test('the card says the title and the wait line, and stands off the screen until it is shown', () => {
  const from = log.length;
  const parts = docked_card_build(lv.obj_create(lv.NULL));
  assert.deepEqual(said_since(log, from).filter((t) => t !== ''), ['Docked at the Station', 'The field waits for you.']);
  const put = (n) => log.slice(from).filter((c) => c.name === 'obj_set_pos').slice(-n).map((c) => c.args[2]);
  assert.ok(put(2).every((y) => y >= SCREEN_H), 'built off the screen');
  const at = log.length;
  docked_card_show(parts, 1);
  const ys = log.slice(at).filter((c) => c.name === 'obj_set_pos').map((c) => c.args[2]);
  assert.equal(ys[0], BAR_H, 'the dim covers the view');
  assert.ok(ys[1] > BAR_H && ys[1] < SCREEN_H, 'the card is in the view');
  docked_card_show(parts, 0);
});

test('shown with a carried find the plate says the finds stay in the hold; with none, the field waits', () => {
  const parts = docked_card_build(lv.obj_create(lv.NULL));
  const texts = (carried) => { const at = log.length; docked_card_show(parts, 1, carried); return said_since(log, at); };
  assert.ok(texts(1).includes('Your finds stay in the hold.'));
  assert.ok(texts(0).includes('The field waits for you.'));
  docked_card_show(parts, 0);
});
