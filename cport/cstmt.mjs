// Statements of the subset as C, and a whole function. Locals are int32_t, or a pointer when they hold a record or an array of a record; a record parameter is a pointer to its struct;
// the return type is int32_t when any return carries a number, a pointer to a struct when it carries a record.
import { Refuse } from './parse.mjs';
import { expr, test, typed, lax_typed, operand, ptr_of, cname, bare } from './cexpr.mjs';

const ASSIGN_OK = ['=', '+=', '-=', '*=', '%=', '&=', '|=', '^=', '<<=', '>>='];

function lvalue(e, env) {
  if (e.t === 'id') {
    const p = env.params.get(e.n);
    if (p === 'int' || env.locals.has(e.n)) return cname(e.n);
    throw new Refuse('assign_to_name', e.line, e.n);
  }
  if (e.t === 'mem' || e.t === 'idx') return expr(e, env);
  throw new Refuse('assign_target', e.line);
}

// `array.fill(v)` as a statement: a fixed array of a record or the module.
function fill(e, env) {
  const f = e.f;
  if (e.args.length !== 1) throw new Refuse('method:fill', e.line);
  const t = typed(f.o, env);
  if (t.ty === 'int' || t.ty.k !== 'arr') throw new Refuse('method:fill', e.line, 'on something that is not a fixed array');
  const v = expr(e.args[0], env);
  return v === '0' ? 'memset(' + t.c + ', 0, sizeof(' + t.c + '));' : 'CP_FILL(' + t.c + ', ' + v + ');';
}

// A scan that assumes the record types known cannot see whether `x.f.fill(v)` is on a fixed array; it takes it as one.
function lax_fill(e, env) {
  try {
    return fill(e, env);
  } catch (x) {
    if (x instanceof Refuse && (x.kind === 'method:fill' || x.kind === 'untyped_record_param' || x.kind === 'member_of_untyped' || x.kind === 'nested_member')) return '/* fill of a fixed array of a record */;';
    throw x;
  }
}

// `p = game_here(g)`: a local that holds a record or an array takes another one of the same type.
function pointer_assign(s, env) {
  const t = env.rlocals.get(s.l.n);
  if (s.op === '=' && s.r.t === 'null') return cname(s.l.n) + ' = NULL;';
  const v = typed(s.r, env);
  const same = v.ty !== 'int' && v.ty.k === t.k && (t.k === 'rec' ? v.ty.rec === t.rec : v.ty.ctype === t.ctype);
  if (s.op !== '=' || !same) throw new Refuse('assign_to_name', s.line, s.l.n + ': a record local takes only a record of its own type');
  return cname(s.l.n) + ' = ' + (t.k === 'rec' ? ptr_of(v) : v.c) + ';';
}

// `x.f = null`, `x.f = other`: a pointer field takes NULL or a record or array of its own type.
function field_pointer_assign(s, target, env) {
  if (s.op !== '=') throw new Refuse('assign_op', s.line, 'a pointer takes only =');
  if (s.r.t === 'null') return target.c + ' = NULL;';
  const v = typed(s.r, env);
  const t = target.ty;
  const same = v.ty !== 'int' && v.ty !== 'u32' && v.ty.k === t.k && (t.k === 'rec' ? v.ty.rec === t.rec : v.ty.ctype === t.ctype);
  if (!same || (t.k === 'rec' && !target.ref)) throw new Refuse('assign_target', s.line, 'a record or array held by value is not assigned');
  return target.c + ' = ' + (t.k === 'rec' ? ptr_of(v) : v.c) + ';';
}

function simple_stmt(s, env) {
  if (s.t === 'assign') {
    if (s.l.t === 'id' && env.rlocals.has(s.l.n)) return pointer_assign(s, env);
    const target = s.l.t === 'mem' || s.l.t === 'idx' ? lax_typed(s.l, env) : null;
    if (target && target.ty !== 'int' && target.ty !== 'u32') return field_pointer_assign(s, target, env);
    if (!ASSIGN_OK.includes(s.op)) throw new Refuse(s.op === '/=' ? 'division' : 'assign_op', s.line, s.op);
    if (target && target.ty === 'u32') return target.c + ' ' + s.op + ' ' + bare(operand(s.r, env).c) + ';';   // a store into a 32-bit unsigned array wraps as the JS typed array does
    return lvalue(s.l, env) + ' ' + s.op + ' ' + bare(expr(s.r, env)) + ';';
  }
  if (s.t === 'incr') return lvalue(s.e, env) + s.op + ';';
  if (s.t === 'expr' && s.e.t === 'call') {
    if (s.e.f.t === 'mem' && s.e.f.p === 'fill') return env.lax ? lax_fill(s.e, env) : fill(s.e, env);
    return expr(s.e, env) + ';';
  }
  throw new Refuse('expression_statement', s.line);
}

// One declarator: its C declaration text, and which type of local it makes.
function declarator(s, env) {
  if (s.init === null) throw new Refuse('uninitialised_local', s.line, s.name);
  const t = typed(s.init, env);
  if (t.ty === 'int') {
    env.locals.add(s.name);
    return { int: true, text: cname(s.name) + ' = ' + bare(t.c) };
  }
  if (t.ty.k === 'rec') {
    env.rlocals.set(s.name, t.ty);
    return { int: false, text: 'struct ' + t.ty.rec.name + ' *' + cname(s.name) + ' = ' + ptr_of(t) + ';' };
  }
  if (t.ty.k === 'arr' || t.ty.k === 'ptr') {
    env.rlocals.set(s.name, { k: 'ptr', ctype: t.ty.ctype });
    return { int: false, text: t.ty.ctype + ' *' + cname(s.name) + ' = ' + t.c + ';' };
  }
  throw new Refuse('local_of_unsupported_type', s.line, s.name);
}

// `let a = 0, b = 1` is one declaration with two names; a local that holds a record or an array is a declaration of its own.
function decl_lines(s, env, pad) {
  const ds = (s.t === 'decls' ? s.list : [s]).map((d) => declarator(d, env));
  const out = [];
  let run = [];
  for (const d of ds) {
    if (d.int) run.push(d.text);
    else {
      if (run.length) out.push(pad + 'int32_t ' + run.join(', ') + ';');
      run = [];
      out.push(pad + d.text);
    }
  }
  if (run.length) out.push(pad + 'int32_t ' + run.join(', ') + ';');
  return out;
}

function for_decl(s, env) {
  const ds = (s.t === 'decls' ? s.list : [s]).map((d) => declarator(d, env));
  if (ds.some((d) => !d.int)) throw new Refuse('for_init_not_numbers', s.line);
  return 'int32_t ' + ds.map((d) => d.text).join(', ');
}

function body_of(s, env, ind) {
  return s.t === 'block' ? lines(s.body, env, ind + 1) : lines([s], env, ind + 1);
}

// `lead` is what stands before the `if`: the indent, or the indent and `} else ` of a chain.
function if_lines(s, env, ind, lead) {
  const pad = '  '.repeat(ind);
  const out = [lead + 'if (' + bare(test(s.c, env)) + ') {', ...body_of(s.a, env, ind)];
  if (s.b === null) return [...out, pad + '}'];
  if (s.b.t === 'if') return [...out, ...if_lines(s.b, env, ind, pad + '} else ')];
  return [...out, pad + '} else {', ...body_of(s.b, env, ind), pad + '}'];
}

function for_lines(s, env, ind) {
  const pad = '  '.repeat(ind);
  const init = s.init === null ? '' : s.init.t === 'decl' || s.init.t === 'decls' ? for_decl(s.init, env) : simple_stmt(s.init, env).slice(0, -1);
  const c = s.test === null ? '' : bare(test(s.test, env));
  const u = s.upd === null ? '' : simple_stmt(s.upd, env).slice(0, -1);
  return [pad + 'for (' + init + '; ' + c + '; ' + u + ') {', ...body_of(s.body, env, ind), pad + '}'];
}

// `return e`: a number, or a record (the function then returns a pointer to its struct).
function return_line(s, env, pad) {
  if (s.e === null) return pad + 'return;';
  const t = typed(s.e, env);
  if (t.ty === 'int') {
    env.rets.push('int');
    return pad + 'return ' + bare(t.c) + ';';
  }
  if (t.ty.k !== 'rec') throw new Refuse('return_of_unsupported_type', s.line);
  env.rets.push(t.ty.rec);
  return pad + 'return ' + ptr_of(t) + ';';
}

function one(s, env, ind) {
  const pad = '  '.repeat(ind);
  switch (s.t) {
    case 'decl':
    case 'decls': return decl_lines(s, env, pad);
    case 'if': return if_lines(s, env, ind, pad);
    case 'for': return for_lines(s, env, ind);
    case 'while': return [pad + 'while (' + bare(test(s.test, env)) + ') {', ...body_of(s.body, env, ind), pad + '}'];
    case 'block': return [pad + '{', ...lines(s.body, env, ind + 1), pad + '}'];
    case 'ret': return [return_line(s, env, pad)];
    case 'break': return [pad + 'break;'];
    case 'cont': return [pad + 'continue;'];
    default: return [pad + simple_stmt(s, env)];
  }
}

export function lines(stmts, env, ind) {
  return stmts.flatMap((s) => one(s, env, ind));
}

function returns(stmts, found) {
  for (const s of stmts) {
    if (s.t === 'ret') found.push(s.e !== null);
    for (const k of ['a', 'b', 'body']) {
      const sub = s[k];
      if (sub && sub.t) returns([sub], found);
      else if (Array.isArray(sub)) returns(sub, found);
    }
  }
  return found;
}

const sig_of = (p, t) => (t === 'int' ? 'int32_t ' + cname(p) : t.k === 'ptr' ? t.ctype + ' *' + cname(p) : 'struct ' + t.rec.name + ' *' + cname(p));

// The C text of one function: header line and body. `params` is the list of names, `types` the Map of name to 'int' or a type.
export function function_c(name, params, types, stmts, env, linkage) {
  const kinds = returns(stmts, []);
  if (kinds.includes(true) && kinds.includes(false)) throw new Refuse('mixed_return', 0, name);
  env.used = new Set();
  const used = lines(stmts, env, 1);
  const body = [...params.filter((p) => !env.used.has(p)).map((p) => '  (void)' + cname(p) + ';'), ...used].join('\n');   // a parameter the rule does not read: C warns, the JS did not
  const recs = [...new Set(env.rets.filter((r) => r !== 'int'))];
  if (recs.length > 1 || (recs.length === 1 && env.rets.includes('int'))) throw new Refuse('mixed_return', 0, name + ': returns of different types');
  const ret_rec = recs[0] || null;
  const ret = ret_rec ? 'rec' : kinds.includes(true) ? 'int' : 'void';
  const ret_c = ret_rec ? 'struct ' + ret_rec.name + ' *' : ret === 'int' ? 'int32_t ' : 'void ';
  const sig = params.map((p) => sig_of(p, types.get(p)));
  const head = linkage + ret_c + cname(name) + '(' + (sig.length ? sig.join(', ') : 'void') + ')';
  return { ret, ret_rec, head, text: head + ' {\n' + body + '\n}\n' };
}
