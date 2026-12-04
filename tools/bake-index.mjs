// Writes the two small index files of baked/seeds/ from what the folders hold: baked/seeds/index.json (the seeds the page can open a save
// of) and baked/seeds/<seed>/index.json (its places).
// usage: node tools/bake-index.mjs
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(new URL('..', import.meta.url).pathname, 'baked', 'seeds');
const seeds = readdirSync(root).filter((name) => /^[0-9]+$/.test(name)
  && existsSync(join(root, name, 'realm.json'))).map(Number).sort((left, right) => left - right);
for (const seed of seeds) {
  const ids = readdirSync(join(root, String(seed), 'places')).filter((name) => name.endsWith('.json')).map((name) => name.slice(0,
    -5)).sort();
  writeFileSync(join(root, String(seed), 'index.json'), JSON.stringify({ format: 1, seed, places: ids }) + '\n');
}
writeFileSync(join(root, 'index.json'), JSON.stringify({ format: 1, seeds }) + '\n');
console.log('indexed ' + seeds.length + ' seeds');
