// Makes cport/vectors.txt, the test vectors the C build is checked against, from the JS and only the JS:
//   C lines: every call the repo's own unit tests (src/rules/*.test.mjs, src/state/*.test.mjs) make to a translated function, recorded by cport/rec (arguments, records in, result, records out).
//   K, T, S, A lines: every exported constant, table, string and string table of the slice's modules as the JS has them.
// usage: node cport/vectors.mjs          (run cport/gen.mjs first: it writes the manifest the recorder reads)
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../src');
const hex = (s) => Buffer.from(s, 'utf8').toString('hex');

function test_files() {
  const out = [];
  for (const dir of ['rules', 'state']) for (const f of readdirSync(resolve(src, dir))) if (f.endsWith('.test.mjs')) out.push(resolve(src, dir, f));
  return out.sort();
}

async function constant_lines(slice) {
  const out = [];
  for (const key of slice) {
    const ns = await import(pathToFileURL(resolve(src, key + '.mjs')).href);
    for (const [name, v] of Object.entries(ns)) {
      if (typeof v === 'number') out.push('K ' + key + ' ' + name + ' ' + v);
      else if (typeof v === 'string') out.push('S ' + key + ' ' + name + ' ' + hex(v));
      else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'number')) out.push('T ' + key + ' ' + name + ' ' + v.length + ' ' + v.join(' '));
      else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string')) out.push('A ' + key + ' ' + name + ' ' + v.length + ' ' + v.map(hex).join(' '));
    }
  }
  return out;
}

function record_calls(manifest_path, out_path) {
  const env = { ...process.env, CPORT_MANIFEST: manifest_path, CPORT_OUT: out_path };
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

async function main() {
  const co = process.argv.indexOf('--constants-only');
  if (co >= 0) {   // --constants-only <module,module> <out file>: the K, T, S and A lines for other modules, for a one-off experiment
    const lines = await constant_lines(process.argv[co + 1].split(','));
    return writeFileSync(process.argv[co + 2], lines.join('\n') + '\n');
  }
  const manifest_path = resolve(here, 'gen/manifest.json');
  const cfg = JSON.parse(readFileSync(resolve(here, 'slice.json'), 'utf8'));
  const out_path = resolve(process.env.TMPDIR || '/tmp', 'cport-calls.txt');
  if (existsSync(out_path)) rmSync(out_path);
  const bad = record_calls(manifest_path, out_path);
  const calls = existsSync(out_path) ? readFileSync(out_path, 'utf8').split('\n').filter(Boolean) : [];
  const lines = [...new Set([...calls, ...(await constant_lines(cfg.slice))])].sort();
  writeFileSync(resolve(here, 'vectors.txt'), lines.join('\n') + '\n');
  const by = {};
  for (const l of lines) by[l[0]] = (by[l[0]] || 0) + 1;
  console.log('vectors: ' + lines.length + ' lines ' + JSON.stringify(by) + '; test files that failed: ' + (bad.length ? bad.join('; ') : 'none'));
}

main();
