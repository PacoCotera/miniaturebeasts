// Counts the declared parameters of every function in one source text, for the params row of check-sizes.mjs.
// check-sizes finds only top-level `function` declarations by their first column, so it cannot see arrows, methods or nested functions; this is a second walk because those must count too.
// The text is blanked first (comments, strings, template text, regex literals), then every parameter list is found by its shape:
// `function [name](...)`, `name(...) {` (a method; control keywords excluded), and `(...) =>` or `name =>`.
// A destructured or default parameter is one, a rest parameter is one, `this` is not written in JS so none.

const NOT_A_NAME = new Set(['if', 'for', 'while', 'switch', 'catch', 'with', 'return', 'typeof', 'await', 'yield', 'in', 'of', 'new', 'delete', 'void', 'throw', 'else', 'do', 'case']);
const REGEX_AFTER = /[(,=:[!&|?{};+\-*%<>~^]$/;

// The same text with comments, strings, template text and regex literals replaced by spaces (newlines kept, so line numbers hold).
export function blank(src) {
  let out = '';
  const braces = []; // for each open template: the brace depth at its `${`
  let depth = 0;
  let i = 0;
  const blanked = (s) => s.replace(/[^\n]/g, ' ');
  const template_text = () => {
    let j = i;
    while (j < src.length && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
    out += blanked(src.slice(i, j));
    i = j;
    if (src[i] === '`') { out += ' '; i++; } else if (i < src.length) { out += '  '; i += 2; braces.push(depth); depth++; }
  };
  while (i < src.length) {
    const c = src[i];
    const two = src.slice(i, i + 2);
    if (two === '//') { const e = src.indexOf('\n', i); const j = e < 0 ? src.length : e; out += blanked(src.slice(i, j)); i = j; }
    else if (two === '/*') { const e = src.indexOf('*/', i + 2); const j = e < 0 ? src.length : e + 2; out += blanked(src.slice(i, j)); i = j; }
    else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      out += blanked(src.slice(i, j + 1));
      i = j + 1;
    } else if (c === '`') { out += ' '; i++; template_text(); }
    else if (c === '{') { depth++; out += c; i++; }
    else if (c === '}') {
      depth--;
      if (braces.length > 0 && braces[braces.length - 1] === depth) { braces.pop(); out += ' '; i++; template_text(); }
      else { out += c; i++; }
    } else if (c === '/') {
      const before = out.replace(/\s+$/, '');
      const word = /[A-Za-z]+$/.exec(before);
      const after_word = word !== null && NOT_A_NAME.has(word[0]);
      if (before === '' || REGEX_AFTER.test(before) || after_word) {
        let j = i + 1;
        let in_class = false;
        while (j < src.length && src[j] !== '\n' && (in_class || src[j] !== '/')) {
          if (src[j] === '\\') j++;
          else if (src[j] === '[') in_class = true;
          else if (src[j] === ']') in_class = false;
          j++;
        }
        out += blanked(src.slice(i, j + 1));
        i = j + 1;
      } else { out += c; i++; }
    } else { out += c; i++; }
  }
  return out;
}

// The index of the `(` that closes at `close` (a `)`), or -1.
function open_of(text, close) {
  let d = 0;
  for (let k = close; k >= 0; k--) {
    if (text[k] === ')') d++;
    else if (text[k] === '(') { d--; if (d === 0) return k; }
  }
  return -1;
}

// The parameter count of the list between the brackets: commas at the top level, an empty list is none, a trailing comma adds nothing.
export function count_list(inner) {
  let d = 0;
  let n = 0;
  let has = false;
  for (const ch of inner) {
    if ('([{'.includes(ch)) d++;
    else if (')]}'.includes(ch)) d--;
    if (/\s/.test(ch)) continue;
    if (ch === ',' && d === 0) { if (has) n++; has = false; } else has = true;
  }
  return has ? n + 1 : n;
}

// Every function in the source as { line, count, list }, line 1-based of its parameter list, list the text between the brackets (blanked).
// A bare arrow parameter (`name =>`) is a list of that name.
export function parameter_counts(src) {
  const text = blank(src);
  const found = [];
  const add = (open, close) => {
    const list = text.slice(open + 1, close);
    found.push({ line: text.slice(0, open).split('\n').length, count: count_list(list), list });
  };
  let m;
  const arrow = /=>/g;
  while ((m = arrow.exec(text)) !== null) {
    const before = text.slice(0, m.index).replace(/\s+$/, '');
    if (before.endsWith(')')) { const open = open_of(before, before.length - 1); if (open >= 0) add(open, before.length - 1); }
    else if (/[A-Za-z0-9_$]$/.test(before)) found.push({ line: before.split('\n').length, count: 1, list: /[A-Za-z0-9_$]+$/.exec(before)[0] });
  }
  const call = /\)\s*\{/g;
  while ((m = call.exec(text)) !== null) {
    const open = open_of(text, m.index);
    if (open < 0) continue;
    const head = text.slice(0, open).replace(/\s+$/, '');
    const name = /([A-Za-z0-9_$]+)$/.exec(head);
    const anonymous = /\bfunction\s*\*?$/.test(head);
    if (anonymous || (name !== null && !NOT_A_NAME.has(name[1]))) add(open, m.index);
  }
  return found;
}

// The ones over the limit.
export function params_over(src, max) {
  return parameter_counts(src).filter((f) => f.count > max);
}
