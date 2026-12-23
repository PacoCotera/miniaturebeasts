// Unit tests of the Tuikis's tail ember (render/ember.mjs): which of graded, half and full shows by the glow clock and the hour, the half
// table made from the game's own dusk and night tables, and which ember picture goes with which frame.
// Run: node --test src/render/ember.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ember_stage, ember_half_table, ember_picture, creature_lut, EMBER_NONE, EMBER_HALF, EMBER_FULL } from './ember.mjs';
import { glow_note, glow_of, alert_note, eat_note, EMBER_GLOWING, EMBER_SANK, EMBER_QUIET } from './wild-motion.mjs';
import { fx_new } from './fx.mjs';
import { creatureart_load } from '../store/creatureart.mjs';
import { walkart_load } from '../store/walkart.mjs';
import { WILD_EMBER_MS } from '../data/effects.mjs';
import { LEVEL_CLEAR, LEVEL_NIGHT } from '../data/day.mjs';
import { CREATURE_ROW_FIRST, creature_row_get, ST_ALERT } from '../data/creatures.mjs';
import { SP_TUIKIS, SP_AZKON, SP_RUPAR } from '../data/species.mjs';

const D = new URL('../../baked/', import.meta.url);
const walk = walkart_load(Uint8Array.from(readFileSync(new URL('pack/walk.pack', D))));
const made = creatureart_load(Uint8Array.from(readFileSync(new URL('pack/creature.pack', D))), walk.art.palette).art;
// the names the loader gives them on the game's art (main-load.mjs)
const art = {
  palette: walk.art.palette, creature_rows: made.rows, creature_frames: made.frames, creature_dusk: made.dusk, creature_night: made.night,
  creature_ember_idle: made.ember_idle, creature_ember_curl: made.ember_curl,
  creature_tuikis_curl: made.tuikis_curl, creature_tuikis_flee: made.tuikis_flee,
};
const FIRST = creature_row_get(made.rows, SP_TUIKIS, CREATURE_ROW_FIRST);
// her four ember pictures: idle 0, idle 1, curled 0, curled 1
const SET = [made.ember_idle[FIRST], made.ember_idle[FIRST + 1], made.ember_curl[0], made.ember_curl[1]];
const palette = walk.art.palette;
const DAY = null;   // the table she is drawn through by day
const colour = (n) => Array.from(palette.subarray(n * 3, n * 3 + 3));

const G = EMBER_GLOWING, S = EMBER_SANK, Q = EMBER_QUIET;

test('by day nothing of the ember shows, glowing or not', () => {
  assert.equal(ember_stage(DAY, G, 0, 5000, 1), EMBER_NONE);
  assert.equal(ember_stage(DAY, S, 4900, 5000, 1), EMBER_NONE);
});

test('at dusk and at night: half as it rises, full while she glows, half as it sinks, then graded', () => {
  for (const level of [art.creature_dusk, art.creature_night]) {
    assert.equal(ember_stage(level, Q, 0, 9000, 1), EMBER_NONE);
    assert.equal(ember_stage(level, G, 1000, 1000, 1), EMBER_HALF);
    assert.equal(ember_stage(level, G, 1000, 1000 + WILD_EMBER_MS - 1, 1), EMBER_HALF);
    assert.equal(ember_stage(level, G, 1000, 1000 + WILD_EMBER_MS, 1), EMBER_FULL);
    assert.equal(ember_stage(level, G, 1000, 99000, 1), EMBER_FULL);
    assert.equal(ember_stage(level, S, 2000, 2000 + WILD_EMBER_MS - 1, 1), EMBER_HALF);
    assert.equal(ember_stage(level, S, 2000, 2000 + WILD_EMBER_MS, 1), EMBER_NONE);
  }
});

test('with less motion there are no rise and sink steps: full while she glows, then the grade', () => {
  assert.equal(ember_stage(art.creature_night, G, 1000, 1000, 0), EMBER_FULL);
  assert.equal(ember_stage(art.creature_night, S, 2000, 2000, 0), EMBER_NONE);
});

test('the glow clock: a new glow rises (met glowing too); a stop sinks; one that stands not glowing shows none', () => {
  const fx = fx_new();
  const stage = (slot, now) => ember_stage(art.creature_night, glow_of(fx, slot), fx.wild_at[slot], now, 1);
  glow_note(fx, 1, false, 1000);
  assert.equal(stage(1, 1500), EMBER_NONE);
  glow_note(fx, 1, true, 2000);
  assert.equal(stage(1, 2100), EMBER_HALF);
  assert.equal(stage(1, 2000 + WILD_EMBER_MS), EMBER_FULL);
  glow_note(fx, 1, true, 4000);
  assert.equal(stage(1, 4100), EMBER_FULL);
  glow_note(fx, 1, false, 5000);
  assert.equal(stage(1, 5100), EMBER_HALF);
  assert.equal(stage(1, 5000 + WILD_EMBER_MS), EMBER_NONE);
  glow_note(fx, 0, true, 7000);
  assert.equal(stage(0, 7100), EMBER_HALF);
  assert.equal(stage(0, 7000 + WILD_EMBER_MS), EMBER_FULL);
});

test('the half step is not graded for her gold and shade, and not her day gold: only her dusk shade snaps back to its day colour', () => {
  const sets = [['dusk', art.creature_dusk], ['night', art.creature_night]];
  for (const picture of SET) {
    const numbers = [...new Set(Array.from(picture).filter((n) => n !== 0))];
    assert.equal(numbers.length, 2, 'her gold and her shade');
    for (const [name, graded] of sets) {
      const half = ember_half_table(palette, graded);
      for (const n of numbers) assert.notDeepEqual(colour(half[n]), colour(graded[n]), name + ' half is not graded (' + n + ')');
      const gold = colour(numbers[0]).join() === '255,212,65' ? numbers[0] : numbers[1];
      const shade = numbers[0] === gold ? numbers[1] : numbers[0];
      assert.notDeepEqual(colour(half[gold]), colour(gold), name + ' half gold is not full');
      if (name === 'night') assert.notDeepEqual(colour(half[shade]), colour(shade), 'night half shade is not full');
      else assert.deepEqual(colour(half[shade]), colour(shade), 'nothing in the palette is nearer her dusk shade midpoint');
    }
  }
});

test('the half table is the same table each time, and keeps clear clear', () => {
  assert.equal(ember_half_table(palette, art.creature_dusk), ember_half_table(palette, art.creature_dusk));
  assert.equal(ember_half_table(palette, art.creature_night)[0], 0);
});

test('the ember pictures hold only the bulb: 35 or 36 pixels, in the colours of her day gold and shade', () => {
  const counts = SET.map((picture) => Array.from(picture).filter((n) => n !== 0).length);
  assert.deepEqual(counts, [35, 35, 36, 36]);
  for (const picture of SET) {
    const hex = (n) => colour(n).map((c) => c.toString(16).padStart(2, '0')).join('');
    const rgb = new Set(Array.from(picture).filter((n) => n !== 0).map(hex));
    assert.deepEqual([...rgb].sort(), ['d89b14', 'ffd441']);
  }
});

test('each of her idle, curled and walk frames has the ember picture of the pose its bulb is in; her eat frames none', () => {
  const first = FIRST;
  const set = SET;
  const idle = [0, 1, 2, 3].map((k) => ember_picture(art, art.creature_frames[first + k]));
  assert.deepEqual(idle, [set[0], set[1], set[1], set[0]]);
  const curl = [0, 1, 2, 3].map((k) => ember_picture(art, art.creature_tuikis_curl[k]));
  assert.deepEqual(curl, [set[2], set[3], set[3], set[2]]);
  const walk = [4, 5, 6, 7, 8, 9].map((k) => ember_picture(art, art.creature_frames[first + k]));
  assert.deepEqual(walk, [set[0], set[1], set[0], set[0], set[1], set[0]]);
  for (let k = 10; k < 14; k++) assert.equal(ember_picture(art, art.creature_frames[first + k]), null);
  assert.equal(ember_picture(art, art.creature_tuikis_flee[0]), null);
});

// round 2: the sink plays once per glow. Her wild_at is taken by every later step, alert and meal, so the "she has stopped" bit is dropped
// when the sink is over and wherever another clock takes her clock.
function glowed(fx, slot) {   // she glows from 2000, stops at 4000 (standing at tile 5,5)
  fx.wild_from_x[slot] = fx.wild_to_x[slot] = 5; fx.wild_from_y[slot] = fx.wild_to_y[slot] = 5;
  glow_note(fx, slot, true, 2000);
  glow_note(fx, slot, false, 4000);
}
const shows = (fx, slot, now) => ember_stage(art.creature_night, glow_of(fx, slot), fx.wild_at[slot], now, 1);

test('after the sink she shows graded: a later step, alert or meal brings no half ember', () => {
  const fx = fx_new();
  glowed(fx, 0);
  assert.equal(shows(fx, 0, 4100), EMBER_HALF);
  glow_note(fx, 0, false, 4000 + WILD_EMBER_MS);   // the sink is over
  assert.equal(glow_of(fx, 0), EMBER_QUIET);
  fx.wild_at[0] = 30000;   // a step takes her clock
  glow_note(fx, 0, false, 30000);
  assert.equal(shows(fx, 0, 30100), EMBER_NONE);
  alert_note(fx, 0, ST_ALERT, 40000);
  assert.equal(shows(fx, 0, 40100), EMBER_NONE);
  eat_note(fx, 0, true, 50000, 0);
  assert.equal(shows(fx, 0, 50100), EMBER_NONE);
});

test('a step, an alert or a meal DURING the sink ends it', () => {
  for (const take of ['step', 'alert', 'eat']) {
    const fx = fx_new();
    glowed(fx, 0);
    assert.equal(shows(fx, 0, 4100), EMBER_HALF);
    if (take === 'step') { fx.wild_from_x[0] = 4; fx.wild_to_x[0] = 5; fx.wild_at[0] = 4200; glow_note(fx, 0, false, 4200); }
    if (take === 'alert') alert_note(fx, 0, ST_ALERT, 4200);
    if (take === 'eat') eat_note(fx, 0, true, 4200, 0);
    assert.equal(shows(fx, 0, 4300), EMBER_NONE, take);
  }
});

test('a new glow rises again, and one that stops as she steps off does not sink', () => {
  const fx = fx_new();
  glowed(fx, 0);
  glow_note(fx, 0, false, 9000);
  glow_note(fx, 0, true, 12000);
  assert.equal(shows(fx, 0, 12100), EMBER_HALF);
  assert.equal(shows(fx, 0, 12000 + WILD_EMBER_MS), EMBER_FULL);
  fx.wild_from_x[0] = 4; fx.wild_at[0] = 15000;   // she steps off while glowing, and the glow ends
  glow_note(fx, 0, false, 15000);
  assert.equal(shows(fx, 0, 15100), EMBER_NONE);
});

test('at night an Azkon and a Rupar have a table of their own; the Tuikis and day keep the shared one', () => {
  const night = { level: LEVEL_NIGHT };
  const azkon = creature_lut(art, night, SP_AZKON);
  assert.deepEqual([azkon[5], azkon[4], azkon[6], azkon[38], azkon[41]], [149, 158, 97, 166, 56]);
  assert.equal(creature_lut(art, night, SP_RUPAR)[38], 166);
  assert.equal(creature_lut(art, night, SP_RUPAR)[5], art.creature_night[5]);
  assert.equal(creature_lut(art, night, SP_TUIKIS), art.creature_night);
  assert.equal(creature_lut(art, night, SP_AZKON), azkon);   // made once
  assert.equal(creature_lut(art, { level: LEVEL_CLEAR }, SP_AZKON), null);
});
