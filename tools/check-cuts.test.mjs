import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyse, held_now, over_floor, position_name } from './check-cuts.mjs';

// A function of about `branches` ifs, so that merged with a caller it breaks the complexity limit of 10.
const heavy = (name, params, branches = 6) => {
  const first = params.split(',')[0];
  const ifs = Array.from({ length: branches }, (_, count) => '  if (' + first + ' === ' + count + ') { return ' + count + '; }\n');
  return 'function ' + name + '(' + params + ') {\n' + ifs.join('') + '  return -1;\n}\n';
};
const caller = (name, body) => 'export function ' + name + '(game, level) {\n' + body
  + '\n  if (game) { return 1; }\n  if (level) { return 2; }\n  if (game > 3) { return 3; }\n  if (game > 4) { return 4; }\n'
  + '  return 0;\n}\n';
const cuts = (text) => analyse({ 'rules/a.mjs': text }).cuts;

test('more than 5 parameters is a sign', () => {
  const found = cuts(heavy('mark_cells', 'grid, wide, high, start, stop, step') + caller('mark', '  mark_cells(1, 2, 3, 4, 5, 6);'));
  assert.deepEqual(found.map((cut) => cut.name + ' <- ' + cut.caller), ['mark_cells <- mark']);
  assert.match(found[0].signs[0], /^params 6/);
});

test('exactly 5 parameters with two the caller declared is a sign; with one it is not', () => {
  const five = heavy('mark_cells', 'grid, wide, high, start, stop');
  const two = cuts(five + caller('mark', '  const wide = 3;\n  const high = 4;\n  mark_cells(game, wide, high, 1, 2);'));
  assert.match(two[0].signs[0], /^locals wide,high/);
  const one = cuts(five + caller('mark', '  const wide = 3;\n  mark_cells(game, wide, level, 1, 2);'));
  assert.deepEqual(one, []);
});

test('the caller\'s own parameters are not its locals', () => {
  const found = cuts(heavy('mark_cells', 'grid, wide, high, start, stop') + caller('mark', '  mark_cells(game, level, game, 1, 2);'));
  assert.deepEqual(found, []);
});

test('a name of position is a sign, and a size digit is not', () => {
  for (const name of ['mark_rest', 'mark_more', 'inner_mark', 'mark_loop', 'mark_core', 'mark_tail', 'body_mark', 'block0'])
    assert.equal(cuts(heavy(name, 'grid') + caller('mark', '  ' + name + '(game);')).length, 1, name);
  for (const name of ['tile_q8', 'tile_m8', 'dist2', 'mark_cells'])
    assert.equal(cuts(heavy(name, 'grid') + caller('mark', '  ' + name + '(game);')).length, 0, name);
  assert.equal(position_name('step_8_to_10'), false);
});

test('no comment above and three one-letter parameters is a sign; x, y and a comment are not', () => {
  const bare = cuts(heavy('mark', 'a, b, c') + caller('go', '  mark(1, 2, 3);'));
  assert.deepEqual(bare[0].signs, ['bare']);
  assert.deepEqual(cuts('// Marks the cells.\n' + heavy('mark', 'a, b, c') + caller('go', '  mark(1, 2, 3);')), []);
  assert.deepEqual(cuts(heavy('mark', 'x, y, i') + caller('go', '  mark(1, 2, 3);')), []);
});

test('green control: a one-caller function with a comment, real names and three parameters does not count', () => {
  const text = '// The cells a creature may step on, from the grid, its width and its height.\n' + heavy('cells_free', 'grid, wide, high')
    + caller('mark', '  cells_free(game, 3, 4);');
  assert.deepEqual(cuts(text), []);
});

test('two callers, or a merge that stays under the limits, is not a cut', () => {
  assert.deepEqual(cuts(heavy('mark_rest', 'grid') + caller('mark', '  mark_rest(game);\n  mark_rest(level);')), []);
  assert.deepEqual(cuts('function mark_rest(grid) { return grid + 1; }\nexport function mark(game) { return mark_rest(game); }\n'), []);
});

test('a caller in another file through an import counts as the one caller', () => {
  const found = analyse({ 'rules/a.mjs': heavy('mark_rest', 'grid').replace('function', 'export function'),
    'rules/b.mjs': "import { mark_rest } from './a.mjs';\n" + caller('mark', '  mark_rest(game);') }).cuts;
  assert.deepEqual(found.map((cut) => cut.name + ' <- ' + cut.caller), ['mark_rest <- mark']);
});

test('row 2: a module let or a record field written in one function and read in another counts; the same function does not', () => {
  const text = 'let aim = 0;\nconst JUDGE = { who: 0, at: 0 };\nconst alone = { n: 0 };\n'
    + 'export function set(a) { aim = a; JUDGE.who = a; alone.n = a; return alone.n; }\n'
    + 'export function use() { return aim + JUDGE.who; }\n';
  const found = analyse({ 'rules/a.mjs': text });
  assert.deepEqual(found.records.map((record) => record.name).sort(), ['JUDGE', 'aim']);
  assert.equal(held_now(found).records.rules, 2);
});

test('row 2: a typed array written by index is scratch, printed apart and not counted', () => {
  const text = 'const room = new Uint8Array(16);\nexport function fill(a) { room[0] = a; }\nexport function read() { return room[0]; }\n';
  const found = analyse({ 'rules/a.mjs': text });
  assert.deepEqual(found.records, []);
  assert.deepEqual(found.scratch.map((record) => record.name), ['room']);
});

test('row 3: a record of two keys as a call argument counts; one key, a variable and a literal at depth 0 do not', () => {
  const text = 'const top = f({ a: 1, b: 2 });\nexport function go(game) {\n  f({ a: 1, b: 2 });\n  f({ a: 1 });\n  f(game);\n'
    + '  g(game, { x: 1, y: 2, z: 3 });\n}\n';
  const found = analyse({ 'render/a.mjs': text });
  assert.deepEqual(found.bags.map((bag) => bag.callee + ' ' + bag.keys), ['f 2', 'g 3']);
  assert.equal(held_now(found).bags.render, 2);
});

test('row 3 is floored only in rules, state and render; the other layers are printed', () => {
  const found = analyse({ 'ui/a.mjs': 'export function go(game) { f({ a: 1, b: 2 }); }\n' });
  assert.equal(found.bags.length, 1);
  assert.deepEqual(held_now(found).bags, {});
});

test('the limits row counts functions at exactly McCabe 10 and exactly 5 parameters', () => {
  const found = analyse({ 'rules/a.mjs': heavy('ten', 'a, b, c, d, e', 9) });
  assert.deepEqual(found.limit.rules, { complexity_10: 1, params_5: 1 });
});

test('a layer over its floor fails, a layer under it does not, a layer with no entry has a floor of 0', () => {
  const held = { one_caller: { land: 130, rules: 1 }, records: { ui: 2 }, bags: { rules: 5 } };
  const rules_zero = { one_caller: { land: 131, rules: 0 }, records: { ui: 2 }, bags: { rules: 5 } };
  assert.deepEqual(over_floor(held, rules_zero), ['one-caller rules: 0 -> 1']);
  assert.deepEqual(over_floor(held, { one_caller: { land: 131, rules: 1 }, records: {}, bags: { rules: 5 } }), ['records ui: 0 -> 2']);
});
