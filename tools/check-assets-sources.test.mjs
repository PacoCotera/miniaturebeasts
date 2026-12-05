import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sources_check, readers_check, ORIGIN_SKIPPED } from './check-assets-sources.mjs';

const BYTES = Buffer.from('the picture');
const SHA = createHash('sha256').update(BYTES).digest('hex');
const ROW = {
  name: 'walk/pawn_step_down_0', file: 'pawn_step_down_0.png', sha256: SHA, origin: 'game', path: 'art/pawn.png',
  made: 'painted', desk: 'art', sign: 'abc123', licence: 'ours',
};
const ORIGINS = { game: { repository: 'miniaturebeasts', commit: '', signed_list: 'art/signed.json' } };
const CHECK_ASSETS = join(fileURLToPath(import.meta.url), '..', 'check-assets.mjs');
const NOWHERE = join(tmpdir(), 'no-such-origin-here');

// A temp tree: assets/origins.json, assets/walk/ holding `files` ({ name: bytes }), and the packs list the checker is given.
function tree_with(rows, files = { 'pawn_step_down_0.png': BYTES }, origins = ORIGINS) {
  const root = mkdtempSync(join(tmpdir(), 'check-sources-'));
  mkdirSync(join(root, 'assets', 'walk'), { recursive: true });
  writeFileSync(join(root, 'assets', 'origins.json'), JSON.stringify(origins));
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(root, 'assets', 'walk', name), bytes);
  return { root, packs: [{ pack: 'walk', sources: rows }] };
}

function check(rows, files, floor = {}, dirs = {}) {
  const { root, packs } = tree_with(rows, files);
  const result = sources_check(root, packs, floor, dirs);
  rmSync(root, { recursive: true });
  return result;
}

test('the green control: a row whose file has its hash, a licence and no gap', () => {
  const result = check([ROW]);
  assert.deepEqual(result.failures, []);
  assert.equal(result.files, 1);
});

test('a changed byte in a source fails and names the file', () => {
  const { failures } = check([ROW], { 'pawn_step_down_0.png': Buffer.from('the pictura') });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /walk: source "walk\/pawn_step_down_0" file pawn_step_down_0\.png is not the bytes of its sha256/);
});

test('a file in assets/<pack>/ with no row fails, and so does a row with no file', () => {
  const extra = check([ROW], { 'pawn_step_down_0.png': BYTES, 'stray.png': BYTES }).failures;
  assert.equal(extra.length, 1);
  assert.match(extra[0], /assets\/walk\/stray\.png has no row/);
  assert.match(check([ROW], {}).failures[0], /pawn_step_down_0\.png is not in assets\/walk\//);
});

test('a row with no licence fails, and so does an empty field or an origin that is no key', () => {
  const { licence: _drop, ...bare } = ROW;
  assert.match(check([bare]).failures[0], /has no licence: every field is text and none is empty/);
  assert.match(check([{ ...ROW, licence: '' }]).failures[0], /has no licence/);
  assert.match(check([{ ...ROW, origin: 'nowhere' }]).failures[0], /origin "nowhere" is not a key of assets\/origins\.json/);
});

test('a row cut from a still has no path; any other row without one fails', () => {
  const { path: _drop, ...bare } = ROW;
  const cut = { ...bare, made: 'cut from a still', sign: 'pending' };
  assert.deepEqual(check([cut], undefined, { sources_without_record: [ROW.name] }).failures, []);
  assert.match(check([{ ...bare, sign: 'pending' }], undefined, { sources_without_record: [ROW.name] }).failures[0], /has no path/);
});

test('a sign still pending is a gap: on the floor list by name, and off it when signed', () => {
  const pending = { ...ROW, sign: 'pending' };
  assert.match(check([pending]).failures[0], /is not on sources_without_record/);
  assert.deepEqual(check([pending], undefined, { sources_without_record: [ROW.name] }).failures, []);
  assert.deepEqual(check([ROW], undefined, { sources_without_record: [ROW.name] }).drop.sources_without_record, [ROW.name]);
});

test('a row with no sign or a value not recorded is on the floor list by name, and only then', () => {
  const gap = { ...ROW, made: 'not recorded' };
  const why = /source "walk\/pawn_step_down_0" has no sign or a value not recorded and is not on sources_without_record/;
  assert.match(check([gap]).failures[0], why);
  const floor = { sources_without_record: [ROW.name] };
  const listed = check([gap], undefined, floor);
  assert.deepEqual(listed.failures, []);
  assert.deepEqual(listed.drop.sources_without_record, []);
  assert.deepEqual(check([ROW], undefined, floor).drop.sources_without_record, [ROW.name]);
  assert.equal(check([{ ...ROW, sign: 'none' }]).failures.length, 1);
});

test('the origin half, with the origin not here, is skipped and never fails', () => {
  const result = check([ROW], undefined, {}, { game: NOWHERE });
  assert.deepEqual(result.failures, []);
  assert.equal(result.origin.skipped, true);
  assert.equal(result.origin.checked, 0);
});

// A temp repository holding art/pawn.png and a signed list, as the origin; its first commit is the pin.
function origin_with(signed_rows, bytes) {
  const dir = mkdtempSync(join(tmpdir(), 'check-origin-'));
  // Run from a git hook (the push's check-all) GIT_DIR names the real repository: the temp one gets a clean environment.
  const names = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const outside = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const run = (...args) => execFileSync('git', ['-C', dir, ...args], { env: { ...outside, ...names }, encoding: 'utf8' });
  run('init', '-q');
  mkdirSync(join(dir, 'art'));
  writeFileSync(join(dir, 'art', 'pawn.png'), bytes);
  writeFileSync(join(dir, 'art', 'signed.json'), JSON.stringify({ signed: signed_rows }));
  run('add', 'art');
  run('commit', '-q', '-m', 'pin');
  return { dir, commit: run('rev-parse', 'HEAD').trim() };
}

function origin_check(origin_bytes, signed_rows, row, floor = {}) {
  const origin = origin_with(signed_rows, origin_bytes);
  const { root, packs } = tree_with([row], undefined, { game: { ...ORIGINS.game, commit: origin.commit } });
  const result = sources_check(root, packs, floor, { game: origin.dir });
  rmSync(root, { recursive: true });
  rmSync(origin.dir, { recursive: true });
  return result;
}

test('the origin half where the origin is: green, a differing object, a wrong sign, a hash the list lacks', () => {
  const listed = [{ id: 'abc123', sha256: SHA, path: 'art/pawn.png' }];
  const green = origin_check(BYTES, listed, ROW);
  assert.deepEqual(green.failures, []);
  assert.equal(green.origin.checked, 1);
  assert.match(origin_check(Buffer.from('another'), listed, ROW).failures[0], /differs from the origin's object at art\/pawn\.png/);
  const wrong = origin_check(BYTES, listed, { ...ROW, sign: 'zzz999' }).failures[0];
  assert.match(wrong, /sign zzz999 is not the list's: its hash is signed as abc123/);
  assert.match(origin_check(BYTES, [], ROW).failures[0], /is not on the signed list at the pin, nor on sources_signed_after_pin/);
  const after_pin = { sources_signed_after_pin: [ROW.name] };
  assert.deepEqual(origin_check(BYTES, [], ROW, after_pin).failures, []);
  assert.deepEqual(origin_check(BYTES, listed, ROW, after_pin).drop.sources_signed_after_pin, [ROW.name]);
});

test('a file made from one object of the origin: the object is held to path_sha256, the file to sha256, and the signed list is not asked', () => {
  const binary = Buffer.from('the binary the file was made from');
  const row = { ...ROW, path_sha256: createHash('sha256').update(binary).digest('hex'), sign: 'pending' };
  const floor = { sources_without_record: [ROW.name] };
  const green = origin_check(binary, [], row, floor);
  assert.deepEqual(green.failures, []);
  assert.equal(green.origin.checked, 1);
  assert.match(origin_check(BYTES, [], row, floor).failures[0], /differs from the origin's object at art\/pawn\.png/);
});

test('path_sha256 must be a sha256', () => {
  const failures = check([{ ...ROW, path_sha256: 'abc' }]).failures;
  assert.match(failures[0], /path_sha256 is not a sha256/);
});

test('the command prints the SKIPPED line, and stays green, when MB_ORIGIN_GAME does not exist', () => {
  const env = { ...process.env, MB_ORIGIN_GAME: NOWHERE };
  const out = execFileSync('node', [CHECK_ASSETS], { env, encoding: 'utf8' });
  assert.ok(out.includes(ORIGIN_SKIPPED), out);
});

// A temp tree with bake scripts: { 'tools/bake-x.mjs': text }.
function scripts_root(scripts) {
  const root = mkdtempSync(join(tmpdir(), 'check-readers-'));
  for (const [path, text] of Object.entries(scripts)) {
    mkdirSync(join(root, path.split('/')[0]), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test('row 25: the green control, then a new script that opens a picture', () => {
  const root = scripts_root({
    'tools/bake-old.mjs': "readFileSync('a.png')", 'tools/bake-plain.mjs': 'writeFileSync(out, text)', 'parity/other.mjs': "'b.png'",
  });
  const floor = { bake_scripts_that_open_a_picture: ['tools/bake-old.mjs'] };
  const green = readers_check(root, floor);
  assert.deepEqual(green.failures, []);
  assert.equal(green.count, 1);
  writeFileSync(join(root, 'parity', 'bake-new.py'), 'Image.open(path)');
  const red = readers_check(root, floor);
  rmSync(root, { recursive: true });
  assert.equal(red.failures.length, 1);
  assert.match(red.failures[0], /^parity\/bake-new\.py opens a picture and is not on bake_scripts_that_open_a_picture/);
});

test('row 25: a script on the list that opens no picture now can leave it', () => {
  const root = scripts_root({ 'tools/bake-old.mjs': 'nothing' });
  const result = readers_check(root, { bake_scripts_that_open_a_picture: ['tools/bake-old.mjs'] });
  rmSync(root, { recursive: true });
  assert.deepEqual(result.failures, []);
  assert.deepEqual(result.drop.bake_scripts_that_open_a_picture, ['tools/bake-old.mjs']);
});
