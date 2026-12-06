// The binding: JS calls on `lv` become LVGL C calls in the WebAssembly module.
// lv.NAME(args) is lv_NAME(args): same arguments, same order. Which names exist is gen/api.mjs (from api.json).
// Three kinds of argument need a conversion on the way in: a string, a colour and a callback. Nothing else is glue.
import { FUNCTIONS, HELPERS } from './gen/api.mjs';
import * as CONSTS from './gen/consts.mjs';

export const lv = { NULL: 0 };
export let font_get = null;
export let asset_get = null;
export const calls = { count: 0 };   // how many C calls went through the binding (the spike's own measure)

const SLOT_BYTES = 256;
const SLOTS = 6;
const callbacks = new Map();
let wasm = null;
let scratch = 0;

function put_string(slot, text) {
  const at = scratch + slot * SLOT_BYTES;
  wasm.stringToUTF8(String(text), at, SLOT_BYTES);
  return at;
}

// lv_color_t is three bytes (blue, green, red) passed by reference to a copy.
function put_color(slot, rgb) {
  const at = scratch + slot * SLOT_BYTES;
  wasm.HEAPU8[at] = rgb & 255;
  wasm.HEAPU8[at + 1] = (rgb >> 8) & 255;
  wasm.HEAPU8[at + 2] = (rgb >> 16) & 255;
  return at;
}

function put_callback(fn) {
  let at = callbacks.get(fn);
  if (at === undefined) {
    at = wasm.addFunction(fn, 'vi');
    callbacks.set(fn, at);
  }
  return at;
}

function wrap(c_fn, signature) {
  const kinds = signature.split(':')[1];
  return function (...args) {
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      if (kind === 's') args[i] = put_string(i, args[i]);
      else if (kind === 'c') args[i] = put_color(i, args[i]);
      else if (kind === 'f') args[i] = put_callback(args[i]);
    }
    calls.count += 1;
    return c_fn(...args);
  };
}

// The printf subset the screens use: %d, %s and %%.
function c_format(fmt, values) {
  let next = 0;
  return fmt.replace(/%[ds%]/g, (spec) => {
    if (spec === '%%') return '%';
    const value = values[next++];
    return spec === '%d' ? String(value | 0) : String(value);
  });
}

export function lv_bind(module) {
  wasm = module;
  scratch = wasm._malloc(SLOT_BYTES * SLOTS);
  for (const name of Object.keys(FUNCTIONS)) lv[name] = wrap(wasm['_lv_' + name], FUNCTIONS[name]);
  for (const name of Object.keys(CONSTS)) {
    if (name.startsWith('LV_')) lv[name.slice(3)] = CONSTS[name];
  }
  lv.color_hex = (rgb) => rgb;
  lv.label_set_text_fmt = (obj, fmt, ...values) => lv.label_set_text(obj, c_format(fmt, values));
  font_get = wrap(wasm._font_get, HELPERS.font_get);
  asset_get = wrap(wasm._asset_get, HELPERS.asset_get);
}
