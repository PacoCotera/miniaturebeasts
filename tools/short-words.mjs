// The short words of the code (docs/maintainability.md section 2 row 8): every two- or three-letter part of an identifier in src/ outside
// land/ (`cr`, `st`, `lv`, `wx`). A part is a run of letters of a name split at `_`, at a digit and at a lower-to-upper step
// (`pawnStep` is `pawn`, `Step`), a run of capitals counting as one part (`LVGL`, `HUD`).
// The names page lists them: the 'Short words' section of docs/names.md is a table whose first column holds one part in backticks
// (a row says what it stands for, or `meaning unknown`), and a line that begins `Whole words:` lists ordinary English words and
// the language's own (`day`, `map`, `max`) that need no meaning. This file reads that page and reports the parts it does not list.
// usage: node tools/short-words.mjs [--list]    prints each part with its uses and one name it is in (the table's first draft)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SRC_ROOT, source_files, parse_file, parse_text, walk } from './src-parse.mjs';

export const names_page = new URL('../docs/names.md', import.meta.url).pathname;
const SHORT_MIN = 2;
const SHORT_MAX = 3;

// The parts of one name, lower-cased.
export function parts_of(name) {
  return name.split(/[_0-9$]+/).flatMap((chunk) => chunk.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+/g) ?? []).map((part) => part.toLowerCase());
}

// Every identifier of a parse as a name, in source order.
function identifiers_of(parsed) {
  const out = [];
  walk(parsed.ast, (node) => { if (node.type === 'Identifier' || node.type === 'PrivateIdentifier') out.push(node.name); });
  return out;
}

// The short parts of a parse: Map part -> { count, example } (example is the first whole name the part was seen in).
export function short_parts(parsed, found = new Map()) {
  for (const name of identifiers_of(parsed)) {
    for (const part of parts_of(name)) {
      if (part.length < SHORT_MIN || part.length > SHORT_MAX) continue;
      const entry = found.get(part) ?? { count: 0, example: name };
      entry.count += 1;
      found.set(part, entry);
    }
  }
  return found;
}

// The short parts of the fixture text given, or of src/ outside land/ with none.
export function short_parts_of_src() {
  const found = new Map();
  for (const path of source_files(SRC_ROOT)) {
    if (path.startsWith(SRC_ROOT + 'land/')) continue;
    short_parts(parse_file(path), found);
  }
  return found;
}

export const short_parts_of_text = (text) => short_parts(parse_text(text));

// The parts a names page lists, from its table rows and its `Whole words:` line.
export function listed_parts(page_text) {
  const listed = new Set();
  for (const line of page_text.split('\n')) {
    const row = line.match(/^\|\s*((?:`[a-z]+`(?:,\s*)?)+)\s*\|/);
    if (row) for (const part of row[1].match(/[a-z]+/g)) listed.add(part);
    if (line.startsWith('Whole words:')) for (const part of line.match(/`[a-z]+`/g) ?? []) listed.add(part.slice(1, -1));
  }
  return listed;
}

// The parts found that the page does not list, sorted.
export function unlisted(found, page_text) {
  const listed = listed_parts(page_text);
  return [...found.keys()].filter((part) => !listed.has(part)).sort();
}

// The parts the page says it does not know the meaning of (a row whose second column is `meaning unknown`).
export function unknown_meaning(page_text) {
  return page_text.split('\n').filter((line) => /^\|\s*`[a-z]+`\s*\|\s*meaning unknown\b/.test(line));
}

function main() {
  const found = short_parts_of_src();
  if (process.argv.includes('--list')) {
    for (const [part, entry] of [...found].sort((left, right) => right[1].count - left[1].count || (left[0] < right[0] ? -1 : 1)))
      console.log(part + '\t' + entry.count + '\t' + entry.example);
    return;
  }
  const missing = unlisted(found, readFileSync(names_page, 'utf8'));
  console.log(missing.length + ' short parts not in docs/names.md of ' + found.size);
  if (missing.length > 0) console.log(missing.join(' '));
  process.exit(missing.length === 0 ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
