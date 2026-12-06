import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse_text } from './src-parse.mjs';
import { stale_letters, wrap_stumps, history_words } from './check-sizes-comments.mjs';

const stale = (src) => stale_letters(parse_text(src));
const stumps = (src) => wrap_stumps(parse_text(src));
const history = (src, key) => history_words(parse_text(src))[key];

test('a comment that names a letter the function above no longer binds is stale', () => {
  assert.deepEqual(stale('// the `e` milliseconds since the last frame\nfunction wait(elapsed) { return elapsed; }'), [1]);
  assert.deepEqual(stale('function wait(elapsed) {\n  // `e` is done\n  return elapsed;\n}'), [2]);
});

test('green control: the letter is bound as a parameter, a local, a loop name, or the function is not there', () => {
  assert.deepEqual(stale('// the `e` milliseconds\nfunction wait(e) { return e; }'), []);
  assert.deepEqual(stale('function wait(elapsed) {\n  // `c` counts\n  const c = elapsed;\n  return c;\n}'), []);
  assert.deepEqual(stale('function wait(list) {\n  // each `n`\n  for (const n of list) if (n) return n;\n}'), []);
  assert.deepEqual(stale('// the `e` milliseconds\nconst gap = 5;'), []);
  assert.deepEqual(stale('// a name `elapsed` and a letter without backticks: e\nfunction wait(elapsed) { return elapsed; }'), []);
});

test('a wrapped comment is read as one: the letter may be on any of its lines', () => {
  assert.deepEqual(stale('// the first line\n// of the `q` comment\nfunction wait(q) { return q; }'), []);
  assert.deepEqual(stale('// the first line\n// of the `q` comment\nfunction wait(elapsed) { return elapsed; }'), [1]);
});

test('a short own-line comment after a comment line with no end, before code, is a wrap stump', () => {
  assert.deepEqual(stumps('// the tile the pawn stands on, and the one\n// beside it.\nconst a = 1;'), [2]);
  assert.deepEqual(stumps('// text that runs on across the line and\n// ends here)\nconst a = 1;'), [2]);
});

test('green control: sentences that end, long second lines, and comments before a blank or a comment are not stumps', () => {
  assert.deepEqual(stumps('// A whole sentence.\n// Another short one\nconst a = 1;'), []);
  assert.deepEqual(stumps('// a header:\n// short\nconst a = 1;'), []);
  assert.deepEqual(stumps('// text that runs on across the line and\n// has more than five words in its tail here\nconst a = 1;'), []);
  assert.deepEqual(stumps('// text that runs on across the line and\n// short\n\nconst a = 1;'), []);
  assert.deepEqual(stumps('// text that runs on across the line and\nconst a = 1; // short'), []);
  assert.deepEqual(stumps('// first sentence ends here;\n// short tail\nconst a = 1;'), []);
});

test('history words count beside job, step, port, later, landed or queue', () => {
  assert.deepEqual(history('// Kept for the port to C.\nconst a = 1;', 'history_kept_for'), [1]);
  assert.deepEqual(history('// Not yet used: a later job fills it.\nconst a = 1;', 'history_not_yet'), [1]);
  assert.deepEqual(history('// Not yet used: a later job fills it.\nconst a = 1;', 'history_later_step'), [1]);
  assert.deepEqual(history('// See step 9a of the plan.\nconst a = 1;', 'history_step_tags'), [1]);
  assert.deepEqual(history('// Made by rewrite-assets-4 and kept.\nconst a = 1;', 'history_job_names'), []);
  assert.deepEqual(history('// Made by rewrite-assets-4, a job.\nconst a = 1;', 'history_job_names'), [1]);
});

test('green control: "not yet warm" and "kept for" about the game do not count', () => {
  assert.deepEqual(history('// The stone is not yet warm: it cools in the shade.\nconst a = 1;', 'history_not_yet'), []);
  assert.deepEqual(history('// A seed kept for the next night.\nconst a = 1;', 'history_kept_for'), []);
  assert.deepEqual(history('// The pawn steps on the tile.\nconst a = 1;', 'history_step_tags'), []);
});

test('the words may sit on different lines of one wrapped comment', () => {
  assert.deepEqual(history('// Not yet\n// wired: a later step does it.\nconst a = 1;', 'history_not_yet'), [1]);
});
