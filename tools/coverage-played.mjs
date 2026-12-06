// Line coverage of the browser glue (main and platform) from the played tests: reads the V8 coverage that
// tools/played-coverage-hook.mjs wrote while parity/run-played.mjs drove the real page by keys, and sums it by layer
// as tools/coverage-read.mjs does for the unit tests.
// A script's V8 ranges are applied outer first (an inner range overrides its parent), a character counts as run when any
// played test ran it, and a line counts when it holds code (src-parse: not blank, not comment) and one of its code
// characters ran. A source file no test loaded has no script in the dumps: its code lines are uncovered.
// The pages load src/ as served, so a script's URL is its path under src/.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SRC_ROOT, parse_text, source_files } from './src-parse.mjs';
import { layer_of } from './coverage-read.mjs';

// The ranges of one script as a map of character offset to "ran": V8 lists a function's whole range first, then the blocks
// inside it, so the ranges are sorted outer first and the inner ones overwrite.
function ran_chars(length, functions) {
  const ranges = functions.flatMap((fn) => fn.ranges);
  ranges.sort((first, second) => first.startOffset - second.startOffset || second.endOffset - first.endOffset);
  const ran = new Uint8Array(length);
  for (const range of ranges) ran.fill(range.count > 0 ? 1 : 0, range.startOffset, Math.min(range.endOffset, length));
  return ran;
}

// The dumps of one run folder as a Map of path under src/ to a Uint8Array of ran characters, merged over every dump.
export function ran_by_file(dir) {
  const seen = new Map();
  for (const name of readdirSync(dir).sort()) {
    for (const script of JSON.parse(readFileSync(join(dir, name), 'utf8'))) {
      const path = /\/src\/(.+\.mjs)$/.exec(new URL(script.url).pathname)?.[1];
      if (path === undefined) continue;
      const ran = ran_chars(script.source.length, script.functions);
      const before = seen.get(path);
      if (before === undefined) seen.set(path, ran);
      else if (before.length === ran.length) for (let at = 0; at < ran.length; at++) before[at] |= ran[at];
    }
  }
  return seen;
}

// One file's code lines as [{ line, hit }]: the text on disk, and the ran characters of its script (undefined: never loaded).
export function code_lines(text, ran) {
  const parsed = parse_text(text);
  const out = [];
  let offset = 0;
  parsed.lines.forEach((text_line, index) => {
    if (parsed.code[index + 1]) {
      let hit = false;
      for (let col = 0; col < text_line.length && ran !== undefined && !hit; col++) {
        if (text_line[col] > ' ' && ran[offset + col]) hit = true;
      }
      out.push({ line: index + 1, hit });
    }
    offset += text_line.length + 1;
  });
  return out;
}

// { layers: { layer: { covered, total, percent } }, missed: { path: [line numbers no played test reached] } }
// over every source file of src/.
// The names of the tests whose line (as parity/run-played.mjs prints it: "PASS name (exit 0): ..." or "FAIL name ...") says FAIL.
export function failed_tests(tests) {
  return tests.filter((line) => line.startsWith('FAIL ')).map((line) => line.split(' ')[1].replace(/:$/, ''));
}

export function played_lines(dir) {
  const ran = ran_by_file(dir);
  const layers = {};
  const missed = {};
  for (const file of source_files()) {
    const path = relative(SRC_ROOT, file);
    const text = readFileSync(file, 'utf8');
    const file_ran = ran.get(path)?.length === text.length ? ran.get(path) : undefined;
    const lines = code_lines(text, file_ran);
    const sum = (layers[layer_of(path)] ??= { covered: 0, total: 0 });
    sum.total += lines.length;
    sum.covered += lines.filter((entry) => entry.hit).length;
    missed[path] = lines.filter((entry) => !entry.hit).map((entry) => entry.line);
  }
  for (const sum of Object.values(layers)) sum.percent = Math.round((1000 * sum.covered) / sum.total) / 10;
  return { layers, missed };
}
