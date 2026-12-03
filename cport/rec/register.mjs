// Preload for the recorder (node --import cport/rec/register.mjs <test file>): installs the loader hook and the recording function, and writes the calls seen to CPORT_OUT when the test process ends.
// One line for each distinct call: C <module> <function> <n> <args> | <has result> <result> | <record type> | <record before> | <record after> | <module records before> | <module records after>
// A "-" is none; an "=" in an after column means it is the same as the before column.
import { register } from 'node:module';
import { appendFileSync } from 'node:fs';

register('./hooks.mjs', import.meta.url);

const lines = new Set();

// A record or array as `name=spec` words: a whole number as itself; an array as `length:index:value,...` for the values that are not 0; null as null.
function spec(v) {
  if (v === null) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(Number(v));
  if (!Array.isArray(v) && !ArrayBuffer.isView(v)) return undefined;
  const out = [];
  for (let k = 0; k < v.length; k++) if (v[k] !== 0) out.push(k + ':' + v[k]);
  return v.length + ':' + out.join(',');
}

function snap(obj, prefix) {
  const words = [];
  for (const [k, v] of Object.entries(obj)) {
    const s = spec(v);
    if (s !== undefined) words.push(prefix + k + '=' + s);
  }
  return words.join(' ');
}

// The module's own records that the function reaches (the generator worked out which).
const glob = (g, names) => Object.entries(g()).filter(([n]) => names.includes(n)).map(([n, o]) => snap(o, n + '.')).join(' ');
const is_record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v);

function fits(a, spec_) {
  if (a.length < spec_.params.length) return false;
  return spec_.params.every((p, k) => (p === 'int' ? Number.isInteger(a[k]) : is_record(a[k])));
}

globalThis.__cport = {
  call(key, orig, a, globals, f) {
    if (!fits(a, f) && !f.factory) return orig(...a);
    const ri = f.params.findIndex((p) => p !== 'int');
    const gb = glob(globals, f.globals);
    const rb = ri >= 0 ? snap(a[ri], '') : '';
    const ret = orig(...a);
    const num = typeof ret === 'number' || typeof ret === 'boolean';
    if (f.ret !== 'void' && !f.factory && !num) return ret;
    const ra = f.factory ? snap(ret, '') : ri >= 0 ? snap(a[ri], '') : '';
    const args = f.params.map((p, k) => (p === 'int' ? a[k] : null)).filter((x) => x !== null);
    const type = f.factory ? f.factory : ri >= 0 ? f.params[ri] : '-';
    const ga = glob(globals, f.globals);
    const same = (x, y) => (x === y && x !== '' ? '=' : x || '-');
    const parts = ['C ' + key + ' ' + f.name + ' ' + args.length + (args.length ? ' ' + args.join(' ') : ''), f.ret === 'void' ? '0 0' : '1 ' + Number(ret), type, rb || '-', same(ra, rb), gb || '-', same(ga, gb)];
    lines.add(parts.join(' | '));
    return ret;
  },
};

process.on('exit', () => {
  if (lines.size > 0) appendFileSync(process.env.CPORT_OUT, [...lines].join('\n') + '\n');
});
