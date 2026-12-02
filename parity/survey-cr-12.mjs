// The values the saves' creature tokens (exp.live{}.cr[]) hold for state, timer, hide, face and gone, counted over the lists of saves: to size the record's fields. Counts only.
// usage: node parity/survey-cr-12.mjs <list file of saves> [more list files]
import { readFileSync } from 'node:fs';

const st = {}, face = {}, hide = {}, gone = {};
let t_min = 1e9, t_max = -1e9, n = 0, sp = {}, noface = 0, emptyLive = 0, lives = 0, per_max = 0;
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
for (const list of process.argv.slice(2)) {
  for (const f of readFileSync(list, 'utf8').split('\n').filter(Boolean)) {
    let s;
    try { s = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { continue; }
    const live = (s.exp && s.exp.live) || {};
    for (const k of Object.keys(live)) {
      lives += 1;
      const cr = live[k].cr || [];
      if (cr.length === 0) emptyLive += 1;
      per_max = Math.max(per_max, cr.length);
      for (const c of cr) {
        n += 1;
        bump(sp, c.sp);
        bump(st, c.st);
        bump(face, c.face);
        bump(hide, typeof c.hide + ':' + (c.hide > 0 ? 'pos' : c.hide));
        bump(gone, c.gone === undefined ? 'undef' : c.gone === null ? 'null' : typeof c.gone === 'object' ? 'object' : String(c.gone));
        if (typeof c.t === 'number') { t_min = Math.min(t_min, c.t); t_max = Math.max(t_max, c.t); }
      }
    }
  }
}
console.log(JSON.stringify({ tokens: n, lives, emptyLive, per_max, sp, st, face, hide, gone, t_min, t_max }));
