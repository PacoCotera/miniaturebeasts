// The generator's tokenizer: JS source in, tokens out ({ k, v, line }). k is id, num, str, tpl, re or p (punctuation).
// Comments are dropped. A template literal is one token (the generator refuses it; the scan counts it). A number token carries `float` when it has a point or an exponent.
const PUNCT = [
  '>>>=', '...', '===', '!==', '>>>', '<<=', '>>=', '**=', '&&=', '||=', '??=',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '**',
];
const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };

function read_string(src, at, line) {
  const q = src[at];
  let i = at + 1;
  let out = '';
  while (i < src.length && src[i] !== q) {
    if (src[i] === '\n') throw new Error('line ' + line + ': unterminated string');
    if (src[i] !== '\\') {
      out += src[i++];
      continue;
    }
    const c = src[i + 1];
    if (c === 'u') {
      out += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16));
      i += 6;
    } else if (c === 'x') {
      out += String.fromCharCode(parseInt(src.slice(i + 2, i + 4), 16));
      i += 4;
    } else {
      out += c in ESC ? ESC[c] : c;
      i += 2;
    }
  }
  return { v: out, end: i + 1 };
}

// A template literal ends at its closing backtick; a `${` opens an expression that may hold backticks of its own.
function read_template(src, at) {
  let i = at + 1;
  let depth = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') i++;
    else if (depth === 0 && c === '`') break;
    else if (c === '$' && src[i + 1] === '{') depth++;
    else if (c === '}' && depth > 0) depth--;
    i++;
  }
  return i + 1;
}

function read_regex(src, at) {
  let i = at + 1;
  let in_class = false;
  while (i < src.length && (src[i] !== '/' || in_class)) {
    if (src[i] === '\\') i++;
    else if (src[i] === '[') in_class = true;
    else if (src[i] === ']') in_class = false;
    i++;
  }
  i++;
  while (/[a-z]/.test(src[i] || '')) i++;
  return i;
}

// A `/` starts a regular expression when the token before it cannot end an operand.
function regex_allowed(prev) {
  if (!prev) return true;
  if (prev.k === 'num' || prev.k === 'str' || prev.k === 'tpl') return false;
  if (prev.k === 'id') return ['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw'].includes(prev.v);
  return !(prev.v === ')' || prev.v === ']' || prev.v === '}');
}

function skip_trivia(src, at, line) {
  let i = at;
  let n = line;
  for (;;) {
    const c = src[i];
    if (c === '\n') {
      n++;
      i++;
    } else if (c === ' ' || c === '\t' || c === '\r') i++;
    else if (c === '/' && src[i + 1] === '/') while (i < src.length && src[i] !== '\n') i++;
    else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      for (let k = i; k < stop; k++) if (src[k] === '\n') n++;
      i = stop;
    } else return { i, line: n };
  }
}

function read_number(src, at) {
  const m = /^(0[xX][0-9a-fA-F_]+|\d[\d_]*(\.\d+)?([eE][+-]?\d+)?|\.\d+)/.exec(src.slice(at, at + 40));
  const text = m[0].replace(/_/g, '');
  return { v: Number(text), float: /[.eE]/.test(text) && !/^0[xX]/.test(text), end: at + m[0].length };
}

export function lex(src) {
  const out = [];
  let i = 0;
  let line = 1;
  for (;;) {
    const t = skip_trivia(src, i, line);
    i = t.i;
    line = t.line;
    if (i >= src.length) return out;
    const c = src[i];
    const prev = out[out.length - 1];
    if (c === '"' || c === "'") {
      const s = read_string(src, i, line);
      out.push({ k: 'str', v: s.v, line });
      i = s.end;
    } else if (c === '`') {
      const end = read_template(src, i);
      out.push({ k: 'tpl', v: src.slice(i, end), line });
      for (let k = i; k < end; k++) if (src[k] === '\n') line++;
      i = end;
    } else if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z0-9_$]+/.exec(src.slice(i, i + 80));
      out.push({ k: 'id', v: m[0], line });
      i += m[0].length;
    } else if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
      const n = read_number(src, i);
      out.push({ k: 'num', v: n.v, float: n.float, line });
      i = n.end;
    } else if (c === '/' && regex_allowed(prev)) {
      const end = read_regex(src, i);
      out.push({ k: 're', v: src.slice(i, end), line });
      i = end;
    } else {
      const p = PUNCT.find((x) => src.startsWith(x, i)) || c;
      out.push({ k: 'p', v: p, line });
      i += p.length;
    }
  }
}
