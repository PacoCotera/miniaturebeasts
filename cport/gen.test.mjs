// Tests of the generator on small made-up modules: what it translates, how, and what it refuses with which construct. Run: node --test cport/gen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { new_ctx, load_module, classify, classify_records, translate, propagate } from './analyse.mjs';
import { records_h } from './emit.mjs';
import { emit_module } from './emit.mjs';

// Makes a folder with the given modules ({ 'rules/a': source }) and runs the generator over them; returns the context and the text of each module.
function run(mods, hints = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cport-test-'));
  for (const [key, text] of Object.entries(mods)) {
    mkdirSync(join(root, key, '..'), { recursive: true });
    writeFileSync(join(root, key + '.mjs'), text);
  }
  const ctx = new_ctx(root, { hints });
  for (const key of Object.keys(mods)) load_module(ctx, key);
  for (const M of ctx.mods.values()) classify_records(ctx, M);
  for (const M of ctx.mods.values()) classify(ctx, M);
  for (const F of ctx.funcs) translate(ctx, F);
  propagate(ctx.funcs);
  const out = {};
  for (const M of ctx.mods.values()) out[M.key] = emit_module(ctx, M, ctx.funcs.filter((F) => F.M === M));
  out['records.h'] = records_h(ctx);
  return { ctx, out };
}
const fn = (ctx, name) => ctx.funcs.find((F) => F.name === name);

test('whole-number arithmetic, Math.max and a table become C; a floor division keeps its meaning for negatives', () => {
  const { ctx, out } = run({ 'rules/a': 'export const T = [1, -2, 3];\nexport function f(a, b) { return Math.max(a, T[b]) * 2; }\nexport function g(a, b) { return Math.floor((a + 1) / (2 * b)); }\n' });
  assert.equal(fn(ctx, 'f').refusal, null);
  assert.match(out['rules/a'].c, /return cp_max\(a, T\[b\]\) \* 2;/);
  assert.match(out['rules/a'].c, /cp_floordiv\(\(a \+ 1\), \(2 \* b\)\)/);
  assert.match(out['rules/a'].h, /extern const int8_t T\[3\];/);
});

test('a division of numbers is refused unless it is written (a / b) | 0', () => {
  const { ctx } = run({ 'rules/a': 'export function h(a, b) { return a / b; }\nexport function i(a, b) { return (a / b) | 0; }\n' });
  assert.equal(fn(ctx, 'h').refusal.kind, 'division');
  assert.equal(fn(ctx, 'i').refusal, null);
});

test('closures, templates, spread and methods are each refused with their own name', () => {
  const src = 'export function a(x) { return [1].map((v) => v); }\nexport function b(x) { return `${x}`; }\nexport function c(x) { return f(...x); }\nexport function d(x) { return x.slice(1); }\n';
  const { ctx } = run({ 'rules/a': src });
  assert.deepEqual(['a', 'b', 'c', 'd'].map((n) => fn(ctx, n).refusal.kind), ['arrow', 'template', 'spread', 'method:slice']);
});

test('a record made by X_new() is a struct, X_ functions take a pointer to it, and a stray array write is a refusal of the unknown', () => {
  const src = 'export function box_new() { return { n: 0, a: new Uint8Array(4), z: -1 }; }\nexport function box_add(b, i) { b.a[b.n] = i; b.n += 1; b.z |= 2; }\nexport function other_add(b, i) { b.zzz = i; }\n';
  const { ctx, out } = run({ 'state/box': src });
  assert.equal(fn(ctx, 'box_add').refusal, null);
  assert.match(out['state/box'].c, /b->a\[b->n\] = i;/);
  assert.match(out['state/box'].c, /r->z = -1;/);
  assert.equal(fn(ctx, 'other_add').refusal.kind, 'untyped_record_param');
});

test('a function that calls a refused one is refused, and says which', () => {
  const { ctx } = run({ 'rules/a': 'function bad(x) { return `${x}`; }\nexport function good(x) { return bad(x) + 1; }\n' });
  assert.equal(fn(ctx, 'good').refusal.kind, 'callee_refused');
  assert.match(fn(ctx, 'good').refusal.message, /bad/);
});

test('&& and || are taken in a test, and as a value only between booleans', () => {
  const { ctx, out } = run({ 'rules/a': 'export function p(a, b) { if (a || b > 1) return 1; return 0; }\nexport function q(a, b) { return a > 1 && b > 1; }\nexport function r(a, b) { return a || b; }\n' });
  assert.equal(fn(ctx, 'p').refusal, null);
  assert.equal(fn(ctx, 'q').refusal, null);
  assert.equal(fn(ctx, 'r').refusal.kind, 'logical_value');
  assert.match(out['rules/a'].c, /return \(a > 1\) && \(b > 1\);/);
});

test('n++ inside an index, a two-name let, and a null field with a hint', () => {
  const src = 'const E = { p: null, w: 2 };\nexport function s(buf, n) { let i = 0, k = 1; buf[n++] = k; return i; }\nexport function t(x) { return E.p[x] + E.w; }\n';
  const { ctx, out } = run({ 'rules/a': src }, { 'a.E.p': 'uint8_t' });
  assert.equal(fn(ctx, 't').refusal, null);
  assert.match(out['rules/a'].c, /uint8_t \*p;/);
  assert.equal(fn(ctx, 's').refusal.kind, 'index_of_untyped');
});

test('an imported constant of a module outside the slice is read from its source and becomes a macro', () => {
  const { ctx, out } = run({ 'rules/a': "import { MAX } from '../data/outside.mjs';\nexport function m(x) { return Math.min(x, MAX); }\n", 'data/outside': 'export const MAX = 7;\n' });
  ctx.mods.delete('data/outside');
  assert.equal(fn(ctx, 'm').refusal, null);
  assert.ok(out['rules/a'].c.includes('cp_min(x, MAX)'));
});

// ---- cport-spike-2: record types ----
const GAME = {
  'data/lim': 'export const N = 3;\nexport const START = -1;\n',
  'state/part': "import { N, START } from '../data/lim.mjs';\nexport function part_new() { return { n: 0, at: START, row: new Int16Array(N).fill(-1) }; }\nexport function part_bump(p, k) { p.n += k; p.row[p.n] = k; }\n",
  'state/game': "import { N } from '../data/lim.mjs';\nimport { part_new } from './part.mjs';\nfunction sub_new() { return { tick: 0, mask: new Uint32Array(N) }; }\n"
    + 'export function game_new() { return { ...sub_new(), part: part_new(), parts: Array.from({ length: N }, part_new), world: null }; }\n'
    + 'export function game_here(g) { return g.parts[g.tick]; }\n'
    + 'export function game_bump_here(g, k) { const pl = game_here(g); pl.n += k; g.part.n = pl.n; }\n'
    + 'export function game_has_world(g) { return g.world !== null; }\n'
    + 'export function game_bit(g, x) { return (g.mask[x] >>> 3) & 1; }\n'
    + 'export function game_set_bit(g, x) { g.mask[x] = (g.mask[x] | 1) >>> 0; }\n'
    + 'export function game_hash(g, x) { return Math.imul(x, 31) ^ g.tick; }\n'
    + "export function game_kind(g) { return g.tick === 1 ? 'one' : 'other'; }\n",
};

test('a record holds records: a nested factory, a spread, Array.from; an accessor returns a record and a local holds it', () => {
  const { ctx, out } = run(GAME, { 'game.game.world': 'uint8_t' });
  assert.equal(fn(ctx, 'game_here').refusal, null);
  assert.equal(fn(ctx, 'game_bump_here').refusal, null);
  assert.match(out['records.h'], /struct part part;/);
  assert.match(out['records.h'], /struct part parts\[3\];/);
  assert.match(out['records.h'], /uint32_t mask\[3\];/);
  assert.match(out['state/game'].c, /struct part \*game_here\(struct game \*g\)/);
  assert.match(out['state/game'].c, /struct part \*pl = game_here\(g\);/);
  assert.match(out['state/game'].c, /g->part\.n = pl->n;/);
});

test('null is a pointer: a field with a hint compares and tests against NULL', () => {
  const { ctx, out } = run(GAME, { 'game.game.world': 'uint8_t' });
  assert.equal(fn(ctx, 'game_has_world').refusal, null);
  assert.match(out['state/game'].c, /return g->world != NULL;/);
});

test('>>> and Math.imul are unsigned 32-bit in C; a store into a Uint32Array takes the unsigned value', () => {
  const { ctx, out } = run(GAME, { 'game.game.world': 'uint8_t' });
  for (const n of ['game_bit', 'game_set_bit', 'game_hash']) assert.equal(fn(ctx, n).refusal, null, n);
  assert.match(out['state/game'].c, /\(uint32_t\)g->mask\[x\]|\(g->mask\[x\] >> 3\)/);
  assert.match(out['state/game'].c, /\(int32_t\)\(\(uint32_t\)\(x\) \* \(uint32_t\)\(31\)\)/);
});

test('a string in a rule is an index into the words table; the same text is the same number', () => {
  const { ctx, out } = run(GAME, { 'game.game.world': 'uint8_t' });
  assert.equal(fn(ctx, 'game_kind').refusal, null);
  assert.match(out['state/game'].c, /\? W_0 : W_1/);
});

test('two modules that define one constant name each get their own C name', () => {
  const { ctx, out } = run({ 'data/a': 'export const MAX = 12;\n', 'data/b': 'export const MAX = 1024;\n', 'rules/c': "import { MAX } from '../data/b.mjs';\nexport function f(x) { return x + MAX; }\n" });
  assert.equal(fn(ctx, 'f').refusal, null);
  assert.match(out['data/a'].h, /#define data_a_MAX 12/);
  assert.match(out['rules/c'].c, /return x \+ data_b_MAX;/);
});
