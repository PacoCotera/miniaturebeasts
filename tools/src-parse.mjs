// The one parse of the game's source: every check that needs the shape of the code (functions, their lines and parameters, the names
// bound) reads it here, so the repo has one parser.
// The parser is acorn 8.15.0 (MIT), vendored as one file in vendor/acorn/ with its LICENSE and
// package.json (the version); no npm, no download.
// It holds the walk of src/ and tools/ (the files, tests and the generated lvgl/dist and lvgl/gen left out), a file's parse, its outermost
// functions as units (name, first line, code lines, parameters) and the names it binds. It scores nothing.
// A unit is an outermost function; a function inside another belongs to the unit that holds it, as
// the SIG model folds a lambda into its method.
// A code line is a line with something on it that is not a comment.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import * as acorn from '../vendor/acorn/acorn.mjs';

export const SRC_ROOT = new URL('../src/', import.meta.url).pathname;
export const TOOLS_ROOT = new URL('../tools/', import.meta.url).pathname;
export const STATION_ROOT = new URL('../station/', import.meta.url).pathname;
// The folders the size and maintainability checks count, each with its own floor: tools/ is code a maintainer reads too
// (lead, 12-03); station/ is the Station's code, which starts at the counts it came with and may only go down.
// vendor/ is not ours and stays out.
export const FOLDER_ROOTS = { src: SRC_ROOT, tools: TOOLS_ROOT, station: STATION_ROOT };

// The paths of the game's own .mjs files under `dir` (ending in /), sorted; a test file is `*.test.mjs` or store/save/test.mjs.
export function source_files(dir = SRC_ROOT) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen')) continue;
      out.push(...source_files(path + '/'));
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs') && !path.endsWith('/store/save/test.mjs')) out.push(path);
  }
  return out;
}

// The parse of one source text: { ast, lines, code, comments } where code[n] is 1 when line n (1-based) holds code and comments are
// acorn's own (type Line or Block, value, start, end, loc).
export function parse_text(text) {
  const comments = [];
  const ast = acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true, onComment: comments });
  const lines = text.split('\n');
  const in_comment = new Uint8Array(text.length + 1);
  for (const comment of comments) in_comment.fill(1, comment.start, comment.end);
  const code = new Uint8Array(lines.length + 2);
  let at = 0;
  for (let line_number = 1; line_number <= lines.length; line_number++) {
    const line = lines[line_number - 1];
    for (let col = 0; col < line.length; col++) {
      if (line[col] === ' ' || line[col] === '\t' || line[col] === '\r') continue;
      if (!in_comment[at + col]) { code[line_number] = 1; break; }
    }
    at += line.length + 1;
  }
  return { ast, lines, code, comments };
}

// The parse of one file; a syntax error names the file.
export function parse_file(path) {
  try {
    return parse_text(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(path + ': ' + err.message);
  }
}

export const is_function = (node) => node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression'
  || node.type === 'ArrowFunctionExpression';

// The child nodes of a node, in source order of the keys acorn gives.
export function child_nodes(node) {
  const out = [];
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'type') continue;
    const value = node[key];
    if (Array.isArray(value)) { for (const child of value) if (child && typeof child.type === 'string') out.push(child); } else if (value
      && typeof value.type === 'string') out.push(value);
  }
  return out;
}

// Calls visit(node, parent, depth) for every node, depth counting the functions around it.
export function walk(ast, visit) {
  (function down(node, parent, depth) {
    visit(node, parent, depth);
    for (const child of child_nodes(node)) down(child, node, depth + (is_function(node) ? 1 : 0));
  })(ast, null, 0);
}

// The names a pattern binds (a parameter or the left side of a declaration), keys and defaults left out.
export function bound_names(pattern, out = []) {
  if (!pattern) return out;
  if (pattern.type === 'Identifier') out.push(pattern.name);
  else if (pattern.type === 'ObjectPattern') for (const part of pattern.properties)
    bound_names(part.type === 'RestElement' ? part.argument : part.value, out);
  else if (pattern.type === 'ArrayPattern') for (const part of pattern.elements) bound_names(part, out);
  else if (pattern.type === 'AssignmentPattern') bound_names(pattern.left, out);
  else if (pattern.type === 'RestElement') bound_names(pattern.argument, out);
  return out;
}

function function_name(fn, parent) {
  if (fn.id) return fn.id.name;
  if (parent && parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') return parent.id.name;
  if (parent && (parent.type === 'Property' || parent.type === 'MethodDefinition') && parent.key.type === 'Identifier')
    return parent.key.name;
  return '(anon)';
}

// Every function, nested ones too, as { node, name, line, params } in source order.
export function functions_of(parsed) {
  const out = [];
  walk(parsed.ast, (node, parent) => {
    if (is_function(node)) out.push({ node, name: function_name(node, parent), line: node.loc.start.line, params: node.params.length });
  });
  return out;
}

// The outermost functions as { node, name, line, end, code_lines, params }.
export function units_of(parsed) {
  const out = [];
  walk(parsed.ast, (node, parent, depth) => {
    if (!is_function(node) || depth !== 0) return;
    let code_lines = 0;
    for (let line_number = node.loc.start.line; line_number <= node.loc.end.line; line_number++) code_lines += parsed.code[line_number];
    out.push({ node, name: function_name(node, parent), line: node.loc.start.line, end: node.loc.end.line, code_lines,
      params: node.params.length });
  });
  return out;
}

// Every name bound as { name, kind, line }: first the parameters of every function (kind `parameter`), then the locals (kind
// `local`: const, let, var, for and catch bindings).
export function bindings_of(parsed) {
  const params = [];
  const locals = [];
  walk(parsed.ast, (node) => {
    const line = node.loc.start.line;
    if (is_function(node)) {
      for (const parameter of node.params) for (const name of bound_names(parameter)) params.push({ name, kind: 'parameter', line });
    }
    else if (node.type === 'VariableDeclarator') for (const name of bound_names(node.id)) locals.push({ name, kind: 'local', line });
    else if (node.type === 'CatchClause' && node.param) for (const name of bound_names(node.param))
      locals.push({ name, kind: 'local', line });
  });
  return [...params, ...locals];
}
