// Counts the keys of the record and of old saves (numbers only).
// usage: node tools/save-count-keys.mjs <old save files...>
import { readFileSync } from 'node:fs';
import { save_new } from '../src/store/save/record.mjs';

console.log('record fields', Object.keys(save_new()).length);
const counts = [];
for (const file of process.argv.slice(2)) counts.push(Object.keys(JSON.parse(readFileSync(file, 'utf8'))).length);
if (counts.length) console.log('top-level keys of the saves: min ' + Math.min(...counts) + ', max ' + Math.max(...counts));
