// What a fresh reference game on a seed lays in one place (kind, x, y of each set piece) beside what the same page lays when started from a save of that seed; for finding where a baked place and a save's place part.
// usage: node parity/probe-fresh-12.mjs <seed> <cell> [<save file>]
import { makePage } from './ref-plain.mjs';
import { page_from_save } from './ref-from-save.mjs';

const [seed, cell, save] = process.argv.slice(2);
const show = (p, tag) => console.log(tag + ' ' + p.run(`JSON.stringify((() => { const lay = layout('${cell}'); return { feats: lay.feats.map((f) => [f.kind, f.x, f.y]), biomeV: S.biomeV, realmRev: S.realmRev, slot: S.regions ? S.regions[0].slot : null, tier: S.tier, name: lay.name, w: lay.w, h: lay.h, tiles: Array.from(lay.tiles).reduce((h, v) => (Math.imul(h, 31) + v) | 0, 7), shut: lay.shutSig, openings: (lay.openings || []).length }; })())`));
const fresh = makePage({ console: 'silent' });
fresh.run(`newWorld(${seed}); S.phase = 'place'; ensureMap();`);
show(fresh, 'fresh');
if (save) show(page_from_save(save), 'save');
