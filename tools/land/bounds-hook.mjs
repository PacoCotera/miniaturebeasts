// The bounds run's hook (loaded by tools/land/bounds.mjs with node --import, so also in a checker's child processes): every typed
// array a module makes is handed back inside a Proxy
// that notes each read or write past its length, or at an index that is not a whole number, with the file and line that did it. JS drops
// such a write and answers undefined to such a read,
// so the answer never changes here; in C the same access reads or corrupts memory. Only the checkers load this file, never `src/`.
// Each process appends its sites to the file named by LAND_BOUNDS_OUT as one JSON line when it exits.
import { appendFileSync } from 'node:fs';

const KINDS = [Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array,
  BigInt64Array, BigUint64Array];
const made = new WeakSet();
const sites = new Map();
const is_view = ArrayBuffer.isView.bind(ArrayBuffer);

// A key that names an element: a number written as its own canonical text ("7", "-1", "1.5", "NaN").
// Anything else is a property (length, set, fill ...).
function element_key(key) {
  return typeof key === 'string' && String(Number(key)) === key;
}

function note(kind, key, length) {
  const frames = new Error().stack.split('\n').slice(2);
  const frame = frames.find((line) => !line.includes('bounds-hook.mjs')) || '?';
  const where = frame.replace(/^\s*at /, '').replace(/^.*\((.*)\)$/, '$1').replace(/^file:\/\//, '');
  const site = `${where} ${kind}`;
  const entry = sites.get(site) || { count: 0, key, length };
  entry.count += 1;
  sites.set(site, entry);
}

function outside(key, length) {
  const i = Number(key);
  return !(Number.isInteger(i) && i >= 0 && i < length);
}

const traps = {
  get(target, key) {
    if (element_key(key)) {
      if (outside(key, target.length)) note('read', key, target.length);
      return target[key];
    }
    const method = Reflect.get(target, key, target);
    if (typeof method !== 'function') return method;
    return (...args) => {
      const result = method.apply(target, args.map((argument) => (made.has(argument) ? unwrap.get(argument) : argument)));
      return is_view(result) ? wrap(result) : result;
    };
  },
  set(target, key, value) {
    if (element_key(key) && outside(key, target.length)) note('write', key, target.length);
    target[key] = value;
    return true;
  },
};

const unwrap = new WeakMap();

function wrap(array) {
  const proxy = new Proxy(array, traps);
  made.add(proxy);
  unwrap.set(proxy, array);
  return proxy;
}

// structuredClone refuses a Proxy: it is given a copy of the records and lists in which every wrapped array is the array itself.
function unwrapped(value, seen = new Map()) {
  if (made.has(value)) return unwrap.get(value);
  if (value === null || typeof value !== 'object' || is_view(value) || seen.has(value)) return seen.has(value) ? seen.get(value) : value;
  if (Array.isArray(value)) {
    const out = [];
    seen.set(value, out);
    for (const x of value) out.push(unwrapped(x, seen));
    return out;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  const out = {};
  seen.set(value, out);
  for (const k of Object.keys(value)) out[k] = unwrapped(value[k], seen);
  return out;
}
const clone = structuredClone;
globalThis.structuredClone = (value, options) => clone(unwrapped(value), options);

// ArrayBuffer.isView answers false for a Proxy: the code under test (and the checkers) call it to tell an array from a record.
ArrayBuffer.isView = (x) => is_view(x) || made.has(x);

for (const Kind of KINDS) {
  const Wrapped = function (...args) {
    return wrap(new Kind(...args.map((argument) => (made.has(argument) ? unwrap.get(argument) : argument))));
  };
  Wrapped.prototype = Kind.prototype;
  Wrapped.BYTES_PER_ELEMENT = Kind.BYTES_PER_ELEMENT;
  Wrapped.from = (...args) => wrap(Kind.from(...args));
  Wrapped.of = (...args) => wrap(Kind.of(...args));
  Object.defineProperty(Wrapped, 'name', { value: Kind.name });
  globalThis[Kind.name] = Wrapped;
}

process.on('exit', () => {
  if (!process.env.LAND_BOUNDS_OUT) return;
  appendFileSync(process.env.LAND_BOUNDS_OUT, JSON.stringify([...sites]) + '\n');
});
