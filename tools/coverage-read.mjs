// Reads node's coverage and sums line coverage by layer (the first folder under src/; a file at the top of src/ is `main`).
// Input: node's lcov reporter (`--test-reporter=lcov`): per file an `SF:<path>` line, then `LF:<lines>` (all lines of the file) and `LH:<lines hit>`.
// Left out: test files (*.test.mjs) and every path outside src/. A source file no test loads has no record in node's output: its lines count as uncovered, found by walking src/ the way check-sizes does.
// usage: node tools/coverage-read.mjs <lcov file>   prints the layers as JSON: { layer: { covered, total, percent } }
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESULT_DIR, result_path } from './coverage-result.mjs';
import { SRC_ROOT, source_files } from './src-parse.mjs';

export const layer_of = (src_path) => {
  const parts = src_path.split('/');
  return parts.length === 1 ? 'main' : parts[0];
};

const line_count = (text) => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

// lcov: the text; src_files: { path under src/: its line count } of every source file (not tests). A file in the lcov that is not in src_files is left out.
// Returns { layer: { covered, total, percent } } with percent to one decimal.
export function layer_lines(lcov, src_files) {
  const seen = new Map();
  let file = null;
  for (const row of lcov.split('\n')) {
    if (row.startsWith('SF:')) {
      const path = row.slice(3);
      file = path.startsWith('src/') && !path.endsWith('.test.mjs') ? path.slice(4) : null;
      if (file !== null) seen.set(file, { total: 0, covered: 0 });
    } else if (file !== null && row.startsWith('LF:')) seen.get(file).total = Number(row.slice(3));
    else if (file !== null && row.startsWith('LH:')) seen.get(file).covered = Number(row.slice(3));
  }
  const sums = {};
  const add = (path, covered, total) => {
    const layer = layer_of(path);
    sums[layer] ??= { covered: 0, total: 0 };
    sums[layer].covered += covered;
    sums[layer].total += total;
  };
  for (const [path, lines] of Object.entries(src_files)) {
    const hit = seen.get(path);
    add(path, hit ? hit.covered : 0, hit ? hit.total : lines);
  }
  for (const layer of Object.keys(sums)) sums[layer].percent = Math.round((1000 * sums[layer].covered) / sums[layer].total) / 10;
  return sums;
}

export function walk_src() {
  const files = {};
  for (const path of source_files()) files[relative(SRC_ROOT, path)] = line_count(readFileSync(path, 'utf8'));
  return files;
}

// With `--result <seconds>` after the lcov file: writes THE RESULT (tools/coverage-result.mjs) instead of printing the layers.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const layers = layer_lines(readFileSync(process.argv[2], 'utf8'), walk_src());
  if (process.argv[3] !== '--result') console.log(JSON.stringify(layers, null, 1));
  else {
    const root = join(SRC_ROOT, '..');
    const result = {
      commit: execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      time: new Date().toISOString(),
      node: process.version,
      seconds: Number(process.argv[4]),
      layers,
    };
    mkdirSync(RESULT_DIR, { recursive: true });
    writeFileSync(result_path(root), JSON.stringify(result, null, 1) + '\n');
    console.log('coverage-run: result written to ' + result_path(root));
  }
}
