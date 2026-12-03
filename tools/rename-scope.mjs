// Reads a JavaScript module's bindings (parameters and locals) and where each one is used, for tools/rename-locals.mjs.
// The repo has no parser, so this is a token reader with scopes: it knows what the code of src/ uses (functions, arrows, methods, const/let/var,
// destructuring, for and catch bindings, template text), not the whole language (no class fields, no labels, no `with`).
// A scope is a token range: the module, every `{ }`, every function from its `(` to the end of its body, every `for (...)` and every `catch (...)`.
// A name resolves to the nearest scope that declares it, or to nothing (a global or an import).
export const RESERVED = new Set(['break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum',
  'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super', 'switch',
  'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'await', 'async', 'of', 'undefined',
  'arguments', 'eval']);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'instanceof', 'yield', 'await']);
const OPS = ['>>>=', '===', '!==', '...', '**=', '&&=', '||=', '??=', '<<=', '>>=', '>>>', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>'];
const OPEN = new Set(['(', '[', '{', '${']);
const CLOSE = new Set([')', ']', '}']);
const STATEMENT_WORDS = new Set(['const', 'let', 'var', 'function', 'if', 'for', 'while', 'return', 'export', 'import', 'class', 'switch', 'try', 'throw']);

// The code tokens { type, s, a, b, nl } (type id, num, str, tpl, re or p; nl: a newline came before) and the comments { s, a }.
export function tokenize(src) {
  const toks = [];
  const comments = [];
  const braces = [];
  let i = 0;
  let nl = false;
  const push = (type, a, b) => { toks.push({ type, s: src.slice(a, b), a, b, nl }); nl = false; i = b; };
  // Template text from `from` (the token starts at `a`): up to the closing backtick or the next `${`.
  const template = (a, from) => {
    let j = from;
    while (j < src.length && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
    if (src[j] === '`') { push('tpl', a, j + 1); return; }
    push('tpl', a, j);
    push('p', j, j + 2);
    braces.push('tpl');
  };
  const regex_allowed = () => {
    const p = toks[toks.length - 1];
    if (p === undefined) return true;
    if (p.type === 'p') return !CLOSE.has(p.s);
    return p.type === 'id' && REGEX_AFTER_WORD.has(p.s);
  };
  const line_comment = () => { const e = src.indexOf('\n', i); const j = e < 0 ? src.length : e; comments.push({ s: src.slice(i, j), a: i }); i = j; };
  const block_comment = () => { const e = src.indexOf('*/', i + 2); const j = e < 0 ? src.length : e + 2; comments.push({ s: src.slice(i, j), a: i }); i = j; };
  const regex = () => {
    let j = i + 1;
    let in_class = false;
    while (j < src.length && (in_class || src[j] !== '/')) {
      if (src[j] === '\\') j++;
      else if (src[j] === '[') in_class = true;
      else if (src[j] === ']') in_class = false;
      j++;
    }
    j++;
    while (/[a-z]/.test(src[j] ?? '')) j++;
    push('re', i, j);
  };
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { nl = true; i++; }
    else if (/\s/.test(c)) i++;
    else if (c === '/' && src[i + 1] === '/') line_comment();
    else if (c === '/' && src[i + 1] === '*') block_comment();
    else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      push('str', i, j + 1);
    } else if (c === '`') template(i, i + 1);
    else if (c === '/' && regex_allowed()) regex();
    else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      let j = i + 1;
      while (/[\w.]/.test(src[j] ?? '') && !(src[j] === '.' && src[j + 1] === '.')) j++;
      push('num', i, j);
    } else if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (/[\w$]/.test(src[j] ?? '')) j++;
      push('id', i, j);
    } else if (c === '}' && braces[braces.length - 1] === 'tpl') {
      braces.pop();
      const a = i + 1;
      push('p', i, a);
      template(a, a);
    } else {
      if (c === '{') braces.push('b');
      if (c === '}') braces.pop();
      push('p', i, i + (OPS.find((o) => src.startsWith(o, i)) ?? c).length);
    }
  }
  return { toks, comments };
}

// The scopes and bindings of a source text: { toks, comments, scopes, decls, refs, fn_key, function_scope }.
// decl: { name, kind (parameter, local, function), toks: [token index], scope, shorthand: Set of token index }.
// ref: { t: token index, decl (or null), shorthand: true when the name stands alone as an object's key and value }.
export function analyse(src) {
  const { toks, comments } = tokenize(src);
  const n = toks.length;
  const is = (t, s) => t >= 0 && t < n && toks[t].type === 'p' && toks[t].s === s;
  const word = (t, s) => t >= 0 && t < n && toks[t].type === 'id' && toks[t].s === s;
  const partner = new Array(n).fill(-1);
  const encl = new Array(n).fill(-1);
  const stack = [];
  for (let t = 0; t < n; t++) {
    if (toks[t].type === 'p' && CLOSE.has(toks[t].s) && stack.length > 0) { const o = stack.pop(); partner[o] = t; partner[t] = o; }
    encl[t] = stack.length > 0 ? stack[stack.length - 1] : -1;
    if (toks[t].type === 'p' && OPEN.has(toks[t].s)) stack.push(t);
  }
  const after_group = (t) => (toks[t].type === 'p' && OPEN.has(toks[t].s) && partner[t] >= 0 ? partner[t] + 1 : t + 1);
  const scopes = [{ start: 0, end: n - 1, parent: null, fn: false, name: null, decls: new Map(), root: true }];
  const add_scope = (start, end, fn, name) => {
    const s = { start, end, parent: null, fn, name, decls: new Map(), root: false, at: toks[start].a };
    scopes.push(s);
    return s;
  };
  // Is the `{` at t an object (a literal or a pattern), not a block?
  const object_brace = (o) => {
    if (!is(o, '{')) return false;
    const p = toks[o - 1];
    if (p === undefined) return false;
    if (p.type === 'p') return ![')', '=>', ';', '{', '}'].includes(p.s);
    return !['else', 'try', 'finally', 'do'].includes(p.s);
  };
  // The last token of the expression body of an arrow whose body starts at t.
  const expression_end = (t) => {
    let q = 0;
    for (let u = t; u < n; u = after_group(u)) {
      const k = toks[u];
      if (k.type === 'p' && (CLOSE.has(k.s) || k.s === ';' || k.s === ',')) return u - 1;
      if (is(u, '?')) q++;
      if (is(u, ':') && q-- === 0) return u - 1;
      if (u > t && k.nl && k.type === 'id' && STATEMENT_WORDS.has(k.s)) return u - 1;
    }
    return n - 1;
  };
  const statement_end = (t) => {
    if (is(t, '{')) return partner[t];
    for (let u = t; u < n; u = after_group(u)) if (is(u, ';')) return u;
    return n - 1;
  };
  // The end of the `= expression` at u (u itself when there is none): the token that ends it, a `,` `;` or a closer.
  const skip_default = (u, close) => {
    if (!is(u, '=')) return u;
    let v = u + 1;
    while (v < close && !is(v, ',') && !is(v, ';') && !(toks[v].type === 'p' && CLOSE.has(toks[v].s)) && !(toks[v].nl && toks[v].type === 'id' && STATEMENT_WORDS.has(toks[v].s))) v = after_group(v);
    return Math.min(v, close);
  };
  // The binding tokens of the pattern at t, pushed on out as { t, shorthand }; the index after the pattern.
  const pattern_names = (t, out) => {
    if (toks[t]?.type === 'id') { out.push({ t, shorthand: false }); return t + 1; }
    if (!is(t, '[') && !is(t, '{')) return t + 1;
    const close = partner[t];
    const in_object = is(t, '{');
    let u = t + 1;
    while (u < close) {
      if (is(u, ',')) { u++; continue; }
      if (is(u, '...')) { u = pattern_names(u + 1, out); continue; }
      if (in_object && is(u, '[')) u = partner[u] + 1;
      else if (in_object && !is(u + 1, ':')) { out.push({ t: u, shorthand: true }); u = skip_default(u + 1, close); continue; }
      else if (in_object) u++;
      if (is(u, ':')) u++;
      u = pattern_names(u, out);
      u = skip_default(u, close);
    }
    return close + 1;
  };
  const function_name = (open) => {   // the name a function whose parameters start at `open` is known by, else null
    let p = open - 1;
    if (word(p, 'async')) p--;
    if (word(p, 'function')) p--;
    if ((is(p, '=') || is(p, ':')) && toks[p - 1]?.type === 'id') return toks[p - 1].s;
    return null;
  };
  const functions = [];   // { open, close, end, name, decl_at, params }
  const method_names = new Set();
  for (let t = 0; t < n; t++) {
    const k = toks[t];
    if (is(t, '{') || is(t, '${')) add_scope(t, partner[t], false, null);
    if (word(t, 'function') && !is(t - 1, '.')) {
      let u = t + 1;
      if (is(u, '*')) u++;
      const named = toks[u]?.type === 'id';
      const open = named ? u + 1 : u;
      if (is(open, '(') && is(partner[open] + 1, '{')) {
        functions.push({ open, close: partner[open], end: partner[partner[open] + 1], name: named ? toks[u].s : null, decl_at: named ? u : -1 });
      }
    } else if (is(t, '=>')) {
      const end = is(t + 1, '{') ? partner[t + 1] : expression_end(t + 1);
      if (is(t - 1, ')')) functions.push({ open: partner[t - 1], close: t - 1, end, name: null, decl_at: -1 });
      else if (toks[t - 1]?.type === 'id') functions.push({ open: t - 1, close: t - 1, end, name: null, decl_at: -1, single: true });
    } else if (k.type === 'id' && !RESERVED.has(k.s) && is(t + 1, '(') && is(partner[t + 1] + 1, '{') && !is(t - 1, '.') && !word(t - 1, 'function')) {
      functions.push({ open: t + 1, close: partner[t + 1], end: partner[partner[t + 1] + 1], name: k.s, decl_at: -1 });
      method_names.add(t);
    } else if (word(t, 'catch') && is(t + 1, '(')) {
      functions.push({ open: t + 1, close: partner[t + 1], end: partner[partner[t + 1] + 1], name: null, decl_at: -1, catch: true });
    } else if (word(t, 'for') && (is(t + 1, '(') || (word(t + 1, 'await') && is(t + 2, '(')))) {
      const open = is(t + 1, '(') ? t + 1 : t + 2;
      add_scope(open, statement_end(partner[open] + 1), false, null);
    }
  }
  for (const f of functions) {
    f.params = [];
    if (f.single) f.params.push({ t: f.open, shorthand: false });
    for (let u = f.open + 1; !f.single && u < f.close;) {
      if (is(u, ',') || is(u, '...')) { u++; continue; }
      u = skip_default(pattern_names(u, f.params), f.close);
    }
    f.scope = add_scope(f.open, f.end, !f.catch, f.name ?? function_name(f.open));
  }
  scopes.sort((a, b) => a.start - b.start || b.end - a.end);
  const scope_of = new Array(n).fill(scopes[0]);
  const open_scopes = [];
  let next = 0;
  for (let t = 0; t < n; t++) {
    while (open_scopes.length > 0 && open_scopes[open_scopes.length - 1].end < t) open_scopes.pop();
    while (next < scopes.length && scopes[next].start <= t) {
      const s = scopes[next++];
      if (!s.root) s.parent = open_scopes[open_scopes.length - 1] ?? scopes[0];
      open_scopes.push(s);
    }
    scope_of[t] = open_scopes[open_scopes.length - 1];
  }
  const decls = [];
  const declare = (name, kind, t, scope, shorthand) => {
    let d = scope.decls.get(name);
    if (d === undefined) { d = { name, kind, toks: [], scope, shorthand: new Set() }; scope.decls.set(name, d); decls.push(d); }
    d.toks.push(t);
    if (shorthand) d.shorthand.add(t);
  };
  const function_scope = (s) => { let r = s; while (!r.fn && !r.root) r = r.parent; return r; };
  for (const f of functions) {
    for (const p of f.params) declare(toks[p.t].s, f.catch ? 'local' : 'parameter', p.t, f.scope, p.shorthand);
    if (f.decl_at >= 0) declare(toks[f.decl_at].s, 'function', f.decl_at, scope_of[f.decl_at], false);
  }
  for (let t = 0; t < n; t++) {
    if (!(toks[t].type === 'id' && ['const', 'let', 'var'].includes(toks[t].s)) || is(t - 1, '.')) continue;
    const home = toks[t].s === 'var' ? function_scope(scope_of[t]) : scope_of[t];
    for (let u = t + 1; u < n;) {
      const names = [];
      u = skip_default(pattern_names(u, names), n);
      for (const p of names) declare(toks[p.t].s, 'local', p.t, home, p.shorthand);
      if (!is(u, ',')) break;
      u++;
    }
  }
  const lookup = (name, scope) => { for (let s = scope; s !== null; s = s.parent) { const d = s.decls.get(name); if (d !== undefined) return d; } return null; };
  const declared_at = new Set(decls.flatMap((d) => d.toks));
  const shorthand_at = new Set(decls.flatMap((d) => [...d.shorthand]));
  const refs = [];
  for (let t = 0; t < n; t++) {
    const k = toks[t];
    if (k.type !== 'id' || is(t - 1, '.') || is(t - 1, '?.') || method_names.has(t)) continue;
    const key_place = is(t - 1, '{') || is(t - 1, ',');
    if (key_place && is(t + 1, ':') && !declared_at.has(t)) continue;
    if (RESERVED.has(k.s) && !declared_at.has(t)) continue;
    const alone = key_place && object_brace(encl[t]) && (is(t + 1, ',') || is(t + 1, '}') || is(t + 1, '='));
    refs.push({ t, decl: lookup(k.s, scope_of[t]), shorthand: alone || shorthand_at.has(t) });
  }
  // The dotted names of the functions around a scope, innermost last (anonymous ones `@line`); the module is `<module>`.
  const fn_key = (scope) => {
    const parts = [];
    for (let s = function_scope(scope); !s.root; s = function_scope(s.parent)) parts.unshift(s.name ?? '@' + (src.slice(0, s.at).split('\n').length));
    return parts.length === 0 ? '<module>' : parts.join('.');
  };
  return { toks, comments, scopes, decls, refs, fn_key, function_scope, lookup };
}
