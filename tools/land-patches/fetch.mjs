// One place file of a seed of the baked land, fetched once into `dir` (build time only; the game never reads a place for the land view).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SET_LAND_DIR } from '../../src/data/sets.mjs';

const HOST = process.env.LAND_HOST ?? 'https://miniaturebeasts.com/play/baked/';
export async function place_bytes(dir, seed, cell) {
  const file = join(dir, 'p-' + seed + '-' + cell + '.bin');
  if (!existsSync(file)) {
    const res = await fetch(HOST + SET_LAND_DIR + seed + '/places/' + cell + '.bin');
    if (!res.ok) return null;
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return new Uint8Array(readFileSync(file));
}

