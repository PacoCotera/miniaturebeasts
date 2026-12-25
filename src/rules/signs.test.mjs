// Unit tests of the signs (rules/notes.mjs with data/signs.mjs, rules/signs.mjs): a sign shows alone when no plain note is
// louder, is spent (its once-flag and its Probe tile) only when it shows, waits for nothing when it does not, and the milder
// ones keep out of the first walk.
// Run: node --test src/rules/signs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { notes_begin, notes_end } from './notes.mjs';
import { game_new, game_note_add, game_msg_clear } from '../state/game.mjs';
import { once_has } from '../state/once.mjs';
import {
  MSG_NONE, MSG_SIGN_WARN, MSG_SIGN_FOG, MSG_SIGN_SHELTER, MSG_SIGN_MUFFLED, MSG_SIGN_RING, MSG_SIGN_GLOW_FOG, MSG_SIGN_GLOW_DARK,
  MSG_SIGN_RING_MORE, MSG_DUSK, MSG_CALL_FRUIT, MSG_TOOK_FRUIT,
} from '../data/codes.mjs';
import { NOTE_PRI_PLAIN, NOTE_PRI_DAY } from '../data/day.mjs';
import { SIGN_PRI_HAZARD, SIGN_PRI_NOTICE, sign_piece } from '../data/signs.mjs';
import { HUD_SIGN_FIRST } from '../data/hud.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_WARNED, TILE_FOGBANK, TILE_SHELTER, TILE_RING } from '../data/probe-tiles.mjs';
import { MSG_TEXT, MSG_COMPOSE } from '../ui/line-table.mjs';
import { ONCE_GLOW_FOG, ONCE_GLOW_DARK, ONCE_RING_MORE } from '../data/partner.mjs';

const ONCE_WARN = 4;
const ONCE_FOG = 7;
const ONCE_SHELTER = 3;

function press_with(g, notes) {
  game_msg_clear(g);   // the rule of a press starts with the box clear
  notes_begin(g);
  for (const n of notes) game_note_add(g, Object.assign({ a: 0, b: 0, age: 0 }, n));
  notes_end(g);
}
const sign = (kind, pri) => ({ kind, pri });
const home = (g) => { g.dock.mibi_n = 1; };   // a pod is home: the first walk is over

test('the signs say the editor\'s words', () => {
  assert.equal(MSG_TEXT[MSG_SIGN_WARN], 'Lightning strikes here next');
  assert.equal(MSG_TEXT[MSG_SIGN_SHELTER], 'Overhangs and caves, not trees');
  assert.equal(MSG_TEXT[MSG_SIGN_FOG], 'Fog · creatures calm, sight short');
  assert.equal(MSG_TEXT[MSG_SIGN_MUFFLED], 'The fog muffles your Call');
});

test('the ring says what it is the first time it is drawn, and never again', () => {
  const g = game_new();
  assert.equal(MSG_TEXT[MSG_SIGN_RING], 'The ring · how far your steps carry. Inside it, she hears you.');
  press_with(g, [sign(MSG_SIGN_RING, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_SIGN_RING);
  assert.equal(once_has(g.once, once_met(TILE_RING)), 1);
  press_with(g, [sign(MSG_SIGN_RING, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('a warned strike shows on the first walk and spends its flag and its Probe tile', () => {
  const g = game_new();
  press_with(g, [sign(MSG_SIGN_WARN, SIGN_PRI_HAZARD)]);
  assert.equal(g.msg_kind, MSG_SIGN_WARN);
  assert.equal(once_has(g.once, ONCE_WARN), 1);
  assert.equal(once_has(g.once, once_met(TILE_WARNED)), 1);
});

test('a sign is said once ever: the second time it makes no line', () => {
  const g = game_new();
  press_with(g, [sign(MSG_SIGN_WARN, SIGN_PRI_HAZARD)]);
  press_with(g, [sign(MSG_SIGN_WARN, SIGN_PRI_HAZARD)]);
  assert.equal(g.msg_kind, MSG_NONE);
  assert.equal(g.once.count, 2);
});

test('the fog sign waits out the first walk, unspent and not held', () => {
  const g = game_new();
  press_with(g, [sign(MSG_SIGN_FOG, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_NONE);
  assert.equal(once_has(g.once, ONCE_FOG), 0);
  assert.equal(g.held_n, 0);
  home(g);
  press_with(g, [sign(MSG_SIGN_FOG, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_SIGN_FOG);
  assert.equal(once_has(g.once, once_met(TILE_FOGBANK)), 1);
});

test('a louder plain note keeps a sign unspent; a quieter one waits a press', () => {
  const g = game_new();
  press_with(g, [sign(MSG_SIGN_SHELTER, SIGN_PRI_HAZARD), { kind: MSG_DUSK, pri: NOTE_PRI_DAY + 1 }]);
  assert.equal(g.msg_kind, MSG_DUSK);
  assert.equal(once_has(g.once, ONCE_SHELTER), 0);
  press_with(g, [sign(MSG_SIGN_SHELTER, SIGN_PRI_HAZARD), { kind: MSG_CALL_FRUIT, a: 1, pri: NOTE_PRI_PLAIN }]);
  assert.equal(g.msg_kind, MSG_SIGN_SHELTER);
  assert.equal(once_has(g.once, once_met(TILE_SHELTER)), 1);
  assert.equal(g.held_n, 1);   // the plain note waits for the next press
  assert.equal(g.held_kind[0], MSG_CALL_FRUIT);
});

test('of two signs the louder shows, the other stays unspent', () => {
  const g = game_new();
  home(g);
  press_with(g, [sign(MSG_SIGN_FOG, SIGN_PRI_NOTICE), sign(MSG_SIGN_WARN, SIGN_PRI_HAZARD)]);
  assert.equal(g.msg_kind, MSG_SIGN_WARN);
  assert.equal(once_has(g.once, ONCE_FOG), 0);
});

test('warn, shelter and fog have a picture on their card (the muffled line the fog\u2019s), the fruit sign and a plain note none', () => {
  assert.equal(sign_piece(MSG_SIGN_WARN), HUD_SIGN_FIRST);
  assert.equal(sign_piece(MSG_SIGN_SHELTER), HUD_SIGN_FIRST + 1);
  assert.equal(sign_piece(MSG_SIGN_FOG), HUD_SIGN_FIRST + 2);
  assert.equal(sign_piece(MSG_SIGN_MUFFLED), HUD_SIGN_FIRST + 2);
  assert.equal(sign_piece(MSG_TOOK_FRUIT), -1);
  assert.equal(sign_piece(MSG_DUSK), -1);
});

test('the Tuikis\'s glow says its two lines once each, spends only its own flag and opens no Probe tile', () => {
  const g = game_new();
  home(g);
  const says = (kind) => MSG_COMPOSE[kind]({ pt_name: 'Tita' });
  assert.equal(says(MSG_SIGN_GLOW_FOG), "The tip of Tita's tail glows gold. Your Call reaches further in the fog.");
  assert.equal(says(MSG_SIGN_GLOW_DARK), "The tip of Tita's tail glows gold. You see further in the dark.");
  press_with(g, [sign(MSG_SIGN_GLOW_FOG, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_SIGN_GLOW_FOG);
  assert.equal([ONCE_GLOW_FOG, ONCE_GLOW_DARK].map((code) => once_has(g.once, code)).join(), '1,0');
  assert.equal(g.once.count, 1);
  press_with(g, [sign(MSG_SIGN_GLOW_FOG, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_NONE);
  press_with(g, [sign(MSG_SIGN_GLOW_DARK, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_SIGN_GLOW_DARK);
});

test('the Tuliko\'s ring line round her name, once, spends only its own flag', () => {
  const g = game_new();
  home(g);
  assert.equal(MSG_COMPOSE[MSG_SIGN_RING_MORE]({ pt_name: 'Tika' }), 'With Tika along, \u00b7 you can go one ring further.');
  press_with(g, [sign(MSG_SIGN_RING_MORE, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_SIGN_RING_MORE);
  assert.equal(once_has(g.once, ONCE_RING_MORE), 1);
  assert.equal(g.once.count, 1);
  press_with(g, [sign(MSG_SIGN_RING_MORE, SIGN_PRI_NOTICE)]);
  assert.equal(g.msg_kind, MSG_NONE);
});
