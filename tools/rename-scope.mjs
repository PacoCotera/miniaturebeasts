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
  const push = (type, start, end) => { toks.push({ type, s: src.slice(start, end), a: start, b: end, nl }); nl = false; i = end; };
  // Template text from `from` (the token starts at `a`): up to the closing backtick or the next `${`.
  const template = (start, from) => {
    let j = from;
    while (j < src.length && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
    if (src[j] === '`') { push('tpl', start, j + 1); return; }
    push('tpl', start, j);
    push('p', j, j + 2);
    braces.push('tpl');
  };
  const regex_allowed = () => {
    const previous = toks[toks.length - 1];
    if (previous === undefined) return true;
    if (previous.type === 'p') return !CLOSE.has(previous.s);
    return previous.type === 'id' && REGEX_AFTER_WORD.has(previous.s);
  };
  const line_comment = () => { const line_end = src.indexOf('\n', i); const j = line_end < 0 ? src.length : line_end; comments.push({ s: src.slice(i, j), a: i }); i = j; };
  const block_comment = () => { const close_at = src.indexOf('*/', i + 2); const j = close_at < 0 ? src.length : close_at + 2; comments.push({ s: src.slice(i, j), a: i }); i = j; };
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
    const char = src[i];
    if (char === '\n') { nl = true; i++; }
    else if (/\s/.test(char)) i++;
    else if (char === '/' && src[i + 1] === '/') line_comment();
    else if (char === '/' && src[i + 1] === '*') block_comment();
    else if (char === '"' || char === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== char) j += src[j] === '\\' ? 2 : 1;
      push('str', i, j + 1);
    } else if (char === '`') template(i, i + 1);
    else if (char === '/' && regex_allowed()) regex();
    else if (/[0-9]/.test(char) || (char === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      let j = i + 1;
      while (/[\w.]/.test(src[j] ?? '') && !(src[j] === '.' && src[j + 1] === '.')) j++;
      push('num', i, j);
    } else if (/[A-Za-z_$]/.test(char)) {
      let j = i + 1;
      while (/[\w$]/.test(src[j] ?? '')) j++;
      push('id', i, j);
    } else if (char === '}' && braces[braces.length - 1] === 'tpl') {
      braces.pop();
      const start = i + 1;
      push('p', i, start);
      template(start, start);
    } else {
      if (char === '{') braces.push('b');
      if (char === '}') braces.pop();
      push('p', i, i + (OPS.find((operator) => src.startsWith(operator, i)) ?? char).length);
    }
  }
  return { toks, comments };
}

// The scopes and bindings of a source text: { toks, comments, scopes, decls, refs, fn_key, function_scope }.
// decl: { name, kind (parameter, local, function), toks: [token index], scope, shorthand: Set of token index }.
// ref: { t: token index, decl (or null), shorthand: true when the name stands alone as an object's key and value }.
export function analyse(src) {
  const { toks, comments } = tokenize(src);
  const token_count = toks.length;
  const is = (at, text) => at >= 0 && at < token_count && toks[at].type === 'p' && toks[at].s === text;
  const word = (at, text) => at >= 0 && at < token_count && toks[at].type === 'id' && toks[at].s === text;
  const partner = new Array(token_count).fill(-1);
  const encl = new Array(token_count).fill(-1);
  const stack = [];
  for (let i = 0; i < token_count; i++) {
    if (toks[i].type === 'p' && CLOSE.has(toks[i].s) && stack.length > 0) { const top = stack.pop(); partner[top] = i; partner[i] = top; }
    encl[i] = stack.length > 0 ? stack[stack.length - 1] : -1;
    if (toks[i].type === 'p' && OPEN.has(toks[i].s)) stack.push(i);
  }
  const after_group = (at) => (toks[at].type === 'p' && OPEN.has(toks[at].s) && partner[at] >= 0 ? partner[at] + 1 : at + 1);
  const scopes = [{ start: 0, end: token_count - 1, parent: null, fn: false, name: null, decls: new Map(), root: true }];
  const add_scope = (start, end, fn, name) => {
    const scope = { start, end, parent: null, fn, name, decls: new Map(), root: false, at: toks[start].a };
    scopes.push(scope);
    return scope;
  };
  // Is the `{` at t an object (a literal or a pattern), not a block?
  const object_brace = (at) => {
    if (!is(at, '{')) return false;
    const before = toks[at - 1];
    if (before === undefined) return false;
    if (before.type === 'p') return ![')', '=>', ';', '{', '}'].includes(before.s);
    return !['else', 'try', 'finally', 'do'].includes(before.s);
  };
  // The last token of the expression body of an arrow whose body starts at t.
  const expression_end = (at) => {
    let open_ternaries = 0;
    for (let scan = at; scan < token_count; scan = after_group(scan)) {
      const k = toks[scan];
      if (k.type === 'p' && (CLOSE.has(k.s) || k.s === ';' || k.s === ',')) return scan - 1;
      if (is(scan, '?')) open_ternaries++;
      if (is(scan, ':') && open_ternaries-- === 0) return scan - 1;
      if (scan > at && k.nl && k.type === 'id' && STATEMENT_WORDS.has(k.s)) return scan - 1;
    }
    return token_count - 1;
  };
  const statement_end = (at) => {
    if (is(at, '{')) return partner[at];
    for (let scan = at; scan < token_count; scan = after_group(scan)) if (is(scan, ';')) return scan;
    return token_count - 1;
  };
  // The end of the `= expression` at u (u itself when there is none): the token that ends it, a `,` `;` or a closer.
  const skip_default = (at, close) => {
    if (!is(at, '=')) return at;
    let scan = at + 1;
    while (scan < close && !is(scan, ',') && !is(scan, ';') && !(toks[scan].type === 'p' && CLOSE.has(toks[scan].s)) && !(toks[scan].nl && toks[scan].type === 'id' && STATEMENT_WORDS.has(toks[scan].s))) scan = after_group(scan);
    return Math.min(scan, close);
  };
  // The binding tokens of the pattern at t, pushed on out as { t, shorthand }; the index after the pattern.
  const pattern_names = (at, out) => {
    if (toks[at]?.type === 'id') { out.push({ t: at, shorthand: false }); return at + 1; }
    if (!is(at, '[') && !is(at, '{')) return at + 1;
    const close = partner[at];
    const in_object = is(at, '{');
    let scan = at + 1;
    while (scan < close) {
      if (is(scan, ',')) { scan++; continue; }
      if (is(scan, '...')) { scan = pattern_names(scan + 1, out); continue; }
      if (in_object && is(scan, '[')) scan = partner[scan] + 1;
      else if (in_object && !is(scan + 1, ':')) { out.push({ t: scan, shorthand: true }); scan = skip_default(scan + 1, close); continue; }
      else if (in_object) scan++;
      if (is(scan, ':')) scan++;
      scan = pattern_names(scan, out);
      scan = skip_default(scan, close);
    }
    return close + 1;
  };
  const function_name = (open) => {   // the name a function whose parameters start at `open` is known by, else null
    let scan = open - 1;
    if (word(scan, 'async')) scan--;
    if (word(scan, 'function')) scan--;
    if ((is(scan, '=') || is(scan, ':')) && toks[scan - 1]?.type === 'id') return toks[scan - 1].s;
    return null;
  };
  const functions = [];   // { open, close, end, name, decl_at, params }
  const method_names = new Set();
  for (let i = 0; i < token_count; i++) {
    const k = toks[i];
    if (is(i, '{') || is(i, '${')) add_scope(i, partner[i], false, null);
    if (word(i, 'function') && !is(i - 1, '.')) {
      let scan = i + 1;
      if (is(scan, '*')) scan++;
      const named = toks[scan]?.type === 'id';
      const open = named ? scan + 1 : scan;
      if (is(open, '(') && is(partner[open] + 1, '{')) {
        functions.push({ open, close: partner[open], end: partner[partner[open] + 1], name: named ? toks[scan].s : null, decl_at: named ? scan : -1 });
      }
    } else if (is(i, '=>')) {
      const end = is(i + 1, '{') ? partner[i + 1] : expression_end(i + 1);
      if (is(i - 1, ')')) functions.push({ open: partner[i - 1], close: i - 1, end, name: null, decl_at: -1 });
      else if (toks[i - 1]?.type === 'id') functions.push({ open: i - 1, close: i - 1, end, name: null, decl_at: -1, single: true });
    } else if (k.type === 'id' && !RESERVED.has(k.s) && is(i + 1, '(') && is(partner[i + 1] + 1, '{') && !is(i - 1, '.') && !word(i - 1, 'function')) {
      functions.push({ open: i + 1, close: partner[i + 1], end: partner[partner[i + 1] + 1], name: k.s, decl_at: -1 });
      method_names.add(i);
    } else if (word(i, 'catch') && is(i + 1, '(')) {
      functions.push({ open: i + 1, close: partner[i + 1], end: partner[partner[i + 1] + 1], name: null, decl_at: -1, catch: true });
    } else if (word(i, 'for') && (is(i + 1, '(') || (word(i + 1, 'await') && is(i + 2, '(')))) {
      const open = is(i + 1, '(') ? i + 1 : i + 2;
      add_scope(open, statement_end(partner[open] + 1), false, null);
    }
  }
  for (const fn of functions) {
    fn.params = [];
    if (fn.single) fn.params.push({ t: fn.open, shorthand: false });
    for (let scan = fn.open + 1; !fn.single && scan < fn.close;) {
      if (is(scan, ',') || is(scan, '...')) { scan++; continue; }
      scan = skip_default(pattern_names(scan, fn.params), fn.close);
    }
    fn.scope = add_scope(fn.open, fn.end, !fn.catch, fn.name ?? function_name(fn.open));
  }
  scopes.sort((left, right) => left.start - right.start || right.end - left.end);
  const scope_of = new Array(token_count).fill(scopes[0]);
  const open_scopes = [];
  let next = 0;
  for (let i = 0; i < token_count; i++) {
    while (open_scopes.length > 0 && open_scopes[open_scopes.length - 1].end < i) open_scopes.pop();
    while (next < scopes.length && scopes[next].start <= i) {
      const scope = scopes[next++];
      if (!scope.root) scope.parent = open_scopes[open_scopes.length - 1] ?? scopes[0];
      open_scopes.push(scope);
    }
    scope_of[i] = open_scopes[open_scopes.length - 1];
  }
  const decls = [];
  const declare = (name, kind, at, scope, shorthand) => {
    let decl = scope.decls.get(name);
    if (decl === undefined) { decl = { name, kind, toks: [], scope, shorthand: new Set() }; scope.decls.set(name, decl); decls.push(decl); }
    decl.toks.push(at);
    if (shorthand) decl.shorthand.add(at);
  };
  const function_scope = (scope) => { let owner = scope; while (!owner.fn && !owner.root) owner = owner.parent; return owner; };
  for (const fn of functions) {
    for (const bound of fn.params) declare(toks[bound.t].s, fn.catch ? 'local' : 'parameter', bound.t, fn.scope, bound.shorthand);
    if (fn.decl_at >= 0) declare(toks[fn.decl_at].s, 'function', fn.decl_at, scope_of[fn.decl_at], false);
  }
  for (let i = 0; i < token_count; i++) {
    if (!(toks[i].type === 'id' && ['const', 'let', 'var'].includes(toks[i].s)) || is(i - 1, '.')) continue;
    const home = toks[i].s === 'var' ? function_scope(scope_of[i]) : scope_of[i];
    for (let scan = i + 1; scan < token_count;) {
      const names = [];
      scan = skip_default(pattern_names(scan, names), token_count);
      for (const bound of names) declare(toks[bound.t].s, 'local', bound.t, home, bound.shorthand);
      if (!is(scan, ',')) break;
      scan++;
    }
  }
  const lookup = (name, scope) => { for (let walk = scope; walk !== null; walk = walk.parent) { const found = walk.decls.get(name); if (found !== undefined) return found; } return null; };
  const declared_at = new Set(decls.flatMap((decl) => decl.toks));
  const shorthand_at = new Set(decls.flatMap((decl) => [...decl.shorthand]));
  const refs = [];
  for (let i = 0; i < token_count; i++) {
    const k = toks[i];
    if (k.type !== 'id' || is(i - 1, '.') || is(i - 1, '?.') || method_names.has(i)) continue;
    const key_place = is(i - 1, '{') || is(i - 1, ',');
    if (key_place && is(i + 1, ':') && !declared_at.has(i)) continue;
    if (RESERVED.has(k.s) && !declared_at.has(i)) continue;
    const alone = key_place && object_brace(encl[i]) && (is(i + 1, ',') || is(i + 1, '}') || is(i + 1, '='));
    refs.push({ t: i, decl: lookup(k.s, scope_of[i]), shorthand: alone || shorthand_at.has(i) });
  }
  // The dotted names of the functions around a scope, innermost last (anonymous ones `@line`); the module is `<module>`.
  const fn_key = (scope) => {
    const parts = [];
    for (let outer = function_scope(scope); !outer.root; outer = function_scope(outer.parent)) parts.unshift(outer.name ?? '@' + (src.slice(0, outer.at).split('\n').length));
    return parts.length === 0 ? '<module>' : parts.join('.');
  };
  return { toks, comments, scopes, decls, refs, fn_key, function_scope, lookup };
}
