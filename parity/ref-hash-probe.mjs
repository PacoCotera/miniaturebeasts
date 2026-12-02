// Prints the reference's hash for what render/pieces.mjs picks the way the page does, to check render/pagehash.mjs against: node parity/ref-hash-probe.mjs
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { REF_TREE } from './ref-plain.mjs';
const { hash } = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/src/logic/world.mjs')).href);
const out = { body: [], mirror: [], shift: [] };
for (const [cell, id] of [['29', 'k0'], ['29', 'k3'], ['196', 'k1'], ['316', 'k6']]) out.body.push([cell, id, hash(cell, id, 'stone-body') & 1, hash(cell, id, 'stone-body')]);
for (const [x, y] of [[3, 4], [7, 9], [12, 2]]) { out.mirror.push([x, y, hash(x, y, 9)]); out.shift.push([x, y, hash(x, y, 3)]); }
console.log(JSON.stringify(out));
