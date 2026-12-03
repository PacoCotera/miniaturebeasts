// A record of the JS game written down as the C holds it: the words (path=spec) in which it differs from a fresh record of its type. Shared by the recorder (register.mjs) and the script
// that makes the fresh records (vectors.mjs). The harness (cport/harness.c) reads the words back.
//   path  a field; "a.b" a field of a record held in it; "a[3]" or "a[3].b" an element of an array of records or of pointers to records;
//   spec  a whole number; "null"; "obj" (a pointer to a record that is there); or `length:index:value,...` for an array's values that are not 0.

const is_numbers = (v) => (Array.isArray(v) || ArrayBuffer.isView(v)) && Array.prototype.every.call(v, (x) => typeof x === 'number' || typeof x === 'boolean');
const trivial = (s) => s === '0' || s === 'null';   // an array of zeros is not trivial: a pointer's length says how much the C must allocate

// A number or an array of numbers as a spec; anything else (strings, lists of other things) is not held in C: undefined.
export function spec(v) {
  if (v === null) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(Number(v));
  if (!is_numbers(v)) return undefined;
  const out = [];
  for (let k = 0; k < v.length; k++) if (v[k] !== 0) out.push(k + ':' + Number(v[k]));
  return v.length + ':' + out.join(',');
}

// `records` is the manifest's table of record types: each field of the record the C holds, and what kind it is.
export function snapshot(records) {
  function words(obj, name, prefix, out) {
    out.pointers = out.pointers || new Set();
    for (const f of records[name].fields) {
      const v = obj[f.n];
      const path = prefix + f.n;
      if (f.k === 'plain' || f.k === 'ptr') {
        const s = spec(v);
        if (s !== undefined) out.set(path, s);
        if (s !== undefined && f.k === 'ptr') out.pointers.add(path);   // the C has no storage for a pointer's bytes until the vector gives it a length
      } else if (f.k === 'nested') words(v, f.sub, path + '.', out);
      else if (f.k === 'ptrrec') pointed(v, f.sub, path, out);
      else Array.prototype.forEach.call(v || [], (x, i) => (f.k === 'recarr' ? words(x, f.sub, path + '[' + i + '].', out) : pointed(x, f.sub, path + '[' + i + ']', out)));
    }
    return out;
  }

  function pointed(v, sub, path, out) {
    if (v === null || v === undefined) out.set(path, 'null');
    else {
      out.set(path, 'obj');
      words(v, sub, path + '.', out);
    }
  }

  // The words in which `obj` differs from `base` (a Map of path to spec); a path `base` lacks counts as 0.
  function diff(obj, name, base, with_pointers = true) {
    const out = [];
    const w = words(obj, name, '', Object.assign(new Map(), { pointers: new Set() }));
    for (const [path, s] of w) {
      if (w.pointers.has(path)) {
        if (with_pointers) out.push(path + '=' + s);
      } else if (base.has(path) ? base.get(path) !== s : !trivial(s)) out.push(path + '=' + s);
    }
    return out.join(' ');
  }

  // The module's own records the function reaches, whole, as `@NAME.field=spec` words.
  function module_records(g, names, record_of) {
    return Object.entries(g()).filter(([n]) => names.includes(n)).map(([n, o]) => [...words(o, record_of[n], '', new Map())].map(([path, s]) => '@' + n + '.' + path + '=' + s).join(' ')).join(' ');
  }

  return { words, diff, module_records };
}
