// Statements of the subset as C, and a whole function. Locals are int32_t; a record parameter is a pointer to its struct; the return type is int32_t when any return carries a value.
import { Refuse } from './parse.mjs';
import { expr, test, cname, bare } from './cexpr.mjs';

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
  const target = f.o.t === 'mem' ? expr(f.o, env) : f.o.t === 'id' && env.res(f.o.n) && env.res(f.o.n).kind === 'array' ? cname(f.o.n) : null;
  if (target === null) throw new Refuse('method:fill', e.line, 'on something that is not a fixed array');
  if (f.o.t === 'mem') {
    const fd = env.field_of(f.o);
    if (!fd || !fd.count) throw new Refuse('method:fill', e.line, 'on a pointer');
  }
  const v = expr(e.args[0], env);
  return v === '0' ? 'memset(' + target + ', 0, sizeof(' + target + '));' : 'CP_FILL(' + target + ', ' + v + ');';
}

// A scan that assumes the record types known cannot see whether `x.f.fill(v)` is on a fixed array; it takes it as one.
function lax_fill(e, env) {
  try {
    return fill(e, env);
  } catch (x) {
    if (x instanceof Refuse && x.kind === 'method:fill') return '/* fill of a fixed array of a record */;';
    throw x;
  }
}

function simple_stmt(s, env) {
  if (s.t === 'assign') {
    if (!ASSIGN_OK.includes(s.op)) throw new Refuse(s.op === '/=' ? 'division' : 'assign_op', s.line, s.op);
    return lvalue(s.l, env) + ' ' + s.op + ' ' + bare(expr(s.r, env)) + ';';
  }
  if (s.t === 'incr') return lvalue(s.e, env) + s.op + ';';
  if (s.t === 'expr' && s.e.t === 'call') {
    if (s.e.f.t === 'mem' && s.e.f.p === 'fill') return env.lax ? lax_fill(s.e, env) : fill(s.e, env);
    return expr(s.e, env) + ';';
  }
  throw new Refuse('expression_statement', s.line);
}

function declarator(s, env) {
  if (s.init === null) throw new Refuse('uninitialised_local', s.line, s.name);
  const v = bare(expr(s.init, env));
  env.locals.add(s.name);
  return cname(s.name) + ' = ' + v;
}

// `let a = 0, b = 1` is one declaration with two names.
function decl(s, env) {
  const list = s.t === 'decls' ? s.list : [s];
  return 'int32_t ' + list.map((d) => declarator(d, env)).join(', ') + ';';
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
  const init = s.init === null ? '' : s.init.t === 'decl' || s.init.t === 'decls' ? decl(s.init, env).slice(0, -1) : simple_stmt(s.init, env).slice(0, -1);
  const c = s.test === null ? '' : bare(test(s.test, env));
  const u = s.upd === null ? '' : simple_stmt(s.upd, env).slice(0, -1);
  return [pad + 'for (' + init + '; ' + c + '; ' + u + ') {', ...body_of(s.body, env, ind), pad + '}'];
}

function one(s, env, ind) {
  const pad = '  '.repeat(ind);
  switch (s.t) {
    case 'decl':
    case 'decls': return [pad + decl(s, env)];
    case 'if': return if_lines(s, env, ind, pad);
    case 'for': return for_lines(s, env, ind);
    case 'while': return [pad + 'while (' + bare(test(s.test, env)) + ') {', ...body_of(s.body, env, ind), pad + '}'];
    case 'block': return [pad + '{', ...lines(s.body, env, ind + 1), pad + '}'];
    case 'ret': return [pad + (s.e === null ? 'return;' : 'return ' + bare(expr(s.e, env)) + ';')];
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

// The C text of one function: header line and body. `params` is the list of names, `types` the Map of name to 'int' or { rec }.
export function function_c(name, params, types, stmts, env, linkage) {
  const kinds = returns(stmts, []);
  if (kinds.includes(true) && kinds.includes(false)) throw new Refuse('mixed_return', 0, name);
  const ret = kinds.includes(true) ? 'int32_t' : 'void';
  const sig = params.map((p) => (types.get(p) === 'int' ? 'int32_t ' + cname(p) : 'struct ' + types.get(p).rec.name + ' *' + cname(p)));
  const head = linkage + ret + ' ' + cname(name) + '(' + (sig.length ? sig.join(', ') : 'void') + ')';
  return { ret, head, text: head + ' {\n' + lines(stmts, env, 1).join('\n') + '\n}\n' };
}
