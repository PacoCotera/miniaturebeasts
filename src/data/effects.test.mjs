// No rule calls a sound or an effect: a rule emits events and the table (data/effects.mjs) maps them. Run: node --test src/data/effects.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  EVENT_ROWS, EVENT_FLAGS, EVENT_SOUND, EVENT_AT, SND_PRINTS, SND_DOCK, SND_HATCH, SND_PROOF,
  SND_THEME_OUT, SND_THEME_HOME, SND_CALL, THEME_HOME_AT, SND_COUNT, SND_FIRST, SND_LEN, SND_ROWS,
  FXF_BURST, AT_TILE,
} from './effects.mjs';
import { EV_COUNT, EV_READ_PRINTS, EV_DOCKED } from './codes.mjs';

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

test('her prints read: the blip of blips.mjs :12 (600 Hz 50 ms, 450 Hz 70 ms) and a burst at the print tile', () => {
  assert.equal(EVENT_SOUND[EV_READ_PRINTS], SND_PRINTS);
  assert.equal(EVENT_FLAGS[EV_READ_PRINTS], FXF_BURST);
  assert.equal(EVENT_AT[EV_READ_PRINTS], AT_TILE);
  const first = SND_FIRST[SND_PRINTS];
  assert.deepEqual([SND_ROWS[first][1], SND_ROWS[first][4], SND_ROWS[first + 1][1], SND_ROWS[first + 1][4]], [600, 50, 450, 70]);
  assert.equal(SND_LEN[SND_PRINTS], 2);
});

test('docking has its sound; the hatch and the proof are asked by the Station page, so no event row has them', () => {
  assert.equal(EVENT_SOUND[EV_DOCKED], SND_DOCK);
  assert.deepEqual([SND_LEN[SND_DOCK], SND_LEN[SND_HATCH], SND_LEN[SND_PROOF]], [3, 8, 2]);
  assert.equal(SND_CALL + 1, SND_COUNT);
  assert.equal(SND_THEME_HOME + 1, SND_CALL);
  assert.equal(EVENT_SOUND.includes(SND_HATCH) || EVENT_SOUND.includes(SND_PROOF), false);
});

test('the tune: out and home are 13 notes each, home begins after the dock sound, and no event row plays either (the page asks)', () => {
  const dock = SND_ROWS.slice(SND_FIRST[SND_DOCK], SND_FIRST[SND_DOCK] + SND_LEN[SND_DOCK]);
  const dock_end = Math.max(...dock.map((row) => row[3] + row[4]));
  assert.deepEqual([SND_LEN[SND_THEME_OUT], SND_LEN[SND_THEME_HOME]], [13, 13]);
  assert.ok(THEME_HOME_AT >= dock_end);
  const home = SND_ROWS.slice(SND_FIRST[SND_THEME_HOME], SND_FIRST[SND_THEME_HOME] + 13);
  assert.equal(Math.min(...home.map((row) => row[3])), THEME_HOME_AT);
  assert.equal(EVENT_SOUND.includes(SND_THEME_OUT) || EVENT_SOUND.includes(SND_THEME_HOME), false);
});
