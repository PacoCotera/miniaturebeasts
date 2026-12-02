// Bakes the names of the wild Loikas of the places the rewrite holds into src/data/loika-names.mjs, from the reference (pinned commit, unpacked by ref-unpack.sh).
// A Loika is named at first sight with the next free name of the realm's seeded order, counted by her rank among the realm's Loikas (index.html freeName); the realm's list is whole here, so the names are the ones a player meets.
// usage: node parity/bake-names.mjs [seed]      (REF_TREE as the other parity scripts)
import { writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePage } from './ref-plain.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const seed = Number(process.argv[2] || 1);
const rec = JSON.parse(readFileSync(join(HERE, '..', 'baked', 'creatures.json'), 'utf8'));
const ids = [];
for (const row of Object.values(rec.places)) for (const id of row.loika) if (!ids.includes(id)) ids.push(id);
ids.sort((a, b) => a - b);

const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed});`);
// The names are taken in the order of the ids, each the first of her rank's seeded order that nobody before her has (freeName with the others already met); a collision is said.
const names = JSON.parse(p.run(`JSON.stringify((() => { const used = new Set(), out = [];
  for (const id of ${JSON.stringify(ids)}) { const c = S.cr.find((w) => w.id === id); const rank = S.cr.filter((q) => q.sp === c.sp && q.id < c.id).length;
    for (let k = 0; k < LOIKA_NAMES.length; k++) { const n = loikaName(S.seed, rank + k); if (!used.has(n)) { used.add(n); out.push([id, n, k]); break; } } }
  return out; })())`));
for (const [id, name, k] of names) if (k > 0) console.log('note: Loika ' + id + ' takes ' + name + ' (the seeded name of her rank is taken: ' + k + ' further on)');

const lines = [
  '// The names of the wild Loikas of the places the rewrite holds, by the realm\'s id (seed ' + seed + '): the name each takes at first sight (the reference\'s freeName: the realm\'s seeded order, counted by her rank',
  '// among the realm\'s Loikas). Made by parity/bake-names.mjs from the reference; a place baked later adds its Loikas by running it again.',
  'export const LOIKA_NAME_ID = [' + names.map((n) => n[0]).join(', ') + '];',
  'export const LOIKA_NAME = [' + names.map((n) => JSON.stringify(n[1])).join(', ') + '];',
  '',
  '// The number of her name in the table (1 for the first), 0 when none is baked: the pod\'s `name` field and the Station\'s record (step 9 section 2.1) carry it, never the letters.',
  'export function loika_name_no(id) {',
  '  for (let i = 0; i < LOIKA_NAME_ID.length; i++) if (LOIKA_NAME_ID[i] === id) return i + 1;',
  '  return 0;',
  '}',
  '',
  '// The name of the Loika with this id, or \'a Loika\' when none is baked.',
  'export function loika_name(id) {',
  '  for (let i = 0; i < LOIKA_NAME_ID.length; i++) if (LOIKA_NAME_ID[i] === id) return LOIKA_NAME[i];',
  '  return \'a Loika\';',
  '}',
  '',
];
writeFileSync(join(HERE, '..', 'src', 'data', 'loika-names.mjs'), lines.join('\n'));
console.log(JSON.stringify(names));
