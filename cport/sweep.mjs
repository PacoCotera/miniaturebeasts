// The sweeps: vectors the repo's unit tests never make. Every exported translated function of whole numbers only (no record, no module record) is called on the JS side over a grid of inputs,
// and each call whose answer is a whole number becomes a vector. (A call whose answer is not a whole number, an index past the end of a table for one, is not a case the C is asked about.)
// The inputs are the edges of the game's own ranges and a few in between, so a boundary the unit tests skip (a count of 6 where they stop at 5) is a case here.
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
const GRID = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 16, 17, 24, 31, 32, 50, 63, 64, 100, 127, 128, 200, 255, 256, 600];
const LIMIT = 700;   // calls a function gets at most: a grid of one, two or three arguments, thinned to this many

// Every argument list of `n` numbers over the grid, at most LIMIT of them, spread evenly.
function arg_lists(n) {
  const full = GRID.length ** n;
  const step = Math.max(1, Math.floor(full / LIMIT));
  const out = [];
  for (let k = 0; k < full; k += step) {
    const a = [];
    for (let i = 0, r = k; i < n; i++, r = Math.floor(r / GRID.length)) a.push(GRID[r % GRID.length]);
    out.push(a);
  }
  return out;
}

async function sweep_function(key, f) {
  const ns = await import(pathToFileURL(resolve(src, key + '.mjs')).href);
  const out = [];
  if (typeof ns[f.name] !== 'function') return out;
  for (const a of f.params.length <= 4 ? arg_lists(f.params.length) : []) {
    let ret;
    try {
      ret = ns[f.name](...a);
    } catch {
      continue;
    }
    if (typeof ret !== 'number' && typeof ret !== 'boolean') continue;
    if (!Number.isInteger(Number(ret))) continue;
    out.push('C ' + key + ' ' + f.name + ' ' + a.length + ' ' + a.join(' ') + ' | 1 ' + Number(ret) + ' | - | - | - | - | -');
  }
  return out;
}

export async function sweep_lines(manifest, skip = new Set()) {
  const out = [];
  for (const [key, m] of Object.entries(manifest.modules)) {
    for (const f of m.fns) {
      const pure = f.exported && !f.factory && f.ret !== 'void' && f.params.length > 0 && f.params.every((p) => p === 'int') && f.globals.length === 0;
      if (pure && !skip.has(key + ' ' + f.name)) out.push(...(await sweep_function(key, f)));
    }
  }
  return out;
}
