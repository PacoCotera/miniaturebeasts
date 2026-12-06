// Lists where the generator refused a construct, so a refusal can be checked by eye against the source.
// usage: node cport/why.mjs <kind> [--assume-records] [--limit n]        (kind as in the scan, for example syntax, null_value, logical_value)
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from './gen.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../src');
const kind = process.argv[2];
const lax = process.argv.includes('--assume-records');
const k = process.argv.indexOf('--limit');
const limit = k < 0 ? 12 : Number(process.argv[k + 1]);
const keys = [];
for (const dir of ['data', 'rules', 'state']) for (const f of readdirSync(resolve(src, dir))) if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) keys.push(dir + '/' + f.slice(0, -4));
const { ctx } = generate(keys.sort(), {}, { lax });
let shown = 0;
for (const F of ctx.funcs) {
  if (F.refusal && F.refusal.kind === kind && shown++ < limit) console.log(F.M.key + ' ' + F.name + ': ' + F.refusal.message);
}
for (const M of ctx.mods.values()) for (const r of M.refused) if (r.kind === kind && shown++ < limit) console.log(M.key + ' ' + r.name + ' (' + r.what + '): ' + r.why);
console.log(shown + ' found');
