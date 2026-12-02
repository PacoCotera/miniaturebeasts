// Lists the modules of src/rules/ that have no test file of their own (<name>.test.mjs beside them): control 6, "every rules module has unit tests".
// usage: node tools/check-rules-tests.mjs      prints the modules without a test and the count; exit code 1 when there are any
import { readdirSync } from 'node:fs';

const dir = new URL('../src/rules/', import.meta.url).pathname;
const names = readdirSync(dir);
const bare = names.filter((n) => n.endsWith('.mjs') && !n.endsWith('.test.mjs') && !names.includes(n.replace(/\.mjs$/, '.test.mjs')));
for (const n of bare) console.log(`rules/${n}: no ${n.replace(/\.mjs$/, '.test.mjs')}`);
console.log(`${bare.length} of ${names.filter((n) => n.endsWith('.mjs') && !n.endsWith('.test.mjs')).length} rules modules have no test file`);
process.exit(bare.length ? 1 : 0);
