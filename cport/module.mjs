// Reads a module's top level: its imports, its constants and records, its functions (each with the token range of its body), re-exports, and anything else (kept so it can be counted).
// It does not parse bodies: the generator parses each one on its own, so one refused function never hides the rest.
import { readFileSync } from 'node:fs';
import { lex } from './lex.mjs';
import { Parser, Refuse } from './parse.mjs';

// The index just past the `;` (or the closing brace for a function) that ends the statement starting at `at`.
function statement_end(toks, at) {
  let d = 0;
  for (let k = at; k < toks.length; k++) {
    const v = toks[k].k === 'p' ? toks[k].v : '';
    if (v === '(' || v === '[' || v === '{') d++;
    else if (v === ')' || v === ']' || v === '}') d--;
    else if (v === ';' && d === 0) return k + 1;
    if (d === 0 && v === '}' && toks[at].v === 'function' || (d === 0 && v === '}' && toks[at].v === 'export' && toks[at + 1].v === 'function')) return k + 1;
  }
  return toks.length;
}

function read_import(toks, at, end) {
  const names = [];
  const orig = {};   // `{ CR_MAX as ROSTER_MAX }`: the name here, and the name it has where it is defined
  let k = at + 1;
  if (toks[k].v !== '{') return { kind: 'other', why: 'import_form', at, end, line: toks[at].line };
  for (k++; toks[k].v !== '}'; k++) {
    if (toks[k].v === ',') continue;
    if (toks[k + 1].v === 'as') {
      names.push(toks[k + 2].v);
      orig[toks[k + 2].v] = toks[k].v;
      k += 2;
    } else names.push(toks[k].v);
  }
  return { kind: 'import', names, orig, from: toks[k + 2].v, at, end, line: toks[at].line };
}

function read_export_list(toks, at, end) {
  const names = [];
  for (let k = at + 2; toks[k].v !== '}'; k++) if (toks[k].v !== ',') names.push(toks[k].v);
  return { kind: 'reexport', names, at, end, line: toks[at].line };
}

function read_function(toks, at, end, exported) {
  const p = new Parser(toks, at + (exported ? 2 : 1), end);
  const name = p.name();
  const item = { kind: 'func', name, exported, at, end, line: toks[at].line, params: null, body: null, refused: null };
  try {
    item.params = p.params();
    item.body_at = p.i;
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    item.refused = e;
  }
  return item;
}

function read_const(toks, at, end, exported) {
  const p = new Parser(toks, at + (exported ? 1 : 0), end);
  p.i++;
  const name = p.name();
  const item = { kind: 'const', name, exported, at, end, line: toks[at].line, init: null, refused: null };
  try {
    if (!p.eat('=')) throw new Refuse('no_initialiser', toks[at].line);
    item.init = p.expr();
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    item.refused = e;
  }
  return item;
}

export function read_module(path) {
  const toks = lex(readFileSync(path, 'utf8'));
  const items = [];
  let at = 0;
  while (at < toks.length) {
    const end = statement_end(toks, at);
    const x = toks[at];
    const exported = x.v === 'export';
    const w = exported ? toks[at + 1].v : x.v;
    if (x.v === 'import') items.push(read_import(toks, at, end));
    else if (exported && toks[at + 1].v === '{') items.push(read_export_list(toks, at, end));
    else if (w === 'function') items.push(read_function(toks, at, end, exported));
    else if (w === 'const' || w === 'let') items.push(read_const(toks, at, end, exported));
    else items.push({ kind: 'other', why: w, at, end, line: x.line });
    at = end;
  }
  return { path, toks, items };
}

// The body of a function item as statements, or a Refuse thrown at the first construct outside the subset.
export function parse_body(mod, item) {
  const p = new Parser(mod.toks, item.body_at, item.end);
  return p.block().body;
}
