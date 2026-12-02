// Bakes each seed's stones once, from the place files already baked (no reference run): baked/land/<version>/seeds/<seed>/stones.json. The warm choice at a set-out reads the stones of every place of the reach,
// and the game holds only the places near him, so the far places' stones are read from here (state/stones.mjs). For each cell that has a stone in any fit: the place's width and height (the sun's choice counts from the doors), the kind of each side (the manifest's `sides`, which
// say which sides are shut), the table that picks a fit from a set of shut sides (grid.fits.by), and for each fit its stones as [number, x, y, made charge].
//   node tools/bake-stones.mjs [seed ...]     no seeds: all the set's seeds
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');

function stones_of(feats) {
  const out = [];
  for (const f of feats) {
    if (f.kind !== 'k') continue;
    if (!/^k[0-9]+$/.test(f.id)) throw new Error('a stone with the id ' + f.id);
    out.push([Number(f.id.slice(1)), f.x, f.y, f.ch || 0]);
  }
  return out;
}

export function bake_seed(seed) {
  const dir = join(BAKED, 'land', SET_LAND_VERSION, 'seeds', String(seed));
  const man = JSON.parse(readFileSync(join(dir, 'creatures.json'), 'utf8'));
  const sides = {};
  for (const id of Object.keys(man.places)) sides[man.places[id].cell] = man.places[id].sides || [0, 0, 0, 0];
  const cells = [];
  for (const file of readdirSync(join(dir, 'places')).sort()) {
    const grid = JSON.parse(readFileSync(join(dir, 'places', file), 'utf8'));
    const g = grid.grid;
    const fits = [stones_of(g.feats || [])];
    const list = g.fits ? g.fits.list : [];
    for (let n = 0; n < list.length; n++) fits.push(stones_of(list[n].feats));
    if (fits.every((f) => f.length === 0)) continue;
    cells.push({ cell: grid.cell, w: g.w, h: g.h, sides: sides[grid.cell] || [0, 0, 0, 0], by: g.fits ? Array.from(g.fits.by) : [], fits });
  }
  cells.sort((a, b) => a.cell - b.cell);
  const text = JSON.stringify({ format: 1, seed, cells });
  writeFileSync(join(dir, 'stones.json'), text + '\n');
  return { cells: cells.length, bytes: text.length, stones: cells.reduce((s, c) => s + c.fits.reduce((t, f) => t + f.length, 0), 0), fits: cells.reduce((m, c) => Math.max(m, c.fits.length), 0) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : SET_SEEDS;
  let cells = 0, bytes = 0, stones = 0, fits = 0, most = 0;
  for (const seed of seeds) {
    const r = bake_seed(seed);
    cells += r.cells;
    bytes += r.bytes;
    stones += r.stones;
    fits = Math.max(fits, r.fits);
    most = Math.max(most, r.stones);
  }
  console.log(seeds.length + ' seeds: ' + cells + ' cells with stones, ' + stones + ' stones in all fits (most in a seed ' + most + '), most fits ' + fits + ', ' + bytes + ' bytes');
}
