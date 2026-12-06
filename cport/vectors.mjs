// Makes cport/vectors.txt, the test vectors the C build is checked against, from the JS and only the JS:
//   C lines: every call the repo's own unit tests (src/rules/*.test.mjs, src/state/*.test.mjs) make to a translated function, recorded by cport/rec (arguments, records in, result, records out),
//            and, with --sweep, the calls of the sweeps in cport/sweep.mjs (the pure functions over inputs the unit tests never make).
//   K, T, S, A lines (a string table's entries are "x" and the hex of the text): every exported constant, table, string and string table of the translated modules as the JS has them.
// usage: node cport/vectors.mjs [--sweep]          (run cport/gen.mjs first: it writes the manifest the recorder reads)
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { snapshot } from './rec/snapshot.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../src');
const tmp = process.env.TMPDIR || '/tmp';
const hex = (s) => Buffer.from(s, 'utf8').toString('hex');

function test_files() {
  const out = [];
  for (const dir of ['rules', 'state']) for (const f of readdirSync(resolve(src, dir))) if (f.endsWith('.test.mjs')) out.push(resolve(src, dir, f));
  return out.sort();
}

// The constants of the modules as the JS has them; only those the C build holds (the manifest lists them).
async function constant_lines(manifest) {
  const out = [];
  for (const [key, m] of Object.entries(manifest.modules)) {
    const ns = await import(pathToFileURL(resolve(src, key + '.mjs')).href);
    for (const [name, v] of Object.entries(ns)) {
      if (!m.consts.includes(name)) continue;
      if (typeof v === 'number') out.push('K ' + key + ' ' + name + ' ' + v);
      else if (typeof v === 'string') out.push('S ' + key + ' ' + name + ' ' + hex(v));
      else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'number')) out.push('T ' + key + ' ' + name + ' ' + v.length + ' ' + v.join(' '));
      else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string')) out.push('A ' + key + ' ' + name + ' ' + v.length + ' ' + v.map((s) => 'x' + hex(s)).join(' '))   // an "x" in front: an empty string is no gap in the line;
    }
  }
  return out;
}

// A fresh record of each type whose factory takes nothing, as words: what a vector's record is written against (the C makes the same with its own factory).
async function fresh_records(manifest) {
  const snap = snapshot(manifest.records);
  const out = {};
  for (const [name, r] of Object.entries(manifest.records)) {
    if (!r.fresh || !r.from) continue;
    const ns = await import(pathToFileURL(resolve(src, r.from.key + '.mjs')).href);
    out[name] = Object.fromEntries(snap.words(ns[r.from.fn](), name, '', new Map()));
  }
  return out;
}

function record_calls(env) {
  const bad = [];
  for (const f of test_files()) {
    const r = spawnSync('node', ['--import', resolve(here, 'rec/register.mjs'), f], { env, encoding: 'utf8' });
    if (r.status !== 0) {
      const plain = spawnSync('node', [f], { encoding: 'utf8' });
      bad.push(f.replace(src + '/', '') + (plain.status === 0 ? ' FAILS ONLY WITH THE RECORDER' : ' (fails without it too)'));
    }
  }
  return bad;
}

const MOST_PER_FUNCTION = 30;

// A function's recorded calls, thinned to an even spread of MOST_PER_FUNCTION of them (the test files each give a few, so a function many tests call has far more than it needs).
function thin(calls) {
  const by = new Map();
  for (const l of calls) {
    const k = l.split(' | ')[0].split(' ').slice(1, 3).join(' ');
    by.set(k, [...(by.get(k) || []), l]);
  }
  return [...by.values()].flatMap((ls) => (ls.length <= MOST_PER_FUNCTION ? ls : ls.filter((_, i) => i % Math.ceil(ls.length / MOST_PER_FUNCTION) === 0)));
}

async function main() {
  const manifest_path = resolve(here, 'components/mb_game/test/manifest.json');
  const manifest = JSON.parse(readFileSync(manifest_path, 'utf8'));
  const fresh_path = resolve(tmp, 'cport-fresh.json');
  writeFileSync(fresh_path, JSON.stringify(await fresh_records(manifest)));
  const out_path = resolve(tmp, 'cport-calls.txt');
  if (existsSync(out_path)) rmSync(out_path);
  const env = { ...process.env, CPORT_MANIFEST: manifest_path, CPORT_FRESH: fresh_path, CPORT_OUT: out_path };
  const bad = record_calls(env);
  const calls = existsSync(out_path) ? readFileSync(out_path, 'utf8').split('\n').filter(Boolean) : [];
  const sweep = process.argv.includes('--sweep') ? await (await import('./sweep.mjs')).sweep_lines(manifest) : [];
  const lines = [...new Set([...thin(calls), ...sweep, ...(await constant_lines(manifest))])].sort();
  writeFileSync(resolve(here, 'vectors.txt'), lines.join('\n') + '\n');
  const by = {};
  for (const l of lines) by[l[0]] = (by[l[0]] || 0) + 1;
  console.log('vectors: ' + lines.length + ' lines ' + JSON.stringify(by) + '; of them from the sweep: ' + sweep.length + '; test files that failed: ' + (bad.length ? bad.join('; ') : 'none'));
}

main();
