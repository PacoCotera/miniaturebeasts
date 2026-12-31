// Unit tests of the marks beside a wild one (render/wild-marks.mjs): the lines trailing a creature that flees, the glint over a Tuikis
// that glows, and her bubble, pips and drop. Run: node --test src/render/wild-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wild_marks_draw, past_night_sight, sign_tile_hidden } from './wild-marks.mjs';
import { port_of } from './blit.mjs';
import { game_new, game_here, game_set_carry, game_set_phase, game_set_pos, game_set_cell } from '../state/game.mjs';
import { game_set_partner } from '../state/partner.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { dock_known_add, dock_mibi_add } from '../state/dock.mjs';
import { game_cr_clear, game_cr_add } from '../state/creature.mjs';
import { game_cr_state, game_cr_face, game_cr_calm, game_cr_wet } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { ST_FLEE, ST_GLOW, ST_IDLE, ST_ALERT, ST_APPROACH, ST_SEEK, ST_EAT, ST_SHAKE, ST_FULL, ST_CURL } from '../data/creatures.mjs';
import { SP_LOIKA, SP_TUIKIS, SP_UNTUVA, SP_AZKON } from '../data/species.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { FX_NOTHING, BUBBLE_N } from '../data/effects.mjs';

const X = 100;
const Y = 100;
const BUBBLE_AT = [X + 11, Y - 9];
const FRUIT_AT = [X + 26, Y + 22];   // the Untuva's mouth point: the fruit bubble sits there, not over her
const SP_EATER = 2;   // a kind that takes the fruit

// One pixel pictures: bubble k is the number 10 + k, the drop 20, the lit pip 30, the unlit pip 31.
const one = (colour) => ({ width: 1, height: 1, pixels: Uint16Array.from([colour]) });
const MARKS = {
  bubble: Array.from({ length: BUBBLE_N }, (_, k) => one(10 + k)), drop: one(20), pip_on: one(30), pip_off: one(31),
};

const plain = () => {};
function draw(sp, st, face, edit, marks, sunk = 0, prep = plain) {   // sunk: px her picture is drawn lower in grass
  const g = game_new();
  prep(g);
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 1, x: 4, y: 4, sp }));
  game_cr_state(g, i, st, 0);
  game_cr_face(g, i, face);
  edit(g, i);
  const pixels = new Uint8Array(VIEW_W * VIEW_H);
  const glint = { width: 2, height: 1, pixels: Uint16Array.from([43, FX_NOTHING]) };
  wild_marks_draw(port_of(pixels, { x: 0, y: 0 }), { game: g, glint, marks, sunk, light: { night_cross: 0 } }, i, X, Y + sunk);
  return Array.from(pixels.keys()).filter((at) => pixels[at] !== 0).map((at) => [at % VIEW_W, Math.floor(at / VIEW_W), pixels[at]]);
}
const marks = (sp, st, face) => draw(sp, st, face, plain, null);
const bubbles = (sp, st, edit, sunk) => draw(sp, st, 1, edit, MARKS, sunk);

test('a creature that flees trails three 6 px lines of bone on the side she runs from', () => {
  const right = marks(SP_LOIKA, ST_FLEE, 1);
  assert.equal(right.length, 18);
  assert.deepEqual(right[0], [X - 4, Y + 14, 7]);
  assert.deepEqual(right[17], [X + 1, Y + 22, 7]);
  assert.deepEqual(marks(SP_LOIKA, ST_FLEE, -1)[0], [X + 30, Y + 14, 7]);
});

test('a Tuikis that glows has the glint 20 px right and 2 down; a glowing Loika and an idle Tuikis have none', () => {
  assert.deepEqual(marks(SP_TUIKIS, ST_GLOW, 1), [[X + 20, Y + 2, 43]]);
  assert.deepEqual(marks(SP_LOIKA, ST_GLOW, 1), []);
  assert.deepEqual(marks(SP_TUIKIS, ST_IDLE, 1), []);
});

test('startled and curious wear their bubble 11 px right and 9 above her picture; going for fruit wears it at her mouth', () => {
  assert.deepEqual(bubbles(SP_LOIKA, ST_ALERT, plain), [[...BUBBLE_AT, 10]]);
  assert.deepEqual(bubbles(SP_LOIKA, ST_APPROACH, plain), [[...BUBBLE_AT, 14]]);
  assert.deepEqual(bubbles(SP_EATER, ST_SEEK, plain), [[...FRUIT_AT, 13]]);
  assert.deepEqual(bubbles(SP_LOIKA, ST_IDLE, plain), []);
  assert.deepEqual(bubbles(SP_TUIKIS, ST_SEEK, plain), []);   // a Tuikis going to the dew takes no fruit and wears no bubble
});

test('facing left the fruit bubble sits at the mirrored mouth point', () => {
  assert.deepEqual(draw(SP_EATER, ST_SEEK, -1, plain, MARKS), [[X + 31 - 26, Y + 22, 13]]);
});

test('a known kind that takes fruit wears the fruit bubble while he carries one, unless it eats', () => {
  const carry = (g) => { game_set_carry(g, 1); dock_known_add(g.dock, SP_EATER); };
  assert.deepEqual(bubbles(SP_EATER, ST_IDLE, carry), [[...FRUIT_AT, 13]]);
  assert.deepEqual(bubbles(SP_EATER, ST_EAT, carry), []);
  assert.deepEqual(bubbles(SP_EATER, ST_IDLE, (g) => game_set_carry(g, 1)), []);
});

test('a settling Tuikis wears the settle bubble and lights a pip for each two quiet actions, four at most', () => {
  const calm = (n) => (g, i) => game_cr_calm(g, i, n);
  const pips = (n) => bubbles(SP_TUIKIS, ST_IDLE, calm(n)).filter(([, y]) => y === Y + 30).map(([x, , c]) => [x - X, c]);
  assert.deepEqual(bubbles(SP_TUIKIS, ST_IDLE, calm(1)).filter(([, y]) => y === BUBBLE_AT[1]), [[...BUBBLE_AT, 11]]);
  assert.deepEqual(pips(1), [[2, 31], [9, 31], [16, 31], [23, 31]]);
  assert.deepEqual(pips(5), [[2, 30], [9, 30], [16, 31], [23, 31]]);
  assert.deepEqual(pips(12), [[2, 30], [9, 30], [16, 30], [23, 30]]);
  assert.deepEqual(bubbles(SP_TUIKIS, ST_GLOW, calm(5)).filter(([, y]) => y !== Y + 2), []);
  assert.deepEqual(bubbles(SP_LOIKA, ST_IDLE, calm(5)), []);
});

test('a wet one carries the drop 25 px right and 6 down unless she is shaking it off', () => {
  const wet = (g, i) => game_cr_wet(g, i, 1);
  assert.deepEqual(bubbles(SP_LOIKA, ST_IDLE, wet), [[X + 25, Y + 6, 20]]);
  assert.deepEqual(bubbles(SP_LOIKA, ST_SHAKE, wet), []);
});

test('the drop stands on her head: mirrored facing left, 9 lower on a curled Tuikis only', () => {
  const wet = (g, i) => game_cr_wet(g, i, 1);
  assert.deepEqual(bubbles(SP_LOIKA, ST_IDLE, wet), [[X + 25, Y + 6, 20]]);
  assert.deepEqual(draw(SP_LOIKA, ST_IDLE, -1, wet, MARKS).filter(([, , c]) => c === 20), [[X + 6, Y + 6, 20]]);
  assert.deepEqual(bubbles(SP_TUIKIS, ST_CURL, wet), [[X + 25, Y + 15, 20]]);
  assert.deepEqual(bubbles(SP_LOIKA, ST_CURL, wet), [[X + 25, Y + 6, 20]]);
});

test('with no marks loaded no bubble is drawn', () => {
  assert.deepEqual(draw(SP_LOIKA, ST_ALERT, 1, plain, null), []);
});

test('asleep in the open wears the sleep bubble; alert, curious, fruit keep theirs; curled and awake wears none', () => {
  assert.deepEqual(bubbles(SP_UNTUVA, ST_FULL, plain), [[...BUBBLE_AT, 15]]);
  assert.deepEqual(bubbles(SP_UNTUVA, ST_ALERT, plain), [[...BUBBLE_AT, 10]]);
  assert.deepEqual(bubbles(SP_UNTUVA, ST_APPROACH, plain), [[...BUBBLE_AT, 14]]);
  assert.deepEqual(bubbles(SP_EATER, ST_SEEK, plain), [[...FRUIT_AT, 13]]);
  assert.deepEqual(bubbles(SP_TUIKIS, ST_CURL, plain), []);   // tucked in, not asleep
  assert.deepEqual(bubbles(SP_AZKON, ST_CURL, plain), []);
  assert.deepEqual(bubbles(SP_UNTUVA, ST_IDLE, plain), []);
});

test('a creature drawn sunk in grass has her four pips at her tile\'s foot, as for one not sunk, and her bubble over her picture', () => {
  const calm = (g, i) => game_cr_calm(g, i, 12);
  const sunk = bubbles(SP_TUIKIS, ST_IDLE, calm, 12), level = bubbles(SP_TUIKIS, ST_IDLE, calm, 0);
  const pips = (all) => all.filter(([, , c]) => c >= 30).map(([x, y, c]) => [x, y, c]);
  assert.deepEqual(pips(sunk), pips(level));
  assert.equal(pips(sunk).length, 4);
  assert.equal(sunk.filter(([, , c]) => c < 30)[0][1], level.filter(([, , c]) => c < 30)[0][1] + 12);
});

test('under the Loika\'s calm a wild one within 4 tiles wears the "~", after any other bubble', () => {
  const prep = (g) => {
    dock_mibi_add(g.dock, 1, SP_LOIKA, 0);
    game_set_partner(g, 0);
    game_set_cell(g, 40, 40);
    game_set_phase(g, PHASE_PLACE);
    game_set_pos(g, 6, 4);   // the creature stands at (4, 4)
  };
  const calm = (st, edit = plain) => draw(SP_UNTUVA, st, 1, edit, MARKS, 0, prep);
  assert.deepEqual(calm(ST_IDLE), [[...BUBBLE_AT, 12]]);
  assert.deepEqual(calm(ST_IDLE, (g) => game_set_pos(g, 9, 4)), [], 'five tiles off');
  assert.deepEqual(calm(ST_ALERT), [[...BUBBLE_AT, 10]], 'the "!" comes before it');
  assert.deepEqual(bubbles(SP_UNTUVA, ST_IDLE, plain), [], 'no partner');
});

test('in a herd the four squares stand under the one whose name shows, else the nearest settling one; a gazing Wickle wears neither', () => {
  const g = game_new();
  game_cr_clear(g);
  const near = game_cr_add(g, cr_spec({ id: 1, x: 3, y: 3, sp: SP_TUIKIS }));
  const far = game_cr_add(g, cr_spec({ id: 2, x: 5, y: 9, sp: SP_TUIKIS }));
  for (const k of [near, far]) { game_cr_state(g, k, ST_IDLE, 0); game_cr_calm(g, k, 12); }
  const pips_of = (tag, k) => {
    const pixels = new Uint8Array(VIEW_W * VIEW_H);
    const sc = { game: g, glint: null, light: { night_cross: 0 }, marks: MARKS, sunk: 0, st: { tag } };
    wild_marks_draw(port_of(pixels, { x: 0, y: 0 }), sc, k, X, Y);
    return pixels.filter((c) => c >= 30).length;
  };
  assert.deepEqual([pips_of(2, near), pips_of(2, far)], [0, 4]);   // the name shows on the far one
  assert.deepEqual([pips_of(-1, near), pips_of(-1, far)], [4, 0]);   // no name shows: the nearest
  const pl = game_here(g);
  pl.cr_x[near] = 9; pl.cr_x[far] = 6; g.x = 12;   // the nearest stands beside the picture: the nearest he sees
  assert.deepEqual([pips_of(-1, near), pips_of(-1, far)], [0, 4]);
  pl.cr_hab[far] = 1;   // the named one plays a habit: nobody wears them
  assert.deepEqual([pips_of(2, near), pips_of(2, far)], [0, 0]);
});

test('while the night is most of a change, one past the night\'s sight has no corner marks or name tag; one inside it keeps both', () => {
  const g = game_new();
  game_cr_clear(g);
  game_set_pos(g, 3, 3);
  const near = game_cr_add(g, cr_spec({ id: 1, x: 4, y: 3, sp: SP_LOIKA }));
  const far = game_cr_add(g, cr_spec({ id: 2, x: 12, y: 3, sp: SP_LOIKA }));
  const pl = game_here(g);
  const sc = (cross) => ({ game: g, light: { night_cross: cross }, wl: { night_d2: 12 } });
  const hidden = (cross) => [sign_tile_hidden(sc(cross), 4, 3), sign_tile_hidden(sc(cross), 12, 3)];
  assert.deepEqual(hidden(0), [false, false], 'the night is not most of the frame: her corner marks stand');
  assert.deepEqual(hidden(1), [false, true], 'the night is most of the frame: the far one loses hers, the near one keeps hers');
  const tagged = (cross) => [near, far].map((k) => past_night_sight(sc(cross), pl, k, cross));   // render/tag.mjs asks the same
  assert.deepEqual([tagged(0), tagged(1)], [[false, false], [false, true]]);
});
