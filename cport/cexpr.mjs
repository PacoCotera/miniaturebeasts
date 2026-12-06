// Expressions of the subset as C. All numbers are int32_t; a comparison is an int 0 or 1; `/` is allowed only as `(a / b) | 0` or Math.floor(a / b).
// `env` says what a name means here: env.locals (Set of whole-number locals), env.rlocals (Map of locals that hold a record or a pointer to its type), env.params (Map name to 'int' or a type),
// env.res(name) (module constant, table, record or function), env.deps (Set of the functions called), env.ensure(F) (translate F now: its return type is needed).
// A TYPE is 'int', { k: 'rec', rec } (a record; always handled as a pointer in C), { k: 'arr', ctype, count } (a fixed array), { k: 'ptr', ctype } (a pointer to whole numbers),
// { k: 'recarr', rec, count } (an array of records) or { k: 'tab' } (a module table). `typed` gives { c: the C text, ty: the type, ref: true when c is already a pointer to a record }.
import { Refuse } from './parse.mjs';

const C_WORDS = new Set(['case', 'default', 'switch', 'do', 'for', 'while', 'if', 'else', 'return', 'break', 'continue', 'const', 'int', 'char', 'double', 'float', 'long', 'short', 'signed', 'unsigned', 'void', 'struct', 'union', 'enum', 'typedef', 'static', 'extern', 'register', 'auto', 'volatile', 'sizeof', 'goto', 'inline', 'restrict', 'index', 'abs', 'div', 'exp', 'log', 'time', 'round', 'free', 'signal', 'select', 'link']);
// Drops one pair of outer parentheses when they wrap the whole text, for places that need none (a condition, a return, an initialiser).
export function bare(s) {
  if (s[0] !== '(' || s[s.length - 1] !== ')') return s;
  let d = 0;
  for (let k = 0; k < s.length - 1; k++) {
    if (s[k] === '(') d++;
    else if (s[k] === ')' && --d === 0) return s;
  }
  return s.slice(1, -1);
}
export const cname = (n) => (C_WORDS.has(n) ? n + '_' : n);
const OPS = { '===': '==', '!==': '!=' };
const LOGIC = ['&&', '||'];

// The pointer to a record whose typed expression is `t`.
export const ptr_of = (t) => (t.ref ? t.c : '&' + t.c);

function count_c(ty) {
  return '(int32_t)(sizeof(' + ty.c + ') / sizeof(' + ty.c + '[0]))';
}

// A field of a record as a typed expression: `c` is the C text of the field.
function field_typed(f, c, e) {
  if (f.dyn) throw new Refuse('member_dynamic', e.line, e.p + ': a list that grows; the C does not hold it');
  if (f.nested) return { c, ty: { k: 'rec', rec: f.rec }, ref: false };
  if (f.ptrrec) return { c, ty: { k: 'rec', rec: f.rec }, ref: true };
  if (f.recarr) return { c, ty: { k: 'recarr', rec: f.rec, count: f.count } };
  if (f.ptrarr) return { c, ty: { k: 'parr', rec: f.rec, count: f.count } };
  if (f.ptr) return { c, ty: { k: 'ptr', ctype: f.ctype } };
  if (f.count) return { c, ty: { k: 'arr', ctype: f.ctype, count: f.count } };
  return { c, ty: 'int' };
}

function typed_id(e, env) {
  const p = env.params.get(e.n);
  if (p && env.used) env.used.add(e.n);
  if (p === 'int') return { c: cname(e.n), ty: 'int' };
  if (p) return { c: cname(e.n), ty: p, ref: p.k === 'rec' };
  if (env.locals.has(e.n)) return { c: cname(e.n), ty: 'int' };
  const rl = env.rlocals && env.rlocals.get(e.n);
  if (rl) return { c: cname(e.n), ty: rl, ref: rl.k === 'rec' };
  const r = env.res(e.n);
  if (!r) throw new Refuse('name_unknown', e.line, e.n);
  if (r.kind === 'out') throw new Refuse('name_out_of_slice', e.line, e.n + ' from ' + r.from);
  const c = r.c || cname(e.n);
  if (r.kind === 'const') return { c, ty: 'int' };
  if (r.kind === 'global') return { c, ty: { k: 'rec', rec: r.rec }, ref: false };
  if (r.kind === 'array') return { c, ty: { k: 'arr', ctype: r.ctype, count: r.count } };
  if (r.kind === 'table') return { c, ty: { k: 'tab', len: '(int32_t)(sizeof(' + c + ') / sizeof(' + c + '[0]))' } };
  throw new Refuse('name_as_value', e.line, e.n + ' is a ' + r.kind);
}

// Why a member of something whose type is a whole number cannot be taken: the name of what it is.
function untyped_member(e, env) {
  const o = e.o;
  if (o.t === 'id') {
    const p = env.params.get(o.n);
    if (p === 'int') return new Refuse('untyped_record_param', e.line, o.n + '.' + e.p + ': a record whose type is not known');
    if (env.locals.has(o.n)) return new Refuse('member_of_local', e.line, o.n + '.' + e.p);
    return new Refuse('member_of_untyped', e.line, o.n + '.' + e.p);
  }
  if (o.t === 'call') return new Refuse('call_member', e.line, e.p);
  return new Refuse('nested_member', e.line, e.p);
}

function typed_mem(e, env) {
  const o = e.o;
  if (o.t === 'id' && !env.params.has(o.n) && !env.locals.has(o.n) && !(env.rlocals && env.rlocals.has(o.n))) {
    const r = env.res(o.n);
    if (!r || r.kind === 'out' || r.kind === 'const' || r.kind === 'func') throw new Refuse('member_of_untyped', e.line, o.n + '.' + e.p);
  }
  const b = typed(o, env);
  const ty = b.ty;
  if (ty === 'int') throw untyped_member(e, env);
  if (e.p === 'length') {
    if (ty.k === 'tab') return { c: ty.len, ty: 'int' };
    if (ty.k === 'arr' || ty.k === 'recarr') return { c: count_c(b), ty: 'int' };
    throw new Refuse('length', e.line);
  }
  if (ty.k !== 'rec') throw new Refuse('member_of_non_record', e.line, e.p);
  const f = ty.rec.fields.find((x) => x.name === e.p);
  if (!f) throw new Refuse('no_such_field', e.line, ty.rec.name + '.' + e.p);
  return field_typed(f, b.c + (b.ref ? '->' : '.') + cname(e.p), e);
}

function typed_idx(e, env) {
  const o = e.o;
  if (o.t === 'id' && !env.params.has(o.n) && !env.locals.has(o.n) && !(env.rlocals && env.rlocals.has(o.n))) {
    const r = env.res(o.n);
    if (!r || r.kind === 'out' || r.kind === 'const' || r.kind === 'func') throw new Refuse('index_of_untyped', e.line, o.n);
  }
  if (o.t !== 'id' && o.t !== 'mem' && o.t !== 'idx' && o.t !== 'call') throw new Refuse('index_of_expression', e.line);
  const b = typed(o, env);
  const ty = b.ty;
  if (ty === 'int') throw new Refuse(o.t === 'mem' ? 'index_of_scalar' : 'index_of_untyped', e.line, o.t === 'mem' ? o.p : o.n || '');
  const i = expr(e.i, env);
  if (ty.k === 'tab' || ty.k === 'arr' || ty.k === 'ptr') {
    if (ty.ctype === 'double') throw new Refuse('float_element', e.line, 'an element of a double array');
    if (ty.ctype === 'uint32_t') return { c: b.c + '[' + i + ']', ty: 'u32' };   // a value up to 2^32: taken only by the bit operations, a compare with 0 and a store
    return { c: b.c + '[' + i + ']', ty: 'int' };
  }
  if (ty.k === 'recarr') return { c: b.c + '[' + i + ']', ty: { k: 'rec', rec: ty.rec }, ref: false };
  if (ty.k === 'parr') return { c: b.c + '[' + i + ']', ty: { k: 'rec', rec: ty.rec }, ref: true };
  throw new Refuse('index_of_untyped', e.line, 'a record');
}

function builtin(name, args, line, env) {
  if (name === 'imul' && args.length === 2) {   // the low 32 bits of the product: unsigned in C (a signed overflow is undefined there)
    const [a, b] = args.map((x) => operand(x, env));
    return '((int32_t)(' + as_u(a) + ' * ' + as_u(b) + '))';
  }
  const a = args.map((x) => expr(x, env));
  if (name === 'max' || name === 'min') {
    if (a.length !== 2) throw new Refuse('math_arity', line, name);
    return 'cp_' + name + '(' + a[0] + ', ' + a[1] + ')';
  }
  if (name === 'abs' && a.length === 1) return 'cp_abs(' + a[0] + ')';
  throw new Refuse('math:' + name, line);
}

function floor_of(arg, env) {
  if (arg.t === 'bin' && arg.op === '/') return 'cp_floordiv(' + expr(arg.l, env) + ', ' + expr(arg.r, env) + ')';
  throw new Refuse('math:floor_of_non_division', arg.line);
}

function typed_call(e, env) {
  const f = e.f;
  if (f.t === 'mem' && f.o.t === 'id' && f.o.n === 'Math') {
    if (f.p === 'floor' && e.args.length === 1) return { c: floor_of(e.args[0], env), ty: 'int' };
    return { c: builtin(f.p, e.args, e.line, env), ty: 'int' };
  }
  if (f.t === 'mem') throw new Refuse('method:' + f.p, e.line);
  if (f.t !== 'id') throw new Refuse('call_of_expression', e.line);
  const r = env.res(f.n);
  if (r && r.kind === 'out') throw new Refuse('call_out_of_slice', e.line, f.n + ' from ' + r.from);
  if (!r) throw new Refuse('call_unknown', e.line, f.n);
  if (r.kind !== 'func') throw new Refuse('call_not_function', e.line, f.n);
  if (r.factory) throw new Refuse('call_factory', e.line, f.n + ': a factory is called by the C that sets a record up, not by a rule');
  env.deps.add(r);
  if (r.state && env.ensure) env.ensure(r);
  if (e.args.length !== r.item.params.length) throw new Refuse('arity', e.line, f.n);
  const c = cname(r.name) + '(' + e.args.map((x, k) => call_arg(x, r, k, env)).join(', ') + ')';
  if (r.ret === 'rec') return { c, ty: { k: 'rec', rec: r.ret_rec }, ref: true };
  return { c, ty: 'int' };
}

// A record or an array passes on as the pointer it is; a number is a number.
function call_arg(x, fn, k, env) {
  const want = fn.params ? fn.params[k] : 'int';
  if (want && want !== 'int') {
    const t = typed(x, env);
    if (want.k === 'rec' && t.ty !== 'int' && t.ty.k === 'rec' && t.ty.rec === want.rec) return ptr_of(t);
    if (want.k === 'ptr' && t.ty !== 'int' && (t.ty.k === 'arr' || t.ty.k === 'ptr') && t.ty.ctype === want.ctype) return t.c;
    throw new Refuse('record_argument', x.line, fn.name + ' wants ' + (want.k === 'rec' ? 'a ' + want.rec.name : 'a pointer to ' + want.ctype));
  }
  return expr(x, env);
}

// Is the value a JS boolean (a comparison, a !, or && / || of those)? Then C's 0 or 1 says the same.
function is_bool(e) {
  if (e.t === 'num') return e.bool === true;
  if (e.t === 'un') return e.op === '!';
  if (e.t === 'cond') return is_bool(e.a) && is_bool(e.b);
  if (e.t !== 'bin') return false;
  if (LOGIC.includes(e.op)) return is_bool(e.l) && is_bool(e.r);
  return ['===', '!==', '<', '>', '<=', '>='].includes(e.op);
}

const BITOPS = ['&', '|', '^', '<<', '>>'];
const COMPARE = ['===', '!==', '<', '>', '<=', '>='];

// One operand of a bit operation or a compare: its C text, and whether it is a 32-bit unsigned value (a read of a Uint32Array, or a `>>>`).
export function operand(e, env) {
  if (e.t === 'bin' && e.op === '>>>') return { c: ushift(e, env), u: true };
  if (e.t === 'id' || e.t === 'mem' || e.t === 'idx' || e.t === 'call') {
    const t = typed(e, env);
    return t.ty === 'u32' ? { c: t.c, u: true } : { c: int_of(t, e), u: false };
  }
  return { c: expr(e, env), u: false };
}

// `x >>> n`: the shift of the unsigned 32 bits of x; the result is a uint32_t (`x >>> 0` is that value of x).
function ushift(e, env) {
  const l = operand(e.l, env);
  const lc = l.u ? l.c : '(uint32_t)(' + l.c + ')';
  if (e.r.t === 'num') return e.r.v % 32 === 0 ? lc : '(' + lc + ' >> ' + (e.r.v % 32) + ')';
  return '(' + lc + ' >> (' + expr(e.r, env) + ' & 31))';
}

const as_u = (o) => (o.u ? o.c : '(uint32_t)(' + o.c + ')');
const shift_count = (n, o) => (n.t === 'num' ? String(n.v % 32) : '(' + o.c + ' & 31)');

// A bit operation: JS takes both sides as 32 bits and gives a signed 32-bit value; the C does the same on unsigned bits and casts back.
function bitop(e, env) {
  const l = operand(e.l, env);
  const r = operand(e.r, env);
  if (!l.u && !r.u && e.op !== '<<') return '(' + l.c + ' ' + e.op + ' ' + r.c + ')';
  if (e.op === '>>') return '(((int32_t)' + as_u(l) + ') >> ' + shift_count(e.r, r) + ')';
  if (e.op === '<<') return '((int32_t)(' + as_u(l) + ' << ' + shift_count(e.r, r) + '))';
  return '((int32_t)(' + as_u(l) + ' ' + e.op + ' ' + as_u(r) + '))';
}

// A pointer or a record compared with null: C's NULL for a pointer; a record held by value or an array is never null.
function null_compare(e, env) {
  const side = e.l.t === 'null' ? e.r : e.l;
  const t = typed(side, env);
  const eq = e.op === '===';
  if (t.ty === 'int' || t.ty === 'u32') throw new Refuse('null_compare', e.line, 'a number compared with null');
  const pointer = (t.ty.k === 'rec' && t.ref) || t.ty.k === 'ptr';
  if (!pointer) return eq ? '0' : '1';
  return '(' + t.c + (eq ? ' == NULL' : ' != NULL') + ')';
}

function compare(e, env) {
  const l = operand(e.l, env);
  const r = operand(e.r, env);
  if (l.u || r.u) {
    const zero = (o) => !o.u && o.c === '0';
    if (!((e.op === '===' || e.op === '!==') && (zero(l) || zero(r)))) throw new Refuse('u32_compare', e.line, 'a value up to 2^32 compared with anything but 0');
  }
  return '(' + l.c + ' ' + (OPS[e.op] || e.op) + ' ' + r.c + ')';
}

function binary(e, env) {
  if (LOGIC.includes(e.op) && is_bool(e)) return test(e, env);
  if (LOGIC.includes(e.op)) throw new Refuse('logical_value', e.line, 'a ' + e.op + ' whose value is used, not tested, of operands that are not booleans');
  if (e.op === '/') throw new Refuse('division', e.line, 'only (a / b) | 0 or Math.floor(a / b)');
  if (e.op === '==' || e.op === '!=') throw new Refuse('loose_eq', e.line);
  if (e.op === '>>>') throw new Refuse('u32_value', e.line, 'a >>> whose value is used by arithmetic: only bit operations, a compare with 0 and a store take it');
  if ((e.op === '===' || e.op === '!==') && (e.l.t === 'null' || e.r.t === 'null')) return null_compare(e, env);
  if (e.op === '|' && e.r.t === 'num' && e.r.v === 0 && !(e.l.t === 'bin' && e.l.op === '>>>')) return e.l.t === 'bin' && e.l.op === '/' ? '(' + expr(e.l.l, env) + ' / ' + expr(e.l.r, env) + ')' : expr(e.l, env);
  if (BITOPS.includes(e.op)) return bitop(e, env);
  if (COMPARE.includes(e.op)) return compare(e, env);
  return '(' + expr(e.l, env) + ' ' + (OPS[e.op] || e.op) + ' ' + expr(e.r, env) + ')';
}

// The value of an expression in a place that only tests it (if, while, ?:, !, && and ||): && and || are allowed here, and a pointer is tested against NULL.
export function test(e, env) {
  if (e.t === 'bin' && LOGIC.includes(e.op)) return '(' + test(e.l, env) + ' ' + e.op + ' ' + test(e.r, env) + ')';
  if (e.t === 'un' && e.op === '!') return '(!' + test(e.e, env) + ')';
  if (e.t === 'id' || e.t === 'mem' || e.t === 'idx') {
    try {
      const t = typed(e, env);
      if (t.ty === 'int') return t.c;
      if (t.ty === 'u32') return '(' + t.c + ' != 0)';
      if ((t.ty.k === 'rec' && t.ref) || t.ty.k === 'ptr') return '(' + t.c + ' != NULL)';
      return '1';   // a record held by value, an array: always there
    } catch (x) {
      if (env.lax && x instanceof Refuse && LAX.includes(x.kind)) return '0';
      throw x;
    }
  }
  return expr(e, env);
}

// What a scan may assume solved (env.lax): the types of records and the names of other modules. Each of these is a fact about the whole program, not a construct of the style.
const LAX = ['untyped_record_param', 'index_of_untyped', 'index_of_scalar', 'nested_member', 'call_member', 'member_of_untyped', 'member_of_local', 'record_argument', 'record_as_value', 'array_as_value',
  'no_such_field', 'index_of_expression', 'call_out_of_slice', 'name_out_of_slice', 'call_unknown', 'name_unknown', 'name_as_value', 'call_of_expression', 'call_not_function', 'member_of_non_record'];

// The typed form of an expression: a record, an array or a number. Only a name, a member, an index and a call can be anything but a number.
export function typed(e, env) {
  if (e.t === 'id') return typed_id(e, env);
  if (e.t === 'mem') return typed_mem(e, env);
  if (e.t === 'idx') return typed_idx(e, env);
  if (e.t === 'call') return typed_call(e, env);
  if (e.t === 'bin' && e.op === '>>>') return { c: ushift(e, env), ty: 'u32' };
  return { c: expr_of(e, env), ty: 'int' };
}

// `typed`, but a scan that assumes the record types known gets null where the type is what is missing.
export function lax_typed(e, env) {
  try {
    return typed(e, env);
  } catch (x) {
    if (env.lax && x instanceof Refuse && LAX.includes(x.kind)) return null;
    throw x;
  }
}

// The C text of a number; a record or an array here is a refusal.
function int_of(t, e) {
  if (t.ty === 'int') return t.c;
  if (t.ty === 'u32') throw new Refuse('u32_value', e.line, t.c + ': a value up to 2^32 used by arithmetic');
  throw new Refuse(t.ty.k === 'rec' ? 'record_as_value' : 'array_as_value', e.line, t.c);
}

export function expr(e, env) {
  try {
    return expr_of(e, env);
  } catch (x) {
    if (env.lax && x instanceof Refuse && LAX.includes(x.kind)) return '0';
    throw x;
  }
}

function expr_of(e, env) {
  switch (e.t) {
    case 'num':
      if (e.v > 2147483647) throw new Refuse('big_int', e.line, String(e.v));
      return String(e.v);
    case 'id':
    case 'mem':
    case 'idx':
    case 'call': return int_of(typed(e, env), e);
    case 'post': return '(' + expr(e.e, env) + e.op + ')';
    case 'pre': return '(' + e.op + expr(e.e, env) + ')';
    case 'un': return e.op === '!' ? '(!' + test(e.e, env) + ')' : '(' + e.op + expr(e.e, env) + ')';
    case 'bin': return binary(e, env);
    case 'cond': return '(' + test(e.c, env) + ' ? ' + expr(e.a, env) + ' : ' + expr(e.b, env) + ')';
    case 'str':
      if (!env.word) throw new Refuse('string_value', e.line);
      return env.word(e.v);   // a word of the words table: its index (equal words are equal numbers)
    case 'null': throw new Refuse('null_value', e.line);
    case 'arr': throw new Refuse('array_literal_in_body', e.line);
    case 'obj': throw new Refuse('object_literal_in_body', e.line);
    default: throw new Refuse('new_in_body', e.line);
  }
}
