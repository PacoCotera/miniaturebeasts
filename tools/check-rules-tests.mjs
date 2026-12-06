// Lists the modules of src/rules/ and src/land/ that have no test file of their own (<name>.test.mjs beside them):
// control 6, "every rules module has unit tests".
// In src/land/ a file named *-k.mjs is a table of constants and needs none; the land line is printed only once the folder holds a module.
// usage: node tools/check-rules-tests.mjs      prints the modules without a test and the counts; exit code 1 when there are any
import { readdirSync, existsSync } from 'node:fs';

let bare = 0;
for (const [layer, exempt] of [['rules', false], ['land', true]]) {
  const dir = new URL(`../src/${layer}/`, import.meta.url).pathname;
  if (!existsSync(dir)) continue;
  const names = readdirSync(dir);
  const mods = names.filter((name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs') && !(exempt && name.endsWith('-k.mjs')));
  const lacking = mods.filter((name) => !names.includes(name.replace(/\.mjs$/, '.test.mjs')));
  for (const name of lacking) console.log(`${layer}/${name}: no ${name.replace(/\.mjs$/, '.test.mjs')}`);
  bare += lacking.length;
  if (layer === 'rules') console.log(`${lacking.length} of ${mods.length} rules modules have no test file`);
  else if (mods.length) console.log(`${lacking.length} of ${mods.length} land modules have no test file`);
}
process.exit(bare ? 1 : 0);
