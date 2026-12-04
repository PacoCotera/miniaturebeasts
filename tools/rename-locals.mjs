// Renames the parameters and locals of the functions of a module, with every use, and proves the module is the same code.
// usage: node tools/rename-locals.mjs --list <file...>             the functions and their one-letter bindings, as the map names them
//        node tools/rename-locals.mjs <map.json> [--root <dir>] [--write]
// The map is { "<file under root>": { "<function>": { "<old>": "<new>" } } }. A function is named by
// its dotted path (`draw.fill`), an arrow held by
// a const or a key by that name, an anonymous one `@<line>`; two functions of one path are
// `path#1`, `path#2` (--list prints them as they are).
// A rename applies to every binding of that name the function itself declares (its parameters
// and its locals), not to a nested function's own.
// A rename is refused when the new name is already declared in the scope, would capture a use of
// another binding, would shadow a global or an import,
// is a reserved word, or is a module-level binding the module exports. After the renames the file's token stream is
// read again with every binding replaced by the
// number of its declaration (comments left out): the file is written only when that stream is identical before and after: `renamed only`.
// Comments naming a renamed binding are not edited here (they are listed, the job corrects them by hand).
import { readFileSync, writeFileSync } from 'node:fs';
import { analyse, RESERVED } from './rename-scope.mjs';

const PASSES = new Set(['x', 'y', 'i', 'j', 'k']);

// The key of each function scope of the analysis: its dotted path, `#n` after it when two functions share one.
function function_keys(analysis) {
  const scopes = analysis.scopes.filter((scope) => scope.fn || scope.root);
  const keys = new Map();
  const count = new Map();
  for (const scope of scopes) { const k = analysis.fn_key(scope); count.set(k, (count.get(k) || 0) + 1); }
  const seen = new Map();
  for (const scope of scopes) {
    const k = analysis.fn_key(scope);
    const nth = (seen.get(k) || 0) + 1;
    seen.set(k, nth);
    keys.set(scope, count.get(k) > 1 ? k + '#' + nth : k);
  }
  return keys;
}

// The scope that is innermost at each token (the analysis keeps the scopes as ranges).
function innermost(analysis, token) {
  let best = analysis.scopes[0];
  for (const scope of analysis.scopes) {
    if (scope.start <= token && token <= scope.end && scope.start >= best.start && scope.end <= best.end) best = scope;
  }
  return best;
}

// Does the module export `name`: `export const name`, `export function name`, `export { name }` (also `x as name`, refused to be safe).
function is_exported(src, name) {
  const declared = new RegExp('export\\s+(?:async\\s+)?(?:const|let|var|function\\*?|class)\\s+' + name + '(?![\\w$])');
  const listed = new RegExp('export\\s*\\{[^}]*(?<![\\w$])' + name + '(?![\\w$])[^}]*\\}');
  return declared.test(src) || listed.test(src);
}

// Why renaming the binding d to `name` is refused, or null.
function refusal(analysis, binding, name) {
  if (RESERVED.has(name) || !/^[A-Za-z_$][\w$]*$/.test(name)) return name + ' is not a usable name';
  if (binding.scope.root && is_exported(analysis.src, binding.name)) return binding.name + ' is exported: other files may import it';
  if (binding.scope.decls.has(name)) return name + ' is already declared in the same scope';
  const mine = analysis.refs.filter((use) => use.decl === binding);
  for (const use of mine) {
    for (let scope = innermost(analysis, use.t); scope !== binding.scope; scope = scope.parent) {
      if (scope.decls.has(name)) return name + ' is declared between a use (line ' + line_of(analysis, use.t)
        + ') and the binding: the use would read it';
    }
  }
  for (const use of analysis.refs) {
    if (analysis.toks[use.t].s !== name || use.decl === binding) continue;
    const inside = use.t >= binding.scope.start && use.t <= binding.scope.end;
    const owner = use.decl === null ? null : use.decl.scope;
    const nested = owner !== null && owner !== binding.scope && owner.start >= binding.scope.start && owner.end <= binding.scope.end;
    if (inside && !nested) return name + ' is used on line ' + line_of(analysis, use.t) + ' ('
      + (use.decl === null ? 'a global or an import' : 'a name outside') + '): the renamed binding would shadow it';
  }
  return null;
}

function line_of(analysis, token) {
  return analysis.src.slice(0, analysis.toks[token].a).split('\n').length;
}

// The renames of one function { old: new }: each is refused with a reason or adds its edits to the plan { edits, report }.
function rename_in_function(analysis, fn, names, scope, plan) {
  for (const [old, name] of Object.entries(names)) {
    const targets = analysis.decls.filter(
      (binding) => binding.name === old && binding.kind !== 'function' && analysis.function_scope(binding.scope) === scope);
    if (targets.length === 0) { plan.report.refused.push(fn + ': no binding ' + old); continue; }
    const why = targets.map((binding) => refusal(analysis, binding, name)).find((reason) => reason !== null);
    if (why !== undefined) { plan.report.refused.push(fn + ': ' + old + ' -> ' + name + ': ' + why); continue; }
    let count = 0;
    for (const binding of targets) {
      for (const use of analysis.refs.filter((candidate) => candidate.decl === binding)) {
        plan.edits.push({ a: analysis.toks[use.t].a, b: analysis.toks[use.t].b, text: use.shorthand ? old + ': ' + name : name });
        count++;
      }
    }
    plan.report.renamed.push({ fn, old, name, count });
  }
}

// The renamed source and a report { renamed: [{ fn, old, name, count }], refused: [text] }.
export function rename(src, map) {
  const analysis = analyse(src);
  analysis.src = src;
  const by_key = new Map([...function_keys(analysis)].map(([scope, k]) => [k, scope]));
  const plan = { edits: [], report: { renamed: [], refused: [] } };
  for (const [fn, names] of Object.entries(map)) {
    const scope = by_key.get(fn);
    if (scope === undefined) {
      plan.report.refused.push('no function ' + fn + ' (' + [...by_key.keys()].slice(0, 8).join(', ') + ' ...)');
      continue;
    }
    rename_in_function(analysis, fn, names, scope, plan);
  }
  const { edits, report } = plan;
  const distinct = [...new Map(edits.map((edit) => [edit.a, edit])).values()].sort((left, right) => right.a - left.a);
  let out = src;
  for (const edit of distinct) out = out.slice(0, edit.a) + edit.text + out.slice(edit.b);
  return { out, report, comments: analysis.comments };
}

// The module as a list of strings with every binding and each use of it replaced by the number of its declaration, comments left out.
export function canonical(src) {
  const analysis = analyse(src);
  const at = new Map(analysis.refs.map((use) => [use.t, use]));
  const index = new Map(analysis.decls.map((binding, index) => [binding, index]));
  const out = [];
  for (let token = 0; token < analysis.toks.length; token++) {
    const use = at.get(token);
    const tag = use !== undefined && use.decl !== null ? '#' + index.get(use.decl) : null;
    if (tag === null) {
      out.push(analysis.toks[token].s);
    } else if (use.shorthand) {
      out.push(analysis.toks[token].s, ':', tag);
    } else out.push(tag);
  }
  return out;
}

// Are the two sources the same code up to the names of their bindings? Returns null, or the first token that differs.
export function difference(before, after) {
  const before_tokens = canonical(before);
  const after_tokens = canonical(after);
  const shared = Math.min(before_tokens.length, after_tokens.length);
  for (let i = 0; i < shared; i++) {
    if (before_tokens[i] !== after_tokens[i]) return 'token ' + i + ': ' + before_tokens[i] + ' vs ' + after_tokens[i];
  }
  return before_tokens.length === after_tokens.length ? null : 'length ' + before_tokens.length + ' vs ' + after_tokens.length;
}

// The one-letter bindings per function, as the map names them: [{ fn, name, kind, line, uses }].
export function listing(src) {
  const analysis = analyse(src);
  analysis.src = src;
  const keys = function_keys(analysis);
  const out = [];
  for (const binding of analysis.decls) {
    if (binding.name.length !== 1 || PASSES.has(binding.name) || binding.name === '_' || binding.kind === 'function') continue;
    const scope = analysis.function_scope(binding.scope);
    out.push({ fn: keys.get(scope), name: binding.name, kind: binding.kind, line: line_of(analysis, binding.toks[0]),
      uses: analysis.refs.filter((use) => use.decl === binding).length });
  }
  return out;
}

// The comments that name an old binding as a word, for the job to correct: [{ line, old }].
export function comment_hints(src, comments, renamed) {
  const out = [];
  for (const comment of comments) {
    const line = src.slice(0, comment.a).split('\n').length;
    for (const old of new Set(renamed.map((rename) => rename.old))) {
      const found = [...comment.s.matchAll(new RegExp('(?<![\\w$.\'’])' + old + '(?![\\w$\'’])', 'g'))];
      if (found.length > 0) out.push({ line, old });
    }
  }
  return out;
}

function main(args) {
  const files = args.filter((argument) => !argument.startsWith('--'));
  if (args.includes('--list')) {
    for (const file of files) {
      const rows = listing(readFileSync(file, 'utf8'));
      const by_fn = new Map();
      for (const row of rows) by_fn.set(row.fn, [...(by_fn.get(row.fn) || []), row]);
      for (const [fn, list] of by_fn) console.log(file + ' ' + fn + ': '
        + list.map((row) => row.name + (row.kind === 'parameter' ? '(p' : '(l') + row.line + ',' + row.uses + ')').join(' '));
    }
    return 0;
  }
  const root = args.includes('--root') ? args[args.indexOf('--root') + 1] : '.';
  const map_file = files.find((file) => file !== root);
  const map = JSON.parse(readFileSync(map_file, 'utf8'));
  let bad = 0;
  for (const [file, fns] of Object.entries(map)) {
    const path = root + '/' + file;
    const src = readFileSync(path, 'utf8');
    const { out, report, comments } = rename(src, fns);
    const differs = difference(src, out);
    if (report.refused.length > 0 || differs !== null) {
      bad = 1;
      console.log(file + ': NOT written: ' + [...report.refused,
        ...(differs === null ? [] : ['not the same code: ' + differs])].join('; '));
      continue;
    }
    console.log(file + ': ' + report.renamed.reduce((count, renamed) => count + 1, 0) + ' names ('
      + report.renamed.map((renamed) => renamed.fn + ' ' + renamed.old + '->' + renamed.name + 'x' + renamed.count).join(', ')
      + '): renamed only');
    for (const hint of comment_hints(src, comments, report.renamed)) console.log('  comment line ' + hint.line + ' names ' + hint.old);
    if (args.includes('--write')) writeFileSync(path, out);
  }
  return bad;
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exit(main(process.argv.slice(2)));
