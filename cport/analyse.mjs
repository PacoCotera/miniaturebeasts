// Reads the slice's modules and works out what each name is: a constant (a macro), a table, a fixed array, a record (a struct), a function. Anything the subset cannot hold is
// recorded in M.refused with its construct (kind) and why; nothing is dropped silently. Constants of modules outside the slice are read from their source (never run) and pulled in as macros.
// Records are typed from the `X_new()` factories (nested factories, spread factories, Array.from of a factory) and, where the JS does not say, from cport/types.json (types.mjs).
import { dirname, resolve, relative } from 'node:path';
import { read_module, parse_body } from './module.mjs';
import { Refuse } from './parse.mjs';
import { expr, cname } from './cexpr.mjs';
import { function_c } from './cstmt.mjs';
import { load_types, parse_type } from './types.mjs';

export const ARRAY_C = { Uint8Array: 'uint8_t', Int8Array: 'int8_t', Uint16Array: 'uint16_t', Int16Array: 'int16_t', Int32Array: 'int32_t', Uint32Array: 'uint32_t', Float64Array: 'double' };
const refuse_of = (e, name, M, what) => M.refused.push({ name, what, kind: e.kind, why: e.message, line: e.line });

export function new_ctx(root, cfg) {
  return { root, cfg, types: cfg.types || load_types(), mods: new Map(), pulled: new Map(), outside: new Map(), records: new Map(), rec_list: [], prefix: [], funcs: [], defined: new Map(), words: new Map() };
}

// The C name of a module-level constant, table or array: its own name, or, when two modules define a name (CR_MAX is 12 in one and 1024 in another), the module's name before it.
export function name_c(ctx, M, name) {
  const where = ctx.defined.get(name);
  return where && where.size > 1 ? M.cn + '_' + name : cname(name);
}

function target_key(ctx, M, from) {
  return relative(ctx.root, resolve(dirname(M.path), from)).replace(/\.mjs$/, '');
}

// The value of a plain numeric constant, or NaN: a literal, a negation, + - * << of those, and names (look gives a name's value).
function fold(node, look) {
  if (node.t === 'num') return node.v;
  if (node.t === 'id') return look(node.n);
  if (node.t === 'un' && node.op === '-') return -fold(node.e, look);
  if (node.t === 'bin' && ['+', '-', '*', '<<', '>>', '|'].includes(node.op)) {
    const a = fold(node.l, look);
    const b = fold(node.r, look);
    const ops = { '+': a + b, '-': a - b, '*': a * b, '<<': a << b, '>>': a >> b, '|': a | b };
    return ops[node.op];
  }
  return NaN;
}

// A module of the tree by key: one in the slice, or one read from its source only (its constants are all that is taken from it).
function info(ctx, key) {
  if (ctx.mods.has(key)) return ctx.mods.get(key);
  if (!ctx.outside.has(key)) {
    const path = resolve(ctx.root, key + '.mjs');
    const mod = read_module(path);
    const imports = new Map();
    const orig = new Map();
    for (const it of mod.items) if (it.kind === 'import') for (const n of it.names) { imports.set(n, target_key(ctx, { path }, it.from)); if (it.orig[n]) orig.set(n, it.orig[n]); }
    ctx.outside.set(key, { key, path, mod, imports, orig });
  }
  return ctx.outside.get(key);
}

// The value of the number constant `name` as module `I` sees it (its own, or one it imports, however far), or NaN.
function const_value(ctx, I, name, depth = 0) {
  if (depth > 12) return NaN;
  if (depth === 0 && ctx.cur_loc && ctx.cur_loc.has(name)) return ctx.cur_loc.get(name);   // a `const n = ...` of the factory being read
  const item = I.mod.items.find((x) => x.kind === 'const' && x.name === name && x.init);
  if (item) return fold(item.init, (n) => const_value(ctx, I, n, depth + 1));
  const imp = I.imports.get(name);
  if (!imp) return NaN;
  return const_value(ctx, info(ctx, imp), (I.orig && I.orig.get(name)) || name, depth + 1);
}

// A number named in cport/types.json (an array's length): a number, or the name of a constant of any module.
function count_of(ctx, text, M) {
  if (text.includes('*')) return text.split('*').reduce((n, part) => n * count_of(ctx, part, M), 1);   // a product: MAP_CELLS*MAP_BLOCKS
  if (text.includes(':')) {   // `data/save-limits:CR_MAX`: the constant of that module, for a name two modules define
    const [key, name] = text.split(':');
    return const_value(ctx, info(ctx, key), name);
  }
  if (/^\d+$/.test(text)) return Number(text);
  const v = const_value(ctx, M, text);
  if (Number.isFinite(v)) return v;
  for (const T of ctx.mods.values()) {
    const w = const_value(ctx, T, text);
    if (Number.isFinite(w)) return w;
  }
  return NaN;
}

export function res(ctx, M, name) {
  if (M.syms.has(name)) return M.syms.get(name);
  const imp = M.imports.get(name);
  if (!imp) return undefined;
  const T = ctx.mods.get(imp);
  if (T) {
    const o = M.orig.get(name) || name;
    const s = T.syms.get(o);
    if (!s && T.reexports.includes(name)) return res(ctx, T, name);   // `export { name }` of a name the module imported
    return s && s.exported ? s : { kind: 'out', from: imp + ' (in the slice, but ' + name + ' is not translated there)' };
  }
  const v = const_value(ctx, info(ctx, imp), M.orig.get(name) || name);
  if (Number.isFinite(v) && Number.isInteger(v)) {
    ctx.pulled.set(name, { v, from: imp });
    return { kind: 'const', pulled: true, exported: true, c: cname(name) };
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

// ---- records ----

// The function item `name` as module M sees it: its own, or one it imports from a module of the slice.
function find_func(ctx, M, name) {
  const own = M.mod.items.find((x) => x.kind === 'func' && x.name === name);
  if (own) return { M, item: own };
  const imp = M.imports.get(name);
  const T = imp && ctx.mods.get(imp);
  if (!T) return null;
  const it = T.mod.items.find((x) => x.kind === 'func' && x.name === (M.orig.get(name) || name));
  return it ? { M: T, item: it } : null;
}

export function record_named(ctx, name, line = 0) {
  if (ctx.records.has(name)) return ctx.records.get(name);
  for (const T of ctx.types.records[name] ? [] : ctx.mods.values()) {   // a record named by the table whose factory has not been read yet (a table entry wins over a factory of the same name)
    const it = T.mod.items.find((x) => x.kind === 'func' && x.name === name + '_new' && x.params !== null && !x.refused);
    const rec = it ? factory_record(ctx, T, it) : null;
    if (rec) return rec;
  }
  const decl = ctx.types.records[name];
  if (!decl) throw new Refuse('record_unknown', line, name + ': no factory and not in cport/types.json');
  const rec = { name, M: null, fields: [], declared: true, factory: null };
  ctx.records.set(name, rec);
  ctx.rec_list.push(rec);
  for (const [k, spec] of Object.entries(decl.fields)) rec.fields.push(spec_field(ctx, null, k, spec, line));
  return rec;
}

// A field from a spec string of cport/types.json.
function spec_field(ctx, M, k, spec, line) {
  const t = parse_type(spec);
  if (t === 'int') return { name: k, ctype: 'int32_t', count: null, init: 0 };
  if (t.k === 'scalar') return { name: k, ctype: t.ctype, count: null, init: 0 };
  if (t.k === 'skip') return { name: k, dyn: true };
  if (t.k === 'ptr') return { name: k, ctype: t.ctype, ptr: true, init: 0 };
  if (t.k === 'ptrrec') return { name: k, rec: record_named(ctx, t.name, line), ptrrec: true, init: 0 };
  if (t.k === 'rec') return { name: k, rec: record_named(ctx, t.name, line), nested: true };
  if (t.k === 'arr') return { name: k, ctype: t.ctype, count: String(count_of(ctx, t.count, M || [...ctx.mods.values()][0])), init: 0 };
  const n = count_of(ctx, t.count, M || [...ctx.mods.values()][0]);
  if (!Number.isFinite(n)) throw new Refuse('record_count', line, k + ': ' + t.count);
  if (t.k === 'parr') return { name: k, rec: record_named(ctx, t.name, line), count: String(n), ptrarr: true };
  return { name: k, rec: record_named(ctx, t.name, line), count: String(n), recarr: true };
}

function make_field(ctx, M, rec_name, path, k, v) {
  const spec = ctx.types.fields[rec_name + '.' + k];
  if (spec) return spec_field(ctx, M, k, spec, v.line);
  const hint = ctx.cfg.hints[path];
  const num = v.t === 'num' || v.t === 'id' || v.t === 'bin' || v.t === 'un' ? fold(v, (n) => const_value(ctx, M, n)) : NaN;
  if (Number.isInteger(num) && Math.abs(num) <= 2147483647) return { name: k, ctype: 'int32_t', count: null, init: num };
  if (v.t === 'new' && ARRAY_C[v.cls]) {
    const n = fold(v.args[0], (nm) => const_value(ctx, M, nm));
    if (!Number.isInteger(n)) throw new Refuse('array_length', v.line, path);
    return { name: k, ctype: ARRAY_C[v.cls], count: String(n), init: 0 };
  }
  // `new Int16Array(N).fill(-1)`: an array that starts as a value
  if (v.t === 'call' && v.f.t === 'mem' && v.f.p === 'fill' && v.f.o.t === 'new' && ARRAY_C[v.f.o.cls] && v.args.length === 1) {
    const f = make_field(ctx, M, rec_name, path, k, v.f.o);
    const val = fold(v.args[0], (nm) => const_value(ctx, M, nm));
    if (!Number.isInteger(val)) throw new Refuse('array_fill_value', v.line, path);
    return { ...f, fill: val };
  }
  if (v.t === 'null') {
    if (!hint) throw new Refuse('null_field_without_hint', v.line, path + ': the type of a field that starts as null is not in the source');
    return { name: k, ctype: hint, ptr: true, init: 0 };
  }
  if (v.t === 'arr' && v.items.length === 0) return { name: k, dyn: true };
  // `new Array(N).fill('')` and `.fill(null)`: strings and pointers the C holds only where cport/types.json says how
  if (v.t === 'call' && v.f.t === 'mem' && v.f.p === 'fill' && v.f.o.t === 'new' && v.f.o.cls === 'Array') return { name: k, dyn: true };
  if (v.t === 'call' && v.f.t === 'id' && v.args.length === 0) {
    const f = find_func(ctx, M, v.f.n);
    const sub = f && f.item.name.endsWith('_new') ? factory_record(ctx, f.M, f.item) : null;
    if (sub) return { name: k, rec: sub, nested: true };
  }
  if (v.t === 'call' && v.f.t === 'mem' && v.f.o.t === 'id' && v.f.o.n === 'Array' && v.f.p === 'from') return array_from(ctx, M, k, v);
  throw new Refuse('record_field_' + v.t, v.line, path);
}

// `Array.from({ length: N }, x_new)`: N records made by a factory.
function array_from(ctx, M, k, v) {
  const [len, mk] = v.args;
  const n = len && len.t === 'obj' && len.props.length === 1 && len.props[0][0] === 'length' ? fold(len.props[0][1], (nm) => const_value(ctx, M, nm)) : NaN;
  const f = mk && mk.t === 'id' ? find_func(ctx, M, mk.n) : null;
  if (!Number.isInteger(n) || !f) throw new Refuse('record_field_array_from', v.line, k);
  const sub = factory_record(ctx, f.M, f.item);
  if (!sub) throw new Refuse('record_field_array_from', v.line, k + ': ' + mk.n + ' is not a record factory');
  return { name: k, rec: sub, count: String(n), recarr: true };
}

function fields_of(ctx, M, obj, rec_name, path) {
  const out = [];
  for (const [k, v] of obj.props) {
    if (k === '...') {
      const f = v.t === 'call' && v.f.t === 'id' && v.args.length === 0 ? find_func(ctx, M, v.f.n) : null;
      const sub = f ? factory_record(ctx, f.M, f.item) : null;
      if (!sub) throw new Refuse('spread_of_unknown', v.line, 'a spread that is not a record factory call');
      for (const fd of sub.fields) out.push(fd);
    } else out.push(make_field(ctx, M, rec_name, path + '.' + k, k, v));
  }
  return out;
}

// A module-level `const X = { ... }`: one static struct.
function record_of(ctx, M, obj, name, path) {
  return { name, M, fields: fields_of(ctx, M, obj, name, path) };
}

// The record a `X_new` function makes (its last statement returns an object literal), built once and kept on the item; null when the function is not a factory.
// A factory that takes parameters is a record too: the fields the parameters fill must be in cport/types.json (the C `X_new` zero-fills them).
export function factory_record(ctx, M, item) {
  if (item.rec !== undefined) {
    if (item.rec === 'building') throw new Refuse('record_cycle', item.line, item.name);
    return item.rec;
  }
  item.rec = 'building';
  try {
    const body = parse_body(M.mod, item);
    const last = body[body.length - 1];
    if (!last || last.t !== 'ret' || !last.e || last.e.t !== 'obj') return (item.rec = null);
    const base = item.name.slice(0, -4);
    const name = ctx.records.has(cname(base)) ? M.cn + '_' + base : cname(base);   // a record named like a C word (a `case`) gets an underscore
    const rec = { name, M, fields: [], factory: item, has_params: item.params.length > 0 };
    ctx.records.set(name, rec);
    const loc = new Map();   // the whole-number constants the factory sets up before its return (`const p = MAP_CELLS * WORLD_POD_MAX;`)
    for (const s of body) {
      const ds = s.t === 'decl' ? [s] : s.t === 'decls' ? s.list : [];
      for (const d of ds) {
        const v = d.init ? fold(d.init, (n) => const_value(ctx, M, n)) : NaN;
        if (Number.isInteger(v)) loc.set(d.name, v);
      }
    }
    const outer = ctx.cur_loc;
    ctx.cur_loc = loc;
    try {
      rec.fields = fields_of(ctx, M, last.e, base, M.key.split('/')[1] + '.' + base);
    } finally {
      ctx.cur_loc = outer;
    }
    ctx.rec_list.push(rec);
    if (item.exported) ctx.prefix.push(rec);
    return (item.rec = rec);
  } catch (e) {
    item.rec = undefined;
    throw e;
  }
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
    M.syms.get(item.name).c = name_c(ctx, M, item.name);
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    refuse_of(e, item.name, M, 'constant');
  }
}

function as_factory(ctx, M, item) {
  if (!item.name.endsWith('_new') || item.params === null) return false;
  try {
    const rec = factory_record(ctx, M, item);
    if (!rec) return false;
    M.syms.set(item.name, { kind: 'func', name: item.name, params: item.params.length ? [] : [{ k: 'rec', rec }], factory: rec, exported: item.exported, M, item, ret: 'void' });
    M.records.push(rec);
    return true;
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    refuse_of(e, item.name, M, 'record');
    return true;
  }
}

// What each parameter is: from cport/types.json (a function's own entry, then the name's), else the first parameter of `X_name` is the record X when X's factory is exported.
function param_types(ctx, item, M) {
  return item.params.map((p, k) => {
    let spec = ctx.types.func_params[item.name + '.' + p] || ctx.types.module_params[M.key + ':' + p] || ctx.types.params[p];
    if (!spec && k === 0) {
      const own = [...ctx.prefix].sort((a, b) => b.name.length - a.name.length).find((r) => item.name.startsWith(r.name + '_'));
      if (own) return { k: 'rec', rec: own };
    }
    if (!spec) return 'int';
    const t = parse_type(spec);
    if (t === 'int' || t.k === 'scalar') return 'int';
    if (t.k === 'ptr') return { k: 'ptr', ctype: t.ctype };
    if (t.k === 'rec') return ctx.records.has(t.name) ? { k: 'rec', rec: ctx.records.get(t.name) } : 'int';
    return 'int';
  });
}

function add_function(ctx, M, item) {
  if (item.refused) return refuse_of(item.refused, item.name, M, 'function');
  if (as_factory(ctx, M, item)) return;
  const F = { kind: 'func', name: item.name, exported: item.exported, M, item, params: [], deps: new Set(), globals: new Set(), refusal: null, c: null, state: 'new' };
  M.syms.set(item.name, F);
  ctx.funcs.push(F);
}

export function load_module(ctx, key) {
  const path = resolve(ctx.root, key + '.mjs');
  const M = { key, cn: key.replace(/[^A-Za-z0-9]/g, '_'), path, mod: read_module(path), syms: new Map(), imports: new Map(), orig: new Map(), refused: [], records: [], reexports: [], others: [] };
  ctx.mods.set(key, M);
  for (const it of M.mod.items) if (it.kind === 'import') for (const n of it.names) { M.imports.set(n, target_key(ctx, M, it.from)); if (it.orig[n]) M.orig.set(n, it.orig[n]); }
  for (const it of M.mod.items) if (it.kind === 'const') (ctx.defined.get(it.name) || ctx.defined.set(it.name, new Set()).get(it.name)).add(key);
  return M;
}

// Two passes over every module: the factories first (every record is known before any parameter is typed), then the rest.
export function classify_records(ctx, M) {
  for (const it of M.mod.items) if (it.kind === 'func' && it.name.endsWith('_new') && it.params !== null && !it.refused) it.is_factory = as_factory(ctx, M, it);
}

export function classify(ctx, M) {
  for (const it of M.mod.items) {
    if (it.kind === 'const') add_const(ctx, M, it);
    else if (it.kind === 'func') {
      if (it.is_factory) continue;
      add_function(ctx, M, it);
    } else if (it.kind === 'reexport') M.reexports.push(...it.names);
    else if (it.kind === 'other') M.others.push(it.why);
  }
}

// The fields the body reads or writes on the name `p` (`p.x`, `p.a[i]`), as a Set.
function member_uses(node, p, out = new Set()) {
  if (Array.isArray(node)) {
    for (const x of node) member_uses(x, p, out);
    return out;
  }
  if (node === null || typeof node !== 'object') return out;
  if (node.t === 'mem' && node.o.t === 'id' && node.o.n === p) out.add(node.p);
  for (const v of Object.values(node)) if (v !== null && typeof v === 'object') member_uses(v, p, out);
  return out;
}

// A parameter nothing in cport/types.json types, but whose body uses fields of it: the one record that has every one of those fields (or, of several, the one of the same module, or named like the parameter).
function infer_param(ctx, F, p, stmts) {
  const fields = [...member_uses(stmts, p)].filter((f) => f !== 'length');
  if (fields.length === 0) return 'int';
  const all = ctx.rec_list.filter((r) => fields.every((f) => r.fields.some((x) => x.name === f && !x.dyn)));
  // a record built from sub-records (`...bare_new()`) holds all their fields: it, not they, is the one a function of the whole is given
  const has = all.filter((r) => !all.some((o) => o !== r && o.fields.length > r.fields.length && r.fields.every((f) => o.fields.includes(f))));
  const pick = has.length === 1 ? has[0] : has.find((r) => r.name === p) || (has.filter((r) => r.M === F.M).length === 1 ? has.find((r) => r.M === F.M) : null);
  return pick ? { k: 'rec', rec: pick } : 'int';
}

// Translates one function's body (once; a call to it from another function's body asks for it first); a refusal is kept on the function with its construct.
export function translate(ctx, F) {
  if (F.state !== 'new') return;
  F.state = 'doing';
  let stmts = null;
  let parse_error = null;
  try {
    stmts = parse_body(F.M.mod, F.item);
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    parse_error = e;
  }
  F.params = param_types(ctx, F.item, F.M);
  if (stmts) F.params = F.params.map((t, k) => (t === 'int' && !ctx.types.params[F.item.params[k]] && !ctx.types.module_params[F.M.key + ':' + F.item.params[k]] && !ctx.types.func_params[F.item.name + '.' + F.item.params[k]] ? infer_param(ctx, F, F.item.params[k], stmts) : t));
  const types = new Map(F.item.params.map((p, k) => [p, F.params[k]]));
  const look = (n) => {
    const r = res(ctx, F.M, n);
    if (r && r.kind === 'global') F.globals.add(n);
    if (r && r.kind === 'array') F.hidden = true;   // module state the C holds as a static array: the JS's copy is not part of the vector, so the call is not recorded
    return r;
  };
  const word = (s) => 'W_' + (ctx.words.has(s) ? ctx.words.get(s) : ctx.words.set(s, ctx.words.size).get(s));
  const env = { word, locals: new Set(), rlocals: new Map(), rets: [], params: types, res: look, deps: F.deps, ensure: (G) => translate(ctx, G), lax: !!ctx.cfg.lax, fn: F };
  try {
    if (parse_error) throw parse_error;
    F.c = function_c(F.name, F.item.params, types, stmts, env, F.exported ? '' : 'static ');
    F.ret = F.c.ret;
    F.ret_rec = F.c.ret_rec || null;
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    F.refusal = e;
  }
  F.state = 'done';
}

// A function that calls a refused one is refused too, until nothing changes.
export function propagate(funcs) {
  for (let again = true; again;) {
    again = false;
    for (const F of funcs) {
      if (!F.hidden && [...F.deps].some((d) => d.hidden)) {
        F.hidden = true;
        again = true;
      }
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
