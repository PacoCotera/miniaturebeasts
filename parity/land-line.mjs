// Prints the land version and the folder the save replays read, as the first line of a rerun; exit code 1 when the folder is not there (parity/rerun-*-12.sh).
import { existsSync } from 'node:fs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';

const dir = new URL('../baked/land/' + SET_LAND_VERSION + '/seeds/', import.meta.url).pathname;
const there = existsSync(dir);
console.log(`land ${SET_LAND_VERSION}: ${dir}${there ? '' : ' (NOT THERE)'}${process.env.LAND_FALLBACK === '1' ? ' LAND_FALLBACK=1 is on' : ''}`);
if (!there && process.env.LAND_FALLBACK !== '1') {
  console.error('parity: the land is not linked; run: bash tools/worktree-ready.sh <this worktree>');
  process.exit(1);
}
