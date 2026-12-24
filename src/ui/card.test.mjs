// The dusk, night and dawn cards over the screen: one comes up when the clock crosses into dusk or night or the night passes, the check button
// passes it, and its picture is painted from the art once. Run: node --test src/ui/card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_DUSK, CARD_NIGHT, CARD_DAWN, CARD_NONE, CARD_W, CARD_H } from '../data/cards.mjs';
import { PART_FROM } from '../data/day.mjs';
import { game_new, game_set_phase } from '../state/game.mjs';
import { card_build, card_is_up, card_raise, card_note, card_pass, card_show } from './card.mjs';
import { MENU_WAIT_NONE } from '../data/end.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { menu_open, menu_is_open } from './menu.mjs';
import { screens_fixture } from './screens-fixture.mjs';

const log = screens_fixture();

test('a card comes up when the clock crosses into dusk or night or the night passes, and the check button passes it', () => {
  card_build(1);
  assert.equal(card_is_up(), 0);
  const game = game_new();
  const dusk_at = PART_FROM[4];
  game.spent = dusk_at;
  assert.equal(card_note(game, dusk_at - 1, game.days), 1);
  assert.equal(card_is_up(), 1);
  card_pass();
  assert.equal(card_is_up(), 0);
  game.spent = PART_FROM[5];
  assert.equal(card_note(game, PART_FROM[5] - 1, game.days), 1, 'night');
  card_pass();
  assert.equal(card_note(game, game.spent, game.days), 0, 'no change of part, no card');
  assert.equal(card_note(game, game.spent, game.days - 1), 1, 'a new day: the dawn');
  card_pass();
  game.spent = PART_FROM[2];
  assert.equal(card_note(game, PART_FROM[1], game.days), 0, 'morning to midday raises none');
});

test('a card raised after a Wait shuts the menu under it: dusk, night and the new day', () => {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  const cases = [[CARD_DUSK, PART_FROM[4], 0], [CARD_NIGHT, PART_FROM[5], 0], [CARD_DAWN, PART_FROM[1], 1]];
  for (const [kind, spent, new_day] of cases) {
    menu_open(game, 0, -1, MENU_WAIT_NONE);
    game.spent = spent;
    assert.equal(card_note(game, spent - 1, game.days - new_day), 1);
    assert.equal(menu_is_open(), 0, 'the menu is shut as the card comes up');
    assert.equal(card_is_up(), 1);
    card_pass();
    assert.equal(card_is_up(), 0);
  }
});

test('a card is painted from its colour numbers and table once, and shown or taken away', () => {
  const plain = () => new Uint8Array(CARD_W * CARD_H);
  const art = {
    px: { [CARD_DUSK]: plain().fill(1), [CARD_NIGHT]: plain(), [CARD_DAWN]: plain() },
    table: { [CARD_DUSK]: [0, 0, 0, 0, 10, 20, 30, 255], [CARD_NIGHT]: [1, 2, 3, 255], [CARD_DAWN]: [4, 5, 6, 255] },
  };
  const pixels = new Uint8Array(CARD_W * CARD_H * 4);
  card_raise(CARD_DUSK);
  card_show(pixels, art);
  assert.deepEqual([...pixels.slice(0, 4)], [10, 20, 30, 255]);
  pixels[0] = 99;
  card_show(pixels, art);
  assert.equal(pixels[0], 99, 'the same card is not painted again');
  card_raise(CARD_NIGHT);
  card_show(pixels, art);
  assert.deepEqual([...pixels.slice(0, 4)], [1, 2, 3, 255]);
  card_raise(CARD_NONE);
  const from = log.length;
  card_show(pixels, art);
  assert.ok(log.slice(from).some((call) => call.name === 'obj_set_pos' && call.args[2] >= 600), 'the card is put below the screen');
});
