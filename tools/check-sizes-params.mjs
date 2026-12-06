// Counts the declared parameters of every function in one source text, for the params row of check-sizes.mjs.
// The text is parsed by tools/src-parse.mjs (the repo's one parser), so arrows, methods and nested functions count with the rest.
// A destructured or default parameter is one, a rest parameter is one, `this` is not written in JS so none.
import { parse_text, functions_of } from './src-parse.mjs';

// Every function in the source as { line, count }, line 1-based of its first line.
export function parameter_counts(src) {
  return functions_of(parse_text(src)).map((unit) => ({ line: unit.line, count: unit.params }));
}

// The ones over the limit.
export function params_over(src, max) {
  return parameter_counts(src).filter((unit) => unit.count > max);
}
