import { test } from 'node:test';
import assert from 'node:assert/strict';
import { one_letter_fields, one_letter_exports } from './check-sizes-fields.mjs';

const fields = (src) => one_letter_fields(src).map((field) => field.name);
const exported = (src) => one_letter_exports(src).map((item) => item.name);

test('a one-letter key of an object literal counts, written any way', () => {
  assert.deepEqual(fields('const note = { a: 1, b: 2 };'), ['a', 'b']);
  assert.deepEqual(fields("const note = { 'a': 1 };"), ['a']);
  assert.deepEqual(fields('const note = { a, bb };'), ['a']);
  assert.deepEqual(fields('f({ n: 3 });'), ['n']);
});

test('long keys, computed keys, spreads and destructuring patterns do not count', () => {
  assert.deepEqual(fields('const note = { from: 1, to: 2 };'), []);
  assert.deepEqual(fields('const note = { [a]: 1, ...b };'), []);
  assert.deepEqual(fields('const { a, b } = note;'), []);
  assert.deepEqual(fields('// { a: 1 }\nconst text = "{ b: 2 }";'), []);
});

test('x y w h r pass in a literal that has both x and y: a point, a box, a circle', () => {
  assert.deepEqual(fields('const box = { x: 1, y: 2, w: 3, h: 4 };'), []);
  assert.deepEqual(fields('const circle = { x: 1, y: 2, r: 3 };'), []);
  assert.deepEqual(fields('const point = { x: 1, y: 2, n: 3 };'), ['n']);
});

test('x y w h r count in a literal that is not a point', () => {
  assert.deepEqual(fields('const size = { w: 1, h: 2 };'), ['w', 'h']);
  assert.deepEqual(fields('const half = { x: 1, w: 2 };'), ['x', 'w']);
  assert.deepEqual(fields('const ring = { r: 1 };'), ['r']);
});

test('a one-letter export counts: a function, a variable, a class, a specifier', () => {
  assert.deepEqual(exported('export function P() {}'), ['P']);
  assert.deepEqual(exported('export const H = 1, U = 2, size = 3;'), ['H', 'U']);
  assert.deepEqual(exported('export class K {}'), ['K']);
  assert.deepEqual(exported('const a = 1;\nexport { a, a as width, a as b };'), ['a', 'b']);
});

test('long exports and what is not exported do not count', () => {
  assert.deepEqual(exported('export function place() {}\nexport const SIZE = 1;'), []);
  assert.deepEqual(exported('const P = 1;\nfunction K() {}\nexport default P;'), []);
});
