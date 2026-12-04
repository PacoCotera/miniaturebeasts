// A stand-in for the WebAssembly module under the binding (lv.mjs), so the screens' code runs in a unit test with no LVGL: every lv_ call
// is recorded as { name, args } and a call that makes an object hands back the next number. A string argument is recorded as its text and
// a colour argument as its 0xRRGGBB. Used by the screens' tests only.
import { FUNCTIONS } from './gen/api.mjs';
import { lv_bind } from './lv.mjs';

const SCRATCH = 1000;      // where the binding's argument slots start in the fake memory
const FIRST_OBJECT = 10000;   // object numbers start above every slot address, so a number is never read as a string
const SLOT_BYTES = 256;

// Binds the fake and returns the log of the calls made from now on.
export function lv_fake_install() {
  const log = [];
  const strings = new Map();
  const memory = new Uint8Array(SCRATCH + 6 * SLOT_BYTES);
  let next = FIRST_OBJECT;
  const module = {
    HEAPU8: memory,
    _malloc: () => SCRATCH,
    stringToUTF8: (text, at) => strings.set(at, text),
    addFunction: () => 0,
    _font_get: () => 1,
    _asset_get: () => 1,
  };
  for (const name of Object.keys(FUNCTIONS)) {
    const [result, kinds] = FUNCTIONS[name].split(':');
    module['_lv_' + name] = (...args) => {
      const shown = args.map((value, i) => {
        if (kinds[i] === 's') return strings.get(value);
        if (kinds[i] === 'c') return memory[value] | (memory[value + 1] << 8) | (memory[value + 2] << 16);
        return value;
      });
      log.push({ name, args: shown });
      return result === 'p' ? next++ : 0;
    };
  }
  lv_bind(module);
  return log;
}
