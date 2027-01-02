// The Case's pad: the brackets start on the first sample, else the first pod, else the first supply; the pad moves them to the nearest place
// the way it points; off the left edge it turns the page to the Log and off the right edge to Riding. Run: node --test src/ui/cargo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CONFIRM } from '../data/codes.mjs';
import { game_new } from '../state/game.mjs';
import { cassette_set, cassette_take } from '../state/cassette.mjs';
import { CASSETTE_PIC_W, CASSETTE_PIC_H } from '../data/cassette.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import {
  cargo_open, cargo_open_end, cargo_close, cargo_is_open, cargo_is_end, cargo_key, cargo_build, cargo_hide, cargo_show, CASE_LOG, CASE_RIDING, case_pod_who,
} from './cargo.mjs';
import {
  WORD_CASE_SUPPLY, WORD_CASE_SUPPLY_LINE, WORD_CASE_TITLE, WORD_CASE_POD, WORD_CASE_POD_AT, WORD_CASE_POD_HOW, WORD_CASE_TOOK,
} from '../data/hold-words.mjs';
import { WORD_ASLEEP_IN_POD } from '../data/night-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { screens_fixture, said_since, hud_pieces, part_pictures } from './screens-fixture.mjs';

const log = screens_fixture();
cargo_build(hud_pieces, part_pictures);

test('the Case opens and closes, and the one opened from End expedition says so', () => {
  cargo_open();
  assert.equal(cargo_is_open(), 1);
  assert.equal(cargo_is_end(), 0);
  cargo_close();
  assert.equal(cargo_is_open(), 0);
  cargo_open_end();
  assert.equal(cargo_is_end(), 1);
  cargo_close();
  assert.equal(cargo_is_end(), 0);
});

test('a key that is not the pad changes nothing', () => {
  cargo_open();
  assert.equal(cargo_key(game_new(), ACT_CONFIRM), 0);
});

test('up and down move the brackets and never turn a page, however often they are pressed', () => {
  const game = game_new();
  cargo_open();
  for (let k = 0; k < 20; k++) assert.equal(cargo_key(game, k < 10 ? ACT_DOWN : ACT_UP), 0);
});

const picture = { width: 1, height: 1, pixels: new Uint8Array(1), flip: 0 };
const hart = { crate_lid: picture, pod_one: Array.from({ length: 8 }, () => picture), pod_two: Array.from({ length: 8 }, () => picture) };
const art = { fruit: picture };

// The Case shown for `game` at dusk: the words it puts on its labels.
function case_words(game) {
  const from = log.length;
  cargo_open();
  cargo_show(new Uint8Array(450 * 600), hart, art, game, 4);
  return said_since(log, from);
}

test('the Case opens on the first supply when nothing else is held, and says how much it holds', () => {
  const game = game_new();
  game.hold.mat[0] = 7;
  const words = case_words(game);
  assert.ok(words.includes(WORD_CASE_SUPPLY[0]));
  assert.ok(words.includes('7' + WORD_CASE_SUPPLY_LINE));
  assert.ok(words.includes(WORD_CASE_TITLE));
});

test('a pod in the hold is what the brackets start on: where it was taken and where it goes', () => {
  const game = game_new();
  game.hold.pod_n = 1;
  game.hold.pod_ground[0] = 0;
  game.hold.pod_day[0] = 3;
  const words = case_words(game);
  assert.ok(words.includes(WORD_CASE_POD));
  assert.ok(words.includes(WORD_CASE_POD_AT));
  assert.ok(words.some((text) => text.startsWith(WORD_CASE_POD_HOW) && text.endsWith(WORD_CASE_TOOK[1] + 3)));
});

test('a sleeper’s pod is hers, by her name', () => {
  const game = game_new();
  game.hold.pod_n = 1;
  game.hold.pod_loika[0] = 2;
  game.hold.pod_name[0] = 6 * 256 + 1;   // an Azkon's: the land in play's table (id 2 is a Loika's there) must not name her
  game.night.name_no[2] = 1;
  const words = case_words(game);
  assert.ok(words.includes(loika_name_of(6 * 256 + 1)));
  assert.ok(words.some((text) => text.startsWith(WORD_ASLEEP_IN_POD)));
  game.hold.pod_name[0] = 0;
  game.hold.pod_sp[0] = 6;   // a pod with no name says her kind, with its article
  assert.equal(case_pod_who(game.hold, 0), 'an Azkon');
});

test('opened from End expedition the Case leaves the tally’s words to the end screen', () => {
  const game = game_new();
  game.hold.pod_n = 1;
  const from = log.length;
  cargo_open_end();
  cargo_show(new Uint8Array(450 * 600), hart, art, game, 4);
  assert.equal(said_since(log, from).includes(WORD_CASE_POD), false);
});

test('off the left edge the pad turns to the Log, off the right edge to Riding', () => {
  const game = game_new();
  cargo_open();
  let page = 0;
  for (let k = 0; k < 40 && page === 0; k++) page = cargo_key(game, ACT_LEFT);
  assert.equal(page, CASE_LOG);
  cargo_open();
  page = 0;
  for (let k = 0; k < 40 && page === 0; k++) page = cargo_key(game, ACT_RIGHT);
  assert.equal(page, CASE_RIDING);
  cargo_hide();
});

test('◀ ▶ stay in their row: at its end the page turns at once; coming back keeps the brackets', () => {
  const game = game_new();
  cargo_open();
  cargo_key(game, ACT_DOWN);
  cargo_key(game, ACT_DOWN);
  for (let k = 0; k < 12; k++) cargo_key(game, ACT_RIGHT);
  assert.equal(cargo_key(game, ACT_RIGHT), CASE_RIDING);
  assert.equal(cargo_key(game, ACT_LEFT), 0, 'the bracket stays in the row, the first left press moves along it');
  const from = log.length;
  cargo_show(new Uint8Array(450 * 600), hart, art, game, 4);
  const said = said_since(log, from).map(String);
  assert.equal(said.some((text) => text.includes('▶ Riding')), false, 'the foot names Riding only where ▶ turns the page');
  cargo_hide();
});

// The places an on-screen picture is put at while the Case is shown for `game`.
function shown_at(game) {
  const from = log.length;
  cargo_open();
  cargo_show(new Uint8Array(450 * 600), hart, art, game, 4);
  return log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[2] < SCREEN_H)
    .map((call) => call.args[1] + ',' + call.args[2]);
}

test('a cassette in the satchel puts its 32 x 32 card picture, centred, in the place after the stacks', () => {
  assert.equal(CASSETTE_PIC_W + 'x' + CASSETTE_PIC_H, '32x32');
  const none = shown_at(game_new());
  const game = game_new();
  cassette_set(game.cassette, [{ no: 0, looks: ['tuft'], rare: true }]);
  cassette_take(game.cassette, 0);
  const held = shown_at(game);
  assert.equal(held.filter((at) => !none.includes(at)).length, 1);
});
