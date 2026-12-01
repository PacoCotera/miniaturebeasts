// Writes the two small index files of baked/seeds/ from what the folders hold: baked/seeds/index.json (the seeds the page can open a save of) and baked/seeds/<seed>/index.json (its places).
// usage: node tools/bake-index.mjs
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(new URL('..', import.meta.url).pathname, 'baked', 'seeds');
const seeds = readdirSync(root).filter((f) => /^[0-9]+$/.test(f) && existsSync(join(root, f, 'realm.json'))).map(Number).sort((a, b) => a - b);
for (const seed of seeds) {
  const ids = readdirSync(join(root, String(seed), 'places')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  writeFileSync(join(root, String(seed), 'index.json'), JSON.stringify({ format: 1, seed, places: ids }) + '\n');
}
writeFileSync(join(root, 'index.json'), JSON.stringify({ format: 1, seeds }) + '\n');
console.log('indexed ' + seeds.length + ' seeds');
