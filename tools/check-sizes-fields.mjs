// Finds the one-letter fields and exports a source text declares, for the fields and exports rows of check-sizes.mjs.
// A field is a key of an object literal written with one letter (a-z, A-Z): `{ a: 1 }`, `{ a }`, `{ 'a': 1 }`; a destructuring pattern
// binds names and is counted with the names row, not here. A literal that has both `x` and `y` is a point, a box or a circle, and
// passes `x`, `y`, `w`, `h` and `r` (a tile's or a pixel's geometry); no other letter passes, in any literal.
// An export is a name an `export` makes public with one letter: a function, class or variable, or a specifier (`export { a }`).
// The text is parsed by tools/src-parse.mjs, so a key inside a comment or a string is not read.
import { parse_text, walk, bound_names } from './src-parse.mjs';

const GEOMETRY = new Set(['x', 'y', 'w', 'h', 'r']);
const ONE_LETTER = /^[A-Za-z]$/;

const key_name = (property) => {
  if (property.type !== 'Property' || property.computed) return null;
  return property.key.type === 'Identifier' ? property.key.name : String(property.key.value);
};

// The one-letter fields as { name, line }, line 1-based.
export function one_letter_fields(src) {
  const out = [];
  walk(parse_text(src).ast, (node) => {
    if (node.type !== 'ObjectExpression') return;
    const keys = node.properties.map(key_name);
    const geometry = keys.includes('x') && keys.includes('y');
    node.properties.forEach((property, at) => {
      const name = keys[at];
      if (name === null || !ONE_LETTER.test(name) || (geometry && GEOMETRY.has(name))) return;
      out.push({ name, line: property.loc.start.line });
    });
  });
  return out;
}

// The names one export declares.
function exported_names(node) {
  const declaration = node.declaration;
  if (!declaration) return node.specifiers.map((specifier) => String(specifier.exported.name ?? specifier.exported.value));
  if (declaration.type === 'VariableDeclaration') return declaration.declarations.flatMap((declarator) => bound_names(declarator.id));
  return [declaration.id.name];
}

// The one-letter exports as { name, line }, line 1-based.
export function one_letter_exports(src) {
  const out = [];
  walk(parse_text(src).ast, (node) => {
    if (node.type !== 'ExportNamedDeclaration') return;
    for (const name of exported_names(node)) if (ONE_LETTER.test(name)) out.push({ name, line: node.loc.start.line });
  });
  return out;
}
