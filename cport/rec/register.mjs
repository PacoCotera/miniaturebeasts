// Preload for the recorder (node --import cport/rec/register.mjs <test file>): installs the loader hook and the recording function, and writes the calls seen to CPORT_OUT when the test process ends.
// One line for each distinct call: C <module> <function> <n> <args> | <has result> <result> | <record type> | <record before> | <record after> | <module records before> | <module records after>
// A "-" is none; an "=" in an after column means it is the same as the before column. A record is written as the words in which it differs from a fresh one (rec/snapshot.mjs).
import { register } from 'node:module';
import { appendFileSync, readFileSync } from 'node:fs';
import { snapshot } from './snapshot.mjs';

register('./hooks.mjs', import.meta.url);

const RECORDS = JSON.parse(readFileSync(process.env.CPORT_MANIFEST, 'utf8')).records;
const FRESH = JSON.parse(readFileSync(process.env.CPORT_FRESH, 'utf8'));   // a fresh record of each type that has a factory taking nothing: path -> spec
const snap = snapshot(RECORDS);
const lines = new Set();
const taken = new Map();
const PER_FUNCTION = 6;
const is_record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v);
const base_of = (name) => new Map(Object.entries(FRESH[name] || {}));

function fits(a, spec) {
  if (a.length < spec.params.length) return false;
  return spec.params.every((p, k) => (p === 'int' ? Number.isInteger(a[k]) : is_record(a[k])));
}

globalThis.__cport = {
  call(key, orig, a, globals, f) {
    if (f.hidden || (!fits(a, f) && !f.factory) || (taken.get(key + ' ' + f.name) || 0) >= PER_FUNCTION) return orig(...a);   // past its share, a call is not written down (and a big record is not walked)
    const ri = f.params.findIndex((p) => p !== 'int');
    const gb = snap.module_records(globals, f.globals, f.global_records);
    const rb = ri >= 0 ? snap.diff(a[ri], f.params[ri], base_of(f.params[ri])) : '';
    const ret = orig(...a);
    const num = typeof ret === 'number' || typeof ret === 'boolean';
    if (f.ret !== 'void' && !f.factory && !num) return ret;
    const ra = f.factory ? snap.diff(ret, f.factory, new Map(), false) : ri >= 0 ? snap.diff(a[ri], f.params[ri], base_of(f.params[ri])) : '';   // a factory's vector is written against zero, and the C factory points at nothing, so no pointer's length is written
    const args = f.params.map((p, k) => (p === 'int' ? a[k] : null)).filter((x) => x !== null);
    const type = f.factory ? f.factory : ri >= 0 ? f.params[ri] : '-';
    const ga = snap.module_records(globals, f.globals, f.global_records);
    const same = (x, y) => (x === y && x !== '' ? '=' : x || '-');
    const parts = ['C ' + key + ' ' + f.c + ' ' + args.length + (args.length ? ' ' + args.join(' ') : ''), f.ret === 'void' ? '0 0' : '1 ' + Number(ret), type, rb || '-', same(ra, rb), gb || '-', same(ga, gb)];
    const line = parts.join(' | ');
    const seen = (taken.get(key + ' ' + f.name) || 0);
    if (!lines.has(line) && seen < PER_FUNCTION) {   // a function's calls are many and a record's words are long: each test file gives the first few distinct ones
      lines.add(line);
      taken.set(key + ' ' + f.name, seen + 1);
    }
    return ret;
  },
};

process.on('exit', () => {
  if (lines.size > 0) appendFileSync(process.env.CPORT_OUT, [...lines].join('\n') + '\n');
});
