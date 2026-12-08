// Leftovers kept alive (arch-review-2b, section 6 (b)): five rows over the non-test files of src/, each a thing the review found left
// in the code after it stopped being needed. Every finding prints as `file:line name`, so the fix jobs work from this output.
//   1 re-export-only file: a file whose every statement is a re-export. Hard 0.
//   2 re-export line: `export ... from`, `export * from`, or `export { name }` of a name the file imported (one per name). Per layer,
//     down only.
//   3 function nothing calls: a top-level function with no reference from non-test src, tools/, parity/ or station/station/src. A reference from a test does not
//     count, nor one inside the function's own body. Per layer, down only.
//   4 file only tests import: a non-test src file that has importers and every one is a test. Per layer, down only. `import()` of a
//     literal path is an import.
//   5 dev path or node import: a `node:` import (hard 0) or the text `/home/`, `/tmp/` or `.scratch/` in a non-test src file, comments
//     included (per layer, down only). The slash after .scratch matters: `lv.cw.scratch` is a field.
// The floor file tools/leftovers-floor.json holds counts per row and layer, nothing else; no name is excused anywhere.
// A reference is an identifier in a non-declaration place, resolved through imports and re-exports to the function's own file; a name
// bound by a parameter or a declaration inside a function is not read as the top-level one. A function used as a value counts as called.
// usage: node tools/check-leftovers.mjs [--write]      --write lowers the floor (only from a rebased clean tree; it never rises)
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse_text, bound_names, child_nodes, is_function } from './src-parse.mjs';
import { require_rebased } from './rebased-tree.mjs';

const GAME_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FLOOR_FILE = join(GAME_ROOT, 'tools', 'leftovers-floor.json');
// The rows with a floor; `reexport_only_files` and `node_imports` have none: any finding in them fails.
export const ROWS = ['reexport_lines', 'uncalled_functions', 'test_only_files', 'dev_paths'];
const HARD_ROWS = ['reexport_only_files', 'node_imports'];
const DEV_PATH = /\/home\/|\/tmp\/|\.scratch\//;

const is_test = (path) => path.endsWith('.test.mjs') || path.endsWith('/store/save/test.mjs');
const is_game = (path) => path.startsWith('src/') && !is_test(path);
const resolve_spec = (from, spec) => (spec.startsWith('.') ? posix.normalize(posix.join(posix.dirname(from), spec)) : null);

export function layer_of(path) {
  const rel = path.slice('src/'.length);
  return rel.includes('/') ? rel.split('/')[0] : 'main';
}

// The text of every .mjs of src/, tools/, parity/ and the Station's own source (station/station/src, which calls into src/) as a Map of repo-relative path to text (the generated and vendored folders left out).
export function read_tree(root) {
  const left_out = (path) => path.includes('/lvgl/dist/') || path.includes('/lvgl/gen/') || path.startsWith('tools/station-face/');
  const texts = new Map();
  for (const top of ['src', 'tools', 'parity', 'station/station/src']) {
    for (const rel of readdirSync(join(root, top), { recursive: true }).sort()) {
      const path = top + '/' + rel;
      if (rel.endsWith('.mjs') && !left_out(path)) texts.set(path, readFileSync(join(root, path), 'utf8'));
    }
  }
  return texts;
}

// ---- what one file declares and takes ----

// An import statement: the names it binds (local name to { path, imported }) and the path it reads.
function take_import(info, stmt) {
  const target = resolve_spec(info.path, stmt.source.value);
  if (!target) return;
  info.imported_paths.push(target);
  for (const spec of stmt.specifiers) {
    const imported = { ImportSpecifier: spec.imported?.name, ImportDefaultSpecifier: 'default' }[spec.type] ?? '*';
    info.imports.set(spec.local.name, { path: target, imported });
  }
}

// `export * from` and `export { a } from`: one re-export per name.
function take_reexport(info, stmt) {
  const path = resolve_spec(info.path, stmt.source.value);
  const line = stmt.loc.start.line;
  if (stmt.type === 'ExportAllDeclaration') {
    info.reexports.push({ path, all: true, line, name: '* from ' + stmt.source.value });
    return;
  }
  for (const spec of stmt.specifiers) {
    info.reexports.push({ path, local: spec.local.name, exported: spec.exported.name, line, name: spec.exported.name });
  }
}

// A top-level declaration (function, variable, class), exported or not.
function take_declaration(info, decl, exported_as) {
  const export_it = (name) => { if (exported_as !== null) info.exports.set(exported_as ?? name, name); };
  if (decl.type === 'VariableDeclaration') {
    take_variables(info, decl, export_it);
    return;
  }
  if (!decl.id || (decl.type !== 'FunctionDeclaration' && decl.type !== 'ClassDeclaration')) return;
  if (decl.type === 'FunctionDeclaration') info.functions.set(decl.id.name, decl.loc.start.line);
  export_it(decl.id.name);
}

// The names a `const`, `let` or `var` declares; one initialised by a function is a top-level function.
function take_variables(info, decl, export_it) {
  for (const declarator of decl.declarations) {
    for (const name of bound_names(declarator.id)) export_it(name);
    const is_named_function = declarator.id.type === 'Identifier' && declarator.init && is_function(declarator.init);
    if (is_named_function) info.functions.set(declarator.id.name, declarator.loc.start.line);
  }
}

// What a file holds: imports (local name to { path, imported }), exports (exported name to local name), re-exports, top-level functions
// (name to line). An `export { a }` of an imported name is a re-export too, its line the statement's.
function summarize(path, parsed) {
  const info = { path, parsed, imports: new Map(), imported_paths: [], exports: new Map(), reexports: [], functions: new Map() };
  for (const stmt of parsed.ast.body) take_statement(info, stmt);
  take_imported_exports(info);
  return info;
}

// One top-level statement of a file.
function take_statement(info, stmt) {
  const exporting = stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportDefaultDeclaration';
  if (stmt.type === 'ImportDeclaration') take_import(info, stmt);
  else if (stmt.type === 'ExportAllDeclaration' || (exporting && stmt.source)) take_reexport(info, stmt);
  else if (exporting && !stmt.declaration) for (const spec of stmt.specifiers) info.exports.set(spec.exported.name, spec.local.name);
  else take_declaration(info, exporting ? stmt.declaration : stmt, export_name_of(stmt, exporting));
}

// How a statement exports what it declares: null when it does not, 'default', or undefined (under its own name).
function export_name_of(stmt, exporting) {
  if (!exporting) return null;
  return stmt.type === 'ExportDefaultDeclaration' ? 'default' : undefined;
}

// An `export { a }` of a name the file imported is a re-export too.
function take_imported_exports(info) {
  for (const stmt of info.parsed.ast.body) {
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.source || stmt.declaration) continue;
    for (const spec of stmt.specifiers) {
      const from = info.imports.get(spec.local.name);
      if (!from) continue;
      const name = spec.exported.name;
      info.reexports.push({ path: from.path, local: from.imported, exported: name, line: stmt.loc.start.line, name, via_import: true });
    }
  }
}

// Where a name exported by `path` is really declared, following re-exports: { path, name } or null.
function home_of(infos, path, name, seen = new Set()) {
  const key = path + ' ' + name;
  const info = infos.get(path);
  if (seen.has(key) || !info) return null;
  seen.add(key);
  if (info.exports.has(name)) {
    const local = info.exports.get(name);
    const from = info.imports.get(local);
    return from ? home_of(infos, from.path, from.imported, seen) : { path, name: local };
  }
  return home_by_reexport(infos, info, name, seen);
}

// The home of `name` through the `export ... from` lines of `info`.
function home_by_reexport(infos, info, name, seen) {
  for (const re of info.reexports) {
    if (re.via_import || !re.path) continue;
    const home = re.all ? home_of(infos, re.path, name, seen) : null;
    if (home) return home;
    if (re.exported === name) return home_of(infos, re.path, re.local, seen);
  }
  return null;
}

// ---- references to top-level functions ----

const is_declaring_place = (node, parent) => parent && ((parent.type === 'FunctionDeclaration' && parent.id === node)
  || (parent.type === 'VariableDeclarator' && parent.id === node)
  || (parent.type === 'MemberExpression' && parent.property === node && !parent.computed)
  || (parent.type === 'Property' && parent.key === node && !parent.computed && !parent.shorthand)
  || (parent.type === 'MethodDefinition' && parent.key === node) || /^(Import|Export)\w*Specifier$/.test(parent.type));

// The names one node binds in the function around it.
function names_declared_by(node) {
  if (node.type === 'VariableDeclarator') return bound_names(node.id);
  if (node.type === 'FunctionDeclaration' && node.id) return [node.id.name];
  if (node.type === 'CatchClause' && node.param) return bound_names(node.param);
  return [];
}

// The names a function binds for its own body: its parameters, its declarations and the functions it declares (nested bodies not entered).
function names_bound_in(fn) {
  const names = new Set();
  for (const parameter of fn.params) for (const name of bound_names(parameter)) names.add(name);
  const down = (node) => {
    for (const child of child_nodes(node)) {
      for (const name of names_declared_by(child)) names.add(name);
      if (!is_function(child)) down(child);
    }
  };
  down(fn.body);
  return names;
}

// The top-level function the identifier `name` stands for in `info`, or null: its own file's, or one imported (through re-exports).
function function_named(infos, info, name) {
  if (info.functions.has(name)) return { path: info.path, name };
  const imp = info.imports.get(name);
  return imp && imp.imported !== '*' ? home_of(infos, imp.path, imp.imported) : null;
}

// The function a node refers to, or null: a bare identifier, or `space.name` of a namespace import.
function referred_function(node, parent, scope) {
  const { infos, info, shadow } = scope;
  if (node.type === 'Identifier' && !shadow.has(node.name) && !is_declaring_place(node, parent)) {
    return function_named(infos, info, node.name);
  }
  if (node.type !== 'MemberExpression' || node.computed || node.object.type !== 'Identifier' || shadow.has(node.object.name)) return null;
  const imp = info.imports.get(node.object.name);
  return imp && imp.imported === '*' ? home_of(infos, imp.path, node.property.name) : null;
}

// Notes every reference under `node` as note(target, owner); `scope` carries the files, this file and the names bound around.
function visit(node, parent, owner, scope, note) {
  let inner = scope;
  if (is_function(node)) inner = { ...scope, shadow: new Set([...scope.shadow, ...names_bound_in(node)]) };
  const target = referred_function(node, parent, inner);
  if (target) note(target, owner);
  for (const child of child_nodes(node)) visit(child, node, owner, inner, note);
}

// The top-level statements that run code, each as { decl, owner }: owner is the function it declares ('' for the rest).
function code_statements(parsed) {
  const out = [];
  for (const stmt of parsed.ast.body) {
    const reexport = stmt.type === 'ExportAllDeclaration' || (stmt.type === 'ExportNamedDeclaration' && (stmt.source || !stmt.declaration));
    if (stmt.type === 'ImportDeclaration' || reexport) continue;
    const decl = stmt.declaration ?? stmt;
    const init = decl.type === 'VariableDeclaration' && decl.declarations.length === 1 ? decl.declarations[0].init : null;
    out.push({ decl, owner: owner_of(decl, init) });
  }
  return out;
}

// The name of the function a declaration declares, or ''.
function owner_of(decl, init) {
  if (decl.type === 'FunctionDeclaration') return decl.id?.name ?? '';
  return init && is_function(init) ? decl.declarations[0].id.name : '';
}

// Every reference to a top-level function: Map "path name" to [{ from, owner }]; owner is the top-level function
// holding the reference ('' outside any).
function references(infos) {
  const refs = new Map();
  for (const info of infos.values()) {
    const note = (target, owner) => {
      const key = target.path + ' ' + target.name;
      refs.set(key, [...(refs.get(key) ?? []), { from: info.path, owner }]);
    };
    for (const { decl, owner } of code_statements(info.parsed)) visit(decl, null, owner, { infos, info, shadow: new Set() }, note);
  }
  return refs;
}

// ---- imports ----

// The literal paths a file loads by `import()`.
function dynamic_imports(info) {
  const out = [];
  (function down(node) {
    if (node.type === 'ImportExpression' && typeof node.source.value === 'string') out.push(resolve_spec(info.path, node.source.value));
    for (const child of child_nodes(node)) down(child);
  })(info.parsed.ast);
  return out.filter(Boolean);
}

// For each file, the set of files that import or re-export it.
function importers_of(infos) {
  const importers = new Map();
  for (const info of infos.values()) {
    for (const target of [...info.imported_paths, ...info.reexports.map((re) => re.path), ...dynamic_imports(info)]) {
      importers.set(target, new Set([...(importers.get(target) ?? []), info.path]));
    }
  }
  return importers;
}

// The `node:` specifiers a file takes (static, re-exported and dynamic), as { line, name }.
function node_imports(parsed) {
  const out = [];
  (function down(node) {
    const source = node.source?.value;
    if (typeof source === 'string' && source.startsWith('node:')) out.push({ line: node.loc.start.line, name: source });
    for (const child of child_nodes(node)) down(child);
  })(parsed.ast);
  return out;
}

// ---- the rows ----

// Rows 1 and 2.
function find_reexports(info, add) {
  const body = info.parsed.ast.body;
  const of_imported = (stmt) => stmt.specifiers.every((spec) => info.imports.has(spec.local.name));
  const only_reexports = (stmt) => stmt.type === 'ImportDeclaration' || stmt.type === 'ExportAllDeclaration'
    || (stmt.type === 'ExportNamedDeclaration' && !stmt.declaration && (stmt.source || of_imported(stmt)));
  if (info.reexports.length > 0 && body.every(only_reexports)) add('reexport_only_files', 1, info.path);
  for (const re of info.reexports) add('reexport_lines', re.line, re.name);
}

// Row 3.
function find_uncalled(info, refs, add) {
  for (const [name, line] of info.functions) {
    const own_body = (ref) => ref.from === info.path && ref.owner === name;
    const called = (refs.get(info.path + ' ' + name) ?? []).some((ref) => !is_test(ref.from) && !own_body(ref));
    if (!called) add('uncalled_functions', line, name);
  }
}

// Row 4.
function find_test_only(info, importers, add) {
  const from = importers.get(info.path);
  if (from && [...from].every(is_test)) add('test_only_files', 1, info.path);
}

// Row 5.
function find_dev(info, add) {
  for (const used of node_imports(info.parsed)) add('node_imports', used.line, used.name);
  info.parsed.lines.forEach((text, at) => {
    const hit = DEV_PATH.exec(text);
    if (hit) add('dev_paths', at + 1, hit[0]);
  });
}

// The findings of every row for `texts` (a Map of repo-relative path to text, as read_tree gives): { row, layer, file, line, name }.
export function findings_of(texts) {
  const infos = new Map();
  for (const [path, text] of texts) infos.set(path, summarize(path, parse_text(text)));
  const refs = references(infos);
  const importers = importers_of(infos);
  const found = [];
  for (const info of infos.values()) {
    if (!is_game(info.path)) continue;
    const add = (row, line, name) => found.push({ row, layer: layer_of(info.path), file: info.path, line, name });
    find_reexports(info, add);
    find_uncalled(info, refs, add);
    find_test_only(info, importers, add);
    find_dev(info, add);
  }
  return found;
}

// ---- the floor ----

// The counts per row and layer of `found`, for the rows that have a floor: { row: { layer: count } }.
export function counts_of(found) {
  const counts = Object.fromEntries(ROWS.map((row) => [row, {}]));
  for (const finding of found) {
    if (counts[finding.row]) counts[finding.row][finding.layer] = (counts[finding.row][finding.layer] ?? 0) + 1;
  }
  return counts;
}

// Compares counts with the floor: the lines for each row and layer above (over) and below (under) it. A layer the floor lacks has floor 0.
export function against_floor(counts, floor) {
  const over = [];
  const under = [];
  for (const row of ROWS) {
    for (const layer of new Set([...Object.keys(counts[row]), ...Object.keys(floor[row] ?? {})])) {
      const now = counts[row][layer] ?? 0;
      const kept = floor[row]?.[layer] ?? 0;
      const line = row + ' ' + layer + ': ' + now + ' (floor ' + kept + ')';
      if (now > kept) over.push(line);
      else if (now < kept) under.push(line);
    }
  }
  return { over: over.sort(), under: under.sort() };
}

const sorted = (counts) => Object.fromEntries(ROWS.map((row) => [row, Object.fromEntries(Object.entries(counts[row]).sort())]));

// --write: the floor takes today's counts; it refuses a count above the floor and a tree that is not rebased and clean.
function write_floor(counts, floor) {
  require_rebased(FLOOR_FILE);
  const { over } = against_floor(counts, floor ?? {});
  if (floor !== null && over.length > 0) {
    console.log('REFUSED: above the floor, which never rises:\n  ' + over.join('\n  '));
    process.exit(1);
  }
  writeFileSync(FLOOR_FILE, JSON.stringify(sorted(counts), null, 1) + '\n');
  console.log('floor written: ' + FLOOR_FILE);
}

function print_findings(found) {
  for (const row of [HARD_ROWS[0], ...ROWS, HARD_ROWS[1]]) {
    const here = found.filter((finding) => finding.row === row);
    console.log('== ' + row + ': ' + here.length);
    for (const finding of here) console.log(finding.file + ':' + finding.line + ' ' + finding.name);
  }
}

// Prints the verdict against the floor and returns the exit code.
function verdict(found, floor) {
  const hard = found.filter((finding) => HARD_ROWS.includes(finding.row)).length;
  const { over, under } = against_floor(counts_of(found), floor);
  if (hard > 0) console.log('check-leftovers: ' + hard + ' in rows with no floor (re-export-only files, node: imports): remove them');
  for (const line of over) console.log('check-leftovers: over the floor: ' + line);
  if (hard > 0 || over.length > 0) return 1;
  if (under.length > 0) console.log('check-leftovers: below the floor, lower it with --write in the same commit:\n  ' + under.join('\n  '));
  console.log('check-leftovers: ok');
  return 0;
}

function main() {
  const found = findings_of(read_tree(GAME_ROOT));
  print_findings(found);
  const floor = existsSync(FLOOR_FILE) ? JSON.parse(readFileSync(FLOOR_FILE, 'utf8')) : null;
  if (process.argv.includes('--write')) return write_floor(counts_of(found), floor);
  if (floor === null) {
    console.log('check-leftovers: no floor file: node tools/check-leftovers.mjs --write');
    process.exit(1);
  }
  process.exit(verdict(found, floor));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
