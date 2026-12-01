// Says whether the reference's layout of a cell has raised land (where a walk lifts the veil six tiles round, not four). usage: REF_TREE=<tree> node parity/show-raised.mjs <seed> <cell> [cell ...]
import { makePage } from './ref-plain.mjs';

const [seed, ...cells] = process.argv.slice(2);
for (const cell of cells) {
  const p = makePage({ console: 'silent' });
  p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; enterPatch();`);
  console.log(cell, p.run(`(() => { const l = curLay(); let n = 0; if (l.raisedFn) for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (l.raisedFn(x, y)) n++; return JSON.stringify({ has: !!l.raisedFn, raised_tiles: n }); })()`));
}
