// The generator's parser: the C-shaped subset of JS the rewrite's style allows, and nothing else. Anything outside it throws a Refuse that names the
// construct (kind) and the line; the generator turns a Refuse into "this function / constant is not translated, and why".
// Nodes: num str id null mem idx call un bin cond arr obj new. Statements: decl if for while ret break cont assign incr expr block.
export class Refuse extends Error {
  constructor(kind, line, detail = '') {
    super(kind + (detail ? ' (' + detail + ')' : '') + ' at line ' + line);
    this.kind = kind;
    this.line = line;
  }
}

const BIN = {
  '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '===': 6, '!==': 6, '<': 7, '>': 7, '<=': 7, '>=': 7,
  '<<': 8, '>>': 8, '>>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10, '**': 11,
};
const ASSIGN = ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '>>>=', '**=', '&&=', '||=', '??='];
const REFUSED_WORD = {
  this: 'this', class: 'class', function: 'closure', typeof: 'typeof', void: 'void', delete: 'delete', await: 'async', yield: 'async',
  async: 'async', undefined: 'undefined', super: 'class', instanceof: 'instanceof',
};

export class Parser {
  constructor(toks, at = 0, end = toks.length) {
    this.t = toks;
    this.i = at;
    this.end = end;
  }

  peek(o = 0) {
    return this.i + o < this.end ? this.t[this.i + o] : null;
  }

  line() {
    return (this.peek() || this.t[this.end - 1] || { line: 0 }).line;
  }

  is(v) {
    const x = this.peek();
    return x !== null && (x.k === 'p' || x.k === 'id') && x.v === v;
  }

  eat(v) {
    if (!this.is(v)) return false;
    this.i++;
    return true;
  }

  expect(v) {
    if (!this.eat(v)) throw new Refuse('syntax', this.line(), 'expected ' + v);
  }

  name() {
    const x = this.peek();
    if (!x || x.k !== 'id') throw new Refuse('syntax', this.line(), 'expected a name');
    this.i++;
    return x.v;
  }

  // ---- expressions ----
  expr() {
    return this.cond();
  }

  cond() {
    const c = this.bin(1);
    if (!this.eat('?')) return c;
    const a = this.expr();
    this.expect(':');
    return { t: 'cond', c, a, b: this.expr(), line: this.line() };
  }

  bin(min) {
    let l = this.unary();
    for (;;) {
      const x = this.peek();
      if (x && x.k === 'p' && x.v === '??') throw new Refuse('nullish', x.line);
      if (x && x.k === 'id' && (x.v === 'in' || x.v === 'instanceof')) throw new Refuse(x.v === 'in' ? 'in_operator' : 'instanceof', x.line);
      const p = x && x.k === 'p' ? BIN[x.v] : undefined;
      if (p === undefined || p < min) return l;
      this.i++;
      if (x.v === '**') throw new Refuse('operator', x.line, x.v);
      l = { t: 'bin', op: x.v, l, r: this.bin(p + 1), line: x.line };
    }
  }

  unary() {
    const x = this.peek();
    if (x && x.k === 'p' && ['!', '-', '+', '~'].includes(x.v)) {
      this.i++;
      return { t: 'un', op: x.v, e: this.unary(), line: x.line };
    }
    if (x && x.k === 'p' && (x.v === '++' || x.v === '--')) {
      this.i++;
      return { t: 'pre', op: x.v, e: this.unary(), line: x.line };
    }
    return this.post(this.primary());
  }

  post(e) {
    for (;;) {
      const x = this.peek();
      if (!x) return e;
      if (x.k === 'p' && x.v === '.') {
        this.i++;
        e = { t: 'mem', o: e, p: this.name(), line: x.line };
      } else if (x.k === 'p' && x.v === '?.') throw new Refuse('optchain', x.line);
      else if (x.k === 'p' && x.v === '[') {
        this.i++;
        const i = this.expr();
        this.expect(']');
        e = { t: 'idx', o: e, i, line: x.line };
      } else if (x.k === 'p' && x.v === '(') {
        this.i++;
        e = { t: 'call', f: e, args: this.args(), line: x.line };
      } else if (x.k === 'p' && (x.v === '++' || x.v === '--')) {
        this.i++;
        e = { t: 'post', op: x.v, e, line: x.line };
      } else return e;
    }
  }

  args() {
    const out = [];
    while (!this.eat(')')) {
      if (this.is('...')) throw new Refuse('spread', this.line());
      out.push(this.expr());
      if (!this.is(')')) this.expect(',');
    }
    return out;
  }

  arrow_ahead() {
    const x = this.peek();
    if (x.k === 'id' && this.peek(1) && this.peek(1).v === '=>') return true;
    if (x.v !== '(') return false;
    let d = 0;
    for (let k = this.i; k < this.end; k++) {
      const v = this.t[k].k === 'p' ? this.t[k].v : '';
      if (v === '(') d++;
      else if (v === ')' && --d === 0) return this.t[k + 1] !== undefined && this.t[k + 1].v === '=>';
    }
    return false;
  }

  primary() {
    const x = this.peek();
    if (!x) throw new Refuse('syntax', this.line(), 'unexpected end');
    if (x.k === 'tpl') throw new Refuse('template', x.line);
    if (x.k === 're') throw new Refuse('regex', x.line);
    if ((x.k === 'id' || x.v === '(') && this.arrow_ahead()) throw new Refuse('arrow', x.line);
    this.i++;
    if (x.k === 'num') {
      if (x.float) throw new Refuse('float', x.line, String(x.v));
      return { t: 'num', v: x.v, line: x.line };
    }
    if (x.k === 'str') return { t: 'str', v: x.v, line: x.line };
    if (x.k === 'id') return this.word(x);
    if (x.v === '(') {
      const e = this.expr();
      this.expect(')');
      return e;
    }
    if (x.v === '[') return this.array(x);
    if (x.v === '{') return this.object(x);
    throw new Refuse('syntax', x.line, 'unexpected ' + x.v);
  }

  word(x) {
    if (x.v === 'null') return { t: 'null', line: x.line };
    if (x.v === 'true' || x.v === 'false') return { t: 'num', v: x.v === 'true' ? 1 : 0, bool: true, line: x.line };
    if (x.v === 'new') return this.make(x);
    if (x.v in REFUSED_WORD) throw new Refuse(REFUSED_WORD[x.v], x.line);
    return { t: 'id', n: x.v, line: x.line };
  }

  make(x) {
    const cls = this.name();
    this.expect('(');
    return { t: 'new', cls, args: this.args(), line: x.line };
  }

  array(x) {
    const items = [];
    while (!this.eat(']')) {
      if (this.is('...')) throw new Refuse('spread', this.line());
      items.push(this.expr());
      if (!this.is(']')) this.expect(',');
    }
    return { t: 'arr', items, line: x.line };
  }

  object(x) {
    const props = [];
    while (!this.eat('}')) {
      if (this.eat('...')) {   // `...x_new()` puts a record's fields in this one; the generator accepts it only for a factory call
        props.push(['...', this.expr()]);
        if (!this.is('}')) this.expect(',');
        continue;
      }
      if (this.is('[')) throw new Refuse('computed_key', this.line());
      const k = this.peek();
      this.i++;
      if (k.k !== 'id' && k.k !== 'str' && k.k !== 'num') throw new Refuse('syntax', k.line, 'object key');
      if (this.is('(')) throw new Refuse('method', k.line);
      if (!this.eat(':')) throw new Refuse('shorthand_property', k.line);
      props.push([String(k.v), this.expr()]);
      if (!this.is('}')) this.expect(',');
    }
    return { t: 'obj', props, line: x.line };
  }

  // ---- statements ----
  block() {
    this.expect('{');
    const body = [];
    while (!this.eat('}')) body.push(this.stmt());
    return { t: 'block', body };
  }

  decl() {
    const kw = this.name();
    if (kw === 'var') throw new Refuse('var', this.line());
    const first = this.declarator();
    if (!this.is(',')) return first;
    const list = [first];
    while (this.eat(',')) list.push(this.declarator());
    return { t: 'decls', list, line: first.line };
  }

  declarator() {
    if (this.is('{') || this.is('[')) throw new Refuse('destructure', this.line());
    const name = this.name();
    const line = this.line();
    if (!this.eat('=')) return { t: 'decl', name, init: null, line };
    return { t: 'decl', name, init: this.expr(), line };
  }

  simple() {
    const line = this.line();
    const l = this.unary();
    const x = this.peek();
    if (l.t === 'post' || l.t === 'pre') return { t: 'incr', op: l.op, e: l.e, line };
    if (x && x.k === 'p' && ASSIGN.includes(x.v)) {
      this.i++;
      const r = this.expr();
      if (this.peek() && this.peek().k === 'p' && ASSIGN.includes(this.peek().v)) throw new Refuse('chained_assign', line);
      return { t: 'assign', op: x.v, l, r, line };
    }
    if (x && x.k === 'p' && (x.v === '++' || x.v === '--')) {
      this.i++;
      return { t: 'incr', op: x.v, e: l, line };
    }
    return { t: 'expr', e: l, line };
  }

  stmt() {
    const x = this.peek();
    const w = x.k === 'id' ? x.v : x.v;
    if (x.k === 'p' && w === '{') return this.block();
    if (x.k === 'p' && w === ';') {
      this.i++;
      return { t: 'block', body: [] };
    }
    if (x.k === 'id' && this[w + '_stmt']) return this[w + '_stmt'](x);
    if (x.k === 'id' && ['switch', 'try', 'throw', 'do', 'class', 'function', 'async', 'var', 'import', 'export'].includes(w)) throw new Refuse(w === 'do' ? 'do_while' : w, x.line);
    const s = this.simple();
    this.eat(';');
    return s;
  }

  const_stmt() {
    const d = this.decl();
    this.eat(';');
    return d;
  }

  let_stmt() {
    return this.const_stmt();
  }

  if_stmt() {
    this.i++;
    this.expect('(');
    const c = this.expr();
    this.expect(')');
    const a = this.stmt();
    return { t: 'if', c, a, b: this.eat('else') ? this.stmt() : null };
  }

  for_stmt(x) {
    this.i++;
    this.expect('(');
    let init = null;
    if (!this.is(';')) init = this.is('const') || this.is('let') || this.is('var') ? this.decl() : this.simple();
    if (this.is('of') || this.is('in')) throw new Refuse(this.is('of') ? 'for_of' : 'for_in', x.line);
    this.expect(';');
    const test = this.is(';') ? null : this.expr();
    this.expect(';');
    const upd = this.is(')') ? null : this.simple();
    this.expect(')');
    return { t: 'for', init, test, upd, body: this.stmt(), line: x.line };
  }

  while_stmt() {
    this.i++;
    this.expect('(');
    const test = this.expr();
    this.expect(')');
    return { t: 'while', test, body: this.stmt() };
  }

  return_stmt(x) {
    this.i++;
    const e = this.is(';') || this.is('}') ? null : this.expr();
    this.eat(';');
    return { t: 'ret', e, line: x.line };
  }

  break_stmt() {
    this.i++;
    this.eat(';');
    return { t: 'break' };
  }

  continue_stmt() {
    this.i++;
    this.eat(';');
    return { t: 'cont' };
  }

  params() {
    this.expect('(');
    const out = [];
    while (!this.eat(')')) {
      if (this.is('...')) throw new Refuse('rest_param', this.line());
      if (this.is('{') || this.is('[')) throw new Refuse('destructure', this.line());
      out.push(this.name());
      if (this.is('=')) throw new Refuse('default_param', this.line(), out[out.length - 1]);
      if (!this.is(')')) this.expect(',');
    }
    return out;
  }
}
