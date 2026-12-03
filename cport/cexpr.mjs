// Expressions of the subset as C. All numbers are int32_t; a comparison is an int 0 or 1; `/` is allowed only as `(a / b) | 0` or Math.floor(a / b).
// `env` says what a name means here: env.locals (Set), env.params (Map name to 'int' or { rec }), env.res(name) (module constant, table, record or function), env.calls (Set of the functions called).
import { Refuse } from './parse.mjs';

const C_WORDS = new Set(['int', 'char', 'double', 'float', 'long', 'short', 'signed', 'unsigned', 'void', 'struct', 'union', 'enum', 'typedef', 'static', 'extern', 'register', 'auto', 'volatile', 'sizeof', 'goto', 'inline', 'restrict', 'index', 'abs', 'div', 'exp', 'log', 'time', 'round', 'free', 'signal', 'select', 'link']);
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
export const cname =(n) => (C_WORDS.has(n) ? n + '_' : n);
const OPS = { '===': '==', '!==': '!=' };
const LOGIC = ['&&', '||'];

function member(e, env) {
  const o = e.o;
  if (o.t === 'id') {
    const p = env.params.get(o.n);
    if (p && p !== 'int') return rec_field(p.rec, o.n, e, env, '->');
    if (p === 'int') throw new Refuse('untyped_record_param', e.line, o.n + '.' + e.p + ': a record whose type is not in the slice');
    if (env.locals.has(o.n)) throw new Refuse('member_of_local', e.line, o.n + '.' + e.p);
    const r = env.res(o.n);
    if (r && r.kind === 'global') return rec_field(r.rec, o.n, e, env, '.');
    if (r && r.kind === 'table' && e.p === 'length') return '(int32_t)(sizeof(' + cname(o.n) + ') / sizeof(' + cname(o.n) + '[0]))';
    throw new Refuse('member_of_untyped', e.line, o.n + '.' + e.p);
  }
  if (o.t === 'call') throw new Refuse('call_member', e.line, e.p);
  throw new Refuse('nested_member', e.line, e.p);
}

function rec_field(rec, base, e, env, arrow) {
  const f = rec.fields.find((x) => x.name === e.p);
  if (!f) throw new Refuse('no_such_field', e.line, base + '.' + e.p);
  if (e.p === 'length') throw new Refuse('length', e.line);
  return cname(base) + arrow + cname(e.p);
}

export function field_of(e, env) {
  const o = e.o;
  if (o.t !== 'id') throw new Refuse('nested_member', e.line);
  const p = env.params.get(o.n);
  const r = p && p !== 'int' ? { rec: p.rec } : env.res(o.n);
  if (!r || !r.rec) return null;
  return r.rec.fields.find((x) => x.name === e.p) || null;
}

function index(e, env) {
  const o = e.o;
  if (o.t === 'id') {
    const r = env.res(o.n);
    if (r && (r.kind === 'table' || r.kind === 'array')) return cname(o.n) + '[' + expr(e.i, env) + ']';
    throw new Refuse('index_of_untyped', e.line, o.n);
  }
  if (o.t === 'mem') {
    const f = field_of(o, env);
    if (f && (f.count || f.ptr)) return member(o, env) + '[' + expr(e.i, env) + ']';
    throw new Refuse(f ? 'index_of_scalar' : 'index_of_untyped', e.line, o.p);
  }
  throw new Refuse('index_of_expression', e.line);
}

function division(e, env) {
  return '(' + expr(e.l, env) + ' / ' + expr(e.r, env) + ')';
}

function builtin(name, args, line, env) {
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

function call(e, env) {
  const f = e.f;
  if (f.t === 'mem' && f.o.t === 'id' && f.o.n === 'Math') {
    if (f.p === 'floor' && e.args.length === 1) return floor_of(e.args[0], env);
    return builtin(f.p, e.args, e.line, env);
  }
  if (f.t === 'mem') throw new Refuse('method:' + f.p, e.line);
  if (f.t !== 'id') throw new Refuse('call_of_expression', e.line);
  const r = env.res(f.n);
  if (r && r.kind === 'out') throw new Refuse('call_out_of_slice', e.line, f.n + ' from ' + r.from);
  if (!r) throw new Refuse('call_unknown', e.line, f.n);
  if (r.kind !== 'func') throw new Refuse('call_not_function', e.line, f.n);
  env.deps.add(r);
  return cname(f.n) + '(' + e.args.map((x, k) => call_arg(x, r, k, env)).join(', ') + ')';
}

// A record parameter passes on as the pointer it is; a number is a number.
function call_arg(x, fn, k, env) {
  const want = fn.params ? fn.params[k] : 'int';
  if (want && want !== 'int') {
    const p = x.t === 'id' ? env.params.get(x.n) : null;
    if (p && p !== 'int' && p.rec.name === want.rec.name) return cname(x.n);
    throw new Refuse('record_argument', x.line, fn.name + ' wants a ' + want.rec.name);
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

function binary(e, env) {
  if (LOGIC.includes(e.op) && is_bool(e)) return test(e, env);
  if (LOGIC.includes(e.op)) throw new Refuse('logical_value', e.line, 'a ' + e.op + ' whose value is used, not tested, of operands that are not booleans');
  if (e.op === '/') throw new Refuse('division', e.line, 'only (a / b) | 0 or Math.floor(a / b)');
  if (e.op === '==' || e.op === '!=') throw new Refuse('loose_eq', e.line);
  if (e.op === '|' && e.r.t === 'num' && e.r.v === 0) return e.l.t === 'bin' && e.l.op === '/' ? division(e.l, env) : expr(e.l, env);
  return '(' + expr(e.l, env) + ' ' + (OPS[e.op] || e.op) + ' ' + expr(e.r, env) + ')';
}

// The value of an expression in a place that only tests it (if, while, ?:, !, && and ||): && and || are allowed here.
export function test(e, env) {
  if (e.t === 'bin' && LOGIC.includes(e.op)) return '(' + test(e.l, env) + ' ' + e.op + ' ' + test(e.r, env) + ')';
  if (e.t === 'un' && e.op === '!') return '(!' + test(e.e, env) + ')';
  return expr(e, env);
}

// What a scan may assume solved (env.lax): the types of records and the names of other modules. Each of these is a fact about the whole program, not a construct of the style.
const LAX = ['untyped_record_param', 'index_of_untyped', 'index_of_scalar', 'nested_member', 'call_member', 'member_of_untyped', 'member_of_local', 'record_argument', 'record_as_value',
  'no_such_field', 'index_of_expression', 'call_out_of_slice', 'name_out_of_slice', 'call_unknown', 'name_unknown', 'name_as_value', 'call_of_expression', 'call_not_function'];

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
    case 'id': return ident(e, env);
    case 'mem': return member(e, env);
    case 'idx': return index(e, env);
    case 'call': return call(e, env);
    case 'post': return '(' + expr(e.e, env) + e.op + ')';
    case 'pre': return '(' + e.op + expr(e.e, env) + ')';
    case 'un': return e.op === '!' ? '(!' + test(e.e, env) + ')' : '(' + e.op + expr(e.e, env) + ')';
    case 'bin': return binary(e, env);
    case 'cond': return '(' + test(e.c, env) + ' ? ' + expr(e.a, env) + ' : ' + expr(e.b, env) + ')';
    case 'str': throw new Refuse('string_value', e.line);
    case 'null': throw new Refuse('null_value', e.line);
    case 'arr': throw new Refuse('array_literal_in_body', e.line);
    case 'obj': throw new Refuse('object_literal_in_body', e.line);
    default: throw new Refuse('new_in_body', e.line);
  }
}

function ident(e, env) {
  const p = env.params.get(e.n);
  if (p === 'int' || env.locals.has(e.n)) return cname(e.n);
  if (p) throw new Refuse('record_as_value', e.line, e.n);
  const r = env.res(e.n);
  if (!r) throw new Refuse('name_unknown', e.line, e.n);
  if (r.kind === 'out') throw new Refuse('name_out_of_slice', e.line, e.n + ' from ' + r.from);
  if (r.kind === 'const') return cname(e.n);
  throw new Refuse('name_as_value', e.line, e.n + ' is a ' + r.kind);
}
