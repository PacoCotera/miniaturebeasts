// The "limit met by cutting" row of the gate (docs/maintainability.md row 15a; runs/rewrite-arch-review-2b/final.md sections 3 and 6 (c)).
// A function over the complexity or length limit can be made to pass the counters by cutting it in pieces, and the pieces then hide
// the cut in three places the function counters do not see. Three rows over the non-test src/**/*.mjs, each floored PER LAYER (never on
// the sum: land would hide the rest), down only, in tools/cuts-floor.json. Reads through tools/src-parse.mjs and the working tree.
//   1. THE ONE-CALLER RATCHET. A top-level function F counts when ALL of: exactly one reference to F from non-test src (its caller G, a
//      top-level function); F and G merged would break a limit (the McCabe of F plus G minus 1 over 10, or their code lines together
//      over 60, two fewer for the signature and the call); and AT LEAST ONE sign: F has more than 5 parameters; F has exactly 5 and
//      two or more of the call's arguments are names G itself declares (G's locals, not G's parameters); F's name starts or ends with
//      a word of position (rest, more, tail, core, inner, loop, body) or ends in a digit after a letter that is no unit (block0, not
//      q8, m8 or dist2: a digit run of 2 or 8 is a size or a power); F has no comment directly above it and three or more one-letter
//      parameters (x, y, i, j, k and _ do not count: the names gate allows them).
//   2. MODULE RECORDS AS ARGUMENTS. A module-level `let`, or a field of a module-level object literal, that one top-level function
//      assigns and a different top-level function of the same file reads: parameters travelling beside the parameter list. A typed
//      array or plain array made at module level and written by index is scratch room (a C static): printed apart, not floored.
//   3. PARAMETERS IN A BAG. An object literal of two or more keys written as a call argument inside a function. Floored in rules,
//      state and render; printed and not gated in the other layers.
// Printed, not gated: the functions at exactly McCabe 10 and with exactly 5 parameters, per layer.
//
// WHAT A MAINTAINER DOES when a legitimate function trips row 1 (nothing trips on a single caller alone: it takes a sign):
//   - remove the sign. Give the function a comment and real parameter names; name it for what it does, not for where it was cut;
//     give it its own inputs instead of five of the caller's locals (make the thing those locals describe a record built once, or let
//     the function work out what it needs from the context it already gets).
//   - if the honest answer is that the two are one function, merge them and put the caller on check-maint's cognitive floor with its
//     reason in tools/maint-floor.json: one long function with a reason beats two halves that hide one.
// A bag in row 3 is fixed by letting the callee take the record its caller already has, or the loose values when there are two; a
// maker such as point_of(x, y) is not the fix. There is no list of excused names, here or in the floor.
// Output: one line a row with each layer's count and floor, the printed-only counts, then the verdict. --all lists every function and
// bag; a failure lists the ones in the layers that rose. --write-floor tightens the floor (never loosens it; a floor is created from
// today's counts when the file does not exist).
// usage: node tools/check-cuts.mjs [--all] [--write-floor]     exit code 1 when a layer is over its floor
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { require_rebased } from './rebased-tree.mjs';
import { SRC_ROOT, source_files, parse_text, is_function, child_nodes, bound_names } from './src-parse.mjs';
import { unit_measure } from './check-maint.mjs';

const floor_file = new URL('./cuts-floor.json', import.meta.url).pathname;
const MERGED_COMPLEXITY_MAX = 10;
const MERGED_CODE_MAX = 60;
const PARAMS_MAX = 5;
const BARE_PARAMS = 3;
// The layers whose bags are floored; every layer is floored for rows 1 and 2.
const BAG_LAYERS = ['rules', 'state', 'render'];
const POSITION_WORDS = new Set(['rest', 'more', 'tail', 'core', 'inner', 'loop', 'body']);
const NOT_LOOSE_LETTERS = 'xyijk_';
const UNIT_DIGITS = new Set(['2', '8', '16', '32', '64']);
const EXPORTED = new Set(['ExportNamedDeclaration', 'ExportDefaultDeclaration']);
const SPECIFIERS = new Set(['ImportSpecifier', 'ExportSpecifier', 'ImportNamespaceSpecifier', 'ImportDefaultSpecifier']);
// The child key of a parent that declares the identifier instead of using it.
const DECLARED_BY = { FunctionDeclaration: 'id', VariableDeclarator: 'id', MethodDefinition: 'key' };

const layer_of = (rel) => (rel.includes('/') ? rel.split('/')[0] : 'main');

// The name says where the function was cut: a word of position first or last, or a digit after a letter that is no size.
export function position_name(name) {
  const parts = name.split('_');
  if (POSITION_WORDS.has(parts[0]) || POSITION_WORDS.has(parts[parts.length - 1])) return true;
  const digits = /[a-z](\d+)$/.exec(name);
  return digits !== null && !UNIT_DIGITS.has(digits[1]);
}

// Whether the line above a statement ends a comment.
function comment_above(lines, line) {
  const above = (lines[line - 2] ?? '').trim();
  return above.startsWith('//') || above.startsWith('/*') || above.startsWith('*') || above.endsWith('*/');
}

// The declaration a top-level statement holds, `export` taken off.
const declaration_of = (stmt) => (EXPORTED.has(stmt.type) && stmt.declaration ? stmt.declaration : stmt);

// The functions a top-level declaration makes, as [name, node]: `function f` and `const f = () => ...`.
function declared_functions(decl) {
  if (decl.type === 'FunctionDeclaration' && decl.id) return [[decl.id.name, decl]];
  if (decl.type !== 'VariableDeclaration') return [];
  return decl.declarations.filter((item) => item.id.type === 'Identifier' && item.init && is_function(item.init))
    .map((item) => [item.id.name, item.init]);
}

// The top-level functions of a file: name -> { node, stmt }.
function top_functions(parsed) {
  const out = new Map();
  for (const stmt of parsed.ast.body) for (const [name, node] of declared_functions(declaration_of(stmt))) out.set(name, { node, stmt });
  return out;
}

// The names an import statement brings in: named ones local -> { path, imported }, namespaces local -> path.
function note_import(stmt, from, links) {
  for (const part of stmt.specifiers) {
    if (part.type === 'ImportSpecifier') links.named.set(part.local.name, { path: from, imported: part.imported.name });
    else if (part.type === 'ImportNamespaceSpecifier') links.spaces.set(part.local.name, from);
  }
}

// The names an export statement gives out: name -> { local } or, for a re-export, { from, name }.
function note_export(stmt, from, links) {
  for (const part of stmt.specifiers)
    links.exports.set(part.exported.name, from ? { from, name: part.local.name } : { local: part.local.name });
  const decl = stmt.declaration;
  if (decl?.type === 'FunctionDeclaration') links.exports.set(decl.id.name, { local: decl.id.name });
  if (decl?.type === 'VariableDeclaration') for (const item of decl.declarations)
    for (const name of bound_names(item.id)) links.exports.set(name, { local: name });
}

// What a file imports and exports, with relative paths made from the source root.
function module_links(path, parsed) {
  const resolve = (spec) => (spec.startsWith('.') ? posix.join(posix.dirname(path), spec) : null);
  const links = { named: new Map(), spaces: new Map(), exports: new Map(), stars: [] };
  for (const stmt of parsed.ast.body) {
    const from = stmt.source ? resolve(stmt.source.value) : null;
    if (stmt.type === 'ImportDeclaration' && from) note_import(stmt, from, links);
    else if (stmt.type === 'ExportAllDeclaration' && from) links.stars.push(from);
    else if (stmt.type === 'ExportNamedDeclaration') note_export(stmt, from, links);
  }
  return links;
}

// The function a name exported from `path` is made in, as "path local", following re-exports; null when it is no function.
function home_of(files, path, name, depth = 0) {
  const file = files.get(path);
  if (!file || depth > 8) return null;
  const entry = file.links.exports.get(name);
  if (entry?.local !== undefined) return file.fns.has(entry.local) ? path + ' ' + entry.local : null;
  if (entry) return home_of(files, entry.from, entry.name, depth + 1);
  for (const star of file.links.stars) {
    const home = home_of(files, star, name, depth + 1);
    if (home) return home;
  }
  return null;
}

// Whether an identifier is a use of a name: not a declaration, a member's property, a plain property key or an import/export specifier.
function is_use(node, parent) {
  if (!parent) return true;
  if (SPECIFIERS.has(parent.type)) return false;
  if (DECLARED_BY[parent.type]) return parent[DECLARED_BY[parent.type]] !== node;
  if (parent.type === 'MemberExpression') return parent.property !== node || parent.computed;
  if (parent.type === 'Property') return parent.key !== node || parent.computed || parent.shorthand;
  return true;
}

// The names a function declares: { params, locals } (locals of nested functions too).
function declared_names(fn) {
  const params = new Set(fn.params.flatMap((parameter) => bound_names(parameter)));
  const locals = new Set();
  (function down(node) {
    if (node.type === 'VariableDeclarator') bound_names(node.id).forEach((name) => locals.add(name));
    for (const child of child_nodes(node)) down(child);
  })(fn.body);
  return { params, locals };
}

// The files of a source map { rel path: text }, parsed and linked.
function load(sources) {
  const files = new Map();
  for (const [path, text] of Object.entries(sources)) {
    const parsed = parse_text(text);
    files.set(path, { path, parsed, layer: layer_of(path), fns: top_functions(parsed), links: module_links(path, parsed) });
  }
  return files;
}

// The top-level function a statement is, by name, or '' for a statement that is none.
function owner_of(decl) {
  const [made] = declared_functions(decl);
  return made && (decl.type === 'FunctionDeclaration' || decl.declarations.length === 1) ? made[0] : '';
}

// The function "path name" a node uses: an identifier of this file or imported, or `space.name` of a namespace import; null when none.
function used_function(files, file, node, shadow) {
  if (node.type === 'Identifier') return shadow.has(node.name) ? null : named_function(files, file, node.name);
  const space = node.type === 'MemberExpression' && !node.computed && node.object.type === 'Identifier' ? node.object.name : null;
  if (space === null || shadow.has(space) || !file.links.spaces.has(space)) return null;
  return home_of(files, file.links.spaces.get(space), node.property.name);
}

// The function "path name" a plain name stands for in a file: its own, or an imported one; null when it is none.
function named_function(files, file, name) {
  if (file.fns.has(name)) return file.path + ' ' + name;
  const imported = file.links.named.get(name);
  return imported ? home_of(files, imported.path, imported.imported) : null;
}

// The names in view inside a node: those outside it, and its parameters when it is a function.
const shadow_with = (node, shadow) => (is_function(node)
  ? new Set([...shadow, ...node.params.flatMap((param) => bound_names(param))]) : shadow);

const is_call_of = (parent, node) => parent?.type === 'CallExpression' && parent.callee === node;

// Walks a declaration of `file` and adds each use of a top-level function to refs: "path name" -> [{ from, owner, call }].
function note_uses(files, file, decl, refs) {
  const owner = owner_of(decl);
  (function visit(node, parent, shadow) {
    const inner = shadow_with(node, shadow);
    const key = node.type !== 'Identifier' || is_use(node, parent) ? used_function(files, file, node, inner) : null;
    if (key) refs.set(key, [...(refs.get(key) ?? []), { from: file.path, owner, call: is_call_of(parent, node) ? parent : null }]);
    for (const child of child_nodes(node)) visit(child, node, inner);
  })(decl, null, new Set());
}

// Every use of each top-level function from other code: Map "path name" -> [{ from (path), owner (top-level function or ''), call }].
function references(files) {
  const refs = new Map();
  for (const file of files.values()) for (const stmt of file.parsed.ast.body) {
    const skipped = stmt.type === 'ImportDeclaration' || (stmt.type === 'ExportNamedDeclaration' && !stmt.declaration);
    if (!skipped) note_uses(files, file, declaration_of(stmt), refs);
  }
  return refs;
}

const code_lines_of = (parsed, node) => {
  let count = 0;
  for (let line = node.loc.start.line; line <= node.loc.end.line; line++) count += parsed.code[line];
  return count;
};

// The caller of F when F has exactly one reference, a call from a top-level function other than F; else null.
function sole_caller(files, refs, file, name) {
  const mine = (refs.get(file.path + ' ' + name) ?? []).filter((ref) => !(ref.from === file.path && ref.owner === name));
  if (mine.length !== 1 || !mine[0].call || mine[0].owner === '') return null;
  const caller_file = files.get(mine[0].from);
  const caller = caller_file.fns.get(mine[0].owner);
  return caller ? { file: caller_file, name: mine[0].owner, fn: caller, call: mine[0].call } : null;
}

// Whether F and its caller put into one function would break the complexity or the length limit.
function merged_breaks_limit(file, fn, caller) {
  const complexity = unit_measure(fn.node).mccabe + unit_measure(caller.fn.node).mccabe - 1;
  const code = code_lines_of(file.parsed, fn.node) + code_lines_of(caller.file.parsed, caller.fn.node) - 2;
  return complexity > MERGED_COMPLEXITY_MAX || code > MERGED_CODE_MAX;
}

// The one-caller functions that show a sign, as { file, line, layer, name, caller, signs }.
function one_caller_cuts(files) {
  const refs = references(files);
  const out = [];
  for (const file of files.values()) for (const [name, fn] of file.fns) {
    const caller = sole_caller(files, refs, file, name);
    if (!caller || !merged_breaks_limit(file, fn, caller)) continue;
    const signs = signs_of(file, name, fn, caller);
    if (signs.length > 0) out.push({ file: file.path, line: fn.stmt.loc.start.line, layer: file.layer, name, caller: caller.name, signs });
  }
  return out;
}

// The arguments of the one call that are names its caller declares itself (locals, not parameters).
function caller_locals_passed(caller) {
  const { params, locals } = declared_names(caller.fn.node);
  return caller.call.arguments.filter((arg) => arg.type === 'Identifier' && locals.has(arg.name) && !params.has(arg.name));
}

// The signs a one-caller function shows, as sentences.
function signs_of(file, name, fn, caller) {
  const signs = [];
  const count = fn.node.params.length;
  if (count > PARAMS_MAX) signs.push('params ' + count);
  const passed = count === PARAMS_MAX ? caller_locals_passed(caller) : [];
  if (passed.length >= 2) signs.push('locals ' + passed.map((arg) => arg.name).join(','));
  if (position_name(name)) signs.push('name');
  const letters = fn.node.params.flatMap((param) => bound_names(param))
    .filter((param) => param.length === 1 && !NOT_LOOSE_LETTERS.includes(param));
  if (letters.length >= BARE_PARAMS && !comment_above(file.parsed.lines, fn.stmt.loc.start.line)) signs.push('bare');
  return signs;
}

// What a module-level declarator is: 'scratch' (an array or a call's result), 'record' (a `let` or an object literal), else null.
function module_kind(decl, item) {
  if (item.id.type !== 'Identifier' || (item.init && is_function(item.init))) return null;
  if (item.init && ['NewExpression', 'ArrayExpression', 'CallExpression'].includes(item.init.type)) return 'scratch';
  return decl.kind === 'let' || item.init?.type === 'ObjectExpression' ? 'record' : null;
}

// The module-level names of a file that a function could write for another: name -> 'record' or 'scratch'.
function module_names(parsed) {
  const names = new Map();
  for (const stmt of parsed.ast.body) {
    const decl = declaration_of(stmt);
    if (decl.type !== 'VariableDeclaration') continue;
    for (const item of decl.declarations) if (module_kind(decl, item)) names.set(item.id.name, module_kind(decl, item));
  }
  return names;
}

// The name an assignment or an update writes: `a`, `a.b` and `a[i]` all write `a`; null when the node writes no identifier.
function written_name(node) {
  if (node.type !== 'AssignmentExpression' && node.type !== 'UpdateExpression') return null;
  let target = node.type === 'AssignmentExpression' ? node.left : node.argument;
  while (target.type === 'MemberExpression') target = target.object;
  return target.type === 'Identifier' ? target.name : null;
}

// The module names a function writes and reads (the ones it does not declare itself), as { written, read } lists of names.
function module_names_used(fn, names) {
  const { params, locals } = declared_names(fn);
  const mine = (name) => name !== null && names.has(name) && !params.has(name) && !locals.has(name);
  const used = { written: [], read: [] };
  (function down(node, parent) {
    const writes = written_name(node);
    if (mine(writes)) used.written.push(writes);
    if (node.type === 'Identifier' && mine(node.name) && is_use(node, parent)) used.read.push(node.name);
    for (const child of child_nodes(node)) down(child, node);
  })(fn.body, null);
  return used;
}

// Which top-level functions of a file write and which read each of the module names: { writers, readers } as Map name -> Set of functions.
function module_use(file, names) {
  const writers = new Map();
  const readers = new Map();
  const note = (map, name, owner) => map.set(name, (map.get(name) ?? new Set()).add(owner));
  for (const [owner, fn] of file.fns) {
    const used = module_names_used(fn.node, names);
    used.written.forEach((name) => note(writers, name, owner));
    used.read.forEach((name) => note(readers, name, owner));
  }
  return { writers, readers };
}

// The module records and the scratch arrays one function writes and another reads, as { file, layer, name, kind, writers, readers }.
function module_records(files) {
  const out = [];
  for (const file of files.values()) {
    const names = module_names(file.parsed);
    if (names.size === 0) continue;
    const { writers, readers } = module_use(file, names);
    for (const [name, who] of writers) {
      const reads = readers.get(name) ?? new Set();
      const crossed = [...who].some((writer) => [...reads].some((reader) => reader !== writer));
      if (crossed) out.push({ file: file.path, layer: file.layer, name, kind: names.get(name), writers: who.size, readers: reads.size });
    }
  }
  return out;
}

// The object literals of two or more keys written as arguments of the calls under a node.
function bags_under(root) {
  const out = [];
  (function down(node) {
    if (node.type === 'CallExpression') for (const arg of node.arguments)
      if (arg.type === 'ObjectExpression' && arg.properties.length >= 2) out.push({ call: node, keys: arg.properties.length });
    for (const child of child_nodes(node)) down(child);
  })(root);
  return out;
}

// Row 3: as { file, line, layer, callee, keys } for each bag inside a top-level function.
function bag_arguments(files) {
  const out = [];
  for (const file of files.values()) for (const fn of file.fns.values()) for (const bag of bags_under(fn.node.body)) {
    const callee = bag.call.callee;
    out.push({ file: file.path, line: bag.call.loc.start.line, layer: file.layer, callee: callee.name ?? callee.property?.name ?? '?',
      keys: bag.keys });
  }
  return out;
}

// The functions at exactly McCabe 10 and with exactly 5 parameters, per layer: { layer: { complexity_10, params_5 } }.
function at_the_limit(files) {
  const out = {};
  for (const file of files.values()) {
    out[file.layer] ??= { complexity_10: 0, params_5: 0 };
    for (const fn of file.fns.values()) {
      if (unit_measure(fn.node).mccabe === 10) out[file.layer].complexity_10 += 1;
      if (fn.node.params.length === PARAMS_MAX) out[file.layer].params_5 += 1;
    }
  }
  return out;
}

// All the numbers of a source map { rel path: text }.
export function analyse(sources) {
  const files = load(sources);
  const records = module_records(files);
  return {
    layers: [...new Set([...files.values()].map((file) => file.layer))].sort(),
    cuts: one_caller_cuts(files),
    records: records.filter((record) => record.kind === 'record'),
    scratch: records.filter((record) => record.kind === 'scratch'),
    bags: bag_arguments(files),
    limit: at_the_limit(files),
  };
}

const per_layer = (list) => {
  const out = {};
  for (const item of list) out[item.layer] = (out[item.layer] ?? 0) + 1;
  return out;
};

// What is held now, per layer: { one_caller, records, bags } as { layer: count }; rows 1 and 2 for every layer, row 3 for the floored ones.
export function held_now(found) {
  const held = { one_caller: {}, records: {}, bags: {} };
  const cuts = per_layer(found.cuts);
  const records = per_layer(found.records);
  const bags = per_layer(found.bags);
  for (const layer of found.layers) {
    held.one_caller[layer] = cuts[layer] ?? 0;
    held.records[layer] = records[layer] ?? 0;
    if (BAG_LAYERS.includes(layer)) held.bags[layer] = bags[layer] ?? 0;
  }
  return held;
}

// The sentences for each layer over its floor; a layer with no floor entry has a floor of 0.
export function over_floor(held, floor) {
  const out = [];
  for (const row of Object.keys(held)) for (const [layer, count] of Object.entries(held[row])) {
    const kept = floor[row]?.[layer] ?? 0;
    if (count > kept) out.push(row.replace('_', '-') + ' ' + layer + ': ' + kept + ' -> ' + count);
  }
  return out;
}

const read_sources = () => Object.fromEntries(source_files(SRC_ROOT)
  .map((path) => [path.slice(SRC_ROOT.length), readFileSync(path, 'utf8')]));

const counts_text = (counts, floor) => Object.entries(counts)
  .map(([layer, count]) => layer + ' ' + count + (floor ? '/' + (floor[layer] ?? 0) : '')).join(', ');

// The lines for the findings of the given layers.
function print_found(found, layers) {
  for (const cut of found.cuts.filter((item) => layers.includes(item.layer)))
    console.log('  ' + cut.file + ':' + cut.line + ' ' + cut.name + ' <- ' + cut.caller + ' [' + cut.signs.join('; ') + ']');
  for (const record of found.records.filter((item) => layers.includes(item.layer)))
    console.log('  ' + record.file + ' record ' + record.name + ' (' + record.writers + ' writers, ' + record.readers + ' readers)');
  for (const bag of found.bags.filter((item) => layers.includes(item.layer) && BAG_LAYERS.includes(item.layer)))
    console.log('  ' + bag.file + ':' + bag.line + ' ' + bag.callee + '({' + bag.keys + ' keys})');
}

// The summary lines: each row's counts against the floor, then what is printed and not gated.
function print_summary(found, held, floor) {
  const loose_bags = found.bags.filter((bag) => !BAG_LAYERS.includes(bag.layer));
  console.log('one-caller ratchet (count/floor): ' + counts_text(held.one_caller, floor.one_caller));
  console.log('module records as arguments: ' + counts_text(held.records, floor.records) + '; scratch arrays, not floored: '
    + counts_text(per_layer(found.scratch)));
  console.log('parameters in a bag: ' + counts_text(held.bags, floor.bags) + '; not gated: ' + counts_text(per_layer(loose_bags)));
  console.log('at the limit, not gated: ' + Object.entries(found.limit)
    .map(([layer, at]) => layer + ' cx10 ' + at.complexity_10 + ' params5 ' + at.params_5).join(', '));
}

// Writes the floor from what is held; refuses when that would loosen it.
function write_floor(held, floor) {
  require_rebased(floor_file);
  const rose = floor ? over_floor(held, floor) : [];
  if (rose.length > 0) {
    console.log('REFUSED: the floor never loosens; say why in the report and the lead decides:');
    for (const sentence of rose) console.log('  ' + sentence);
    process.exit(1);
  }
  writeFileSync(floor_file, JSON.stringify(held, null, 1) + '\n');
  console.log('floor written: ' + floor_file);
  process.exit(0);
}

function main() {
  const args = process.argv.slice(2);
  const found = analyse(read_sources());
  const held = held_now(found);
  const floor = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;
  if (args.includes('--write-floor')) write_floor(held, floor);
  if (floor === null) {
    console.log('tools/cuts-floor.json does not exist yet (node tools/check-cuts.mjs --write-floor)');
    process.exit(1);
  }
  const rose = over_floor(held, floor);
  for (const sentence of rose) console.log('RATCHET: ' + sentence);
  if (args.includes('--all')) print_found(found, found.layers);
  else print_found(found, rose.map((sentence) => sentence.split(' ')[1].replace(':', '')));
  print_summary(found, held, floor);
  const tighter = over_floor(floor, held).length > 0;
  const advice = rose.length === 0 && tighter ? '; tighten the floor with --write-floor' : '';
  console.log('cuts: ' + (rose.length === 0 ? 'ok' : 'FAILED') + advice);
  process.exit(rose.length === 0 ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
