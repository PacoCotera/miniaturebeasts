// Finds the one-letter names a source text binds, for the names row of check-sizes.mjs.
// A name is bound as a parameter (any function: declaration, expression, arrow, method; a destructured or default parameter binds its names)
// or as a local (`const`, `let`, `var`, a `for` binding, a `catch` binding). Each binding of a name of one letter (a-z, A-Z) counts once.
// Five names pass: x and y (a tile's coordinates) and i, j, k (a loop counter). A text count cannot tell a counter from another use, so they pass everywhere.
// `_` alone passes: an unused slot, as the language has it.
// The text is blanked first by check-sizes-params.mjs (comments, strings, templates, regex literals), so a name inside those is not read.
import { blank, parameter_counts } from './check-sizes-params.mjs';

const PASSES = new Set(['x', 'y', 'i', 'j', 'k']);
const OPEN = '([{';
const CLOSE = ')]}';

// The index of the first `ch` outside brackets in `text`, or -1.
function top_level(text, ch) {
  let d = 0;
  for (let n = 0; n < text.length; n++) {
    if (OPEN.includes(text[n])) d++;
    else if (CLOSE.includes(text[n])) d--;
    else if (d === 0 && text[n] === ch) return n;
  }
  return -1;
}

// The index of the bracket that closes the one at `from`.
function closing(text, from) {
  let d = 0;
  for (let n = from; n < text.length; n++) {
    if (OPEN.includes(text[n])) d++;
    else if (CLOSE.includes(text[n]) && --d === 0) return n;
  }
  return text.length;
}

// One element of a pattern: `name`, `name = default`, `...name`, `key: target` (in an object), or a nested pattern.
function element(text, in_object, out) {
  const e = text.trim().replace(/^\.\.\./, '').trim();
  if (e === '') return;
  if (in_object) {
    const colon = top_level(e, ':');
    const equals = top_level(e, '=');
    if (colon >= 0 && (equals < 0 || colon < equals)) { element(e.slice(colon + 1), false, out); return; }
  }
  if (e[0] === '{' || e[0] === '[') { pattern(e.slice(1, closing(e, 0)), e[0] === '{', out); return; }
  const m = /^[A-Za-z_$][\w$]*/.exec(e);
  if (m !== null) out.push(m[0]);
}

// The names bound by the text between a pattern's brackets (or a whole parameter list).
function pattern(inner, in_object, out) {
  let rest = inner;
  for (let c = top_level(rest, ','); c >= 0; c = top_level(rest, ',')) {
    element(rest.slice(0, c), in_object, out);
    rest = rest.slice(c + 1);
  }
  element(rest, in_object, out);
}

// The names the declarators after a `const`, `let` or `var` bind, starting at `from` in the blanked text.
function declarators(text, from, out) {
  let n = from;
  for (;;) {
    while (/\s/.test(text[n] ?? '')) n++;
    let end = n;
    if (text[n] === '{' || text[n] === '[') end = closing(text, n) + 1;
    else while (/[\w$]/.test(text[end] ?? '')) end++;
    element(text.slice(n, end), false, out);
    n = end;
    while (/\s/.test(text[n] ?? '')) n++;
    if (text[n] === '=') {
      let d = 0;
      for (n++; n < text.length; n++) {
        if (OPEN.includes(text[n])) d++;
        else if (CLOSE.includes(text[n])) { if (--d < 0) return; }
        else if (d === 0 && (text[n] === ';' || text[n] === ',')) break;
      }
    }
    if (text[n] !== ',') return;
    n++;
  }
}

// Every binding in the source as { name, kind, line }, kind `parameter` or `local`, line 1-based.
export function bindings(src) {
  const text = blank(src);
  const line_of = (at) => text.slice(0, at).split('\n').length;
  const out = [];
  const add = (names, kind, line) => { for (const name of names) out.push({ name, kind, line }); };
  for (const f of parameter_counts(src)) {
    const names = [];
    pattern(f.list, false, names);
    add(names, 'parameter', f.line);
  }
  let m;
  const decl = /(?<![\w$.])(?:const|let|var)\s/g;
  while ((m = decl.exec(text)) !== null) {
    const names = [];
    declarators(text, m.index + m[0].length, names);
    add(names, 'local', line_of(m.index));
  }
  const handler = /\bcatch\s*\(([^)]*)\)/g;
  while ((m = handler.exec(text)) !== null) {
    const names = [];
    pattern(m[1], false, names);
    add(names, 'local', line_of(m.index));
  }
  return out;
}

// The bindings that count: one letter, not one of the five that pass.
export function one_letter_names(src) {
  return bindings(src).filter((b) => /^[A-Za-z]$/.test(b.name) && !PASSES.has(b.name));
}
