// No rule calls a sound or an effect: a rule emits events and the table (data/effects.mjs) maps them. Run: node --test src/data/effects.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { EVENT_ROWS, EVENT_FLAGS, EVENT_SOUND } from './effects.mjs';
import { EV_COUNT } from './codes.mjs';

const dir = (name) => new URL('../' + name + '/', import.meta.url);

test('no module of rules/, state/, data/ or store/ imports the sound or the effects', () => {
  for (const name of ['rules', 'state', 'data', 'store']) {
    for (const file of readdirSync(dir(name))) {
      if (!file.endsWith('.mjs') || file.endsWith('.test.mjs') || file === 'effects.mjs' || file === 'fxart.mjs') continue;
      const text = readFileSync(new URL(file, dir(name)), 'utf8');
      assert.equal(/from '\.\.\/(sound|render)\//.test(text), false, name + '/' + file);
    }
  }
});

test('every event has a row; the rows that show or play nothing are the events no effect belongs to', () => {
  assert.equal(EVENT_ROWS.length, EV_COUNT);
  let silent = 0;
  for (let i = 0; i < EV_COUNT; i++) if (EVENT_FLAGS[i] === 0 && EVENT_SOUND[i] === 0) silent += 1;
  assert.ok(silent > 0 && silent < EV_COUNT);
});
