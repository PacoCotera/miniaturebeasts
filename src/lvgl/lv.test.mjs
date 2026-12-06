// The binding of JS calls to LVGL's C calls, run against a stand-in module that records what reaches the C side:
// node --test src/lvgl/lv.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { lv, lv_bind, calls, font_get, asset_get } from './lv.mjs';
import { FUNCTIONS } from './gen/api.mjs';

// A module as the WebAssembly side offers it: a heap, a string copier, a callback table and one C function per name of the interface.
function module_fake() {
  const seen = [];
  const module = {
    HEAPU8: new Uint8Array(4096),
    _malloc: (bytes) => { seen.push(['malloc', bytes]); return 1024; },
    stringToUTF8: (text, at, room) => { seen.push(['string', text, at, room]); },
    addFunction: (fn, signature) => { seen.push(['callback', signature]); return 77 + seen.length; },
    _font_get: (which) => 5000 + which,
    _asset_get: (which) => 6000 + which,
    seen,
  };
  for (const name of Object.keys(FUNCTIONS)) module['_lv_' + name] = (...args) => { seen.push([name, ...args]); return 1; };
  return module;
}

test('binding makes every function of the interface, and the constants without their LV_ prefix', () => {
  lv_bind(module_fake());
  for (const name of Object.keys(FUNCTIONS)) assert.equal(typeof lv[name], 'function', name);
  assert.equal(lv.OPA_COVER, 255);
  assert.equal(lv.ALIGN_CENTER, 9);
  assert.equal(lv.FONT_BODY, undefined, 'a constant that does not start with LV_ is not on lv');
  assert.equal(lv.color_hex(0x123456), 0x123456);
});

test('numbers and objects go through as they are, and each call is counted', () => {
  const module = module_fake();
  lv_bind(module);
  const before = calls.count;
  lv.obj_set_pos(41, 10, 20);
  assert.deepEqual(module.seen.at(-1), ['obj_set_pos', 41, 10, 20]);
  assert.equal(calls.count, before + 1);
});

test('a string is copied to the binding\'s scratch memory and passed by its address', () => {
  const module = module_fake();
  lv_bind(module);
  lv.label_set_text(9, 'Mallow');
  const copy = module.seen.find((s) => s[0] === 'string');
  assert.deepEqual(copy, ['string', 'Mallow', 1024 + 256 * 1, 256]);   // the string is the second argument: its own slot
  assert.deepEqual(module.seen.at(-1), ['label_set_text', 9, 1024 + 256]);
});

test('a colour goes as three bytes, blue first', () => {
  const module = module_fake();
  lv_bind(module);
  lv.obj_set_style_bg_color(3, 0xaabbcc, 0);
  const at = 1024 + 256 * 1;
  assert.deepEqual(Array.from(module.HEAPU8.slice(at, at + 3)), [0xcc, 0xbb, 0xaa]);
  assert.deepEqual(module.seen.at(-1), ['obj_set_style_bg_color', 3, at, 0]);
});

test('a callback is added to the table once and the same address is used again', () => {
  const module = module_fake();
  lv_bind(module);
  const handler = () => {};
  lv.obj_add_event_cb(1, handler, 10, 0);
  lv.obj_add_event_cb(2, handler, 10, 0);
  assert.equal(module.seen.filter((s) => s[0] === 'callback').length, 1);
  assert.deepEqual(module.seen.filter((s) => s[0] === 'callback')[0], ['callback', 'vi']);
  const first = module.seen.filter((s) => s[0] === 'obj_add_event_cb');
  assert.equal(first[0][2], first[1][2], 'one address for one function');
  lv.obj_add_event_cb(3, () => {}, 10, 0);
  assert.equal(module.seen.filter((s) => s[0] === 'callback').length, 2, 'another function is added');
});

test('label_set_text_fmt fills %d, %s and %%, and %d drops what is after the point', () => {
  const module = module_fake();
  lv_bind(module);
  lv.label_set_text_fmt(4, '%d of %s is 100%%', 7.9, 'twenty');
  const copy = module.seen.filter((s) => s[0] === 'string').at(-1);
  assert.equal(copy[1], '7 of twenty is 100%');
});

test('the font and asset helpers read the module\'s own functions', () => {
  lv_bind(module_fake());
  assert.equal(typeof font_get, 'function');
  assert.equal(typeof asset_get, 'function');
});
