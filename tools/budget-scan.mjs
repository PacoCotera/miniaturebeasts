// Finds every fixed array of src/ (a `new <Type>Array(...)` outside tests and the generated LVGL module) by reading the source, and works out its size.
// A site is at the top level of its module (a module's own array), or inside a function (a record maker, a loader's scratch, a local). The size is worked out by importing the module's
// constants: the names an expression holds are the file's own top-level consts, or what the file imports. A size the scan cannot work out is returned with sites[i].bytes === null and a reason.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const SRC = new URL('../src/', import.meta.url).pathname;
const WIDTH = { Int8: 1, Uint8: 1, Uint8Clamped: 1, Int16: 2, Uint16: 2, Int32: 4, Uint32: 4, Float32: 4, Float64: 8 };
const SITE = /new (Int8|Uint8Clamped|Uint8|Int16|Uint16|Int32|Uint32|Float32|Float64)Array\(/g;

export function source_files(dir = SRC, out = []) {
  for (const name of readdirSync(dir)) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen') || path.endsWith('/src/land')) continue;   // src/land/ is never on the device
      source_files(path + '/', out);
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) out.push(path);
  }
  return out;
}

// The text with comments and the insides of strings blanked, the same length, so offsets and line numbers stay.
function blank(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const two = text.slice(i, i + 2);
    if (two === '//') { while (i < text.length && text[i] !== '\n') { out += ' '; i++; } i--; continue; }
    if (two === '/*') { while (i < text.length && text.slice(i, i + 2) !== '*/') { out += text[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i++; continue; }
    if (c === '\'' || c === '"' || c === '`') {
      out += c; i++;
      while (i < text.length && text[i] !== c) { if (text[i] === '\\') { out += ' '; i++; } out += text[i] === '\n' ? '\n' : ' '; i++; }
      out += c; continue;
    }
    out += c;
  }
  return out;
}

// For each offset, whether it lies in a function body, and the name of the top-level function it is in.
function structure(text) {
  const blocks = [];       // stack: true for a code block, false for an object or array literal
  const info = [];
  let fn = null;
  let stmt = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') {
      const before = text.slice(Math.max(0, i - 12), i).trimEnd();
      const code = /[)>]$/.test(before) || /\b(else|try|finally|do)$/.test(before);
      if (blocks.length === 0 && code) {
        const head = text.slice(stmt, i);
        const m = head.match(/function\s+(\w+)/) || head.match(/(?:const|let)\s+(\w+)\s*=/);
        fn = m ? m[1] : '(anonymous)';
      }
      blocks.push(code);
    } else if (c === '}') {
      blocks.pop();
      if (blocks.length === 0) { stmt = i + 1; fn = null; }
    } else if (c === ';' && blocks.length === 0) stmt = i + 1;
    info.push(blocks.some((b) => b) ? fn : null);
  }
  return info;
}

// The text between the parenthesis at open and its mate.
function args_at(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return text.slice(open + 1, i);
  }
  return null;
}

// The top-level `const NAME = expr;` statements of a file, name -> expression text.
function top_consts(text, info) {
  const out = {};
  const re = /^(?:export\s+)?const\s+(\w+)\s*=\s*/gm;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (info[m.index] !== null) continue;
    let depth = 0;
    let i = m.index + m[0].length;
    const from = i;
    for (; i < text.length; i++) {
      if ('([{'.includes(text[i])) depth++;
      else if (')]}'.includes(text[i])) depth--;
      else if (text[i] === ';' && depth === 0) break;
    }
    out[m[1]] = text.slice(from, i);
  }
  return out;
}

function imports_of(text, file) {
  const out = {};
  const re = /import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    for (const part of m[1].split(',')) {
      const [name, alias] = part.trim().split(/\s+as\s+/);
      if (name) out[alias || name] = [resolve(dirname(file), m[2]), name];
    }
  }
  return out;
}

const cache = new Map();
async function load(file) {
  if (cache.has(file)) return cache.get(file);
  const text = blank(readFileSync(file, 'utf8'));
  const info = structure(text);
  const rec = { text, info, consts: top_consts(text, info), imports: imports_of(readFileSync(file, 'utf8'), file), values: {} };
  cache.set(file, rec);
  return rec;
}

const NATIVE = new Set(['Math', 'Number', 'Infinity', 'true', 'false', 'null', 'undefined', 'Int8Array', 'Uint8Array', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array']);

// The value of a name in a file: its own top-level const (worked out from its expression), or what it imports.
async function value_of(file, name, depth = 0) {
  const rec = await load(file);
  if (name in rec.values) return rec.values[name];
  if (depth > 12) throw new Error('too deep at ' + name);
  let v;
  if (name in rec.consts) v = await evaluate(file, rec.consts[name], depth + 1);
  else if (name in rec.imports) {
    const [path, orig] = rec.imports[name];
    const ns = await import(pathToFileURL(path).href);
    v = orig in ns ? ns[orig] : await value_of(path, orig, depth + 1);
  } else throw new Error('no value for ' + name);
  rec.values[name] = v;
  return v;
}

async function evaluate(file, expr, depth = 0) {
  const names = [...new Set(expr.match(/[A-Za-z_]\w*/g) || [])].filter((n) => !NATIVE.has(n) && !/^(new|Array)$/.test(n));
  const scope = [];
  for (const n of names) scope.push([n, await value_of(file, n, depth)]);
  return new Function(...scope.map((s) => s[0]), 'Math', 'return (' + expr + ');')(...scope.map((s) => s[1]), Math);
}

// Every site: { file (relative to src), line, type, arg, fn (null at the top level), bytes (null when not worked out), why }.
export async function scan() {
  const sites = [];
  console.log('src/land/ is not counted: the land maker is never on the device; the floor file does not move');
  for (const file of source_files()) {
    const rec = await load(file);
    let m;
    SITE.lastIndex = 0;
    while ((m = SITE.exec(rec.text)) !== null) {
      const arg = args_at(rec.text, m.index + m[0].length - 1);
      const site = {
        file: relative(SRC, file), line: rec.text.slice(0, m.index).split('\n').length, type: m[1], arg: arg.replace(/\s+/g, ' ').trim(),
        fn: rec.info[m.index], bytes: null, why: '',
      };
      try {
        const n = arg.trim() === '' ? 0 : await evaluate(file, arg);
        if (typeof n === 'number' && Number.isFinite(n)) site.bytes = n * WIDTH[m[1]];
        else site.why = 'the size is not a number (' + typeof n + ')';
      } catch (e) { site.why = e.message; }
      sites.push(site);
    }
  }
  return sites;
}
