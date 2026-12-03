// Reads the slice's modules and works out what each name is: a constant (a macro), a table, a fixed array, a record (a struct), a function. Anything the subset cannot hold is
// recorded in M.refused with its construct (kind) and why; nothing is dropped silently. Constants of modules outside the slice are read from their source (never run) and pulled in as macros.
import { dirname, resolve, relative } from 'node:path';
import { read_module, parse_body } from './module.mjs';
import { Refuse } from './parse.mjs';
import { expr, field_of } from './cexpr.mjs';
import { function_c } from './cstmt.mjs';

export const ARRAY_C = { Uint8Array: 'uint8_t', Int8Array: 'int8_t', Uint16Array: 'uint16_t', Int16Array: 'int16_t', Int32Array: 'int32_t' };
const refuse_of = (e, name, M, what) => M.refused.push({ name, what, kind: e.kind, why: e.message, line: e.line });

export function new_ctx(root, cfg) {
  return { root, cfg, mods: new Map(), pulled: new Map(), outside: new Map(), records: new Map(), funcs: [] };
}

function target_key(ctx, M, from) {
  return relative(ctx.root, resolve(dirname(M.path), from)).replace(/\.mjs$/, '');
}

// The value of a plain numeric constant, or undefined: a literal, a negation, + - * of those, and names of the same module's constants.
function fold(node, look) {
  if (node.t === 'num') return node.v;
  if (node.t === 'id') return look(node.n);
  if (node.t === 'un' && node.op === '-') return -fold(node.e, look);
  if (node.t === 'bin' && ['+', '-', '*'].includes(node.op)) {
    const a = fold(node.l, look);
    const b = fold(node.r, look);
    return node.op === '+' ? a + b : node.op === '-' ? a - b : a * b;
  }
  return NaN;
}

// A name imported from outside the slice: read its module's source for a numeric constant; a function or anything else is "out".
function outside_value(ctx, key, name) {
  if (!ctx.outside.has(key)) ctx.outside.set(key, read_module(resolve(ctx.root, key + '.mjs')));
  const mod = ctx.outside.get(key);
  const item = mod.items.find((x) => x.kind === 'const' && x.name === name && x.init);
  if (!item) return NaN;
  const v = fold(item.init, (n) => outside_value(ctx, key, n));
  return v;
}

export function res(ctx, M, name) {
  if (M.syms.has(name)) return M.syms.get(name);
  const imp = M.imports.get(name);
  if (!imp) return undefined;
  const T = ctx.mods.get(imp);
  if (T) {
    const s = T.syms.get(name);
    if (!s && T.reexports.includes(name)) return res(ctx, T, name);   // `export { name }` of a name the module imported
    return s && s.exported ? s : { kind: 'out', from: imp + ' (in the slice, but ' + name + ' is not translated there)' };
  }
  const v = outside_value(ctx, imp, name);
  if (Number.isFinite(v) && Number.isInteger(v)) {
    ctx.pulled.set(name, { v, from: imp });
    return { kind: 'const', pulled: true, exported: true };
  }
  return { kind: 'out', from: imp };
}

function const_env(ctx, M) {
  return { locals: new Set(), params: new Map(), res: (n) => res(ctx, M, n), deps: new Set() };
}

function table_of(init, M, name) {
  const vals = init.items.map((x) => fold(x, () => NaN));
  if (init.items.length === 0) throw new Refuse('empty_array', init.line);
  if (init.items.every((x) => x.t === 'str')) return { kind: 'strtable', values: init.items.map((x) => x.v), exported: true };
  if (init.items.some((x) => x.t === 'arr')) throw new Refuse('table_2d', init.line, name);
  if (init.items.some((x) => x.t === 'obj')) throw new Refuse('array_of_records', init.line, name);
  if (vals.some((v) => !Number.isInteger(v))) throw new Refuse('table_not_whole_numbers', init.line, name);
  return { kind: 'table', values: vals };
}

function make_field(ctx, M, path, k, v) {
  const iv = v.t === 'num' ? v.v : v.t === 'un' && v.op === '-' && v.e.t === 'num' ? -v.e.v : null;
  if (iv !== null) return { name: k, ctype: 'int32_t', count: null, init: iv };
  if (v.t === 'new' && ARRAY_C[v.cls]) return { name: k, ctype: ARRAY_C[v.cls], count: expr(v.args[0], const_env(ctx, M)), init: 0 };
  if (v.t === 'null') {
    const hint = ctx.cfg.hints[path];
    if (!hint) throw new Refuse('null_field_without_hint', v.line, path + ': the type of a field that starts as null is not in the source');
    return { name: k, ctype: hint, ptr: true, init: 0 };
  }
  throw new Refuse('record_field_' + v.t, v.line, path);
}

function record_of(ctx, M, obj, name, path) {
  const fields = obj.props.map(([k, v]) => make_field(ctx, M, path + '.' + k, k, v));
  return { name, M, fields };
}

function add_const(ctx, M, item) {
  if (item.refused) return refuse_of(item.refused, item.name, M, 'constant');
  const init = item.init;
  const ex = item.exported;
  try {
    if (init.t === 'str') M.syms.set(item.name, { kind: 'const', text: init.v, exported: ex, item });
    else if (init.t === 'arr') M.syms.set(item.name, { ...table_of(init, M, item.name), exported: ex, item });
    else if (init.t === 'obj') {
      const rec = record_of(ctx, M, init, M.cn + '_' + item.name, M.key.split('/')[1] + '.' + item.name);
      M.syms.set(item.name, { kind: 'global', rec, exported: ex, item });
    } else if (init.t === 'new' && ARRAY_C[init.cls]) {
      M.syms.set(item.name, { kind: 'array', ctype: ARRAY_C[init.cls], count: expr(init.args[0], const_env(ctx, M)), exported: ex, item });
    } else M.syms.set(item.name, { kind: 'const', cexpr: expr(init, const_env(ctx, M)), exported: ex, item });
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    refuse_of(e, item.name, M, 'constant');
  }
}

function as_factory(ctx, M, item) {
  if (!item.name.endsWith('_new') || item.params === null || item.params.length > 0) return false;
  try {
    const body = parse_body(M.mod, item);
    if (body.length !== 1 || body[0].t !== 'ret' || !body[0].e || body[0].e.t !== 'obj') return false;
    const name = item.name.slice(0, -4);
    const rec = record_of(ctx, M, body[0].e, name, M.key.split('/')[1] + '.' + name);
    ctx.records.set(name, rec);
    M.syms.set(item.name, { kind: 'func', name: item.name, params: [{ rec }], factory: rec, exported: item.exported, M, item, ret: 'void' });
    M.records.push(rec);
    return true;
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    refuse_of(e, item.name, M, 'record');
    return true;
  }
}

function param_types(ctx, item) {
  const out = item.params.map(() => 'int');
  for (const rec of ctx.records.values()) if (item.params.length > 0 && item.name.startsWith(rec.name + '_')) out[0] = { rec };
  return out;
}

function add_function(ctx, M, item) {
  if (item.refused) return refuse_of(item.refused, item.name, M, 'function');
  if (as_factory(ctx, M, item)) return;
  const F = { kind: 'func', name: item.name, exported: item.exported, M, item, params: param_types(ctx, item), deps: new Set(), globals: new Set(), refusal: null, c: null };
  M.syms.set(item.name, F);
  ctx.funcs.push(F);
}

export function load_module(ctx, key) {
  const path = resolve(ctx.root, key + '.mjs');
  const M = { key, cn: key.replace(/[^A-Za-z0-9]/g, '_'), path, mod: read_module(path), syms: new Map(), imports: new Map(), refused: [], records: [], reexports: [], others: [] };
  ctx.mods.set(key, M);
  for (const it of M.mod.items) if (it.kind === 'import') for (const n of it.names) M.imports.set(n, target_key(ctx, M, it.from));
  return M;
}

export function classify(ctx, M) {
  for (const it of M.mod.items) {
    if (it.kind === 'const') add_const(ctx, M, it);
    else if (it.kind === 'func') add_function(ctx, M, it);
    else if (it.kind === 'reexport') M.reexports.push(...it.names);
    else if (it.kind === 'other') M.others.push(it.why);
  }
}

// Translates one function's body; a refusal is kept on the function with its construct.
export function translate(ctx, F) {
  const types = new Map(F.item.params.map((p, k) => [p, F.params[k]]));
  const look = (n) => {
    const r = res(ctx, F.M, n);
    if (r && r.kind === 'global') F.globals.add(n);
    return r;
  };
  const env = { locals: new Set(), params: types, res: look, deps: F.deps, field_of: (e) => field_of(e, env), lax: !!ctx.cfg.lax };
  try {
    const stmts = parse_body(F.M.mod, F.item);
    F.c = function_c(F.name, F.item.params, types, stmts, env, F.exported ? '' : 'static ');
    F.ret = F.c.ret === 'void' ? 'void' : 'int';
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    F.refusal = e;
  }
}

// A function that calls a refused one is refused too, until nothing changes.
export function propagate(funcs) {
  for (let again = true; again;) {
    again = false;
    for (const F of funcs) {
      for (const d of F.deps) for (const g of d.globals || []) if (!F.globals.has(g)) {
        F.globals.add(g);   // the module records a function reaches through the ones it calls
        again = true;
      }
      if (F.refusal) continue;
      const bad = [...F.deps].find((d) => d.refusal);
      if (bad) {
        F.refusal = new Refuse('callee_refused', F.item.line, bad.name + ': ' + bad.refusal.kind);
        again = true;
      }
    }
  }
}
