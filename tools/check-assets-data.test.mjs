// Row 27 (tools/check-assets-data.mjs): the rows of assets/data.json against the files, the floor's lists and the checks that exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { data_check, data_files, write_hashes, DATA_FILE } from './check-assets-data.mjs';

const NO_GAME = '/nonexistent';
const ORIGINS = { game: { commit: 'f901589fbd52b3c181288b4ac6e1eef909d53dc7' } };

// A root with one file of each kind and the rows that name them, hashes written by the tool's own command.
function root_with(rows_of) {
  const root = mkdtempSync(join(tmpdir(), 'check-data-'));
  for (const folder of ['src/data', 'spike/src', 'assets']) mkdirSync(join(root, folder), { recursive: true });
  writeFileSync(join(root, 'src/data/effects.mjs'), 'export const SND_HZ = [500];\n');
  writeFileSync(join(root, 'src/data/a-words.mjs'), 'export const A = "a";\n');
  writeFileSync(join(root, 'spike/src/ref_font.c'), '/* font */\n');
  writeFileSync(join(root, 'src/data/ref-type.mjs'), 'export const TYPE_CODES = [32];\n');
  writeFileSync(join(root, 'assets/origins.json'), JSON.stringify(ORIGINS));
  const base = { sha256: 'x', origin: 'ours', given_by: 'a brief', made: 'typed', check: 'parity/check-sound.mjs' };
  const rows = rows_of([
    { ...base, name: 'sound/table', file: 'src/data/effects.mjs' },
    { ...base, name: 'words/a-words', file: 'src/data/a-words.mjs', check: 'none' },
    { ...base, name: 'type/ref_font', file: 'spike/src/ref_font.c', licence: 'ours' },
    { ...base, name: 'type/ref-type', file: 'src/data/ref-type.mjs', licence: 'ours' },
  ]);
  writeFileSync(join(root, DATA_FILE), JSON.stringify({ format: 1, rows }));
  write_hashes(root);
  return root;
}

const FLOOR = { data_check_none: ['words/a-words'] };
const failures_of = (root, floor = FLOOR) => data_check(root, floor, NO_GAME).failures;

test('the files row 27 finds are the sound table, the words files, the fonts and the type\'s widths', () => {
  const found = data_files(root_with((rows) => rows));
  assert.deepEqual(found.sound, ['src/data/effects.mjs']);
  assert.deepEqual(found.words, ['src/data/a-words.mjs']);
  assert.deepEqual(found.type, ['spike/src/ref_font.c', 'src/data/ref-type.mjs']);
});

test('every file with a row and its own hash is green', () => {
  assert.deepEqual(failures_of(root_with((rows) => rows)), []);
});

test('a words file with no row fails by its name', () => {
  const root = root_with((rows) => rows);
  writeFileSync(join(root, 'src/data/b-words.mjs'), 'export const B = "b";\n');
  assert.match(failures_of(root)[0], /src\/data\/b-words\.mjs has no row/);
});

test('a changed note (the file edited, its hash not) fails and names the command that mends it', () => {
  const root = root_with((rows) => rows);
  writeFileSync(join(root, 'src/data/effects.mjs'), 'export const SND_HZ = [501];\n');
  const failures = failures_of(root);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /sound\/table: src\/data\/effects\.mjs changed and its sha256 did not/);
  assert.match(failures[0], /node tools\/check-assets\.mjs --row 27 --write-hashes/);
  write_hashes(root);
  assert.deepEqual(failures_of(root), []);
});

test('a row whose file is gone fails', () => {
  const gone = { name: 'words/gone-words', file: 'src/data/gone-words.mjs', sha256: 'x', origin: 'ours', given_by: 'a brief' };
  const rows = root_with((all) => [...all, { ...gone, made: 'typed', check: 'parity/check-sound.mjs' }]);
  assert.match(failures_of(rows).join('\n'), /words\/gone-words: the file src\/data\/gone-words\.mjs is not there/);
});

test('a row that lacks a field, names an origin that is not one, or a check that does not exist fails', () => {
  const root = root_with((rows) => rows.map((row) => (row.name === 'words/a-words'
    ? { ...row, origin: 'elsewhere', check: 'parity/check-nothing.mjs', made: '' } : row)));
  const failures = failures_of(root).join('\n');
  assert.match(failures, /words\/a-words has no `made`/);
  assert.match(failures, /origin "elsewhere", not a key of assets\/origins\.json/);
  assert.match(failures, /check "parity\/check-nothing\.mjs"/);
});

test('origin ours needs its given_by, origin game its path, a font its licence', () => {
  const root = root_with((rows) => rows.map((row) => {
    if (row.name === 'sound/table') return { ...row, given_by: undefined };
    if (row.name === 'type/ref_font') return { ...row, licence: undefined };
    return row.name === 'words/a-words' ? { ...row, origin: 'game' } : row;
  }));
  const failures = failures_of(root).join('\n');
  assert.match(failures, /sound\/table has origin ours and no `given_by`/);
  assert.match(failures, /type\/ref_font has no `licence`/);
  assert.match(failures, /words\/a-words has origin game and no `path`/);
});

test('a row that lacks what a list counts fails unless it is on the list; a name that no longer lacks it is dropped', () => {
  const root = root_with((rows) => rows);
  assert.match(failures_of(root, {}).join('\n'), /words\/a-words lacks what data_check_none counts and is not on the list/);
  const better = root_with((rows) => rows.map((row) => (row.name === 'words/a-words' ? { ...row, check: 'parity/check-sound.mjs' } : row)));
  const result = data_check(better, FLOOR, NO_GAME);
  assert.deepEqual(result.failures, []);
  assert.deepEqual(result.drop.data_check_none, ['words/a-words']);
});

test('a licence or an origin of `not found` is a name on its list, never a pass', () => {
  const root = root_with((rows) => rows.map((row) => (row.name === 'type/ref_font' ? { ...row, licence: 'not found' } : row)));
  assert.match(failures_of(root).join('\n'), /type\/ref_font lacks what type_licence_not_found counts/);
  assert.deepEqual(failures_of(root, { ...FLOOR, type_licence_not_found: ['type/ref_font'] }), []);
});
