// Reads node's coverage and sums line coverage by layer (the first folder under src/; a file at the top of src/ is `main`).
// Input: node's lcov reporter (`--test-reporter=lcov`): per file an `SF:<path>` row, then `LF:<lines>` (all lines of the file)
// and `LH:<lines hit>`. Left out: test files (*.test.mjs) and every path outside src/.
// A source file no test loads has no record in node's output: its lines count as uncovered, found by walking src/ as check-sizes does.
// usage: node tools/coverage-read.mjs <lcov file>   prints the layers as JSON: { layer: { covered, total, percent } }
//        node tools/coverage-read.mjs <lcov file> --result <seconds>   writes THE RESULT (tools/coverage-result.mjs)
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

// The lcov text as a Map of path under src/ to { covered, total }: one record per file, from its SF, LF and LH rows.
// Test files and paths outside src/ are left out.
function file_lines(lcov) {
  const seen = new Map();
  for (const record of lcov.split('end_of_record')) {
    const path = /^SF:src\/(.+)$/m.exec(record)?.[1];
    if (path === undefined || path.endsWith('.test.mjs')) continue;
    seen.set(path, { total: Number(/^LF:(\d+)$/m.exec(record)[1]), covered: Number(/^LH:(\d+)$/m.exec(record)[1]) });
  }
  return seen;
}

// lcov: the text; src_files: { path under src/: its line count } of every source file (not tests).
// A file in the lcov that is not in src_files is left out. Returns { layer: { covered, total, percent } }, percent to one decimal.
export function layer_lines(lcov, src_files) {
  const seen = file_lines(lcov);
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
  for (const sum of Object.values(sums)) sum.percent = Math.round((1000 * sum.covered) / sum.total) / 10;
  return sums;
}

export function walk_src() {
  const files = {};
  for (const path of source_files()) files[relative(SRC_ROOT, path)] = line_count(readFileSync(path, 'utf8'));
  return files;
}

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
