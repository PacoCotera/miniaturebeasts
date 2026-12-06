// Reads a JavaScript module's bindings (parameters and locals) and where each one is used, for tools/rename-locals.mjs.
// The repo has no parser, so this is a token reader with scopes: it knows what the code of src/
// uses (functions, arrows, methods, const/let/var,
// destructuring, for and catch bindings, template text), not the whole language (no class fields, no labels, no `with`).
// A scope is a token range: the module, every `{ }`, every function from its `(` to the end of its
// body, every `for (...)` and every `catch (...)`.
// A name resolves to the nearest scope that declares it, or to nothing (a global or an import).
export const RESERVED = new Set(['break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else',
  'enum',
  'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super',
    'switch',
  'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'await', 'async', 'of', 'undefined',
  'arguments', 'eval']);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'instanceof',
  'yield', 'await']);
const OPS = ['>>>=', '===', '!==', '...', '**=', '&&=', '||=', '??=', '<<=', '>>=', '>>>', '=>', '==', '!=', '<=', '>=', '&&', '||', '??',
  '?.', '++', '--',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>'];
const OPEN = new Set(['(', '[', '{', '${']);
const CLOSE = new Set([')', ']', '}']);
const STATEMENT_WORDS = new Set(['const', 'let', 'var', 'function', 'if', 'for', 'while', 'return', 'export', 'import', 'class', 'switch',
  'try', 'throw']);

// The scanner's state: the source, the read position, whether a newline came before the next token, and what has been read so far.
function new_scan(src) {
  return { src, pos: 0, newline: false, toks: [], comments: [], braces: [] };
}

function push_token(scan, type, start, end) {
  scan.toks.push({ type, s: scan.src.slice(start, end), a: start, b: end, nl: scan.newline });
  scan.newline = false;
  scan.pos = end;
}

// Template text from `from` (the token starts at `start`): up to the closing backtick or the next `${`.
function scan_template(scan, start, from) {
  const { src } = scan;
  let end = from;
  while (end < src.length && src[end] !== '`' && !(src[end] === '$' && src[end + 1] === '{')) end += src[end] === '\\' ? 2 : 1;
  if (src[end] === '`') { push_token(scan, 'tpl', start, end + 1); return; }
  push_token(scan, 'tpl', start, end);
  push_token(scan, 'p', end, end + 2);
  scan.braces.push('tpl');
}

// The `}` that closes a `${`: the template goes on after it.
function scan_template_resume(scan) {
  scan.braces.pop();
  const after = scan.pos + 1;
  push_token(scan, 'p', scan.pos, after);
  scan_template(scan, after, after);
}

// A `/` starts a regular expression when the token before it cannot end an expression.
function regex_allowed(toks) {
  const previous = toks[toks.length - 1];
  if (previous === undefined) return true;
  if (previous.type === 'p') return !CLOSE.has(previous.s);
  return previous.type === 'id' && REGEX_AFTER_WORD.has(previous.s);
}

function take_comment(scan, end) {
  scan.comments.push({ s: scan.src.slice(scan.pos, end), a: scan.pos });
  scan.pos = end;
}

function scan_line_comment(scan) {
  const newline_at = scan.src.indexOf('\n', scan.pos);
  take_comment(scan, newline_at < 0 ? scan.src.length : newline_at);
}

function scan_block_comment(scan) {
  const close_at = scan.src.indexOf('*/', scan.pos + 2);
  take_comment(scan, close_at < 0 ? scan.src.length : close_at + 2);
}

function scan_regex(scan) {
  const { src } = scan;
  let end = scan.pos + 1;
  let in_class = false;
  while (end < src.length && (in_class || src[end] !== '/')) {
    if (src[end] === '\\') end++;
    else if (src[end] === '[') in_class = true;
    else if (src[end] === ']') in_class = false;
    end++;
  }
  end++;
  while (/[a-z]/.test(src[end] ?? '')) end++;
  push_token(scan, 're', scan.pos, end);
}

function scan_string(scan, quote) {
  const { src } = scan;
  let end = scan.pos + 1;
  while (end < src.length && src[end] !== quote) end += src[end] === '\\' ? 2 : 1;
  push_token(scan, 'str', scan.pos, end + 1);
}

function scan_number(scan) {
  const { src } = scan;
  let end = scan.pos + 1;
  while (/[\w.]/.test(src[end] ?? '') && !(src[end] === '.' && src[end + 1] === '.')) end++;
  push_token(scan, 'num', scan.pos, end);
}

function scan_word(scan) {
  const { src } = scan;
  let end = scan.pos + 1;
  while (/[\w$]/.test(src[end] ?? '')) end++;
  push_token(scan, 'id', scan.pos, end);
}

// An operator (the longest of OPS) or a single punctuation character; it keeps the stack of open `{` for the templates.
function scan_punct(scan, char) {
  if (char === '{') scan.braces.push('b');
  if (char === '}') scan.braces.pop();
  const length = (OPS.find((op) => scan.src.startsWith(op, scan.pos)) ?? char).length;
  push_token(scan, 'p', scan.pos, scan.pos + length);
}

// A number, a word, the end of a `${ }` or punctuation.
function scan_other(scan, char) {
  const digit_next = /[0-9]/.test(scan.src[scan.pos + 1] ?? '');
  if (/[0-9]/.test(char) || (char === '.' && digit_next)) scan_number(scan);
  else if (/[A-Za-z_$]/.test(char)) scan_word(scan);
  else if (char === '}' && scan.braces[scan.braces.length - 1] === 'tpl') scan_template_resume(scan);
  else scan_punct(scan, char);
}

// A `/` starts a comment, a regular expression or is the division operator.
function scan_slash(scan) {
  const next = scan.src[scan.pos + 1];
  if (next === '/') scan_line_comment(scan);
  else if (next === '*') scan_block_comment(scan);
  else if (regex_allowed(scan.toks)) scan_regex(scan);
  else scan_punct(scan, '/');
}

function scan_next(scan) {
  const char = scan.src[scan.pos];
  if (char === '\n') { scan.newline = true; scan.pos++; }
  else if (/\s/.test(char)) scan.pos++;
  else if (char === '"' || char === "'") scan_string(scan, char);
  else if (char === '`') scan_template(scan, scan.pos, scan.pos + 1);
  else if (char === '/') scan_slash(scan);
  else scan_other(scan, char);
}

// The code tokens { type, s, a, b, nl } (type id, num, str, tpl, re or p; nl: a newline came before) and the comments { s, a }.
export function tokenize(src) {
  const scan = new_scan(src);
  while (scan.pos < src.length) scan_next(scan);
  return { toks: scan.toks, comments: scan.comments };
}

// The token stream with its bracket pairs, and the small questions the scope reader asks of it.
class TokenReader {
  constructor(toks) {
    this.toks = toks;
    this.n = toks.length;
    this.partner = new Array(this.n).fill(-1);   // the closer of an opener, the opener of a closer
    this.encl = new Array(this.n).fill(-1);      // the opener that holds each token
    this.pair_brackets();
  }

  pair_brackets() {
    const open = [];
    for (let at = 0; at < this.n; at++) {
      const tok = this.toks[at];
      if (tok.type === 'p' && CLOSE.has(tok.s) && open.length > 0) {
        const opener = open.pop();
        this.partner[opener] = at;
        this.partner[at] = opener;
      }
      this.encl[at] = open.length > 0 ? open[open.length - 1] : -1;
      if (tok.type === 'p' && OPEN.has(tok.s)) open.push(at);
    }
  }

  is(at, text) { return at >= 0 && at < this.n && this.toks[at].type === 'p' && this.toks[at].s === text; }

  word(at, text) { return at >= 0 && at < this.n && this.toks[at].type === 'id' && this.toks[at].s === text; }

  after_group(at) {
    const tok = this.toks[at];
    return tok.type === 'p' && OPEN.has(tok.s) && this.partner[at] >= 0 ? this.partner[at] + 1 : at + 1;
  }

  // Is the `{` at `open` an object (a literal or a pattern), not a block?
  object_brace(open) {
    if (!this.is(open, '{')) return false;
    const before = this.toks[open - 1];
    if (before === undefined) return false;
    if (before.type === 'p') return ![')', '=>', ';', '{', '}'].includes(before.s);
    return !['else', 'try', 'finally', 'do'].includes(before.s);
  }

  // The last token of the expression body of an arrow whose body starts at `start`.
  expression_end(start) {
    let questions = 0;
    for (let at = start; at < this.n; at = this.after_group(at)) {
      const tok = this.toks[at];
      if (tok.type === 'p' && (CLOSE.has(tok.s) || tok.s === ';' || tok.s === ',')) return at - 1;
      if (this.is(at, '?')) questions++;
      if (this.is(at, ':') && questions-- === 0) return at - 1;
      if (at > start && tok.nl && tok.type === 'id' && STATEMENT_WORDS.has(tok.s)) return at - 1;
    }
    return this.n - 1;
  }

  statement_end(start) {
    if (this.is(start, '{')) return this.partner[start];
    for (let at = start; at < this.n; at = this.after_group(at)) if (this.is(at, ';')) return at;
    return this.n - 1;
  }

  // The end of the `= expression` at `start` (`start` itself when there is none): the token that ends it, a `,` `;` or a closer.
  skip_default(start, close) {
    if (!this.is(start, '=')) return start;
    let at = start + 1;
    while (at < close && !this.ends_default(at)) at = this.after_group(at);
    return Math.min(at, close);
  }

  ends_default(at) {
    const tok = this.toks[at];
    if (this.is(at, ',') || this.is(at, ';')) return true;
    return (tok.type === 'p' && CLOSE.has(tok.s)) || (tok.nl && tok.type === 'id' && STATEMENT_WORDS.has(tok.s));
  }

  // The binding tokens of the pattern at `start`, pushed on `out` as { t, shorthand }; the index after the pattern.
  pattern_names(start, out) {
    if (this.toks[start]?.type === 'id') { out.push({ t: start, shorthand: false }); return start + 1; }
    if (!this.is(start, '[') && !this.is(start, '{')) return start + 1;
    const close = this.partner[start];
    const in_object = this.is(start, '{');
    for (let at = start + 1; at < close;) at = this.pattern_entry(at, close, in_object, out);
    return close + 1;
  }

  // One entry of the pattern that ends at `close` (a comma, a rest, a key, a `key: pattern` or a name), its names pushed on `out`;
  // the index after it.
  pattern_entry(start, close, in_object, out) {
    if (this.is(start, ',')) return start + 1;
    if (this.is(start, '...')) return this.pattern_names(start + 1, out);
    let at = start;
    if (in_object && this.is(at, '[')) at = this.partner[at] + 1;
    else if (in_object && !this.is(at + 1, ':')) {
      out.push({ t: at, shorthand: true });
      return this.skip_default(at + 1, close);
    } else if (in_object) at++;
    if (this.is(at, ':')) at++;
    return this.skip_default(this.pattern_names(at, out), close);
  }

  // The name a function whose parameters start at `open` is known by, else null.
  function_name(open) {
    let before = open - 1;
    if (this.word(before, 'async')) before--;
    if (this.word(before, 'function')) before--;
    if ((this.is(before, '=') || this.is(before, ':')) && this.toks[before - 1]?.type === 'id') return this.toks[before - 1].s;
    return null;
  }
}

function make_scope(toks, start, end, fn, name) {
  return { start, end, parent: null, fn, name, decls: new Map(), root: false, at: toks[start].a };
}

// A `function name(...) { }` at the `function` keyword (token `at`), else null.
function plain_function(reader, at) {
  const { toks, partner } = reader;
  let name_at = at + 1;
  if (reader.is(name_at, '*')) name_at++;
  const named = toks[name_at]?.type === 'id';
  const open = named ? name_at + 1 : name_at;
  if (!reader.is(open, '(') || !reader.is(partner[open] + 1, '{')) return null;
  return { open, close: partner[open], end: partner[partner[open] + 1], name: named ? toks[name_at].s : null, decl_at: named
    ? name_at : -1 };
}

// An arrow function at its `=>`, else null (an arrow with neither a parenthesised nor a lone parameter).
function arrow_function(reader, at) {
  const end = reader.is(at + 1, '{') ? reader.partner[at + 1] : reader.expression_end(at + 1);
  if (reader.is(at - 1, ')')) return { open: reader.partner[at - 1], close: at - 1, end, name: null, decl_at: -1 };
  if (reader.toks[at - 1]?.type === 'id') return { open: at - 1, close: at - 1, end, name: null, decl_at: -1, single: true };
  return null;
}

// A method `name(...) { }` at its name (token `at`), else null.
function method_function(reader, at) {
  const { toks, partner } = reader;
  const tok = toks[at];
  if (tok.type !== 'id' || RESERVED.has(tok.s) || !reader.is(at + 1, '(') || !reader.is(partner[at + 1] + 1, '{')) return null;
  if (reader.is(at - 1, '.') || reader.word(at - 1, 'function')) return null;
  return { open: at + 1, close: partner[at + 1], end: partner[partner[at + 1] + 1], name: tok.s, decl_at: -1, method_at: at };
}

// A `catch (e) { }` at the `catch` keyword (token `at`), else null.
function catch_clause(reader, at) {
  const { partner } = reader;
  if (!reader.word(at, 'catch') || !reader.is(at + 1, '(')) return null;
  return { open: at + 1, close: partner[at + 1], end: partner[partner[at + 1] + 1], name: null, decl_at: -1, catch: true };
}

// The function that starts at token `at` (its `function` keyword, its `=>`, its `catch` or its method name), else null.
function function_at(reader, at) {
  if (reader.word(at, 'function')) return reader.is(at - 1, '.') ? null : plain_function(reader, at);
  if (reader.is(at, '=>')) return arrow_function(reader, at);
  return catch_clause(reader, at) ?? method_function(reader, at);
}

// The `(` of a `for (...)` or `for await (...)` at the `for` keyword t, else -1.
function for_open(reader, at) {
  if (!reader.word(at, 'for')) return -1;
  if (reader.is(at + 1, '(')) return at + 1;
  return reader.word(at + 1, 'await') && reader.is(at + 2, '(') ? at + 2 : -1;
}

// The functions of the module, the token numbers of the method names, and the scopes that are not
// functions: the module, every `{ }` and `for (...)`.
function find_scopes_and_functions(reader) {
  const { toks, n: count, partner } = reader;
  const scopes = [{ start: 0, end: count - 1, parent: null, fn: false, name: null, decls: new Map(), root: true }];
  const functions = [];
  for (let at = 0; at < count; at++) {
    if (reader.is(at, '{') || reader.is(at, '${')) scopes.push(make_scope(toks, at, partner[at], false, null));
    const found = function_at(reader, at);
    if (found !== null) functions.push(found);
    const open = for_open(reader, at);
    if (open >= 0) scopes.push(make_scope(toks, open, reader.statement_end(partner[open] + 1), false, null));
  }
  const method_names = new Set(functions.filter((fn) => fn.method_at !== undefined).map((fn) => fn.method_at));
  return { scopes, functions, method_names };
}

// Gives each function its parameters and its scope (from its `(` to the end of its body).
function add_function_scopes(reader, functions, scopes) {
  for (const fn of functions) {
    fn.params = [];
    if (fn.single) fn.params.push({ t: fn.open, shorthand: false });
    for (let at = fn.open + 1; !fn.single && at < fn.close;) {
      if (reader.is(at, ',') || reader.is(at, '...')) { at++; continue; }
      at = reader.skip_default(reader.pattern_names(at, fn.params), fn.close);
    }
    fn.scope = make_scope(reader.toks, fn.open, fn.end, !fn.catch, fn.name ?? reader.function_name(fn.open));
    scopes.push(fn.scope);
  }
}

// Sorts the scopes outermost first, sets each one's parent, and returns the innermost scope of every token.
function link_scopes(scopes, count) {
  scopes.sort((first, second) => first.start - second.start || second.end - first.end);
  const scope_of = new Array(count).fill(scopes[0]);
  const open_scopes = [];
  let next = 0;
  for (let at = 0; at < count; at++) {
    while (open_scopes.length > 0 && open_scopes[open_scopes.length - 1].end < at) open_scopes.pop();
    while (next < scopes.length && scopes[next].start <= at) {
      const scope = scopes[next++];
      if (!scope.root) scope.parent = open_scopes[open_scopes.length - 1] ?? scopes[0];
      open_scopes.push(scope);
    }
    scope_of[at] = open_scopes[open_scopes.length - 1];
  }
  return scope_of;
}

function function_scope(scope) {
  let found = scope;
  while (!found.fn && !found.root) found = found.parent;
  return found;
}

// Records a binding { name, kind, t, shorthand } in the scope: one decl per name, with every token that declares it.
function declare(decls, scope, binding) {
  let decl = scope.decls.get(binding.name);
  if (decl === undefined) {
    decl = { name: binding.name, kind: binding.kind, toks: [], scope, shorthand: new Set() };
    scope.decls.set(binding.name, decl);
    decls.push(decl);
  }
  decl.toks.push(binding.t);
  if (binding.shorthand) decl.shorthand.add(binding.t);
}

function declare_parameters(reader, functions, scope_of, decls) {
  const { toks } = reader;
  for (const fn of functions) {
    for (const param of fn.params) declare(decls, fn.scope,
      { name: toks[param.t].s, kind: fn.catch ? 'local' : 'parameter', t: param.t, shorthand: param.shorthand });
    if (fn.decl_at >= 0) declare(decls, scope_of[fn.decl_at],
      { name: toks[fn.decl_at].s, kind: 'function', t: fn.decl_at, shorthand: false });
  }
}

function declare_locals(reader, scope_of, decls) {
  const { toks, n: count } = reader;
  for (let at = 0; at < count; at++) {
    if (!(toks[at].type === 'id' && ['const', 'let', 'var'].includes(toks[at].s)) || reader.is(at - 1, '.')) continue;
    const home = toks[at].s === 'var' ? function_scope(scope_of[at]) : scope_of[at];
    for (let next_at = at + 1; next_at < count;) {
      const names = [];
      next_at = reader.skip_default(reader.pattern_names(next_at, names), count);
      for (const name_at of names) declare(decls, home,
        { name: toks[name_at.t].s, kind: 'local', t: name_at.t, shorthand: name_at.shorthand });
      if (!reader.is(next_at, ',')) break;
      next_at++;
    }
  }
}

// The declaration a name resolves to from a scope outwards, or null (a global or an import).
function lookup(name, scope) {
  for (let scope_up = scope; scope_up !== null; scope_up = scope_up.parent) {
    const decl = scope_up.decls.get(name);
    if (decl !== undefined) return decl;
  }
  return null;
}

// Is the token `at` not a use of a binding: not a word, a property, a method's name, an object key or a reserved word?
function is_not_a_use(reader, at, declared_at, method_names) {
  const tok = reader.toks[at];
  if (tok.type !== 'id' || reader.is(at - 1, '.') || reader.is(at - 1, '?.') || method_names.has(at)) return true;
  if (declared_at.has(at)) return false;
  const key_place = reader.is(at - 1, '{') || reader.is(at - 1, ',');
  return (key_place && reader.is(at + 1, ':')) || RESERVED.has(tok.s);
}

// Does the name at token `at` stand alone as an object's key and value (`{ name }`, `{ name = 1 }`)?
function stands_alone(reader, at) {
  const key_place = reader.is(at - 1, '{') || reader.is(at - 1, ',');
  const ends_alone = reader.is(at + 1, ',') || reader.is(at + 1, '}') || reader.is(at + 1, '=');
  return key_place && reader.object_brace(reader.encl[at]) && ends_alone;
}

// Every use of a name: { t: token index, decl (or null), shorthand: true when the name stands alone as an object's key and value }.
function find_refs(reader, decls, scope_of, method_names) {
  const declared_at = new Set(decls.flatMap((decl) => decl.toks));
  const shorthand_at = new Set(decls.flatMap((decl) => [...decl.shorthand]));
  const refs = [];
  for (let at = 0; at < reader.n; at++) {
    if (is_not_a_use(reader, at, declared_at, method_names)) continue;
    refs.push({ t: at, decl: lookup(reader.toks[at].s, scope_of[at]), shorthand: stands_alone(reader, at) || shorthand_at.has(at) });
  }
  return refs;
}

// The dotted names of the functions around a scope, innermost last (anonymous ones `@line`); the module is `<module>`.
function function_key(src, scope) {
  const parts = [];
  for (let scope_up = function_scope(scope); !scope_up.root; scope_up = function_scope(scope_up.parent))
    parts.unshift(scope_up.name ?? '@' + (src.slice(0, scope_up.at).split('\n').length));
  return parts.length === 0 ? '<module>' : parts.join('.');
}

// The scopes and bindings of a source text: { toks, comments, scopes, decls, refs, fn_key, function_scope, lookup }.
// decl: { name, kind (parameter, local, function), toks: [token index], scope, shorthand: Set of token index }.
// ref: { t: token index, decl (or null), shorthand: true when the name stands alone as an object's key and value }.
export function analyse(src) {
  const { toks, comments } = tokenize(src);
  const reader = new TokenReader(toks);
  const { scopes, functions, method_names } = find_scopes_and_functions(reader);
  add_function_scopes(reader, functions, scopes);
  const scope_of = link_scopes(scopes, reader.n);
  const decls = [];
  declare_parameters(reader, functions, scope_of, decls);
  declare_locals(reader, scope_of, decls);
  const refs = find_refs(reader, decls, scope_of, method_names);
  return { toks, comments, scopes, decls, refs, fn_key: (scope) => function_key(src, scope), function_scope, lookup };
}
