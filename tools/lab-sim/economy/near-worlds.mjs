// economy-verify-2 step B: the worlds with the home region's life made with the option LIFE_OPTIONS.startLoikas = n (src/land/life.mjs), for the bots.
// usage: node near-worlds.mjs <root> <n> [seeds...]   writes <root>/land/<version>/seeds/<seed>/ with the new roam.json, creatures.json and their packs;
// every other file of the seed (the places, the realm, the map, the stones) is a link to the baked one. The bots read it with ECON_BAKED=<root>.
import { readFileSync, writeFileSync, mkdirSync, symlinkSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../../../src/data/sets.mjs';
import { land_ctx } from '../../../src/land/ctx.mjs';
import { LIFE_OPTIONS } from '../../../src/land/life.mjs';
import { roam_new, roam_text } from '../../bake-roam.mjs';
import { loika_by_cell } from '../../bake-creatures.mjs';
import { roam_json_bytes, manifest_json_bytes } from '../../seed-pack.mjs';
import { portOpen } from '../../bake-place.mjs';

const BAKED = new URL('../../../baked/', import.meta.url).pathname;
const [root, n, ...rest] = process.argv.slice(2);
LIFE_OPTIONS.startLoikas = +n;
const seeds = rest.length ? rest.map(Number) : SET_SEEDS;
const env = await portOpen();
const rec = roam_new();
for (const seed of seeds) {
  const src = join(BAKED, 'land', SET_LAND_VERSION, 'seeds', String(seed)), dst = join(root, 'land', SET_LAND_VERSION, 'seeds', String(seed));
  mkdirSync(dst, { recursive: true });
  for (const f of readdirSync(src)) if (!['roam.json', 'roam.bin', 'creatures.json', 'manifest.bin'].includes(f) && !existsSync(join(dst, f))) symlinkSync(join(src, f), join(dst, f));
  if (env.E.C.seed !== seed) land_ctx(seed, env.E.C);
  const text = roam_text(env.E.C, seed, rec), roam = JSON.parse(text);
  const cre = JSON.parse(readFileSync(join(src, 'creatures.json'), 'utf8'));
  const by = loika_by_cell(roam.cr);
  for (const p of Object.values(cre.places)) p.loika = by[p.cell] || [];
  writeFileSync(join(dst, 'roam.json'), text);
  writeFileSync(join(dst, 'creatures.json'), JSON.stringify(cre, null, 1) + '\n');
  writeFileSync(join(dst, 'roam.bin'), roam_json_bytes(roam));
  writeFileSync(join(dst, 'manifest.bin'), manifest_json_bytes(cre));
  const old = JSON.parse(readFileSync(join(src, 'roam.json'), 'utf8'));
  console.log(JSON.stringify({ seed, creatures: roam.cr.length, was: old.cr.length }));
}
