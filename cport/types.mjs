// The types the C needs and the JS does not say, read from cport/types.json once, and the helpers that turn a type spec into a type.
// A spec is a short string: "int", "u8" "i8" "u16" "i16" "u32" "i32" (a scalar field), "ptr:u8" (a pointer to scalars), "ptr:<record>" (a pointer to a record),
// "rec:<record>" (a record held by value), "recarr:<record>:<N>" (N records), "arr:u8:<N>" (N scalars), "skip" (a field the C does not hold: a list that grows).
// <N> is a number or the name of a numeric constant of the game (read from its source). A record is named by its factory (`place_new` is "place") or declared in the table.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const SCALAR_C = { u8: 'uint8_t', i8: 'int8_t', u16: 'uint16_t', i16: 'int16_t', u32: 'uint32_t', i32: 'int32_t', int: 'int32_t' };

export function load_types(path = resolve(here, 'types.json')) {
  const t = JSON.parse(readFileSync(path, 'utf8'));
  return { params: t.params || {}, module_params: t.module_params || {}, func_params: t.func_params || {}, records: t.records || {}, fields: t.fields || {}, returns: t.returns || {}, comment: t.comment };
}

// "ptr:u8" -> { k: 'ptr', ctype: 'uint8_t' }; "game" -> { k: 'rec', name: 'game' } (the record is looked up by the caller); "int" -> 'int'.
export function parse_type(spec) {
  if (spec === 'int') return 'int';
  if (spec === 'skip') return { k: 'skip' };
  const parts = spec.split(':');
  if (parts[0] === 'ptr') return SCALAR_C[parts[1]] ? { k: 'ptr', ctype: SCALAR_C[parts[1]] } : { k: 'ptrrec', name: parts[1] };
  if (parts[0] === 'rec') return { k: 'rec', name: parts[1] };
  if (parts[0] === 'parr') return { k: 'parr', name: parts[1], count: parts.slice(2).join(':') };
  if (parts[0] === 'recarr') return { k: 'recarr', name: parts[1], count: parts.slice(2).join(':') };
  if (parts[0] === 'arr') return { k: 'arr', ctype: SCALAR_C[parts[1]], count: parts.slice(2).join(':') };
  if (SCALAR_C[spec]) return { k: 'scalar', ctype: SCALAR_C[spec] };
  return { k: 'rec', name: spec };
}
