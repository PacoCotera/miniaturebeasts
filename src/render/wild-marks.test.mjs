// Unit tests of the marks beside a wild one (render/wild-marks.mjs): the lines trailing a creature that flees and the glint over a Tuikis
// that glows. Run: node --test src/render/wild-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wild_marks_draw } from './wild-marks.mjs';
import { port_of } from './blit.mjs';
import { game_new } from '../state/game.mjs';
import { game_cr_clear, game_cr_add } from '../state/creature.mjs';
import { game_cr_state, game_cr_face } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { ST_FLEE, ST_GLOW, ST_IDLE } from '../data/creatures.mjs';
import { SP_LOIKA, SP_TUIKIS } from '../data/species.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { FX_NOTHING } from '../data/effects.mjs';

const X = 100;
const Y = 100;

function marks(sp, st, face) {
  const g = game_new();
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 1, x: 4, y: 4, sp }));
  game_cr_state(g, i, st, 0);
  game_cr_face(g, i, face);
  const pixels = new Uint8Array(VIEW_W * VIEW_H);
  const glint = { width: 2, height: 1, pixels: Uint16Array.from([43, FX_NOTHING]) };
  wild_marks_draw(port_of(pixels, { x: 0, y: 0 }), { game: g, glint }, i, X, Y);
  return pixels;
}
const lit = (pixels) => Array.from(pixels.keys())
  .filter((at) => pixels[at] !== 0).map((at) => [at % VIEW_W, Math.floor(at / VIEW_W), pixels[at]]);

test('a creature that flees trails three 6 px lines of bone on the side she runs from', () => {
  const right = lit(marks(SP_LOIKA, ST_FLEE, 1));
  assert.equal(right.length, 18);
  assert.deepEqual(right[0], [X - 4, Y + 14, 7]);
  assert.deepEqual(right[17], [X + 1, Y + 22, 7]);
  const left = lit(marks(SP_LOIKA, ST_FLEE, -1));
  assert.deepEqual(left[0], [X + 30, Y + 14, 7]);
});

test('a Tuikis that glows has the glint 20 px right and 2 down; a glowing Loika and an idle Tuikis have none', () => {
  assert.deepEqual(lit(marks(SP_TUIKIS, ST_GLOW, 1)), [[X + 20, Y + 2, 43]]);
  assert.deepEqual(lit(marks(SP_LOIKA, ST_GLOW, 1)), []);
  assert.deepEqual(lit(marks(SP_TUIKIS, ST_IDLE, 1)), []);
});
