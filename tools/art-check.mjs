// Builds each family's record twice, from the JSON with today's loader and from the pack with the family's new loader, and compares them
// number for number (rewrite-art-bin-1 item 3: 13 picture families, the light, the tile set and the walk table). Gone with the JSON loaders in
// item 4; tools/art-pack.mjs --check is the standing check after it.
// usage: node tools/art-check.mjs      exit code 1 when a family differs
import { readFileSync } from 'node:fs';
import { baked_tiles_load, baked_walk_load } from '../src/store/baked.mjs';
import { creatures_fam_of } from '../src/store/creatures.mjs';
import { walkart_load, walkart_from_pack } from '../src/store/walkart.mjs';
import { creatureart_load, creatureart_from_pack } from '../src/store/creatureart.mjs';
import { hudart_load, hudart_from_pack } from '../src/store/hudart.mjs';
import { lookart_load, lookart_from_pack } from '../src/store/lookart.mjs';
import { fxart_load, fxart_from_pack } from '../src/store/fxart.mjs';
import { weatherart_load, weatherart_from_pack } from '../src/store/weatherart.mjs';
import { mapart_load, mapart_from_pack } from '../src/store/mapart.mjs';
import { holdart_load, holdart_from_pack } from '../src/store/holdart.mjs';
import { piecesart_load, piecesart_from_pack } from '../src/store/piecesart.mjs';
import { light_load, light_from_pack } from '../src/store/light.mjs';
import { daystrip_load, daystrip_from_pack } from '../src/store/daystrip.mjs';
import { faceart_load, faceart_from_pack } from '../src/store/faceart.mjs';
import { cardart_load, cardart_from_pack } from '../src/store/cardart.mjs';
import { probeart_load, probeicons_load, probeart_from_pack } from '../src/store/probeart.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { CARD_NAMES } from '../src/data/cards.mjs';
import { SPRITE_FLAG_CLIFF, SPRITE_FLAG_HOLLOW } from '../src/data/creatures.mjs';
import { SPRITE_NO_CROWN } from '../src/data/tileset.mjs';
import { PACK_NAME } from '../src/data/pack-file.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const json = (name) => JSON.parse(readFileSync(BAKED + name, 'utf8'));
const bin = (name) => Uint8Array.from(readFileSync(BAKED + name));
const pack = (family) => bin('pack/' + PACK_NAME[family] + '.pack');
const is_list = (v) => Array.isArray(v) || ArrayBuffer.isView(v);

// Compares a (the JSON loader's) with b (the pack's): every key of a must be in b and equal. Returns the numbers compared; pushes the first
// differences to `diffs` as paths.
function same(a, b, path, diffs) {
  if (diffs.length > 5) return 0;
  if (a === null || typeof a !== 'object') {
    if (a !== b) diffs.push(path + ': ' + a + ' vs ' + b);
    return 1;
  }
  if (b === null || typeof b !== 'object') { diffs.push(path + ': ' + typeof a + ' vs ' + b); return 0; }
  if (is_list(a) !== is_list(b) || (is_list(a) && a.length !== b.length)) { diffs.push(path + ': length ' + a.length + ' vs ' + b.length); return 0; }
  let n = 0;
  for (const k of Object.keys(a)) n += same(a[k], b[k], path + '.' + k, diffs);
  return n;
}

const rows = [];
function family(name, a, b) {
  const diffs = [];
  const n = same(a, b, name, diffs);
  rows.push({ name, n, diffs });
}

// The picture families, the record each loader gives with the same words.
const walk = walkart_load(json('walk-art.json'));
const walk_pack = walkart_from_pack(pack(2));
family('walk (record)', walk, walk_pack);
const palette_old = Uint8Array.from(walk.art.palette);
const palette_new = Uint8Array.from(walk_pack.art.palette);
family('creature (record)', creatureart_load(json('creature-art.json'), palette_old), creatureart_from_pack(pack(3), palette_new));
family('creature (palette it wrote)', palette_old, palette_new);
family('hud', hudart_load(json('hud-art.json')), hudart_from_pack(pack(4)));
family('look', lookart_load(json('look-art.json')), lookart_from_pack(pack(5)));
const fx = fxart_from_pack(pack(6));   // its pictures carry where the page lays them (0, 0), which the JSON loader leaves out
for (const p of [fx.glint, ...fx.icon]) { delete p.dx; delete p.dy; }
family('fx', fxart_load(json('fx-art.json')), fx);
family('weather', weatherart_load(json('weather-art.json')), weatherart_from_pack(pack(7)));
family('map marks', mapart_load(json('map-art.json')), mapart_from_pack(pack(8)));
family('hold', holdart_load(json('hold-art.json')), holdart_from_pack(pack(9)));
family('pieces', piecesart_load(json('pieces-art.json')), piecesart_from_pack(pack(10)));
const light_old = light_load(json('light.json'));
delete light_old.tables.dark_rgb;   // nothing reads it
const light_new = light_from_pack(pack(11));
family('light', light_old, { err: light_new.err, tables: light_new.tables });
family('light (the veil cover)', bin('veil-cover.bin'), light_new.veil_cover);
family('day strip', daystrip_load(json('day-strip.json')), daystrip_from_pack(pack(12)));
family('faces', faceart_load(json('face-art.json')), faceart_from_pack(pack(13)));
family('cards', cardart_load(json('cards.json'), CARD_NAMES.map((n) => bin('cards/' + n + '.bin'))), cardart_from_pack(pack(14)));
const probe = probeart_from_pack(pack(15));
family('probe pieces', probeart_load(json('probe-art.json')), probe);
const icons = probeicons_load(json('probe-icons.json'));
family('probe icons', [icons.probe, icons.her, icons.map, icons.next, icons.riding, icons.world], probe.icon);

// The tile set, field by field (docs/art-format.md, 'The tile set's pack').
function tiles_old_view(rec, set) {
  const s = rec.sprites;
  const old = {
    palette: set.palette, atlas: set.atlas, sprite_atlas: set.sprite_atlas,
    sprite_w: s.map((k) => k.w48), sprite_h: s.map((k) => k.h48), sprite_ax: s.map((k) => k.anchor48[0]), sprite_ay: s.map((k) => k.anchor48[1]),
    sprite_at: s.map((k) => k.frames48[0]), sprite_crown: s.map((k) => (k.canopy < 0 ? SPRITE_NO_CROWN : k.canopy)),
    sprite_fam: s.map((k) => creatures_fam_of(k.kind)),
    sprite_flag: s.map((k) => (k.cliff === 1 ? SPRITE_FLAG_CLIFF : 0) | (k.kind === 'tree-hollow' ? SPRITE_FLAG_HOLLOW : 0)),
    tile_at: set.tiles.map((t) => t.frames[0]),
    dark: set.light.find((t) => t.name === 'dark').map, veil: set.light.find((t) => t.name === 'veil').map,
  };
  return old;
}
const rec = json('tiles/ninja-test.json');
const old_set = baked_tiles_load(rec, bin('tiles/ninja-test.atlas48.bin'), bin('tiles/ninja-test.sprites48.bin'));
const new_set = tiles_load(pack(1));
const old_view = tiles_old_view(rec, old_set.set);
old_view.blocked = baked_walk_load(json('walk.json')).blocked;
family('tile set + walk table', { err: old_set.err, set: old_view }, new_set);

let bad = 0;
for (const r of rows) {
  if (r.diffs.length > 0) bad += 1;
  console.log((r.diffs.length === 0 ? 'equal    ' : 'DIFFERS  ') + r.name + ' (' + r.n + ' numbers)' + (r.diffs.length === 0 ? '' : '\n    ' + r.diffs.join('\n    ')));
}
console.log(bad === 0 ? 'art-check: every family equal' : 'art-check: ' + bad + ' family(ies) differ');
process.exit(bad === 0 ? 0 : 1);
