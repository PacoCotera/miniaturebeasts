// Compares the rewrite's sites, doings and haunts of a baked place with the reference's own, on the page: the same sites in the same order, and for each wild Loika of the place her doings and her four
// haunts on night 0 to N. The reference page is set up as record-ref-5 does (only the cell's wild Loikas and the bushes).
// usage: node parity/check-haunts.mjs <baked place json> [nights]      exit code 1 on the first difference
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { place_json_bytes } from '../tools/place-pack.mjs';
import { tile_set } from './set-files.mjs';
import { level_make } from '../src/store/level.mjs';
import { creatures_load, manifest_load, CREATURES_OK } from '../src/store/creatures.mjs';
import { manifest_json_bytes } from '../tools/seed-pack.mjs';
import { sites_walkable } from '../src/rules/sites.mjs';
import { doings_new, haunts_doings, haunts_on } from '../src/rules/haunts.mjs';
import { SITE_REED, SITE_SHORE, SITE_SWEEP, SITE_GROVE, SITE_OUTCROP, SITE_LAND } from '../src/data/creatures.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF_TREE = process.env.REF_TREE || join(HERE, '..', '.scratch', 'refx');
const KIND = ['reed', 'shore', 'sweep', 'grove', 'outcrop', 'land'];
void SITE_REED; void SITE_SHORE; void SITE_SWEEP; void SITE_GROVE; void SITE_OUTCROP; void SITE_LAND;

const [file, nights_arg] = process.argv.slice(2);
const nights = Number(nights_arg || 8);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const rec = json(file);
const place = place_new();
const tiles = tile_set();
const manifest = manifest_load(manifest_json_bytes(json(join(HERE, '..', 'baked', 'creatures.json')))).manifest;
if (place_view(place_json_bytes(rec), place) !== PLACE_VIEW_OK) { console.error('a baked file is not whole'); process.exit(2); }
const made = creatures_load(place, tiles, manifest);
if (made.err !== CREATURES_OK) { console.error('creatures: error ' + made.err); process.exit(2); }
const cw = made.cw;
const lv = level_make(place, tiles.blocked);
sites_walkable(cw, lv);
const mine = { sites: [], loika: {} };
for (let s = 0; s < cw.sites.count; s++) mine.sites.push([KIND[cw.sites.kind[s]], cw.sites.x[s], cw.sites.y[s], cw.sites.id[s], cw.sites.hollow[s]]);
for (let i = 0; i < cw.loika_n; i++) {
  const id = cw.loika_id[i];
  const d = doings_new();
  haunts_doings(cw.seed, id, d);
  const per = [];
  for (let n = 0; n <= nights; n++) {
    const hs = new Int16Array(4);
    if (!haunts_on(d, cw.sites, n, hs)) { per.push(null); continue; }
    per.push(Array.from(hs).map((s) => (s < 0 ? null : [KIND[cw.sites.kind[s]], cw.sites.x[s], cw.sites.y[s]])));
  }
  mine.loika[id] = { doings: [d.wary, d.drive, d.late], hs: per };
}

const harness = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/tests/page-harness.mjs')).href);
const p = harness.makePage({ console: 'silent' });
const cell = cw.cell;
p.run(`newWorld(${cw.seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false;`);
p.run(`{ const lay = layout(String(${cell})); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0; S.cr.splice(0, S.cr.length, ...S.cr.filter((w) => w.c === ${cell} && w.sp === 0)); indexCreatures(); }`);
p.run('enterPatch(); S.exp.fog = null; S.exp.storm = null;');
const ref = JSON.parse(p.run(`JSON.stringify((() => {
  const sites = hauntSitesWalkable(curLay()), out = { sites: sites.map((s) => [s.k, s.x, s.y, s.i, s.hollow ? 1 : 0]), loika: {} };
  for (const w of S.cr) { const d = doingsOf(S.seed, w.id), per = [];
    for (let n = 0; n <= ${nights}; n++) { const hs = hauntsOn(S.seed, w.id, sites, d, n); per.push(hs ? ['water', 'grass', 'third', 'bed'].map((k) => hs[k] ? [hs[k].k, hs[k].x, hs[k].y] : null) : null); }
    out.loika[w.id] = { doings: [Math.round(d.wary * 100), Math.round(d.drive * 100), Math.round(d.late * 100)], hs: per }; }
  return out; })())`));

let bad = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
if (!same(mine.sites, ref.sites)) { bad += 1; console.log('SITES differ: rewrite ' + mine.sites.length + ', reference ' + ref.sites.length); console.log(' rewrite  ' + JSON.stringify(mine.sites).slice(0, 400)); console.log(' reference ' + JSON.stringify(ref.sites).slice(0, 400)); }
let doings_ok = 0; let haunts_ok = 0; let haunts_all = 0;
for (const id of Object.keys(ref.loika)) {
  if (same(mine.loika[id].doings, ref.loika[id].doings)) doings_ok += 1; else { bad += 1; console.log('DOINGS differ for ' + id + ': ' + JSON.stringify(mine.loika[id].doings) + ' vs ' + JSON.stringify(ref.loika[id].doings)); }
  for (let n = 0; n <= nights; n++) {
    haunts_all += 1;
    if (same(mine.loika[id].hs[n], ref.loika[id].hs[n])) haunts_ok += 1; else { bad += 1; console.log('HAUNTS differ for ' + id + ' night ' + n + ': ' + JSON.stringify(mine.loika[id].hs[n]) + ' vs ' + JSON.stringify(ref.loika[id].hs[n])); }
  }
}
console.log(file.split('/').pop() + ': sites ' + (same(mine.sites, ref.sites) ? 'equal (' + mine.sites.length + ')' : 'DIFFER') + '; doings ' + doings_ok + ' of ' + Object.keys(ref.loika).length + '; haunts ' + haunts_ok + ' of ' + haunts_all + ' (nights 0 to ' + nights + ')');
process.exit(bad ? 1 : 0);
