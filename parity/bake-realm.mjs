// Bakes what the map needs of a seed's realm from the reference page (commit f901589): the size, each cell's land, whether it can be stood on, the picture of the land as 4 x 4 blocks of palette
// numbers a cell (what the page's own buildMapPB paints from), the faded table, the places a first start offers and the cells each of them reaches. The land is the reference's, read, never made again.
// usage: node parity/bake-realm.mjs <seed> <out.json> [<expected map picture out.bin>]   (the bin is the page's own 416 x 520 picture, which the rewrite's blocks must paint again, byte for byte)
import { writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';

const seed = Number(process.argv[2] || 1);
const out = process.argv[3] || 'baked/realm.json';
const bin = process.argv[4] || '';
const p = makePage({ console: 'silent' });
p.run(`newWorld(${seed}); S.phase = 'place'; ensureMap();`);
const data = JSON.parse(p.run(`JSON.stringify((() => {
  const sec = sectorHere();
  const blocks = [];
  for (let c = 0; c < MW * MH; c++) for (let b = 0; b < 16; b++) { const v = sec.cls[c * 16 + b], col = v & 8 ? C.sea : SEC_COLOR[v & 7]; blocks.push(sec.lv[c * 16 + b] ? TINT[col] : col); }
  const reach = {};
  const named = {};
  // The starts the reference's page offers are its spawns, in their order: startPlaces() only reorders and filters them once every place is aboard, which the page's
  // on-demand land never reaches (a probe of all 48 seeds: its first offered start is G.spawns[0]). This plain harness has every place, so startPlaces() is not asked.
  const starts = G.spawns.slice();
  for (const c of starts) { reach[c] = setOutReach('weather', c).reach; named[c] = Array.from(new Set([...reach[c], ...reachWaterIn(G, reach[c], c, setOutReach('weather', c).range)])); }
  const cx = c => ({ x: c % MW, y: (c / MW) | 0 });
  return { mw: MW, mh: MH, cell_px: CELL, land: Array.from(G.land), pass: Array.from({ length: MW * MH }, (_, c) => passable(c) ? 1 : 0), island: Array.from(G.island), water: Array.from({ length: MW * MH }, (_, c) => G.land[c] === L.WATER ? 1 : 0),
    blocks, fade: Array.from(REMAP[4]).slice(0, 48), start_places: starts, reach, named, range: tierOf(S.tier).range, sec_ok: !!sec,
    colours: { ink: C.ink, night: C.night, void: C.void, sea: C.sea, slate: C.slate, bone: C.bone, orange: C.orange, amber: C.amber, cream: C.cream, white: C.white, stone: C.stone, bark: C.bark, mist: C.mist, yellow: C.yellow },
    map: Array.from(mapPB.p) };
})())`));
if (!data.sec_ok) throw new Error('the page has no sector for the realm');
const map = data.map; delete data.map;
if (map.some((v) => v < 0 || v > 255)) throw new Error('the map picture has a pixel with no colour');
const rec = { format: 1, reference: 'f901589', about: 'the realm of one seed: land per cell (the reference L codes), pass (1 where a place can be stood in), blocks (4 x 4 palette numbers a cell, row by row, cell by cell), fade (the faded table of the 48 core colours), start_places and the cells each start reaches', seed, ...data };
const keys = Object.keys(rec);
writeFileSync(out, '{\n' + keys.map((k) => JSON.stringify(k) + ':' + JSON.stringify(rec[k])).join(',\n') + '\n}\n');
if (bin) writeFileSync(bin, Uint8Array.from(map));
console.log(JSON.stringify({ out, cells: rec.mw * rec.mh, starts: rec.start_places, range: rec.range, map_pixels: map.length }));
