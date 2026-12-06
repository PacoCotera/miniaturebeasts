// What the test harness needs from a generated module: every record's fields (offset, size, count, and for a record in a record its type), every constant and table, and a thunk that calls
// each translated function with whole numbers (and, for a function of a record, a pointer to the record the harness has filled). Also the registry of modules, the pulled macros and the manifest the JS recorder reads.
// All of it sits behind `#ifdef CP_TEST_REFLECT`: the sources that ship carry none of it.
import { cname } from './cexpr.mjs';
import { table_type } from './emit.mjs';

const SIGNED = (ctype) => (ctype.startsWith('u') ? 0 : 1);
const SIZE = { uint8_t: 1, int8_t: 1, uint16_t: 2, int16_t: 2, int32_t: 4, uint32_t: 4 };
const known = (f) => !f.dyn && f.ctype !== 'double';   // a field the harness reads and writes: whole numbers, arrays of them, pointers, and records in records
// A function the harness can call: whole-number arguments and at most one record, a number (or nothing) back, and no record that holds a list of pointers to others (the world).
export const callable = (F) => F.ret !== 'rec' && F.params.every((p) => p === 'int' || (p.k === 'rec' && !has_ptrarr(p.rec))) && F.params.filter((p) => p !== 'int').length <= 1;
function has_ptrarr(rec, seen = new Set()) {
  if (seen.has(rec)) return false;
  seen.add(rec);
  return rec.fields.some((f) => f.ptrarr || ((f.nested || f.recarr || f.ptrrec) && has_ptrarr(f.rec, seen)));
}

// A record the harness can start fresh: its factory takes nothing and the JS module exports it (the recorder makes the JS side of the same record by calling it).
const fresh_of = (rec) => !!(rec.factory && !rec.has_params && rec.factory.exported);

// A row of a record's field table: { name, off, size, is_signed, array, count, ptr, kind, sub, stride }. kind: 0 whole numbers, 2 a record held, 3 an array of records, 5 a pointer to a record, 6 an array of pointers to records.
export function field_rows(S, rec) {
  return rec.fields.filter(known).map((f) => {
    const n = cname(f.name);
    const head = '  { "' + f.name + '", offsetof(struct ' + S + ', ' + n + '), ';
    const sub = (kind) => '"' + f.rec.name + '", sizeof(struct ' + f.rec.name + ') },';
    if (f.nested) return head + '0, 0, 0, 0, 0, 2, ' + sub();
    if (f.recarr) return head + '0, 0, 1, ' + f.count + ', 0, 3, ' + sub();
    if (f.ptrrec) return head + '0, 0, 0, 0, 0, 5, ' + sub();
    if (f.ptrarr) return head + '0, 0, 1, ' + f.count + ', 0, 6, ' + sub();
    if (f.ptr) return head + SIZE[f.ctype] + ', ' + SIGNED(f.ctype) + ', 0, 0, 1, 0, NULL, 0 },';
    const T = 'sizeof(((struct ' + S + ' *)0)->' + n + (f.count ? '[0]' : '') + ')';
    const c = f.count ? 'sizeof(((struct ' + S + ' *)0)->' + n + ') / ' + T : '1';
    return head + '(int)' + T + ', ' + SIGNED(f.ctype) + ', ' + (f.count ? 1 : 0) + ', ' + c + ', 0, 0, NULL, 0 },';
  });
}

function thunk(F) {
  const rec = F.params.findIndex((p) => p !== 'int');
  let k = 0;
  const args = F.params.map((p) => (p === 'int' ? 'a[' + k++ + ']' : '(struct ' + p.rec.name + ' *)rec'));
  const call = cname(F.name) + '(' + args.join(', ') + ')';
  const unused = (k === 0 ? '  (void)a;\n' : '') + (rec < 0 ? '  (void)rec;\n' : '');
  const body = F.ret === 'void' ? '  ' + call + ';\n  return 0;' : '  return ' + call + ';';
  return 'static int32_t cp_t_' + F.name + '(const int32_t *a, void *rec) {\n' + unused + body + '\n}\n';
}

function list(name, type, rows) {
  return rows.length === 0 ? '' : 'static const ' + type + ' ' + name + '[] = {\n' + rows.join('\n') + '\n};\n';
}

// A record's row in the type table: its size, its fields, and (when the C has a factory that takes nothing) how to make a fresh one.
const type_row = (rec) => '  { "' + rec.name + '", sizeof(struct ' + rec.name + '), ' + (rec.fields.some(known) ? 'cp_f_' + rec.name : 'NULL') + ', ' + rec.fields.filter(known).length + ', '
  + (fresh_of(rec) ? 'cp_mk_' + rec.name : 'NULL') + ' },';

export function reflection(ctx, M, ents, ok) {
  const cn = M.cn;
  const out = [];
  const types = [];
  const globs = [];
  for (const rec of M.records) {
    out.push(list('cp_f_' + rec.name, 'cp_field', field_rows(rec.name, rec)));
    if (fresh_of(rec)) out.push('static void cp_mk_' + rec.name + '(void *r) {\n  ' + rec.name + '_new(r);\n}\n');
    types.push(type_row(rec));
  }
  for (const e of ents.filter((x) => x.sym && x.sym.kind === 'global')) {
    const rec = e.sym.rec;
    out.push(list('cp_f_' + rec.name, 'cp_field', field_rows(rec.name, rec)));
    globs.push('  { "' + e.name + '", &' + (e.sym.c || cname(e.name)) + ', cp_f_' + rec.name + ', ' + rec.fields.filter(known).length + ' },');
  }
  const syms = ents.filter((x) => x.sym && x.sym.exported);
  const consts = syms.filter((x) => x.sym.kind === 'const' && x.sym.text === undefined).map((x) => '  { "' + x.name + '", (int32_t)' + (x.sym.c || cname(x.name)) + ' },');
  const strs = syms.filter((x) => x.sym.kind === 'const' && x.sym.text !== undefined).map((x) => '  { "' + x.name + '", ' + (x.sym.c || cname(x.name)) + ' },');
  const tables = syms.filter((x) => x.sym.kind === 'table').map((x) => {
    const t = table_type(x.sym.values);
    return '  { "' + x.name + '", ' + (x.sym.c || cname(x.name)) + ', (int)sizeof(' + t + '), ' + SIGNED(t) + ', ' + x.sym.values.length + ' },';
  });
  const strtabs = syms.filter((x) => x.sym.kind === 'strtable').map((x) => '  { "' + x.name + '", ' + (x.sym.c || cname(x.name)) + ', ' + x.sym.values.length + ' },');
  const fns = [...M.records.filter((r) => !r.has_params).map((r) => ({ name: r.name + '_new', ret: 'void', params: [{ k: 'rec', rec: r }], factory: true })), ...ok.filter(callable)];
  const rows = fns.map((F) => '  { "' + F.name + '", cp_t_' + F.name + ', ' + (F.ret === 'void' ? 0 : 1) + ' },');
  for (const F of fns) out.push(F.factory ? 'static int32_t cp_t_' + F.name + '(const int32_t *a, void *rec) {\n  (void)a;\n  ' + F.name + '(rec);\n  return 0;\n}\n' : thunk(F));
  out.push(list('cp_types', 'cp_type', types), list('cp_globs', 'cp_glob', globs), list('cp_consts', 'cp_const', consts), list('cp_strs', 'cp_str', strs));
  out.push(list('cp_tables', 'cp_table', tables), list('cp_strtabs', 'cp_strtab', strtabs), list('cp_fns', 'cp_fn', rows));
  const n = (a, rs) => (rs.length ? a + ', ' + rs.length : 'NULL, 0');
  out.push('const cp_module cp_m_' + cn + ' = {\n  "' + M.key + '", ' + [n('cp_types', types), n('cp_globs', globs), n('cp_consts', consts), n('cp_strs', strs), n('cp_tables', tables), n('cp_strtabs', strtabs), n('cp_fns', rows)].join(',\n  ') + ',\n};\n');
  return out.join('\n');
}

// registry.c: the modules the harness walks, and the records the table declares (they have no module of their own).
export function registry(ctx) {
  const ms = [...ctx.mods.values()];
  const declared = ctx.rec_list.filter((r) => r.declared);
  return ['/* generated by cport/gen.mjs: the modules the harness walks */', '#include <stddef.h>', '#include "cport_rt.h"', '#include "records.h"', '#ifdef CP_TEST_REFLECT', ...ms.map((M) => 'extern const cp_module cp_m_' + M.cn + ';'),
    'const cp_module *const cp_modules[] = { ' + ms.map((M) => '&cp_m_' + M.cn).join(', ') + ' };', 'const int cp_module_n = ' + ms.length + ';',
    ...declared.map((r) => list('cp_f_' + r.name, 'cp_field', field_rows(r.name, r))),
    declared.length ? 'const cp_type cp_extra_types[] = {\n' + declared.map(type_row).join('\n') + '\n};' : 'const cp_type cp_extra_types[1] = { { NULL, 0, NULL, 0, NULL } };', 'const int cp_extra_type_n = ' + declared.length + ';', '#endif', ''].join('\n');
}

export function pulled_h(ctx) {
  const rows = [...ctx.pulled].map(([n, p]) => '#define ' + cname(n) + ' ' + (p.v < 0 ? '(' + p.v + ')' : p.v) + '   /* src/' + p.from + '.mjs */');
  return ['/* generated by cport/gen.mjs: constants of modules outside the slice that the slice reads, taken from their source */', '#ifndef CP_PULLED_H', '#define CP_PULLED_H', ...rows, '#endif', ''].join('\n');
}

// What the JS recorder needs: for each module its functions (the kind of each parameter), and for each record its fields (so a record is written down as the C holds it) and how a fresh one is made.
export function manifest(ctx) {
  const modules = {};
  for (const M of ctx.mods.values()) {
    const fns = [...M.syms.values()].filter((s) => s.kind === 'func' && !s.refusal && (s.factory ? !s.factory.has_params : callable(s)));
    modules[M.key] = {
      fns: fns.map((F) => ({ name: F.name, c: F.factory ? F.factory.name + '_new' : F.name, exported: !!F.exported, params: F.factory ? [] : F.params.map((p) => (p === 'int' ? 'int' : p.rec.name)), ret: F.ret, hidden: !!F.hidden, factory: F.factory ? F.factory.name : null, globals: [...(F.globals || [])] })),
      consts: [...M.syms].filter(([, s]) => s.exported && !s.pulled && ['const', 'table', 'strtable'].includes(s.kind)).map(([n]) => n),
      globals: [...M.syms].filter(([, s]) => s.kind === 'global').map(([n]) => n),
      global_records: Object.fromEntries([...M.syms].filter(([, s]) => s.kind === 'global').map(([n, s]) => [n, s.rec.name])),
    };
  }
  const records = {};
  for (const r of ctx.rec_list) {
    records[r.name] = {
      fresh: fresh_of(r),
      from: r.factory ? { key: r.M.key, fn: r.factory.name } : null,
      fields: r.fields.filter(known).map((f) => ({ n: f.name, k: f.nested ? 'nested' : f.recarr ? 'recarr' : f.ptrrec ? 'ptrrec' : f.ptrarr ? 'ptrarr' : f.ptr ? 'ptr' : 'plain', sub: f.rec ? f.rec.name : null })),
    };
  }
  for (const M of ctx.mods.values()) {
    for (const [, s] of M.syms) if (s.kind === 'global') records[s.rec.name] = { fresh: false, from: null, fields: s.rec.fields.filter(known).map((f) => ({ n: f.name, k: 'plain', sub: null })) };
  }
  return { modules, records };
}
