// Finds the one-letter names a source text binds, for the names row of check-sizes.mjs.
// A name is bound as a parameter (any function: declaration, expression, arrow, method; a
// destructured or default parameter binds its names)
// or as a local (`const`, `let`, `var`, a `for` binding, a `catch` binding). Each binding of a name of one letter (a-z, A-Z) counts once.
// Five names pass: x and y (a tile's coordinates) and i, j, k (a loop counter). The check cannot tell a
// counter from another use, so they pass everywhere.
// `_` alone passes: an unused slot, as the language has it.
// The text is parsed by tools/src-parse.mjs (the repo's one parser), so a name inside a comment, a string or a template is not read.
import { parse_text, bindings_of } from './src-parse.mjs';

const PASSES = new Set(['x', 'y', 'i', 'j', 'k']);

// Every binding in the source as { name, kind, line }, kind `parameter` or `local`, line 1-based.
export function bindings(src) {
  return bindings_of(parse_text(src));
}

// The bindings that count: one letter, not one of the five that pass.
export function one_letter_names(src) {
  return bindings(src).filter((binding) => /^[A-Za-z]$/.test(binding.name) && !PASSES.has(binding.name));
}
