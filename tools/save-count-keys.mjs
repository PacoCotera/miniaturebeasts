// Counts the keys of the record and of old saves (numbers only).
// usage: node tools/save-count-keys.mjs <old save files...>
import { readFileSync } from 'node:fs';
import { save_new } from '../src/store/save/record.mjs';

console.log('record fields', Object.keys(save_new()).length);
const n = [];
for (const f of process.argv.slice(2)) n.push(Object.keys(JSON.parse(readFileSync(f, 'utf8'))).length);
if (n.length) console.log('top-level keys of the saves: min ' + Math.min(...n) + ', max ' + Math.max(...n));
