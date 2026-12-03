// How far the style carries: runs the generator over every module of src/rules, src/state and src/data (tests excluded) and counts
//   1. what it translated and what it refused, by the first construct that stopped each function or constant (and by the root cause, through the functions that call a refused one),
//   2. every occurrence in those files of each construct the generator does not take (counted on the tokens, so a function with three closures counts three).
// usage: node cport/scan.mjs [--json]
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, all_modules } from './gen.mjs';
import { read_module } from './module.mjs';
import { table_type } from './emit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../src');
const FOLDERS = ['data', 'rules', 'state'];
const MATH_OK = ['max', 'min', 'abs', 'floor'];
const TYPED_OK = ['Uint8Array', 'Int8Array', 'Uint16Array', 'Int16Array', 'Int32Array'];
const GLOBALS = ['Object', 'JSON', 'Number', 'Array', 'String', 'Symbol', 'Date', 'Map', 'Set', 'Promise', 'parseInt', 'parseFloat', 'isNaN', 'console', 'performance', 'BigInt'];
const WORDS = ['class', 'try', 'catch', 'throw', 'typeof', 'instanceof', 'delete', 'void', 'switch', 'do', 'while', 'async', 'await', 'yield', 'this', 'var'];

function files() {
  const out = [];
  for (const dir of FOLDERS) for (const f of readdirSync(resolve(src, dir))) if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) out.push(dir + '/' + f.slice(0, -4));
  return out.sort();
}

function bump(map, k, n = 1) {
  map.set(k, (map.get(k) || 0) + n);
}

// Every use of a construct outside the subset, by token.
function token_counts(toks, counts) {
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const nx = toks[i + 1];
    if (t.k === 'tpl') bump(counts, 'template literal');
    else if (t.k === 're') bump(counts, 'regular expression');
    else if (t.k === 'num' && t.float) bump(counts, 'fractional number');
    else if (t.k === 'p') punct(t, nx, counts);
    else if (t.k === 'id') word(toks, i, counts);
  }
}

function punct(t, nx, counts) {
  if (t.v === '=>') bump(counts, 'arrow function (closure)');
  else if (t.v === '...') bump(counts, 'spread / rest');
  else if (t.v === '?.') bump(counts, 'optional chaining ?.');
  else if (t.v === '??') bump(counts, 'nullish ??');
  else if (t.v === '==' || t.v === '!=') bump(counts, 'loose equality == / !=');
  else if (t.v === '**') bump(counts, 'exponent **');
  else if (t.v === '>>>') bump(counts, 'unsigned shift >>>');
  else if (t.v === '/' && nx) bump(counts, 'division / (taken only as (a / b) | 0 or Math.floor(a / b))');
}

function word(toks, i, counts) {
  const t = toks[i];
  const nx = toks[i + 1];
  const pv = toks[i - 1];
  if (WORDS.includes(t.v) && !(pv && pv.v === '.')) bump(counts, 'keyword ' + t.v);
  else if (t.v === 'function' && pv && pv.v !== 'export' && !(pv.v === ';' || pv.v === '}')) bump(counts, 'function expression (closure)');
  else if (t.v === 'new' && nx) bump(counts, TYPED_OK.includes(nx.v) ? 'new typed array (supported)' : 'new ' + nx.v);
  else if (t.v === 'Math' && nx && nx.v === '.') bump(counts, MATH_OK.includes(toks[i + 2].v) ? 'Math.' + toks[i + 2].v + ' (supported)' : 'Math.' + toks[i + 2].v);
  else if (GLOBALS.includes(t.v) && nx && (nx.v === '.' || nx.v === '(')) bump(counts, 'global ' + t.v);
  else if ((t.v === 'const' || t.v === 'let') && nx && (nx.v === '{' || nx.v === '[')) bump(counts, 'destructuring');
  else if (t.v === 'for') for_kind(toks, i, counts);
  else if (pv && pv.v === '.' && nx && nx.v === '(' && !(toks[i - 2] && toks[i - 2].v === 'Math') && !(toks[i - 2] && toks[i - 2].v === ')')) bump(counts, 'method .' + t.v + '()');
  else if (pv && pv.v === ')' && nx === undefined) return;
}

function for_kind(toks, i, counts) {
  let d = 0;
  for (let k = i + 1; k < toks.length; k++) {
    const v = toks[k].k === 'p' ? toks[k].v : toks[k].k === 'id' ? toks[k].v : '';
    if (v === '(') d++;
    else if (v === ')' && --d === 0) return;
    else if (d === 1 && v === 'of') return bump(counts, 'for...of');
    else if (d === 1 && v === 'in') return bump(counts, 'for...in');
  }
}

function root_of(F) {
  let cur = F;
  for (let guard = 0; guard < 50 && cur.refusal && cur.refusal.kind === 'callee_refused'; guard++) {
    const name = cur.refusal.message.replace(/^callee_refused \(/, '').split(':')[0];
    const next = [...cur.deps].find((d) => d.name === name);
    if (!next) break;
    cur = next;
  }
  return cur.refusal ? cur.refusal.kind : 'ok';
}

function sorted(map) {
  return [...map].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

function measure(keys, opts) {
  const { ctx } = generate(keys, {}, opts);
  const direct = new Map();
  const root = new Map();
  const consts = new Map();
  const per_folder = {};
  let ok = 0;
  for (const F of ctx.funcs) {
    const dir = F.M.key.split('/')[0];
    per_folder[dir] = per_folder[dir] || { ok: 0, refused: 0 };
    if (F.refusal) {
      bump(direct, F.refusal.kind);
      bump(root, root_of(F));
      per_folder[dir].refused++;
    } else {
      ok++;
      per_folder[dir].ok++;
    }
  }
  let const_ok = 0;
  for (const M of ctx.mods.values()) {
    for (const r of M.refused) {
      bump(r.what === 'constant' ? consts : direct, r.kind);
      if (r.what !== 'constant') bump(root, r.kind);   // a function refused at its parameters: it has no body to read
    }
    for (const s of M.syms.values()) if (s.kind !== 'func') const_ok++;
  }
  let c_bytes = 0;
  let table_bytes = 0;
  let string_bytes = 0;
  for (const F of ctx.funcs) if (!F.refusal) c_bytes += F.c.text.length;
  for (const M of ctx.mods.values()) {
    for (const s of M.syms.values()) {
      if (s.kind === 'table') table_bytes += s.values.length * (table_type(s.values) === 'int32_t' ? 4 : table_type(s.values).includes('16') ? 2 : 1);
      if (s.kind === 'strtable') for (const v of s.values) string_bytes += Buffer.byteLength(v) + 1 + 4;
    }
  }
  const total = ctx.funcs.length + [...ctx.mods.values()].reduce((n, M) => n + M.refused.filter((r) => r.what !== 'constant').length, 0);
  return { modules: keys.length, functions: total, translated: ok, per_folder, refused_first: sorted(direct), refused_root: sorted(root), constants_translated: const_ok, constants_refused: sorted(consts), c_bytes, table_bytes, string_bytes };
}

function show(title, out) {
  console.log('\n=== ' + title + ' ===');
  console.log(out.modules + ' modules; ' + out.functions + ' functions, ' + out.translated + ' translated whole ' + JSON.stringify(out.per_folder) + '; ' + out.constants_translated + ' constants/tables/records translated');
  console.log('generated C text of the translated functions: ' + out.c_bytes + ' bytes; whole-number tables: ' + out.table_bytes + ' bytes; string tables (ILP32, pointers and text): ' + out.string_bytes + ' bytes');
  console.log('functions refused, by root cause (a caller counts under what stopped the function it calls):');
  for (const [k, n] of out.refused_root) console.log('  ' + String(n).padStart(5) + '  ' + k);
  console.log('constants refused:');
  for (const [k, n] of out.constants_refused) console.log('  ' + String(n).padStart(5) + '  ' + k);
}

function main() {
  const keys = all_modules();
  const strict = measure(keys, {});
  const lax = measure(keys, { lax: true });
  const tokens = new Map();
  for (const k of keys) token_counts(read_module(resolve(src, k + '.mjs')).toks, tokens);
  if (process.argv.includes('--json')) return console.log(JSON.stringify({ strict, lax, tokens: sorted(tokens) }, null, 1));
  show('as the generator is today (only records made by an X_new() factory are typed)', strict);
  show('if every record type and every name of another module were known (--assume-records)', lax);
  console.log('\n=== every occurrence in the source, by construct ===');
  for (const [k, n] of sorted(tokens)) console.log('  ' + String(n).padStart(5) + '  ' + k);
}

main();
