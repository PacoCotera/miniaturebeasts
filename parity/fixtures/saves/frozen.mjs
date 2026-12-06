// One frozen save read the way the game reads a save, and the record the state of state.mjs makes directly in the format in force.
import fs from 'node:fs';
import { save_new } from '../../../src/store/save/record.mjs';
import { codec_read } from '../../../src/store/save/codec.mjs';
import { SAVE_FORMAT, SAVE_FORMAT_MIN } from '../../../src/data/save-limits.mjs';
import { state_apply } from './state.mjs';

export const FROZEN_FORMATS = Array.from({ length: SAVE_FORMAT - SAVE_FORMAT_MIN }, (_, i) => SAVE_FORMAT_MIN + i);

// Every format from the oldest read up to the one before the format in force has one record; the format in force is written by the code itself.
export function frozen_read(format) {
  const bytes = fs.readFileSync(new URL(`${format}.bin`, import.meta.url), 'utf8');
  const expected = save_new();
  state_apply(expected, format, false);
  expected.format = SAVE_FORMAT;
  return { read: codec_read(bytes), expected };
}

// The names of the fields that differ between the record read and the direct build (empty: they are equal).
export function frozen_diff(format) {
  const { read, expected } = frozen_read(format);
  if (read.record === null) return [`refused, code ${read.err}`];
  return Object.keys(expected).filter((key) => {
    const got = read.record[key];
    const want = expected[key];
    if (typeof want === 'number' || typeof want === 'string') return got !== want;
    return got.length !== want.length || got.some((value, at) => value !== want[at]);
  });
}
