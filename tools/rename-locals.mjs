// Renames the parameters and locals of the functions of a module, with every use, and proves the module is the same code.
// usage: node tools/rename-locals.mjs --list <file...>             the functions and their one-letter bindings, as the map names them
//        node tools/rename-locals.mjs <map.json> [--root <dir>] [--write]
// The map is { "<file under root>": { "<function>": { "<old>": "<new>" } } }. A function is named by its dotted path (`draw.fill`), an arrow held by
// a const or a key by that name, an anonymous one `@<line>`; two functions of one path are `path#1`, `path#2` (--list prints them as they are).
// A rename applies to every binding of that name the function itself declares (its parameters and its locals), not to a nested function's own.
// A rename is refused when the new name is already declared in the scope, would capture a use of another binding, would shadow a global or an import,
// is a reserved word, or is a module-level binding. After the renames the file's token stream is read again with every binding replaced by the
// number of its declaration (comments left out): the file is written only when that stream is identical before and after: `renamed only`.
// Comments naming a renamed binding are not edited here (they are listed, the job corrects them by hand).
import { readFileSync, writeFileSync } from 'node:fs';
import { analyse, RESERVED } from './rename-scope.mjs';

const PASSES = new Set(['x', 'y', 'i', 'j', 'k']);

// The key of each function scope of the analysis: its dotted path, `#n` after it when two functions share one.
function function_keys(a) {
  const scopes = a.scopes.filter((s) => s.fn);
  const keys = new Map();
  const count = new Map();
  for (const s of scopes) { const k = a.fn_key(s); count.set(k, (count.get(k) || 0) + 1); }
  const seen = new Map();
  for (const s of scopes) {
    const k = a.fn_key(s);
    const nth = (seen.get(k) || 0) + 1;
    seen.set(k, nth);
    keys.set(s, count.get(k) > 1 ? k + '#' + nth : k);
  }
  return keys;
}

// The scope that is innermost at each token (the analysis keeps the scopes as ranges).
function innermost(a, t) {
  let best = a.scopes[0];
  for (const s of a.scopes) if (s.start <= t && t <= s.end && s.start >= best.start && s.end <= best.end) best = s;
  return best;
}

// Why renaming the binding d to `name` is refused, or null.
function refusal(a, d, name) {
  if (RESERVED.has(name) || !/^[A-Za-z_$][\w$]*$/.test(name)) return name + ' is not a usable name';
  if (d.scope.decls.has(name)) return name + ' is already declared in the same scope';
  const mine = a.refs.filter((r) => r.decl === d);
  for (const r of mine) {
    for (let s = innermost(a, r.t); s !== d.scope; s = s.parent) {
      if (s.decls.has(name)) return name + ' is declared between a use (line ' + line_of(a, r.t) + ') and the binding: the use would read it';
    }
  }
  for (const r of a.refs) {
    if (a.toks[r.t].s !== name || r.decl === d) continue;
    const inside = r.t >= d.scope.start && r.t <= d.scope.end;
    const owner = r.decl === null ? null : r.decl.scope;
    const nested = owner !== null && owner !== d.scope && owner.start >= d.scope.start && owner.end <= d.scope.end;
    if (inside && !nested) return name + ' is used on line ' + line_of(a, r.t) + ' (' + (r.decl === null ? 'a global or an import' : 'a name outside') + '): the renamed binding would shadow it';
  }
  return null;
}

function line_of(a, t) {
  return a.src.slice(0, a.toks[t].a).split('\n').length;
}

// The renamed source and a report { renamed: [{ fn, old, name, count }], refused: [text] }.
export function rename(src, map) {
  const a = analyse(src);
  a.src = src;
  const keys = function_keys(a);
  const by_key = new Map([...keys].map(([s, k]) => [k, s]));
  const edits = [];
  const report = { renamed: [], refused: [] };
  for (const [fn, names] of Object.entries(map)) {
    const scope = by_key.get(fn);
    if (scope === undefined) { report.refused.push('no function ' + fn + ' (' + [...by_key.keys()].slice(0, 8).join(', ') + ' ...)'); continue; }
    for (const [old, name] of Object.entries(names)) {
      const targets = a.decls.filter((d) => d.name === old && d.kind !== 'function' && a.function_scope(d.scope) === scope);
      if (targets.length === 0) { report.refused.push(fn + ': no binding ' + old); continue; }
      const why = targets.map((d) => refusal(a, d, name)).find((w) => w !== null);
      if (why !== undefined) { report.refused.push(fn + ': ' + old + ' -> ' + name + ': ' + why); continue; }
      let count = 0;
      for (const d of targets) {
        for (const r of a.refs.filter((u) => u.decl === d)) {
          edits.push({ a: a.toks[r.t].a, b: a.toks[r.t].b, text: r.shorthand ? old + ': ' + name : name });
          count++;
        }
      }
      report.renamed.push({ fn, old, name, count });
    }
  }
  const distinct = [...new Map(edits.map((e) => [e.a, e])).values()].sort((p, q) => q.a - p.a);
  let out = src;
  for (const e of distinct) out = out.slice(0, e.a) + e.text + out.slice(e.b);
  return { out, report, comments: a.comments };
}

// The module as a list of strings with every binding and each use of it replaced by the number of its declaration, comments left out.
export function canonical(src) {
  const a = analyse(src);
  const at = new Map(a.refs.map((r) => [r.t, r]));
  const index = new Map(a.decls.map((d, n) => [d, n]));
  const out = [];
  for (let t = 0; t < a.toks.length; t++) {
    const r = at.get(t);
    const tag = r !== undefined && r.decl !== null ? '#' + index.get(r.decl) : null;
    if (tag === null) {
      out.push(a.toks[t].s);
    } else if (r.shorthand) {
      out.push(a.toks[t].s, ':', tag);
    } else out.push(tag);
  }
  return out;
}

// Are the two sources the same code up to the names of their bindings? Returns null, or the first token that differs.
export function difference(before, after) {
  const p = canonical(before);
  const q = canonical(after);
  const n = Math.min(p.length, q.length);
  for (let i = 0; i < n; i++) if (p[i] !== q[i]) return 'token ' + i + ': ' + p[i] + ' vs ' + q[i];
  return p.length === q.length ? null : 'length ' + p.length + ' vs ' + q.length;
}

// The one-letter bindings per function, as the map names them: [{ fn, name, kind, line, uses }].
export function listing(src) {
  const a = analyse(src);
  a.src = src;
  const keys = function_keys(a);
  const out = [];
  for (const d of a.decls) {
    if (d.name.length !== 1 || PASSES.has(d.name) || d.name === '_' || d.kind === 'function') continue;
    const scope = a.function_scope(d.scope);
    out.push({ fn: keys.get(scope) ?? '<module>', name: d.name, kind: d.kind, line: line_of(a, d.toks[0]), uses: a.refs.filter((r) => r.decl === d).length });
  }
  return out;
}

// The comments that name an old binding as a word, for the job to correct: [{ line, old }].
export function comment_hints(src, comments, renamed) {
  const out = [];
  for (const c of comments) {
    const line = src.slice(0, c.a).split('\n').length;
    for (const old of new Set(renamed.map((r) => r.old))) {
      const found = [...c.s.matchAll(new RegExp('(?<![\\w$.\'’])' + old + '(?![\\w$\'’])', 'g'))];
      if (found.length > 0) out.push({ line, old });
    }
  }
  return out;
}

function main(args) {
  const files = args.filter((s) => !s.startsWith('--'));
  if (args.includes('--list')) {
    for (const f of files) {
      const rows = listing(readFileSync(f, 'utf8'));
      const by_fn = new Map();
      for (const r of rows) by_fn.set(r.fn, [...(by_fn.get(r.fn) || []), r]);
      for (const [fn, list] of by_fn) console.log(f + ' ' + fn + ': ' + list.map((r) => r.name + (r.kind === 'parameter' ? '(p' : '(l') + r.line + ',' + r.uses + ')').join(' '));
    }
    return 0;
  }
  const root = args.includes('--root') ? args[args.indexOf('--root') + 1] : '.';
  const map_file = files.find((f) => f !== root);
  const map = JSON.parse(readFileSync(map_file, 'utf8'));
  let bad = 0;
  for (const [file, fns] of Object.entries(map)) {
    const path = root + '/' + file;
    const src = readFileSync(path, 'utf8');
    const { out, report, comments } = rename(src, fns);
    const differs = difference(src, out);
    if (report.refused.length > 0 || differs !== null) {
      bad = 1;
      console.log(file + ': NOT written: ' + [...report.refused, ...(differs === null ? [] : ['not the same code: ' + differs])].join('; '));
      continue;
    }
    console.log(file + ': ' + report.renamed.reduce((s, r) => s + 1, 0) + ' names (' + report.renamed.map((r) => r.fn + ' ' + r.old + '->' + r.name + 'x' + r.count).join(', ') + '): renamed only');
    for (const h of comment_hints(src, comments, report.renamed)) console.log('  comment line ' + h.line + ' names ' + h.old);
    if (args.includes('--write')) writeFileSync(path, out);
  }
  return bad;
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exit(main(process.argv.slice(2)));
