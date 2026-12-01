// Reads api.json and writes what the build needs from it:
//   <gen>/exports.txt     the functions the WebAssembly module exports
//   <gen>/gen_consts.c    a small program that prints the constants' values from LVGL's own headers
//   web/gen/api.mjs       the function table the binding reads
// usage: node tools/gen.mjs <gen dir>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const spike = join(here, '..');
const gen = process.argv[2];
if (!gen) throw new Error('usage: node tools/gen.mjs <gen dir>');
const api = JSON.parse(readFileSync(join(spike, 'api.json'), 'utf8'));

mkdirSync(gen, { recursive: true });
mkdirSync(join(spike, 'web', 'gen'), { recursive: true });

const exported = [
  ...Object.keys(api.functions).map((name) => '_lv_' + name),
  ...Object.keys(api.helpers).map((name) => '_' + name),
  ...api.platform.map((name) => '_' + name),
  '_malloc',
  '_free',
];
writeFileSync(join(gen, 'exports.txt'), exported.join(','));

const names = [...api.constants, ...api.ids];
const lines = names.map((name) => `    printf("export const ${name} = %ld;\\n", (long)(${name}));`);
writeFileSync(join(gen, 'gen_consts.c'), [
  '#include <stdio.h>',
  '#include "plat.h"',
  'int main(void)',
  '{',
  '    printf("// Made by tools/gen.mjs from LVGL\'s headers: do not edit.\\n");',
  ...lines,
  '    return 0;',
  '}',
  '',
].join('\n'));

writeFileSync(join(spike, 'web', 'gen', 'api.mjs'), [
  '// Made by tools/gen.mjs from api.json: do not edit.',
  `export const FUNCTIONS = ${JSON.stringify(api.functions, null, 2)};`,
  `export const HELPERS = ${JSON.stringify(api.helpers, null, 2)};`,
  '',
].join('\n'));

console.log(`gen: ${Object.keys(api.functions).length} lv functions, ${names.length} constants, ${exported.length} exports`);
